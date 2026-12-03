/** What the router falls back to when a route or the router options don't say. */
export type SeoDefaults = {
	/** The title from `index.html`, for a route without `seo.title`. */
	title: string
	/** The description from `index.html`, for a route without `seo.description`. */
	description: string
	/** `webManifest.url`, for the canonical and `og:url`. */
	deploymentUrl: string | undefined
	/** `seo.titleSuffix`, appended to a route's `seo.title`. */
	titleSuffix: string | undefined
	/** `seo.defaultOgImage`, for a route without `seo.image`. */
	defaultOgImage: string | undefined
}

/**
 * The SEO settings the build already knows: the title and description from the app's `index.html`,
 * and the deployment URL, title suffix and default `og:image` from `rootedManifest`.
 * Reading them here means the runtime matches the pre-rendered pages without you configuring the router as well.
 *
 * `rootedManifest` puts these in `import.meta.env` at build time. Without it the title and description are empty,
 * so a route without a title gets an empty one, and the rest are `undefined`.
 */
export function readSeoDefaults(): SeoDefaults {
	return {
		title: readString(import.meta.env?.ROOTED_DEFAULT_TITLE) ?? '',
		description: readString(import.meta.env?.ROOTED_DEFAULT_DESCRIPTION) ?? '',
		deploymentUrl: readDeploymentUrl(),
		titleSuffix: readString(import.meta.env?.ROOTED_TITLE_SUFFIX) || undefined,
		defaultOgImage: readString(import.meta.env?.ROOTED_DEFAULT_OG_IMAGE) || undefined,
	}
}

/**
 * `webManifest.url` from `rootedManifest`, or `undefined` when it isn't set or under `vite dev`.
 * The router builds its canonical URLs on this, and `@rooted/localization` its hreflang links.
 * Only use it when you're building absolute URLs to the site yourself.
 *
 * @example
 * ```ts
 * const shareUrl = new URL('recipes/pancakes/', readDeploymentUrl() ?? location.origin).href
 * ```
 */
export function readDeploymentUrl(): string | undefined {
	return readString(import.meta.env?.ROOTED_DEPLOYMENT_URL) || undefined
}

function readString(value: unknown): string | undefined {
	return typeof value === 'string' ? value : undefined
}
