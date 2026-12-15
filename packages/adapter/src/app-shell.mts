import type { Plugin } from 'vite'

/**
 * What an adapter's build plugin carries on its `api`, so other plugins can find the plain app shell it writes.
 *
 * @internal Set by `staticAdapter` and `routedAdapter`, read through {@link findAppShell}.
 */
export type AppShellApi = {
	/**
	 * The file in the build output that holds the unrendered `index.html`, like `404.html`.
	 * Once the home page is pre-rendered, `index.html` is a page of its own, so anything that needs the empty shell has to ask for this one.
	 */
	appShellFileName: string
}

/**
 * The adapter's plain app shell, or `undefined` when there's no adapter in the config.
 *
 * The PWA preset in `@rooted/application` uses it as the service worker's navigation fallback.
 * Without it, the worker would answer every navigation with the pre-rendered home page,
 * and you'd see the home page until the app booted.
 *
 * @example
 * ```ts
 * configResolved(config) {
 * 	const shell = findAppShell(config.plugins) // '404.html'
 * }
 * ```
 *
 * @internal Used by the PWA preset in `@rooted/application`.
 */
export function findAppShell(plugins: readonly Plugin[]): string | undefined {
	for (const plugin of plugins) {
		const api = (plugin as { api?: Partial<AppShellApi> }).api
		if (typeof api?.appShellFileName === 'string') return api.appShellFileName
	}
	return undefined
}
