// @vitest-environment node
import path from 'node:path'

import { describe, expect, test } from 'vitest'

import { buildServerFileCheck } from '../src/utility/server-preamble/server-files.mts'

// The emitted snippet, evaluated the way server.mjs runs it, with `path` in scope
const isServerFile = new Function('path', `${buildServerFileCheck()}\nreturn isServerFile`)(path) as (pathBelowBase: string) => boolean

describe('isServerFile', () => {
	test.each([
		'/server.mjs',
		'/routes.json',
		'/middleware',
		'/middleware/',
		'/middleware/01-api.mjs',
		'/%73erver.mjs',
		'/./server.mjs',
		'//server.mjs',
		'/assets/../server.mjs',
		'/assets/%2e%2e/server.mjs',
		'/middleware%2f01-api.mjs',
		'/assets\\..\\server.mjs',
		'/server.mjs?download=1',
		'/%E0%A4%A',
	])('keeps %s from the static handler', (pathBelowBase) => {
		// Act
		const result = isServerFile(pathBelowBase)

		// Assert
		expect(result).toBe(true)
	})

	test.each([
		'/',
		'/index.html',
		'/assets/app.js',
		'/server.mjs.map',
		'/middleware-guide/',
		'/docs/middleware/',
		'/about/routes.json',
	])('serves %s as usual', (pathBelowBase) => {
		// Act
		const result = isServerFile(pathBelowBase)

		// Assert
		expect(result).toBe(false)
	})
})
