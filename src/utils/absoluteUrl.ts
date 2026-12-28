/**
 * An absolute URL for a path (open graph and canonical URLs): the app URL
 * with the path on it. A full URL, or a path when `NEXT_PUBLIC_APP_URL` is not
 * set, is returned as it is.
 */
export function absoluteUrlFromEnv(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl
  const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '')
  if (!base) return pathOrUrl
  return `${base}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`
}
