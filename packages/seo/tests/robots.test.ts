// @vitest-environment node
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, test } from 'vitest'

import { robotsPlugin } from '../plugins/robots.mts'

import type { Plugin, ResolvedConfig } from 'vite'

type BuildHooks = {
	configResolved: (config: ResolvedConfig) => void
	buildStart: () => void
	buildEnd: (error?: Error) => void
	closeBundle: () => Promise<void>
}

const deploymentUrl = 'https://example.com/'

let root: string

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'rooted-seo-failed-build-'))
})

afterEach(async () => {
	await rm(root, { recursive: true, force: true })
})

/** Resolves the plugin against a config whose output folder doesn't exist, the way a failed build leaves it. */
function resolveWithoutOutput(plugin: Plugin) {
	const hooks = plugin as Plugin & BuildHooks
	hooks.configResolved({
		root,
		base: '/',
		build: { outDir: path.join(root, 'dist') },
		plugins: [plugin],
	} as unknown as ResolvedConfig)
	return hooks
}

describe('robotsPlugin()', () => {
	test('writes nothing after a failed build, so the real error is the one that shows', async () => {
		// Arrange
		const hooks = resolveWithoutOutput(robotsPlugin(deploymentUrl, undefined))
		hooks.buildStart()
		hooks.buildEnd(new Error('the real build error'))

		// Act
		await hooks.closeBundle()

		// Assert
		expect(await readdir(root)).toEqual([])
	})

	test('writes robots.txt after a build that succeeded', async () => {
		// Arrange
		const hooks = resolveWithoutOutput(robotsPlugin(deploymentUrl, undefined))
		await mkdir(path.join(root, 'dist'))
		hooks.buildStart()
		hooks.buildEnd()

		// Act
		await hooks.closeBundle()

		// Assert
		expect(await readdir(path.join(root, 'dist'))).toEqual(['robots.txt'])
	})
})
