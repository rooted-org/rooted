/**
 * Reads the git log since the last tag and prints the semver bump level:
 * "major" | "minor" | "patch" | "none"
 *
 * Exit code 0 in all cases; the calling workflow reads stdout.
 */

import { execSync } from 'node:child_process'

import { changeLevel } from './commits/change-level.mts'
import { readCommits } from './commits/git-log.mts'

function rangeSinceLastTag(): string {
	try {
		const lastTag = execSync('git describe --tags --abbrev=0', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
		return `${lastTag}..HEAD`
	}
	catch {
		// No tags yet, treat all commits as candidates.
		return 'HEAD'
	}
}

function bumpLevel(messages: string[]): 'major' | 'minor' | 'patch' | 'none' {
	const levels = messages.map(changeLevel)

	if (levels.some(level => level.breaking)) return 'major'
	if (levels.some(level => level.type === 'feat')) return 'minor'
	if (levels.some(level => level.type === 'fix')) return 'patch'
	return 'none'
}

const commits = readCommits(rangeSinceLastTag())
const level = bumpLevel(commits.map(commit => commit.message))
process.stdout.write(level + '\n')
