// @vitest-environment node
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, test } from 'vitest'

import { firebaseHostingAdapter } from '../src/adapter.mts'

import type { FirebaseHostingAdapterOptions } from '../src/adapter.mts'
import type { Plugin, ResolvedConfig } from 'vite'

const shell = '<!doctype html><html><head></head><body><div id="app"></div></body></html>'

let root: string
let outputDirectory: string

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'rooted-firebase-'))
	outputDirectory = path.join(root, 'dist')
	await mkdir(outputDirectory, { recursive: true })
	await writeFile(path.join(outputDirectory, 'index.html'), shell, 'utf8')
})

afterEach(async () => {
	await rm(root, { recursive: true, force: true })
})

describe('firebaseHostingAdapter()', () => {
	test('points dynamic routes at a 200 shell, not 404.html', async () => {
		// Act
		await build({ routes: ['/decks/:deck/', '/decks/:deck/study/'] })

		// Assert -- Firebase answers 404 for anything served from 404.html, rewrite or not
		const firebaseConfig = JSON.parse(await readFile(path.join(root, 'firebase.json'), 'utf8'))
		expect(firebaseConfig.hosting.rewrites).toEqual([
			{ source: '/decks/*/', destination: '/200.html' },
			{ source: '/decks/*/study/', destination: '/200.html' },
		])
	})

	test('writes the 200 shell as a copy of the plain shell', async () => {
		// Act
		await build({ routes: ['/decks/:deck/'] })

		// Assert
		expect(await readFile(path.join(outputDirectory, '200.html'), 'utf8')).toBe(shell)
		expect(await readFile(path.join(outputDirectory, '404.html'), 'utf8')).toBe(shell)
	})

	test('keeps the settings it does not own', async () => {
		// Arrange -- what `firebase init` and a hand-written headers rule leave behind
		await writeFile(path.join(root, 'firebase.json'), JSON.stringify({
			firestore: { rules: 'firestore.rules' },
			hosting: { site: 'cram-demo', headers: [{ source: '**', headers: [] }], rewrites: [{ source: '/old/', destination: '/x.html' }] },
		}), 'utf8')

		// Act
		await build({ routes: ['/decks/:deck/'] })

		// Assert
		const firebaseConfig = JSON.parse(await readFile(path.join(root, 'firebase.json'), 'utf8'))
		expect(firebaseConfig).toEqual({
			firestore: { rules: 'firestore.rules' },
			hosting: {
				site: 'cram-demo',
				headers: [{ source: '**', headers: [] }],
				ignore: ['firebase.json', '**/.*'],
				public: 'dist',
				trailingSlash: true,
				rewrites: [{ source: '/decks/*/', destination: '/200.html' }],
			},
		})
	})

	test('keeps an ignore list you wrote yourself', async () => {
		// Arrange
		await writeFile(path.join(root, 'firebase.json'), JSON.stringify({ hosting: { ignore: ['**/*.map'] } }), 'utf8')

		// Act
		await build({ routes: ['/decks/:deck/'] })

		// Assert
		const firebaseConfig = JSON.parse(await readFile(path.join(root, 'firebase.json'), 'utf8'))
		expect(firebaseConfig.hosting.ignore).toEqual(['**/*.map'])
	})

	test('fails on a multi-site hosting array instead of guessing the site', async () => {
		// Arrange
		await writeFile(path.join(root, 'firebase.json'), JSON.stringify({ hosting: [{ site: 'a' }, { site: 'b' }] }), 'utf8')

		// Act
		const building = build({ routes: ['/decks/:deck/'] })

		// Assert
		await expect(building).rejects.toThrow('hosting array')
	})
})

/** Runs the adapter's build step against the temp project, the way `vite build` ends. */
async function build(options: FirebaseHostingAdapterOptions): Promise<void> {
	const plugins = firebaseHostingAdapter(options)
	const config = {
		root,
		base: '/',
		build: { outDir: outputDirectory },
		plugins: [] as Plugin[],
		logger: { warn: () => {}, info: () => {} },
	} as unknown as ResolvedConfig
	const buildPlugin = plugins.find(plugin => plugin.apply === 'build')
	await callHook(buildPlugin?.configResolved, config)
	await callHook(buildPlugin?.closeBundle)
}

async function callHook(hook: unknown, ...hookArguments: unknown[]): Promise<void> {
	const handler = typeof hook === 'function' ? hook : (hook as { handler?: unknown } | undefined)?.handler
	if (typeof handler === 'function') await handler.call({}, ...hookArguments)
}
