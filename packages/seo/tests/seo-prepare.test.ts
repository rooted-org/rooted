// @vitest-environment node
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, test } from 'vitest'

import { seoPlugin } from '../plugins/seo.mts'

import type { SeoApi } from '../plugins/seo-api.mts'
import type { Plugin, ResolvedConfig } from 'vite'

let root: string

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'rooted-seo-prepare-'))
})

afterEach(async () => {
	await rm(root, { recursive: true, force: true })
})

function api(): SeoApi {
	const plugin = seoPlugin('https://example.com/', {}, undefined) as Omit<Plugin, 'configResolved'> & {
		api: SeoApi
		configResolved: (config: ResolvedConfig) => void
	}
	plugin.configResolved({ root, base: '/', build: { outDir: path.join(root, 'dist') } } as unknown as ResolvedConfig)
	return plugin.api
}

describe('prepare()', () => {
	test('runs preload tasks before resolve tasks, whatever order they were registered in', async () => {
		// Arrange: how routeSeoPlugin before localizationSeo registers them
		const seo = api()
		const ran: string[] = []
		seo.addPrepareTask(() => {
			ran.push('resolve routes')
			return Promise.resolve()
		}, { phase: 'resolve' })
		seo.addPrepareTask(() => {
			ran.push('load dictionaries')
			return Promise.resolve()
		})

		// Act
		await seo.prepare()

		// Assert
		expect(ran).toEqual(['load dictionaries', 'resolve routes'])
	})

	test('keeps registration order within a phase', async () => {
		// Arrange
		const seo = api()
		const ran: string[] = []
		seo.addPrepareTask(() => {
			ran.push('first')
			return Promise.resolve()
		}, { phase: 'preload' })
		seo.addPrepareTask(() => {
			ran.push('second')
			return Promise.resolve()
		}, { phase: 'preload' })

		// Act
		await seo.prepare()

		// Assert
		expect(ran).toEqual(['first', 'second'])
	})

	test('runs every task once, however often it is awaited', async () => {
		// Arrange
		const seo = api()
		let runs = 0
		seo.addPrepareTask(() => {
			runs++
			return Promise.resolve()
		})

		// Act
		await Promise.all([seo.prepare(), seo.prepare()])

		// Assert
		expect(runs).toBe(1)
	})
})
