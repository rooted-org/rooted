// @vitest-environment node
import { describe, expect, test } from 'vitest'

import { staticAdapter } from '../src/adapter.mts'
import { findAppShell } from '../src/app-shell.mts'

describe('findAppShell()', () => {
	test('finds the fallback file of the adapter in the config', () => {
		// Arrange
		const plugins = staticAdapter({ name: 'test-adapter' })

		// Act
		const appShell = findAppShell(plugins)

		// Assert
		expect(appShell).toBe('404.html')
	})

	test('follows an adapter that renames its fallback file', () => {
		// Arrange
		const plugins = staticAdapter({ name: 'test-adapter', fallbackFileName: 'error.html' })

		// Act
		const appShell = findAppShell(plugins)

		// Assert
		expect(appShell).toBe('error.html')
	})

	test('finds nothing without an adapter', () => {
		// Act
		const appShell = findAppShell([{ name: 'something-else', api: { routes: [] } }])

		// Assert
		expect(appShell).toBeUndefined()
	})
})
