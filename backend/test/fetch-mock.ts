/** L279 — adresse demandée à un `fetch` simulé, quelle que soit sa forme. */
export function urlDe(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input;
  return input instanceof URL ? input.href : input.url;
}
