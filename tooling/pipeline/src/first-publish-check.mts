/**
 * Runs before the First Publish workflow builds anything: works out the channel from the branch,
 * and checks that the packages it's about to publish have versions that fit it.
 *
 * Reads the pnpm filter from `FILTER` and the branch from `GITHUB_REF_NAME`.
 * Writes `channel=<name>` to `GITHUB_OUTPUT` for the publish step's `--tag`.
 */

import { appendFileSync } from 'node:fs'

import { readChannel } from './first-publish/channel.mts'
import { isOnNpm } from './first-publish/npm.mts'
import { checkVersions } from './first-publish/version-check.mts'
import { listPublishablePackages } from './first-publish/workspace.mts'

const { FILTER: filter, GITHUB_REF_NAME: branch, GITHUB_OUTPUT: outputFile } = process.env
if (!filter || !branch || !outputFile) {
	console.error('FILTER, GITHUB_REF_NAME and GITHUB_OUTPUT all need to be set.')
	process.exit(1)
}

const channel = readChannel(branch)
if (!channel) {
	// Workflow commands are read from stdout only.
	console.log(`::error title=First publish::${branch} doesn't release pre-releases. Run it from a branch that does, see .releaserc.json.`)
	console.error('The tags it pushes mark the packages as released. On any other branch they\'d point at commits that a squash merge throws away.')
	process.exit(1)
}

const packages = listPublishablePackages(filter)
if (packages.length === 0) {
	console.log(`::error title=First publish::"${filter}" doesn't select any publishable package.`)
	console.error('Pass a package name like @rooted/util, or a pnpm filter like ./packages/** for every package not on npm yet.')
	process.exit(1)
}

// pnpm skips a version that's already on npm, so only what it's going to publish has to fit the channel.
const unpublished = packages.filter(({ name, version }) => !isOnNpm(name, version))
if (unpublished.length === 0) {
	console.log(`::error title=First publish::Everything "${filter}" selects is on npm already.`)
	console.error('From here the Release workflow publishes it. If it has no trusted publisher yet, add one, see docs/maintainers/adding-packages.md.')
	process.exit(1)
}

const problems = checkVersions(unpublished, channel)
if (problems.length > 0) {
	console.log(`::error title=First publish::Some versions don't fit the ${channel.channel} channel, see the log.`)
	console.error(problems.join('\n'))
	process.exit(1)
}

console.log(`Publishing to ${channel.channel}: ${unpublished.map(({ name }) => name).join(', ')}`)
appendFileSync(outputFile, `channel=${channel.channel}\n`)
