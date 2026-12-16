/**
 * The `isServerFile` check a generated `server.mjs` hands its static handler.
 *
 * The server's own files (`server.mjs`, `routes.json`, `middleware/`) sit in the same folder as the site,
 * so without this the static handler serves them, middleware source included.
 * Generated on its own so a test can evaluate it against the paths people try.
 *
 * It errs on refusing: a site file at the top level with `~` and a digit in its name (`draft~2.html`) gets a 404 as well,
 * because that's what an 8.3 short name looks like.
 *
 * The emitted code expects `path` (`node:path`) to be in scope, and declares `isServerFile(pathBelowBase)`.
 */
export function buildServerFileCheck(): string {
	return `\
// The server's own files sit next to the site in this folder, so the static handler mustn't serve them:
// the middleware source can hold API logic or upstream URLs. Checked on the decoded, normalized path below the base.
// The comparison is done the way Windows and macOS name files, because the static handler asks the real file system:
// case doesn't count, Windows drops trailing dots and spaces and reads 'name:stream' as the file 'name',
// and an 8.3 short name ('ROUTES~1.JSO', 'MIDDLE~1') at the top level can point at any of them, so those are refused too.
// Case is folded through upper case first: a file system folds the long s and the dotless i to 's' and 'i',
// which toLowerCase() leaves alone, so '/%C5%BFerver.mjs' (a long s) would otherwise slip past.
const serverFiles = new Set(['/server.mjs', '/routes.json'])
const isServerFile = (pathBelowBase) => {
  let decoded
  try { decoded = decodeURIComponent(pathBelowBase.split('?')[0]) }
  catch { return true }
  const segments = path.posix.normalize('/' + decoded.replaceAll('\\\\', '/'))
    .split('/')
    .map(segment => segment.toUpperCase().toLowerCase().replace(/:.*$/, '').replace(/[. ]+$/, ''))
    .filter(Boolean)
  if (segments.length === 0) return false
  const normalized = '/' + segments.join('/')
  return serverFiles.has(normalized) || segments[0] === 'middleware' || /~\\d/.test(segments[0])
}
`
}
