import { afterEach, describe, expect, test, vi } from 'vitest'

import { forAny } from '../src/href.mts'
import { route } from '../src/route.mts'
import { token } from '../src/route.tokens.mts'

const PersonRoute = route`/people/${token('name', String)}/`({ resolve: () => undefined })

afterEach(() => {
	vi.restoreAllMocks()
})

describe('href.for() with an empty string token', () => {
	test('warns in dev, naming the token and the path it built', () => {
		// Arrange
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

		// Act
		forAny(PersonRoute, { name: '' })

		// Assert
		expect(warn).toHaveBeenCalledOnce()
		expect(warn.mock.calls[0][0]).toContain('"name"')
		expect(warn.mock.calls[0][0]).toContain('"/people//"')
	})

	test('still returns the path, so a render doesn\'t break', () => {
		// Arrange
		vi.spyOn(console, 'warn').mockImplementation(() => {})

		// Act
		const result = forAny(PersonRoute, { name: '' })

		// Assert
		expect(result.pathOnly).toBe('/people//')
	})

	test('doesn\'t warn for a filled in token', () => {
		// Arrange
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

		// Act
		forAny(PersonRoute, { name: 'ada' })

		// Assert
		expect(warn).not.toHaveBeenCalled()
	})
})
