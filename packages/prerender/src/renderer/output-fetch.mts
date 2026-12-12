import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'

const contentTypes: Record<string, string> = {
	'.json': 'application/json',
	'.webmanifest': 'application/manifest+json',
	'.txt': 'text/plain; charset=utf-8',
	'.md': 'text/markdown; charset=utf-8',
	'.html': 'text/html; charset=utf-8',
	'.xml': 'application/xml',
	'.csv': 'text/csv; charset=utf-8',
	'.svg': 'image/svg+xml',
	'.js': 'text/javascript',
	'.mjs': 'text/javascript',
	'.css': 'text/css',
	'.wasm': 'application/wasm',
}

/** What {@link outputFetch} needs from the page's window. */
type FetchWindow = {
	location: { href: string }
	Response: typeof Response
}

/** The fake `fetch` for one page, and the requests it couldn't answer that are still waiting. */
export type OutputFetch = {
	fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>
	/** URLs of the requests that are still waiting, in the order they were made. */
	pending: () => string[]
	/** Whether a file is being read for a request right now. The page isn't done while one is. */
	reading: () => boolean
	/** Rejects everything still waiting with an `AbortError`. */
	abort: () => void
}

/**
 * A `fetch` that answers from the build output, for the page being pre-rendered.
 *
 * A `GET` for a file under `root` (the app's base, on the page's made-up origin) is read from `outputDirectory`,
 * so a route that loads its own `public/data.json` renders with the data in it.
 * Anything else, another origin, another method or a file that isn't there, stays pending until {@link OutputFetch.abort}.
 * There's no network during the build, and an answer that depends on when the build ran shouldn't end up in a static page.
 */
export function outputFetch(window: FetchWindow, root: string, outputDirectory: string): OutputFetch {
	const { origin, pathname: rootPath } = new URL(root)
	const waiting = new Map<symbol, { url: string, cancel: () => void }>()
	let reads = 0

	function wait(url: string): Promise<Response> {
		const key = Symbol(url)
		return new Promise((_resolve, reject) => {
			waiting.set(key, {
				url,
				cancel: () => reject(new DOMException('The operation was aborted', 'AbortError')),
			})
		})
	}

	async function fromOutput(url: URL): Promise<Response | undefined> {
		if (url.origin !== origin || !url.pathname.startsWith(rootPath)) return undefined

		const relative = decodeURIComponent(url.pathname.slice(rootPath.length))
		const filePath = path.resolve(outputDirectory, relative)
		// `..` segments are resolved away by URL already, this is for an encoded one
		if (!filePath.startsWith(path.resolve(outputDirectory) + path.sep)) return undefined

		const file = await stat(filePath).catch(() => undefined)
		if (!file?.isFile()) return undefined

		const body = await readFile(filePath)
		const contentType = contentTypes[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream'
		return new window.Response(body, { status: 200, headers: { 'content-type': contentType } })
	}

	return {
		async fetch(input, init) {
			const request = typeof input === 'object' && 'url' in input ? input : undefined
			const url = new URL(request?.url ?? String(input), window.location.href)
			const method = (init?.method ?? request?.method ?? 'GET').toUpperCase()

			reads++
			try {
				const response = method === 'GET' ? await fromOutput(url) : undefined
				if (response) return response
			}
			finally {
				reads--
			}
			return wait(url.href)
		},
		pending: () => [...waiting.values()].map(({ url }) => url),
		reading: () => reads > 0,
		abort() {
			for (const { cancel } of waiting.values()) cancel()
			waiting.clear()
		},
	}
}
