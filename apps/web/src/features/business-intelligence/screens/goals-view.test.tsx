import { ApiError } from '@/lib/api';
import type { SessionFetch } from '@/lib/api/validated-response';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import GoalsView from './goals-view';
import {
  catalogFixture,
  objectiveFixture,
  ownId,
  goalId,
  resultId,
  kpiFixture,
  at,
} from '../unified-fixtures';
const state = vi.hoisted(() => ({ query: '', push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(state.query),
  useRouter: () => ({ push: state.push }),
}));
function network(path: string, init?: RequestInit) {
  const route = path.split('?')[0];
  let data: unknown = undefined;
  let meta: unknown = undefined;
  if (route === '/bi/metric-catalog') data = catalogFixture();
  else if (route === '/bi/assignees') {
    data = [{ id: ownId, email: 'owner@example.test' }];
    meta = { page: 1, limit: 20, total: 1 };
  } else if (route === '/bi/objectives') {
    data = [objectiveFixture()];
    meta = { page: 1, limit: 20, total: 1 };
  } else if (route === '/bi/kpis') {
    data = [kpiFixture()];
    meta = { page: 1, limit: 20, total: 1 };
  } else if (route === `/bi/objectives/${goalId}`) data = objectiveFixture();
  else if (route.endsWith('/progress') && init?.method === 'POST')
    data = { id: ownId, resultVersion: 2, objectiveVersion: 3 };
  else if (route.endsWith('/progress')) {
    data = [
      {
        id: ownId,
        value: '4',
        effectiveDate: '2026-10-30',
        comment: 'Observación sintética',
        recordedAt: at,
        recordedById: ownId,
      },
    ];
    meta = { page: 1, limit: 20, total: 1 };
  } else if (route === '/bi/filter-options') {
    data = [];
    meta = { page: 1, limit: 20, total: 0, availability: 'available' };
  }
  if (data === undefined) throw new Error('Unexpected test route');
  return Promise.resolve({ success: true, data, meta });
}
beforeEach(() => {
  state.query = '';
  vi.clearAllMocks();
});
describe('KPI and OKR user flows', () => {
  it('lets admins start definitions without inventing numeric targets', async () => {
    const fetch = vi.fn(network);
    render(
      <GoalsView
        fetchApi={fetch as SessionFetch}
        userId={ownId}
        isAdmin
        refreshKey={0}
      />,
    );
    await screen.findByRole('button', { name: 'Abrir KPI de prueba' });
    fireEvent.click(screen.getByRole('button', { name: 'Crear KPI' }));
    expect(await screen.findByLabelText('Valor inicial')).toHaveValue('');
    expect(screen.getByLabelText('Meta numérica')).toHaveValue('');
    expect(fetch.mock.calls.every(([path]) => path.startsWith('/bi/'))).toBe(
      true,
    );
  });
  it('shows only assigned manual entry for editors, preserving exact input and versions', async () => {
    state.query = `goal=${goalId}&goalKind=objectives`;
    const fetch = vi.fn(network);
    render(
      <GoalsView
        fetchApi={fetch as SessionFetch}
        userId={ownId}
        isAdmin={false}
        refreshKey={0}
      />,
    );
    const form = await screen.findByRole('form', {
      name: 'Registrar avance Seguimiento asignado',
    });
    expect(
      screen.queryByRole('button', { name: 'Editar definición' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Activar' }),
    ).not.toBeInTheDocument();
    fireEvent.change(within(form).getByLabelText('Valor del avance'), {
      target: { value: '9007199254740993' },
    });
    fireEvent.change(within(form).getByLabelText('Fecha efectiva (UTC)'), {
      target: { value: '2026-10-30' },
    });
    fireEvent.change(within(form).getByLabelText('Comentario del avance'), {
      target: { value: 'Recuento verificado' },
    });
    fireEvent.submit(form);
    await waitFor(() =>
      expect(fetch.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(
        true,
      ),
    );
    const call = fetch.mock.calls.find(([, init]) => init?.method === 'POST')!;
    expect(JSON.parse(call[1]!.body as string)).toEqual({
      expectedVersion: 1,
      value: '9007199254740993',
      effectiveDate: '2026-10-30',
      comment: 'Recuento verificado',
    });
    expect(new Headers(call[1]?.headers).get('Idempotency-Key')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Ver historial de Seguimiento asignado',
      }),
    );
    expect(
      await screen.findByText('Observación sintética'),
    ).toBeInTheDocument();
  });
  it('does not offer manual writes for a different editor or a closed objective', async () => {
    state.query = `goal=${goalId}&goalKind=objectives`;
    const fetch = vi.fn(network);
    const view = render(
      <GoalsView
        fetchApi={fetch as SessionFetch}
        userId={resultId}
        isAdmin={false}
        refreshKey={0}
      />,
    );
    await screen.findByText('Seguimiento asignado');
    expect(
      screen.queryByRole('button', { name: 'Registrar avance' }),
    ).not.toBeInTheDocument();
    const closed = objectiveFixture();
    closed.state = 'closed';
    closed.closedAt = at;
    const next = vi.fn((path: string, init?: RequestInit) =>
      path === `/bi/objectives/${goalId}`
        ? Promise.resolve({ success: true, data: closed })
        : network(path, init),
    );
    view.rerender(
      <GoalsView
        fetchApi={next as SessionFetch}
        userId={ownId}
        isAdmin
        refreshKey={1}
      />,
    );
    await screen.findByText(/Cerrado · versión/);
    expect(
      screen.queryByRole('button', { name: 'Editar definición' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Registrar avance' }),
    ).not.toBeInTheDocument();
  });
  it('refreshes after a conflict while retaining the draft and uses the reviewed version', async () => {
    state.query = `goal=${goalId}&goalKind=objectives`;
    let current = objectiveFixture();
    let attempts = 0;
    const fetch = vi.fn((path: string, init?: RequestInit) => {
      if (path === `/bi/objectives/${goalId}` && init?.method === 'PATCH') {
        attempts++;
        if (attempts === 1) {
          current = { ...current, title: 'Cambio concurrente', version: 3 };
          return Promise.reject(
            new ApiError('conflict', 'BI_GOAL_VERSION_CONFLICT', 409),
          );
        }
        const body = JSON.parse(init.body as string);
        expect(body.expectedVersion).toBe(3);
        current = { ...current, ...body.definition, version: 4 };
        return Promise.resolve({
          success: true,
          data: { id: goalId, state: 'active', version: 4 },
        });
      }
      if (path === `/bi/objectives/${goalId}`)
        return Promise.resolve({ success: true, data: current });
      return network(path, init);
    });
    render(
      <GoalsView
        fetchApi={fetch as SessionFetch}
        userId={ownId}
        isAdmin
        refreshKey={0}
      />,
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Editar definición' }),
    );
    fireEvent.change(screen.getByLabelText('Título', { exact: true }), {
      target: { value: 'Borrador conservado' },
    });
    fireEvent.submit(screen.getByRole('form', { name: 'Editar definición' }));
    await screen.findByRole('heading', { name: 'Cambio concurrente' });
    expect(screen.getByLabelText('Título', { exact: true })).toHaveValue(
      'Borrador conservado',
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Guardar definición' }),
      ).toBeEnabled(),
    );
    fireEvent.submit(screen.getByRole('form', { name: 'Editar definición' }));
    await screen.findByRole('heading', { name: 'Borrador conservado' });
    expect(
      screen.queryByRole('form', { name: 'Editar definición' }),
    ).not.toBeInTheDocument();
  });
});
