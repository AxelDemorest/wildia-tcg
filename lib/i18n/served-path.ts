/**
 * Pathname the app will actually serve for a request that went through next-intl.
 *
 * next-intl decodes the pathname with `decodeURI` and rebuilds it with `new URL(...)`,
 * which drops tabs and newlines and resolves dot segments, then rewrites to the result.
 * `/fr/legal/.%09./boosters` therefore looks like a legal page as typed but serves
 * `/fr/boosters`. Gates must judge this path, never the raw one.
 */
export function servedPathname(
  rewriteHeader: string | null,
  requestUrl: string,
  rawPathname: string,
): string {
  return rewriteHeader ? new URL(rewriteHeader, requestUrl).pathname : rawPathname;
}
