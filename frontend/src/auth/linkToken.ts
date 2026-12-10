// The token of a link, read from the URL fragment (`#token=...`) without side effects, so
// a useState initialiser can call it twice under React strict mode.
export function readToken(): string | undefined {
  const token = new URLSearchParams(window.location.hash.slice(1)).get('token')
  return token ? token : undefined
}
