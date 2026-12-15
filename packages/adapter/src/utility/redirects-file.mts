import { isWildcardSegment } from './route-pattern.mts'

/**
 * Builds a `_redirects` file for the hosts that read Netlify's format:
 * Netlify itself, Cloudflare Pages and GitLab Pages.
 *
 * It writes one `200` rule per dynamic route pattern and nothing else. There is deliberately no catch-all:
 * all three hosts serve a top-level `404.html` with a real `404` for anything that doesn't resolve,
 * and a `/*  /404.html  200` line would override that with a soft 404 on every typo and every scanner probe.
 *
 * `:param` becomes a placeholder, which all three match against a single non-empty path segment, the same as `createRouteMatcher`.
 * A `*wildcard` becomes a `*` splat and ends the rule, since that's the only place the format allows one.
 * The splat also matches the bare prefix (`/tags/`), which `createRouteMatcher` doesn't: the host is a little looser than dev there.
 * The names are rewritten to letters because that's all the format allows, and they're never read back:
 * the destination is a fixed file.
 *
 * Pass the Vite `base` and both sides of every rule get it in front, so `/mood/` gives `/mood/recipe/:pa  /mood/404.html  200`.
 * GitLab needs that for a project site (`namespace.gitlab.io/project/`), since it matches rules against the full path.
 * A relative base (`./`) or a full URL can't be put in a rule, so those are written as if the app sits at the root.
 *
 * The rules are written without a trailing slash, so `/recipe/42` and `/recipe/42/` both match.
 * That means these hosts serve the page at both addresses rather than redirecting to the canonical one,
 * which `vite dev` and the generated node servers do. Dev is stricter than the host here, not looser.
 *
 * @example
 * ```ts
 * buildRedirectsFile(['/recipe/:id/', '/user/:name/posts/', '/tags/*rest/'], '404.html')
 * // /recipe/:pa  /404.html  200
 * // /user/:pa/posts  /404.html  200
 * // /tags/*  /404.html  200
 *
 * buildRedirectsFile(['/recipe/:id/'], '404.html', config.base) // with base '/mood/'
 * // /mood/recipe/:pa  /mood/404.html  200
 * ```
 */
export function buildRedirectsFile(dynamicPatterns: string[], fallbackFileName: string, base = '/'): string {
	const prefix = base.startsWith('/') ? base.replace(/\/$/, '') : ''
	return dynamicPatterns
		.map(pattern => `${prefix}${toPlaceholders(pattern)}  ${prefix}/${fallbackFileName}  200`)
		.join('\n')
		.concat(dynamicPatterns.length === 0 ? '' : '\n')
}

/** `/recipe/:id/` becomes `/recipe/:pa`, because the format only allows letters, and `/tags/*rest/` becomes `/tags/*`. */
function toPlaceholders(pattern: string): string {
	let index = 0
	const segments = pattern.split('/')
	const wildcardIndex = segments.findIndex(segment => isWildcardSegment(segment))
	const placeholders = (wildcardIndex === -1 ? segments : segments.slice(0, wildcardIndex + 1))
		.map(segment => {
			if (isWildcardSegment(segment)) return '*'
			return segment.startsWith(':') ? `:p${letters(index++)}` : segment
		})
		.join('/')
	return placeholders.endsWith('/') ? placeholders.slice(0, -1) : placeholders
}

/** 0 -> a, 25 -> z, 26 -> aa. Only ever a handful in practice. */
function letters(index: number): string {
	let value = ''
	let remaining = index
	do {
		value = String.fromCharCode(97 + (remaining % 26)) + value
		remaining = Math.floor(remaining / 26) - 1
	} while (remaining >= 0)
	return value
}
