import type { ReleaseChannel } from './channel.mts'
import type { WorkspacePackage } from './workspace.mts'

/**
 * Whether a version is a pre-release on the channel, like `1.0.0-beta.0` on `beta`.
 *
 * semantic-release only builds on a tag whose version carries the branch's pre-release id.
 * Publish `1.0.0-alpha.0` from `main` and its tag gets ignored, so the next release starts the package over at `1.0.0-beta.1`,
 * and still won't release its dependents until then.
 */
export function fitsChannel(version: string, { prerelease }: ReleaseChannel): boolean {
	return new RegExp(`^\\d+\\.\\d+\\.\\d+-${prerelease}\\.\\d+$`).test(version)
}

/**
 * Checks every package's version with `fitsChannel`, before the publish, which is cheaper than unpublishing.
 * Returns one message per package that doesn't fit, empty when they all do.
 */
export function checkVersions(packages: WorkspacePackage[], channel: ReleaseChannel): string[] {
	return packages
		.filter(({ version }) => !fitsChannel(version, channel))
		.map(({ name, version }) => `${name} is at ${version}, but ${channel.channel} needs a version like 1.0.0-${channel.prerelease}.0.`)
}
