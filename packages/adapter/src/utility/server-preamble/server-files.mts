/**
 * The `isServerFile` check a generated `server.mjs` hands its static handler.
 *
 * The server's own files (`server.mjs`, `routes.json`, `middleware/`) sit in the same folder as the site,
 * so without this the static handler serves them, middleware source included.
 * Generated on its own so a test can evaluate it against the paths people try.
 *
 * The emitted code expects `path` (`node:path`) to be in scope, and declares `isServerFile(pathBelowBase)`.
 */
export function buildServerFileCheck(): string {
	return `\
// The server's own files sit next to the site in this folder, so the static handler mustn't serve them:
// the middleware source can hold API logic or upstream URLs. Checked on the decoded, normalized path below the base.
const serverFiles = new Set(['/server.mjs', '/routes.json'])
const isServerFile = (pathBelowBase) => {
  let decoded
  try { decoded = decodeURIComponent(pathBelowBase.split('?')[0]) }
  catch { return true }
  const normalized = path.posix.normalize('/' + decoded.replaceAll('\\\\', '/'))
  return serverFiles.has(normalized) || normalized === '/middleware' || normalized.startsWith('/middleware/')
}
`
}
