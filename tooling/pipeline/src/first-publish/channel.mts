import { readFileSync } from 'node:fs'

/** The release line a branch publishes to, as `.releaserc.json` sets it up. */
export type ReleaseChannel = {
	/** The npm dist-tag, and the channel semantic-release writes into a release's git note. */
	channel: string
	/** The pre-release id in the versions, like `beta` in `1.0.0-beta.3`. */
	prerelease: string
}

/** The part of `.releaserc.json` this reads. Plain string entries are branches that release stable versions. */
export type ReleaseConfig = {
	branches: Array<string | { name: string, prerelease?: string | boolean, channel?: string }>
}

/**
 * Finds the channel a branch releases to, or `undefined` when the branch doesn't release pre-releases.
 *
 * Only pre-release branches count. The first publish puts a package on npm before it has a trusted publisher,
 * and a first stable version should come from the Release workflow, not from a token.
 *
 * @example
 * ```ts
 * channelOf({ branches: ['latest', { name: 'main', prerelease: 'beta', channel: 'beta' }] }, 'main')
 * // { channel: 'beta', prerelease: 'beta' }
 * ```
 */
export function channelOf(config: ReleaseConfig, branch: string): ReleaseChannel | undefined {
	const entry = config.branches.find(candidate => typeof candidate !== 'string' && candidate.name === branch)
	if (typeof entry !== 'object' || !entry.prerelease) return undefined

	// semantic-release reads `prerelease: true` as "use the branch name", and a missing channel as the branch name too.
	const prerelease = entry.prerelease === true ? entry.name : entry.prerelease
	return { channel: entry.channel ?? entry.name, prerelease }
}

/** Reads `.releaserc.json` from the working directory and finds the channel of `branch`, see `channelOf`. */
export function readChannel(branch: string): ReleaseChannel | undefined {
	return channelOf(JSON.parse(readFileSync('.releaserc.json', 'utf8')) as ReleaseConfig, branch)
}
