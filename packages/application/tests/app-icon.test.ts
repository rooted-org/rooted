// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, test } from 'vitest'

import { hasAppIcon } from '../plugins/app-icon.mts'

let root: string

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'rooted-app-icon-'))
	await mkdir(path.join(root, 'public'))
})

afterEach(async () => {
	await rm(root, { recursive: true, force: true })
})

function writePublicFile(name: string) {
	return writeFile(path.join(root, 'public', name), '', 'utf8')
}

describe('hasAppIcon()', () => {
	test('is false with nothing to generate from and no icon in public/', () => {
		// Act
		const result = hasAppIcon(root, { icon: undefined, skipPwaGenerator: false })

		// Assert
		expect(result).toBe(false)
	})

	test('is true when public/icon.svg is there to generate from', async () => {
		// Arrange
		await writePublicFile('icon.svg')

		// Act
		const result = hasAppIcon(root, { icon: undefined, skipPwaGenerator: false })

		// Assert
		expect(result).toBe(true)
	})

	test('is true when the icon the manifest names is there', async () => {
		// Arrange
		await mkdir(path.join(root, 'assets'))
		await writeFile(path.join(root, 'assets', 'logo.svg'), '', 'utf8')

		// Act
		const result = hasAppIcon(root, { icon: 'assets/logo.svg', skipPwaGenerator: false })

		// Assert
		expect(result).toBe(true)
	})

	test('is false under --no-pwa, which generates nothing', async () => {
		// Arrange
		await writePublicFile('icon.svg')

		// Act
		const result = hasAppIcon(root, { icon: undefined, skipPwaGenerator: true })

		// Assert
		expect(result).toBe(false)
	})

	test('is true under --no-pwa when public/ already holds the icon', async () => {
		// Arrange
		await writePublicFile('pwa-512x512.png')

		// Act
		const result = hasAppIcon(root, { icon: undefined, skipPwaGenerator: true })

		// Assert
		expect(result).toBe(true)
	})

	test('is false when the icon the manifest names is missing', () => {
		// Act
		const result = hasAppIcon(root, { icon: 'assets/logo.svg', skipPwaGenerator: false })

		// Assert
		expect(result).toBe(false)
	})
})
