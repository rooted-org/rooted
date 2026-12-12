/**
 * The route table a generated `server.mjs` matches against: `isRoute`,
 * and the `canonicalRedirect` that sends `/recipe/42` to `/recipe/42/`.
 *
 * This is the emitted twin of `createRouteMatcher` (and its `matchPatternSegments`) and `redirectToCanonical`,
 * which is why it's generated on its own rather than inline: a test evaluates this snippet and runs the same cases through both,
 * so the built server and `vite dev` can't quietly start disagreeing about what a route is.
 *
 * The emitted code expects `base`, `staticRoutes` and `dynamicRoutes` to already be in scope, and declares `prefix`,
 * `isRoute` and `canonicalRedirect`.
 */
export function buildRouteTable(): string {
	return `\
const prefix = base.replace(/\\/$/, '')

// One canonical URL per route: /recipe/42 redirects to /recipe/42/. Only paths
// that really are routes redirect, so files, and anything the app does not know
// about, are left alone.
const slashed = (value) => value.endsWith('/') ? value : value + '/'
// Requests arrive percent-encoded, the route table is written as typed: compare decoded segments.
// Per segment, so an encoded slash can't pass for a real one, and joined on a character no path has.
const decodeSegments = (pathname) => {
  try { return pathname.split('/').map(segment => decodeURIComponent(segment)) }
  catch { return undefined }
}
const segmentsKey = (segments) => segments.join('\\u0000')
const knownStatic = new Set(['/', ...staticRoutes.map(slashed)].map(path => segmentsKey(path.split('/'))))
const knownDynamic = dynamicRoutes.map(route => slashed(route).split('/'))
// A :param takes one non-empty segment, a *wildcard one or more.
const segmentMatches = (segment, part) =>
  part !== undefined && (segment.startsWith(':') ? part !== '' : segment === part)
const matchesPattern = (pattern, parts) => {
  const wildcardIndex = pattern.findIndex(segment => segment.startsWith('*'))
  if (wildcardIndex === -1)
    return pattern.length === parts.length && pattern.every((segment, index) => segmentMatches(segment, parts[index]))
  const tail = pattern.slice(wildcardIndex + 1)
  const tailStart = parts.length - tail.length
  if (tailStart <= wildcardIndex) return false
  return pattern.slice(0, wildcardIndex).every((segment, index) => segmentMatches(segment, parts[index]))
    && tail.every((segment, index) => segmentMatches(segment, parts[tailStart + index]))
    && parts.slice(wildcardIndex, tailStart).every(part => part !== '')
}
const isRoute = (pathname) => {
  const parts = decodeSegments(pathname)
  if (!parts) return false
  if (knownStatic.has(segmentsKey(parts))) return true
  return knownDynamic.some(pattern => matchesPattern(pattern, parts))
}

const canonicalRedirect = (rawUrl) => {
  const [pathname, search] = rawUrl.split('?')
  if (pathname.endsWith('/') || (pathname.split('/').pop() ?? '').includes('.')) return undefined
  const inBase = prefix === '' ? pathname
    : pathname.startsWith(prefix + '/') ? pathname.slice(prefix.length)
    : undefined
  if (inBase === undefined || !isRoute(inBase + '/')) return undefined
  return pathname + '/' + (search ? '?' + search : '')
}
`
}
