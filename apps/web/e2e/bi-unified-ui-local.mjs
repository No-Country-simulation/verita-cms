// Manual phase-4 browser verification. Real Next/Chrome; all API responses are intercepted synthetic fixtures.
// Full CMS/auth/billing/DW acceptance is a separate phase. Never point this harness at a deployed site.
import { chromium, expect as baseExpect } from '@playwright/test';
import ts from 'typescript';
import { readFile } from 'node:fs/promises';
if (process.argv[2] !== '--run')
  throw new Error('BI_UI_BROWSER_OPT_IN_REQUIRED');
const expect = baseExpect.configure({ timeout: 30000 });
const web = 'http://127.0.0.1:3106';
const schema = await readFile(
  new URL(
    '../src/features/business-intelligence/unified-schemas.ts',
    import.meta.url,
  ),
  'utf8',
);
const metricIds = [
  ...schema.match(/metricIds = \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g),
].map((m) => m[1]);
let source = await readFile(
  new URL(
    '../src/features/business-intelligence/unified-fixtures.ts',
    import.meta.url,
  ),
  'utf8',
);
source = source.replace(
  /^import[\s\S]*?from ['"]\.\/unified-schemas['"];\s*/,
  '',
);
const js = ts.transpileModule(
  `const metricIds=${JSON.stringify(metricIds)}; const emptyScope=()=>({categoryId:[],tagId:[],status:[],source:[]});\n${source}`,
  {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  },
).outputText;
const fixtures = await import(
  'data:text/javascript;base64,' + Buffer.from(js).toString('base64')
);
const browser = await chromium.launch({
  executablePath:
    process.env.TEST_CHROME_EXECUTABLE || '/usr/bin/google-chrome',
  headless: true,
});
const contexts = [];
const errors = [];
const writes = [];
let objective = null;
let sequence = 0;
const nextId = () =>
  `44444444-4444-4444-8444-${String(++sequence).padStart(12, '0')}`;
function goalBase(body) {
  return {
    id: nextId(),
    ...body,
    state: 'draft',
    version: 0,
    activatedAt: null,
    closedAt: null,
    archivedAt: null,
    createdAt: fixtures.at,
    updatedAt: fixtures.at,
    description: body.description ?? '',
    keyResults: [],
    progress: null,
    evaluationStatus: 'unavailable',
  };
}
function evaluated() {
  return {
    current: fixtures.measured('4'),
    progress: '25',
    rawProgress: '25',
    evaluatedAt: fixtures.at,
    provenance: null,
  };
}
async function open(width = 1440, role = 'admin') {
  const context = await browser.newContext({
    viewport: { width, height: 1000 },
    acceptDownloads: true,
  });
  contexts.push(context);
  const page = await context.newPage();
  page.on('pageerror', (err) => errors.push(err.message));
  await page.route('**/api/v1/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname.replace('/api/v1', ''),
      method = req.method();
    let data, meta;
    const body =
      method === 'POST' || method === 'PATCH' ? req.postDataJSON() : null;
    if (method === 'POST' || method === 'PATCH') {
      writes.push({
        path,
        method,
        body,
        key: req.headers()['idempotency-key'],
      });
      if (
        method === 'POST' &&
        !req.headers()['idempotency-key'] &&
        path.startsWith('/bi/')
      )
        throw new Error('UI_IDEMPOTENCY_MISSING');
    }
    if (path === '/auth/me')
      data = {
        user: {
          id: fixtures.ownId,
          email: 'synthetic@example.test',
          tenantId: fixtures.ownId,
          tenantName: 'Empresa sintética BI',
          roles: [role],
          isActive: true,
        },
      };
    else if (path === '/auth/csrf') data = { csrfToken: 'synthetic-ui-only' };
    else if (path.startsWith('/billing/'))
      return route.fulfill({
        status: 503,
        json: {
          success: false,
          error: { code: 'BILLING_DISABLED', message: 'Synthetic disabled' },
        },
      });
    else if (path === '/bi/overview') data = fixtures.overviewFixture();
    else if (path === '/bi/breakdowns') data = fixtures.breakdownsFixture();
    else if (path === '/bi/metric-catalog') data = fixtures.catalogFixture();
    else if (path === '/bi/filter-options') {
      data = [{ id: fixtures.ownId, name: 'Categoría sintética' }];
      meta = { page: 1, limit: 20, total: 1, availability: 'available' };
    } else if (path === '/bi/assignees') {
      data = [{ id: fixtures.ownId, email: 'synthetic@example.test' }];
      meta = { page: 1, limit: 20, total: 1 };
    } else if (path === '/bi/activity') {
      data = [
        {
          id: '9007199254740993',
          createdAt: fixtures.at,
          eventType: 'view',
          source: 'widget',
          testimonial: {
            id: fixtures.ownId,
            authorName: 'Autor sintético',
            excerpt: 'Actividad operativa sintética',
          },
        },
      ];
      meta = {
        page: 1,
        limit: 20,
        total: 1,
        source: 'operational',
        range: { from: '2026-10-01', to: '2026-10-31', timezone: 'UTC' },
        observedAt: fixtures.at,
      };
    } else if (path === '/bi/kpis') {
      data = [];
      meta = { page: 1, limit: 20, total: 0 };
    } else if (path === '/bi/objectives' && method === 'POST') {
      objective = goalBase(body);
      data = {
        id: objective.id,
        state: objective.state,
        version: objective.version,
      };
    } else if (path === '/bi/objectives') {
      data = objective ? [objective] : [];
      meta = { page: 1, limit: 20, total: data.length };
    } else if (objective && path === `/bi/objectives/${objective.id}`)
      data = objective;
    else if (
      objective &&
      path === `/bi/objectives/${objective.id}/key-results`
    ) {
      expect(body.expectedVersion).toBe(objective.version);
      objective.version++;
      const result = {
        id: nextId(),
        objectiveId: objective.id,
        ...body.definition,
        version: 0,
        evaluation: evaluated(),
      };
      objective.keyResults.push(result);
      data = {
        id: result.id,
        objectiveId: objective.id,
        version: result.version,
        objectiveVersion: objective.version,
      };
    } else if (objective && path.endsWith('/transitions')) {
      expect(body.expectedVersion).toBe(objective.version);
      objective.version++;
      objective.state =
        body.action === 'activate'
          ? 'active'
          : body.action === 'close'
            ? 'closed'
            : 'archived';
      if (objective.state === 'active') objective.activatedAt = fixtures.at;
      if (objective.state === 'closed') objective.closedAt = fixtures.at;
      objective.progress = '25';
      objective.evaluationStatus = 'available';
      data = {
        id: objective.id,
        state: objective.state,
        version: objective.version,
      };
    } else if (objective && path.endsWith('/progress') && method === 'POST') {
      const result = objective.keyResults.find((r) => path.includes(r.id));
      expect(body.expectedVersion).toBe(result.version);
      result.version++;
      objective.version++;
      result.evaluation = evaluated();
      data = {
        id: nextId(),
        resultVersion: result.version,
        objectiveVersion: objective.version,
      };
    } else if (objective && path.endsWith('/progress')) {
      data = [
        {
          id: nextId(),
          value: '4',
          effectiveDate: '2026-10-30',
          comment: 'Registro sintético verificado',
          recordedAt: fixtures.at,
          recordedById: fixtures.ownId,
        },
      ];
      meta = { page: 1, limit: 20, total: 1 };
    } else throw new Error('UNEXPECTED_UI_FIXTURE_ROUTE ' + path);
    return route.fulfill({
      status: method === 'POST' && !path.endsWith('transitions') ? 201 : 200,
      json: { success: true, data, ...(meta ? { meta } : {}) },
    });
  });
  return page;
}
try {
  const page = await open();
  await page.goto(web + '/admin/analytics');
  await expect(page).toHaveURL(/business-intelligence\?view=activity/);
  await expect(
    page.getByText('9007199254740993', { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(/Consulta operativa/)).toBeVisible();
  await page.getByRole('link', { name: 'Resumen', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Inventario total', exact: true }),
  ).toBeVisible();
  await expect(page.locator('.recharts-wrapper').first()).toBeVisible();
  const interactions = page.locator('.recharts-wrapper').nth(2);
  const plot = await interactions.boundingBox();
  await interactions.hover({ position: { x: plot.width - 25, y: 100 } });
  await expect(
    interactions.getByText(/Vistas: 9\.007\.199\.254\.740\.993/),
  ).toBeVisible();

  await page.getByText(/Filtros ·/).click();
  await page.getByLabel('Rating mínimo', { exact: true }).selectOption('3');
  await page
    .getByRole('button', { name: 'Aplicar filtros', exact: true })
    .click();
  await expect(page).toHaveURL(/ratingMin=3/);
  await expect(
    page.getByRole('list', { name: 'Filtros activos' }),
  ).toContainText('ratingMin: 3');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Resumen CSV', exact: true }).click();
  const csv = await (await download).createReadStream();
  let text = '';
  for await (const chunk of csv) text += chunk;
  expect(text).toContain('9007199254740993');
  await page.getByRole('link', { name: 'Desgloses', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Categorías', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Filtrar Category A', exact: true })
    .click();
  await expect(page).toHaveURL(/categoryId=/);
  await page.getByRole('link', { name: 'KPIs y OKRs', exact: true }).click();
  await page
    .getByRole('button', { name: 'Crear objetivo', exact: true })
    .click();
  await page
    .getByLabel('Título', { exact: true })
    .fill('Objetivo del recorrido');
  await page.getByLabel('ID del responsable').fill(fixtures.ownId);
  await page.getByLabel('Inicio del objetivo (UTC)').fill('2026-10-01');
  await page.getByLabel('Fin del objetivo (UTC)').fill('2026-10-31');
  await page
    .getByRole('button', { name: 'Guardar definición', exact: true })
    .click();
  await page
    .getByRole('button', { name: 'Abrir Objetivo del recorrido' })
    .click();
  for (const kind of ['automatic', 'manual']) {
    await page.getByRole('button', { name: 'Agregar resultado clave' }).click();
    const form = page.getByRole('form', { name: 'Crear definición' });
    await form
      .getByLabel('Título', { exact: true })
      .fill(kind === 'manual' ? 'Resultado manual' : 'Resultado automático');
    await form.getByLabel('ID del responsable').fill(fixtures.ownId);
    await form.getByLabel('Tipo de resultado').selectOption(kind);
    await form.getByLabel('Valor inicial', { exact: true }).fill('0');
    await form.getByLabel('Meta numérica').fill('16');
    await form
      .getByRole('button', { name: 'Guardar definición', exact: true })
      .click();
    await expect(
      page.getByRole('heading', {
        name: kind === 'manual' ? 'Resultado manual' : 'Resultado automático',
        exact: true,
      }),
    ).toBeVisible();
    if (await page.getByRole('button', { name: 'Cancelar edición' }).count())
      await page.getByRole('button', { name: 'Cancelar edición' }).click();
  }
  await page.getByRole('button', { name: 'Activar', exact: true }).click();
  await page.getByRole('button', { name: 'Confirmar activación' }).click();
  await expect(
    page.getByRole('button', { name: 'Cerrar y conservar evaluación' }),
  ).toBeVisible();
  const editor = await open(390, 'editor');
  await editor.goto(
    web +
      `/admin/business-intelligence?view=goals&goal=${objective.id}&goalKind=objectives`,
  );
  await expect(
    editor.getByRole('button', { name: 'Editar definición', exact: true }),
  ).toHaveCount(0);
  const progress = editor.getByRole('form', {
    name: 'Registrar avance Resultado manual',
  });
  await progress.getByLabel('Valor del avance').fill('4');
  await progress.getByLabel('Fecha efectiva (UTC)').fill('2026-10-30');
  await progress
    .getByLabel('Comentario del avance')
    .fill('Registro sintético verificado');
  await progress
    .getByRole('button', { name: 'Registrar avance', exact: true })
    .click();
  await expect(
    editor.getByText('Cambio confirmado por el servidor.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Actualizar vista' }).click();
  await page
    .getByRole('button', { name: 'Cerrar y conservar evaluación' })
    .click();
  await page.getByRole('button', { name: 'Confirmar cierre' }).click();
  await expect(page.getByText(/Cerrado · versión/)).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Editar definición', exact: true }),
  ).toHaveCount(0);
  await page.screenshot({
    path: '/tmp/bi-unified-desktop.png',
    fullPage: true,
  });
  await editor.goto(web + '/admin/business-intelligence?view=breakdowns');
  await expect(
    editor.getByRole('heading', { name: 'Categorías', exact: true }),
  ).toBeVisible();
  await expect(editor.locator('.recharts-wrapper').first()).toBeVisible();
  expect(
    await editor.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await editor.screenshot({
    path: '/tmp/bi-unified-mobile.png',
    fullPage: true,
  });
  expect(errors).toEqual([]);
  expect(writes.filter((w) => w.path.startsWith('/bi/')).length).toBe(6);
  console.info(
    JSON.stringify({
      event: 'bi.unified_ui_fixture_browser',
      desktop: true,
      mobile: true,
      redirect: true,
      charts: true,
      filters: true,
      csv: true,
      automaticAndManualResults: true,
      manualProgress: true,
      immutableClose: true,
      scope: 'mocked_api_not_system_acceptance',
    }),
  );
} finally {
  await Promise.all(contexts.map((c) => c.close()));
  await browser.close();
}
