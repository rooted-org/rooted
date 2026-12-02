import type { Plugin } from 'vite'

/** What {@link trackBuildFailure} gives back: hooks to spread into a plugin, and whether the current build failed. */
export type BuildFailureTracker = {
	hooks: Pick<Plugin, 'buildStart' | 'buildEnd' | 'renderError'>
	failed: () => boolean
}

/**
 * Remembers whether the current build failed, for plugins that write files in `closeBundle`.
 *
 * Vite runs `closeBundle` after a failed build too, and rolldown doesn't pass it the error.
 * Writing to an output folder that was never created then throws an `ENOENT`, which is what gets reported instead of the real error.
 *
 * @example
 * ```ts
 * const build = trackBuildFailure()
 * return {
 *   name: 'rooted:example',
 *   ...build.hooks,
 *   async closeBundle() {
 *     if (build.failed()) return
 *     await writeFile(outputPath, content, 'utf8')
 *   },
 * }
 * ```
 */
export function trackBuildFailure(): BuildFailureTracker {
	let failed = false

	return {
		hooks: {
			buildStart() {
				failed = false
			},
			buildEnd(error) {
				if (error) failed = true
			},
			renderError() {
				failed = true
			},
		},
		failed: () => failed,
	}
}
