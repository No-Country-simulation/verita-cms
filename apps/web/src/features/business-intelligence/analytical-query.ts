import { emptyScope, scopeSchema, type Scope } from './unified-schemas';
export const scopeKeys = [
  'categoryId',
  'tagId',
  'testimonialStatus',
  'source',
  'ratingMin',
  'ratingMax',
] as const;
export function parseScope(params: URLSearchParams) {
  const input = {
    ...emptyScope(),
    categoryId: params.getAll('categoryId'),
    tagId: params.getAll('tagId'),
    status: params.getAll('testimonialStatus'),
    source: params.getAll('source'),
    ...(params.has('ratingMin')
      ? { ratingMin: Number(params.get('ratingMin')) }
      : {}),
    ...(params.has('ratingMax')
      ? { ratingMax: Number(params.get('ratingMax')) }
      : {}),
  };
  return scopeSchema.safeParse(input);
}
export function scopeChanges(
  scope: Scope,
): Record<string, string[] | string | null> {
  return {
    categoryId: scope.categoryId,
    tagId: scope.tagId,
    testimonialStatus: scope.status,
    source: scope.source,
    ratingMin: scope.ratingMin === undefined ? null : String(scope.ratingMin),
    ratingMax: scope.ratingMax === undefined ? null : String(scope.ratingMax),
  };
}
