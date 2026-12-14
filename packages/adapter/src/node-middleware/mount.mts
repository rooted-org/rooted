import type { Connect } from 'vite'

/**
 * Mounts `handle` under the app's base path, the way the built `server.mjs` mounts the middleware: `/gym/api/ping` reaches it as `/api/ping`,
 * and anything outside the base goes straight to `next` (#618).
 *
 * The URL is put back before `next` runs, so Vite sees the request as it came in.
 * A base of `/`, or a relative one, mounts at the root.
 */
export function mountAtBase(base: string, handle: Connect.NextHandleFunction): Connect.NextHandleFunction {
	const prefix = base.endsWith('/') ? base.slice(0, -1) : base
	if (!prefix.startsWith('/')) return handle

	return (request, response, next) => {
		const url = request.url ?? '/'
		const rest = url.slice(prefix.length)
		const inBase = url.startsWith(prefix) && (rest === '' || rest.startsWith('/') || rest.startsWith('?'))
		if (!inBase) return next()

		request.url = rest.startsWith('/') ? rest : `/${rest}`
		handle(request, response, (error?: unknown) => {
			request.url = url
			next(error)
		})
	}
}
