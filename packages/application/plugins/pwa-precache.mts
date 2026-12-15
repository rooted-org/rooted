import { stat } from 'node:fs/promises'
import path from 'node:path'

import { glob } from 'tinyglobby'

/** Workbox's own default for `maximumFileSizeToCacheInBytes`, 2 MiB. */
export const precacheFileSizeLimit = 2 * 1024 * 1024

/** The workbox options {@link fitPrecache} reads and rewrites. */
export type PrecacheGlobs = {
	globDirectory?: string
	globPatterns?: string[]
	globIgnores?: string[]
	maximumFileSizeToCacheInBytes?: number
}

/** What {@link fitPrecache} changed, so the caller can say so. */
export type PrecacheFit = {
	/** Files over the size limit, relative to the build output. They're left out of the precache. */
	tooLarge: string[]
}

/**
 * Fits rooted's precache globs to what the build actually wrote, right before workbox reads them.
 *
 * - A default pattern that matches nothing is dropped, so workbox doesn't warn "please remove or fix" about a pattern the app never wrote (#619).
 *   The app's own `precache.include` patterns are kept, a typo in one of those is worth the warning.
 * - Files over workbox's size limit go on the ignore list. vite-plugin-pwa would fail the build over them otherwise (#615).
 *
 * Changes `workbox` in place.
 */
export async function fitPrecache(workbox: PrecacheGlobs, defaultPatterns: readonly string[]): Promise<PrecacheFit> {
	const cwd = workbox.globDirectory
	if (!cwd) return { tooLarge: [] }

	const ignore = workbox.globIgnores ?? []
	const patterns = workbox.globPatterns ?? []
	const matches = await Promise.all(patterns.map(pattern => glob(pattern, { cwd, ignore, onlyFiles: true })))

	workbox.globPatterns = patterns.filter((pattern, index) => !defaultPatterns.includes(pattern) || matches[index]!.length > 0)

	const limit = workbox.maximumFileSizeToCacheInBytes ?? precacheFileSizeLimit
	const files = [...new Set(matches.flat())]
	const sizes = await Promise.all(files.map(async file => (await stat(path.join(cwd, file))).size))
	const tooLarge = files.filter((_file, index) => sizes[index]! > limit).toSorted()

	workbox.globIgnores = [...ignore, ...tooLarge.map(file => toIgnorePattern(file))]
	return { tooLarge }
}

/**
 * A `globIgnores` entry that matches `file` itself, even with glob characters in the name (`photos/big [1].jpg`).
 *
 * Workbox reads the list with node-glob, which takes a backslash as an escape, so most characters get one.
 * Braces don't work that way: node-glob expands an escaped `{a,b}` anyway when it builds its ignore matcher,
 * so `{` and `}` become `?`.
 * That could also ignore a file whose name differs only in those places, which is a lot less likely than the build failing over the file it was meant to skip.
 */
function toIgnorePattern(file: string): string {
	return file
		.replace(/[*?[\]()!@+\\]/g, '\\$&')
		.replace(/[{}]/g, '?')
}

/** The build warning for files {@link fitPrecache} left out because of their size. Empty when there are none. */
export function tooLargeWarning(tooLarge: string[]): string | undefined {
	if (tooLarge.length === 0) return undefined
	return [
		'[rooted] These files are over the 2 MiB precache limit, so the service worker doesn\'t precache them:',
		...tooLarge.map(file => `  - ${file}`),
		'They\'re still served, they just aren\'t there offline until something fetches them.',
		'Add them to `precache.exclude` to silence this, or cache them on first use with a `runtimeCaching` rule.',
	].join('\n')
}
