// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, test } from 'vitest'

import { fitPrecache, precacheFileSizeLimit, tooLargeWarning } from '../plugins/pwa-precache.mts'
import { precacheGlobIgnores, precacheGlobPatterns } from '../plugins/pwa-preset.mts'

let outputDirectory: string | undefined

afterEach(async () => {
	if (outputDirectory) await rm(outputDirectory, { recursive: true, force: true })
	outputDirectory = undefined
})

// A build output with these files, each the given number of bytes
async function buildOutput(files: Record<string, number>) {
	outputDirectory = await mkdtemp(path.join(tmpdir(), 'rooted-precache-fit-'))
	for (const [file, size] of Object.entries(files)) {
		await mkdir(path.dirname(path.join(outputDirectory, file)), { recursive: true })
		await writeFile(path.join(outputDirectory, file), Buffer.alloc(size))
	}
	return outputDirectory
}

function workboxFor(globDirectory: string, include: string[] = []) {
	return {
		globDirectory,
		globPatterns: [...precacheGlobPatterns, ...include],
		globIgnores: [...precacheGlobIgnores],
	}
}

describe('fitPrecache()', () => {
	test('drops a default pattern that matches nothing, so workbox has nothing to warn about', async () => {
		// Arrange -- #619: an app without fonts got "please remove or fix" about rooted's own font pattern
		const workbox = workboxFor(await buildOutput({ 'index.html': 1, 'icon.svg': 1 }))

		// Act
		await fitPrecache(workbox, precacheGlobPatterns)

		// Assert
		expect(workbox.globPatterns).toEqual([
			'**/*.{js,css,html,wasm,webmanifest}',
			'**/*.{json,svg,png,jpg,jpeg,gif,webp,avif,ico}',
		])
	})

	test('keeps a pattern the app added, even when it matches nothing', async () => {
		// Arrange
		const workbox = workboxFor(await buildOutput({ 'index.html': 1 }), ['**/*.mp3'])

		// Act
		await fitPrecache(workbox, precacheGlobPatterns)

		// Assert -- a typo in the app's own include is worth workbox's warning
		expect(workbox.globPatterns).toContain('**/*.mp3')
	})

	test('leaves files over the size limit out instead of failing the build', async () => {
		// Arrange -- #615: vite-plugin-pwa throws over a file workbox won't precache
		const workbox = workboxFor(await buildOutput({
			'index.html': 1,
			'photos/big.png': precacheFileSizeLimit + 1,
			'photos/small.png': precacheFileSizeLimit,
		}))

		// Act
		const { tooLarge } = await fitPrecache(workbox, precacheGlobPatterns)

		// Assert
		expect(tooLarge).toEqual(['photos/big.png'])
		expect(workbox.globIgnores).toEqual([...precacheGlobIgnores, 'photos/big.png'])
	})

	test('says nothing about a large file the app already excludes', async () => {
		// Arrange
		const workbox = workboxFor(await buildOutput({ 'index.html': 1, 'big.png': precacheFileSizeLimit + 1 }))
		workbox.globIgnores.push('big.png')

		// Act
		const { tooLarge } = await fitPrecache(workbox, precacheGlobPatterns)

		// Assert
		expect(tooLarge).toEqual([])
	})
})

describe('tooLargeWarning()', () => {
	test('names each file and the way out', () => {
		// Act
		const warning = tooLargeWarning(['photos/big.png'])

		// Assert
		expect(warning).toContain('  - photos/big.png')
		expect(warning).toContain('precache.exclude')
	})

	test('is empty when every file fits', () => {
		// Act
		const warning = tooLargeWarning([])

		// Assert
		expect(warning).toBeUndefined()
	})
})
