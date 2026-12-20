import { fitsChannel } from './version-check.mts'

import type { ReleaseChannel } from './channel.mts'
import type { WorkspacePackage } from './workspace.mts'

/** What `planReleaseTags` needs to know about the outside world. */
export type TagContext = {
	/** `name@version` of every package this run published, from `pnpm publish --report-summary`. */
	publishedThisRun: ReadonlySet<string>
	hasTag: (tag: string) => boolean
	isOnNpm: (name: string, version: string) => boolean
}

/** A tag to create, with the note semantic-release reads the channel from. */
export type ReleaseTag = {
	tag: string
	notesRef: string
	note: string
}

/**
 * Works out which tags mark the packages a first publish put on npm as released,
 * the same way semantic-release marks its own: a `name@version` tag on the commit, plus a git note with the channel.
 *
 * Without them, multi-semantic-release sees a package with no releasable commits of its own as never released,
 * and won't release the packages that depend on it.
 *
 * A package gets a tag when its version fits the channel, has no tag yet, and is on npm, either because this run published it or an earlier run did.
 * The last case picks up a run that published but failed before it pushed its tags.
 * The channel check keeps a filter like `./packages/**` from tagging the old `1.0.0-alpha.0` versions every manifest still says.
 */
export function planReleaseTags(packages: WorkspacePackage[], channel: ReleaseChannel, context: TagContext): ReleaseTag[] {
	const tags: ReleaseTag[] = []

	for (const { name, version } of packages) {
		if (!fitsChannel(version, channel)) continue
		const tag = `${name}@${version}`
		if (context.hasTag(tag)) continue
		// The registry can still answer 404 right after a publish, so what pnpm reported counts without asking.
		if (!context.publishedThisRun.has(tag) && !context.isOnNpm(name, version)) continue

		tags.push({
			tag,
			notesRef: `semantic-release-${tag}`,
			note: JSON.stringify({ channels: [channel.channel] }),
		})
	}

	return tags
}
