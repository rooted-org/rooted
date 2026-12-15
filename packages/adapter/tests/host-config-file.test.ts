// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, test } from 'vitest'

import { writeHostConfigFile } from '../src/utility/host-config-file.mts'

let directory: string
let filePath: string

beforeEach(async () => {
	directory = await mkdtemp(path.join(tmpdir(), 'rooted-host-config-'))
	filePath = path.join(directory, 'host.json')
})

afterEach(async () => {
	await rm(directory, { recursive: true, force: true })
})

describe('writeHostConfigFile()', () => {
	test('starts from an empty object when there is no file yet', async () => {
		// Act
		await writeHostConfigFile(filePath, existing => ({ ...existing, rewrites: [] }))

		// Assert
		expect(JSON.parse(await readFile(filePath, 'utf8'))).toEqual({ rewrites: [] })
	})

	test('keeps the keys the update leaves alone', async () => {
		// Arrange
		await writeFile(filePath, JSON.stringify({ headers: [{ source: '/(.*)' }], rewrites: ['old'] }), 'utf8')

		// Act
		await writeHostConfigFile(filePath, existing => ({ ...existing, rewrites: ['new'] }))

		// Assert
		expect(JSON.parse(await readFile(filePath, 'utf8'))).toEqual({ headers: [{ source: '/(.*)' }], rewrites: ['new'] })
	})

	test('refuses a file that is not valid JSON, naming it', async () => {
		// Arrange
		await writeFile(filePath, '{ "rewrites": [', 'utf8')

		// Act
		const update = writeHostConfigFile(filePath, existing => existing)

		// Assert
		await expect(update).rejects.toThrow(`${filePath} isn't valid JSON`)
	})

	test('refuses a file that holds something other than an object', async () => {
		// Arrange
		await writeFile(filePath, '[]', 'utf8')

		// Act
		const update = writeHostConfigFile(filePath, existing => existing)

		// Assert
		await expect(update).rejects.toThrow('has to hold a JSON object')
	})

	test('leaves a file it refused untouched', async () => {
		// Arrange
		await writeFile(filePath, '[]', 'utf8')

		// Act
		await writeHostConfigFile(filePath, existing => existing).catch(() => {})

		// Assert
		expect(await readFile(filePath, 'utf8')).toBe('[]')
	})
})
