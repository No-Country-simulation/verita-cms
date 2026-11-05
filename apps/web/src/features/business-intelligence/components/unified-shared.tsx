'use client';
import type { ReactNode } from 'react';
import type { Provenance } from '../unified-schemas';
import { timestamp } from '../format';
export function DataTable({
  caption,
  headers,
  children,
}: {
  caption: string;
  headers: string[];
  children: ReactNode;
}) {
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className="mt-4 min-w-0 max-w-full overflow-x-auto overscroll-x-contain [contain:inline-size]"
    >
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {headers.map((h) => (
              <th
                scope="col"
                className="whitespace-nowrap border-b p-3"
                key={h}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
export function ProvenanceNote({ value }: { value: Provenance }) {
  return (
    <section
      aria-label="Procedencia y vigencia"
      className="my-5 space-y-2 border p-4 text-sm"
    >
      <p>
        Corte de cierre: {timestamp(value.closingCut?.snapshotAt ?? null)}.
        Publicación: {timestamp(value.closingCut?.publishedAt ?? null)}.
      </p>
      {value.closingCutStale && (
        <p className="font-semibold">
          Datos atrasados respecto al cierre seleccionado.
        </p>
      )}
      <p>
        Última reconciliación de interacciones:{' '}
        {timestamp(value.engagementReconciliation?.publishedAt ?? null)}.
        Consulta: {timestamp(value.observedAt)}.
      </p>
      <p>
        Etiquetas:{' '}
        {value.tagsAtClosingCut === 'observed'
          ? 'observadas en el corte'
          : 'histórico incompleto; no se observaron etiquetas en el corte'}
        . Creaciones observadas desde:{' '}
        {timestamp(value.creationHistoryStartedAt)}.
      </p>
      <p>
        Inventario y proporciones describen el corte; no son tasas de
        transición. Fuente afecta sólo engagement. Con filtros por atributos,
        los eventos se clasifican según el corte de cierre, sin atribuir
        propiedades históricas no registradas.
      </p>
    </section>
  );
}
