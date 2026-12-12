import { parentPort, workerData } from 'node:worker_threads'

import { Event as HappyEvent, Window } from 'happy-dom'

import { withDomGlobals } from '@rooted/dom-globals'

import { deferLoadEvents } from './load-events.mts'
import { outputFetch } from './output-fetch.mts'
import { serveOutput } from './output-hooks.mts'
import { installStubs } from './stubs.mts'

/** What the renderer hands a worker: one page to boot and serialize. */
export type RenderJob = {
	/** The page shell to boot the app in. */
	html: string
	/** The page's full URL, so the app boots straight into the route. */
	url: string
	/** The app's base on the page's origin. The build output is served from here. */
	root: string
	/** The build output, where the files under `root` are read from. */
	outputDirectory: string
	/** The bundle the shell's module script points at, as a URL under `root`. */
	bundleUrl: string
	/** Milliseconds without a document change before the page counts as done. */
	quietPeriod: number
	/** The most milliseconds to wait for that. */
	timeout: number
}

/**
 * What a worker hands back. `pendingFetches` are the URLs the page was still waiting for when it was written,
 * so the page is missing whatever they would have brought.
 */
export type RenderResult = { html: string, pendingFetches: string[] } | { error: string }

// Captured at import, before any window is installed on globalThis
const nodeSetTimeout = globalThis.setTimeout.bind(globalThis)

// A worker is a fresh module graph, so the app boots from scratch for every page: no stylesheets,
// component state or stores left over from another route. It also keeps the fake DOM off the build's own globalThis.
const job = workerData as RenderJob
let sent = false

// Left uncaught, an error reaches the renderer as the worker's `error` event, which travels separately from messages
// and can overtake a page that was already sent. So it's reported as a message too, and dropped once the page is out:
// the app's own timers still run while happy-dom closes, and one of them throwing then mustn't cost a rendered page.
process.on('uncaughtException', error => send({ error: String(error) }))

await renderPage(job, send)
	.catch((error: unknown) => send({ error: String(error) }))

// The renderer only takes the first result
function send(result: RenderResult): void {
	if (sent) return
	sent = true
	parentPort?.postMessage(result)
}

async function renderPage({ html, url, root, outputDirectory, bundleUrl, quietPeriod, timeout }: RenderJob, rendered: (result: RenderResult) => void): Promise<void> {
	const happyWindow = new Window({
		url,
		settings: {
			// The bundle is imported by Node below. Nothing in the shell should run on its own.
			disableJavaScriptFileLoading: true,
			disableJavaScriptEvaluation: true,
			disableCSSFileLoading: true,
			// Nothing is fetched, so a stylesheet or script counts as loaded, like it would in the browser the page is for
			handleDisabledFileLoadingAsSuccess: true,
		},
	})
	deferLoadEvents(happyWindow)

	installStubs(happyWindow as unknown as Record<string, unknown>)
	// Files from the build output are answered, everything else waits until the page is written
	const fetcher = outputFetch(happyWindow as unknown as Parameters<typeof outputFetch>[0], root, outputDirectory)
	Object.assign(happyWindow, { fetch: fetcher.fetch })

	// The real shell, so the app mounts where it would in a browser
	happyWindow.document.write(html)

	// From the page's origin rather than as a file, so what the app resolves against `import.meta.url` points at the site
	serveOutput(root, outputDirectory)

	return withDomGlobals(async () => {
		try {
			// The bundle reads DOM globals on import, so they must be in place first.
			await import(bundleUrl)
			await settle(happyWindow.document, fetcher.reading, quietPeriod, timeout)

			// Sent before shutting down, see `send`
			rendered({ html: serialize(happyWindow.document, new URL(root).origin), pendingFetches: fetcher.pending().map(pending => withoutOrigin(pending, root)) })
		}
		finally {
			// Rejects what's still waiting with an AbortError
			fetcher.abort()
			await shutDown(happyWindow)
		}
	}, { window: happyWindow, fetch: true })
}

// Route components load lazily, so the page isn't done when the bundle finishes evaluating,
// and nothing tells us when it is. So this waits until the document goes `quietPeriod` without a change,
// or `timeout` runs out, whichever comes first. Reading a file for a `fetch` counts as a change, it's work the page is waiting on.
async function settle(document: Window['document'], reading: () => boolean, quietPeriod: number, timeout: number): Promise<void> {
	const started = Date.now()
	let lastChange = started
	let previous = ''

	while (Date.now() - started < timeout) {
		await tick(Math.min(10, quietPeriod))
		const current = document.documentElement.outerHTML
		if (current !== previous || reading()) {
			previous = current
			lastChange = Date.now()
		}
		else if (Date.now() - lastChange >= quietPeriod) return
	}
}

// The origin is made up, so a URL on it would point at the visitor's own machine.
// Vite's preload helper writes its links that way, and so does anything else built from `import.meta.url`.
function serialize(document: Window['document'], origin: string): string {
	for (const attribute of ['href', 'src']) {
		for (const element of document.querySelectorAll(`[${attribute}^="${origin}/"]`)) {
			element.setAttribute(attribute, element.getAttribute(attribute)?.slice(origin.length) ?? '')
		}
	}

	const doctype = document.doctype ? `<!DOCTYPE ${document.doctype.name}>\n` : ''
	return doctype + document.documentElement.outerHTML
}

// The made-up origin means nothing to whoever reads the warning, the path does
function withoutOrigin(url: string, root: string): string {
	const { origin } = new URL(root)
	return url.startsWith(`${origin}/`) ? url.slice(origin.length) : url
}

async function shutDown(happyWindow: Window): Promise<void> {
	// pagehide(persisted=false) triggers the framework's AbortController chain,
	// which aborts component signals and clears all setInterval/setTimeout in components
	happyWindow.dispatchEvent(new HappyEvent('pagehide'))
	await tick()

	await happyWindow.happyDOM.abort()
	await happyWindow.happyDOM.close()
}

function tick(milliseconds = 0): Promise<void> {
	return new Promise(resolve => nodeSetTimeout(resolve, milliseconds))
}
