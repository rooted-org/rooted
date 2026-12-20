// @vitest-environment node
import { describe, expect, test } from 'vitest'

import { channelOf, type ReleaseConfig } from '../src/first-publish/channel.mts'
import { planReleaseTags, type TagContext } from '../src/first-publish/release-tags.mts'
import { checkVersions } from '../src/first-publish/version-check.mts'

import type { WorkspacePackage } from '../src/first-publish/workspace.mts'

const config: ReleaseConfig = {
	branches: [
		'latest',
		{ name: 'main', prerelease: 'beta', channel: 'beta' },
		{ name: 'v2', prerelease: 'alpha', channel: 'alpha' },
		{ name: 'next', prerelease: true },
	],
}

const beta = { channel: 'beta', prerelease: 'beta' }

function workspacePackage(name: string, version: string): WorkspacePackage {
	return { name, version, path: `/repo/packages/${name}` }
}

function context(overrides: Partial<TagContext> = {}): TagContext {
	return {
		publishedThisRun: new Set(),
		hasTag: () => false,
		isOnNpm: () => false,
		...overrides,
	}
}

describe('channelOf', () => {
	test('reads the channel and pre-release id of a branch', () => {
		// Act
		const result = channelOf(config, 'v2')

		// Assert
		expect(result).toEqual({ channel: 'alpha', prerelease: 'alpha' })
	})

	test('uses the branch name when prerelease is true and the channel is missing', () => {
		// Act
		const result = channelOf(config, 'next')

		// Assert
		expect(result).toEqual({ channel: 'next', prerelease: 'next' })
	})

	test('has no channel for a branch that releases stable versions', () => {
		// Act
		const result = channelOf(config, 'latest')

		// Assert
		expect(result).toBeUndefined()
	})

	test('has no channel for a branch that does not release', () => {
		// Act
		const result = channelOf(config, 'claude/some-feature')

		// Assert
		expect(result).toBeUndefined()
	})
})

describe('checkVersions', () => {
	test('passes versions with the channel pre-release id', () => {
		// Act
		const result = checkVersions([workspacePackage('@rooted/new', '1.0.0-beta.0')], beta)

		// Assert
		expect(result).toEqual([])
	})

	test('fails a version from another channel', () => {
		// Act
		const result = checkVersions([workspacePackage('@rooted/new', '1.0.0-alpha.0')], beta)

		// Assert
		expect(result).toEqual(['@rooted/new is at 1.0.0-alpha.0, but beta needs a version like 1.0.0-beta.0.'])
	})

	test('fails a stable version', () => {
		// Act
		const result = checkVersions([workspacePackage('@rooted/new', '1.0.0')], beta)

		// Assert
		expect(result).toHaveLength(1)
	})

	test('does not take an id that only starts with the channel', () => {
		// Act
		const result = checkVersions([workspacePackage('@rooted/new', '1.0.0-betamax.0')], beta)

		// Assert
		expect(result).toHaveLength(1)
	})
})

describe('planReleaseTags', () => {
	test('tags what this run published, with the channel in the note', () => {
		// Arrange
		const packages = [workspacePackage('@rooted/new', '1.0.0-beta.0')]
		const published = context({ publishedThisRun: new Set(['@rooted/new@1.0.0-beta.0']) })

		// Act
		const result = planReleaseTags(packages, beta, published)

		// Assert
		expect(result).toEqual([{
			tag: '@rooted/new@1.0.0-beta.0',
			notesRef: 'semantic-release-@rooted/new@1.0.0-beta.0',
			note: '{"channels":["beta"]}',
		}])
	})

	test('tags what an earlier run published but did not tag', () => {
		// Arrange
		const packages = [workspacePackage('@rooted/new', '1.0.0-beta.0')]
		const onNpm = context({ isOnNpm: () => true })

		// Act
		const result = planReleaseTags(packages, beta, onNpm)

		// Assert
		expect(result.map(({ tag }) => tag)).toEqual(['@rooted/new@1.0.0-beta.0'])
	})

	test('skips a version that already has a tag', () => {
		// Arrange
		const packages = [workspacePackage('@rooted/util', '1.0.0-beta.0')]
		const tagged = context({ hasTag: () => true, isOnNpm: () => true })

		// Act
		const result = planReleaseTags(packages, beta, tagged)

		// Assert
		expect(result).toEqual([])
	})

	test('skips a version from another channel, even when it is on npm', () => {
		// Arrange
		const packages = [workspacePackage('@rooted/util', '1.0.0-alpha.0')]
		const onNpm = context({ isOnNpm: () => true })

		// Act
		const result = planReleaseTags(packages, beta, onNpm)

		// Assert
		expect(result).toEqual([])
	})

	test('skips a package that is not on npm', () => {
		// Act
		const result = planReleaseTags([workspacePackage('@rooted/new', '1.0.0-beta.0')], beta, context())

		// Assert
		expect(result).toEqual([])
	})
})
