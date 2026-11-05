import type { Measurement } from './unified-schemas';
export const metricNames: Record<string, string> = {
  inventory_total: 'Inventario total',
  inventory_draft: 'Borradores',
  inventory_pending: 'Pendientes',
  inventory_approved: 'Aprobados',
  inventory_published: 'Publicados',
  inventory_rejected: 'Rechazados',
  average_rating: 'Rating promedio',
  low_rating_share: 'Valoraciones bajas (1 o 2)',
  published_share: 'Proporción publicada',
  categorized_share: 'Cobertura de categorías',
  tagged_share: 'Cobertura de etiquetas',
  observed_creations: 'Creaciones observadas',
  views: 'Vistas',
  clicks: 'Clics',
  plays: 'Reproducciones',
  ctr: 'CTR',
};
export const reasons: Record<string, string> = {
  NO_CUT: 'Sin corte disponible',
  TAGS_NOT_OBSERVED: 'Etiquetas no observadas en este corte',
  CREATIONS_NOT_OBSERVED: 'Creaciones aún no observadas',
  OUTSIDE_COVERAGE: 'Período fuera de cobertura',
  ZERO_DENOMINATOR: 'Sin denominador',
  WAREHOUSE_UNAVAILABLE: 'Warehouse no disponible',
  STALE_DATA: 'Datos atrasados',
  OUT_OF_RANGE: 'Fuera del rango numérico',
  FUTURE_PERIOD: 'Período aún no iniciado',
};
export const lifecycleNames = {
  draft: 'Borrador',
  active: 'Activo',
  closed: 'Cerrado',
  archived: 'Archivado',
};
/** Group exact strings without rounding or converting to IEEE doubles. */
export function exact(value: string | null) {
  if (value === null) return 'No disponible';
  const [whole, fraction] = value.split('.');
  return (
    whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.') +
    (fraction ? ',' + fraction : '')
  );
}
export function display(value: Measurement, suffix = '') {
  return value.status === 'available'
    ? exact(value.value) + suffix
    : `No disponible · ${reasons[value.reason]}`;
}
export const suffixFor = (id: string) =>
  id.endsWith('_share') || id === 'ctr'
    ? ' %'
    : id === 'average_rating'
      ? ' / 5'
      : '';
