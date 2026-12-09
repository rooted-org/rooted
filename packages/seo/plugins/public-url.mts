/**
 * Turns a path to a file in `public/` into the URL it's served at, the way `og:image` needs it.
 *
 * A path is relative to the app, not the host: a leading `/` means "from the app base", so `/og/site.png` and `og/site.png` are the same file.
 * That matches where Vite serves `public/og/site.png`, but it also means you can't point at a host-root path outside the base this way.
 * Use a full URL for that. Absolute URLs (and protocol-relative `//` ones) come back unchanged.
 *
 * Without a deployment URL there's no origin to resolve against, so you get the path with the base in front.
 * That's still not absolute, which is what `og:image` wants, so set `webManifest.url` if you care about link previews.
 *
 * @param url - What the user configured, e.g. `defaultOgImage` or a route's `seo.image`.
 * @param deploymentUrl - Where the app is deployed, base path included (`webManifest.url`).
 * @param base - Vite's resolved `base`, ending in `/`.
 *
 * @example
 * ```ts
 * resolvePublicUrl('/og/site.png', 'https://username.github.io/my-app/', '/my-app/')
 * // 'https://username.github.io/my-app/og/site.png'
 * resolvePublicUrl('/og/site.png', undefined, '/my-app/')
 * // '/my-app/og/site.png'
 * ```
 */
export function resolvePublicUrl(url: string, deploymentUrl: string | undefined, base: string): string {
	if (url.startsWith('//') || URL.canParse(url)) return url

	const relative = url.replace(/^\/+/, '')
	return deploymentUrl
		? new URL(relative, deploymentUrl).href
		: base + relative
}
