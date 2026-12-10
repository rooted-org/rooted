import { describe, expect, test, vi } from 'vitest'

import { createStore } from '../src/store.create.mts'

// Values whose change detection works today without a branch of its own in hashState, kept here so a rewrite of the replacer doesn't lose them.
describe('change detection for values JSON writes in its own way', () => {
	test('a Date inside an array', () => {
		// Arrange
		const store = createStore([new Date('2026-01-01T00:00:00.000Z')])
		const handler = vi.fn()
		store.on('change', handler)

		// Act
		store.update(() => [new Date('2026-01-02T00:00:00.000Z')])

		// Assert
		expect(handler).toHaveBeenCalledOnce()
	})

	test('a URL, which goes by its toJSON', () => {
		// Arrange
		const store = createStore({ link: new URL('https://example.com/a/') })
		const handler = vi.fn()
		store.on('change', handler)

		// Act
		store.update(() => ({ link: new URL('https://example.com/b/') }))

		// Assert
		expect(handler).toHaveBeenCalledOnce()
	})

	test('an Error with a different message', () => {
		// Arrange
		const store = createStore({ failure: new Error('offline') })
		const handler = vi.fn()
		store.on('change', handler)

		// Act
		store.update(() => ({ failure: new Error('timeout') }))

		// Assert
		expect(handler).toHaveBeenCalledOnce()
	})

	test('a bigint', () => {
		// Arrange
		const store = createStore({ total: 1n })
		const handler = vi.fn()
		store.on('change', handler)

		// Act
		store.update(() => ({ total: 2n }))

		// Assert
		expect(handler).toHaveBeenCalledOnce()
	})

	test('an equal URL in a new instance is no change', () => {
		// Arrange
		const store = createStore({ link: new URL('https://example.com/a/') })
		const handler = vi.fn()
		store.on('change', handler)

		// Act
		store.update(() => ({ link: new URL('https://example.com/a/') }))

		// Assert
		expect(handler).not.toHaveBeenCalled()
	})
})
