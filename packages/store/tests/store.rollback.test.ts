import { describe, expect, test, vi } from 'vitest'

import { createStore } from '../src/store.create.mts'

describe('a setter that throws', () => {
	test('rethrows the error', () => {
		// Arrange
		const store = createStore({ count: 0 })
		const failure = new Error('boom')

		// Act
		const update = () => store.update((state) => {
			state.count = 5
			throw failure
		})

		// Assert
		expect(update).toThrow(failure)
	})

	test('leaves the state as it was before the call', () => {
		// Arrange
		const store = createStore({ count: 0, tags: ['a'] })

		// Act
		try {
			store.update((state) => {
				state.count = 5
				state.tags.push('b')
				throw new Error('boom')
			})
		}
		catch {
			// Expected, the setter throws on purpose
		}

		// Assert
		expect(store.value).toEqual({ count: 0, tags: ['a'] })
	})

	test('rolls back changes the next setter would otherwise see', () => {
		// Arrange
		const store = createStore({ count: 0 })
		try {
			store.update((state) => {
				state.count = 5
				throw new Error('boom')
			})
		}
		catch {
			// Expected, the setter throws on purpose
		}
		let seen: number | undefined

		// Act
		store.update((state) => {
			seen = state.count
		})

		// Assert
		expect(seen).toBe(0)
	})

	test('fires no events', () => {
		// Arrange
		const store = createStore({ count: 0 })
		const onUpdate = vi.fn()
		const onChange = vi.fn()
		store.on('update', onUpdate)
		store.on('change', onChange)

		// Act
		try {
			store.update((state) => {
				state.count = 5
				throw new Error('boom')
			})
		}
		catch {
			// Expected, the setter throws on purpose
		}

		// Assert
		expect(onUpdate).not.toHaveBeenCalled()
		expect(onChange).not.toHaveBeenCalled()
	})

	test('does not make a later update that changes nothing fire change', () => {
		// Arrange
		const store = createStore({ count: 0 })
		try {
			store.update((state) => {
				state.count = 5
				throw new Error('boom')
			})
		}
		catch {
			// Expected, the setter throws on purpose
		}
		const onChange = vi.fn()
		store.on('change', onChange)

		// Act
		store.update(() => {})

		// Assert
		expect(onChange).not.toHaveBeenCalled()
	})

	test('leaves a rolled back Map writable for the next setter', () => {
		// Arrange
		const store = createStore(new Map([['a', 1]]))
		void store.value
		try {
			store.update((state) => {
				state.set('b', 2)
				throw new Error('boom')
			})
		}
		catch {
			// Expected, the setter throws on purpose
		}

		// Act
		store.update((state) => {
			state.set('c', 3)
		})

		// Assert
		expect([...store.value.keys()]).toEqual(['a', 'c'])
	})
})
