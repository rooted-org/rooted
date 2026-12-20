/**
 * Runs after the First Publish workflow published: tags what it put on npm as released, so the Release workflow builds on it.
 * See `planReleaseTags` for which packages get a tag. The workflow pushes the tags and notes.
 *
 * Reads the pnpm filter from `FILTER` and the branch from `GITHUB_REF_NAME`,
 * and what was published from `pnpm-publish-summary.json` in the working directory.
 */

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

import { readChannel } from './first-publish/channel.mts'
import { isOnNpm } from './first-publish/npm.mts'
import { planReleaseTags } from './first-publish/release-tags.mts'
import { listPublishablePackages } from './first-publish/workspace.mts'

type PublishSummary = { publishedPackages: Array<{ name: string, version: string }> }

const { FILTER: filter, GITHUB_REF_NAME: branch } = process.env
if (!filter || !branch) {
	console.error('FILTER and GITHUB_REF_NAME both need to be set.')
	process.exit(1)
}

// first-publish-check already stopped the run on a branch without a channel.
const channel = readChannel(branch)
if (!channel) {
	console.error(`${branch} doesn't release pre-releases.`)
	process.exit(1)
}

function readPublishedThisRun(): Set<string> {
	const summaryFile = 'pnpm-publish-summary.json'
	if (!existsSync(summaryFile)) return new Set()

	const { publishedPackages } = JSON.parse(readFileSync(summaryFile, 'utf8')) as PublishSummary
	return new Set(publishedPackages.map(({ name, version }) => `${name}@${version}`))
}

function git(...arguments_: string[]): string {
	return execFileSync('git', arguments_, { encoding: 'utf8' }).trim()
}

const tags = planReleaseTags(listPublishablePackages(filter), channel, {
	publishedThisRun: readPublishedThisRun(),
	hasTag: tag => git('tag', '--list', tag) === tag,
	isOnNpm,
})

for (const { tag, notesRef, note } of tags) {
	git('tag', tag)
	git('notes', '--ref', notesRef, 'add', '--message', note, tag)
	console.log(`Tagged ${tag}`)
}

if (tags.length === 0) console.log('Nothing new to tag.')
