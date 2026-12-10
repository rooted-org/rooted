import { describe, expect, test, vi } from 'vitest'

import { hashState } from '../src/hash.mts'
import { createStore } from '../src/store.create.mts'

describe('createStore — Map and Set in state', () => {
	test('setting an entry on a Map at the root fires change', () => {
		// Arrange
		const store = createStore(new Map([[1, 'one']]))
		const changed = vi.fn()
		store.on('change', changed)

		// Act
		store.update(map => {
			map.set(2, 'two')
		})

		// Assert
		expect(changed).toHaveBeenCalledTimes(1)
	})

	test('returning a new Map with other entries fires change', () => {
		// Arrange
		const store = createStore(new Map([[1, 'one']]))
		const changed = vi.fn()
		store.on('change', changed)

		// Act
		store.update(map => new Map([...map, [2, 'two']]))

		// Assert
		expect(changed).toHaveBeenCalledTimes(1)
	})

	test('returning a new Map with the same entries does not fire change', () => {
		// Arrange
		const store = createStore(new Map([[1, 'one']]))
		const changed = vi.fn()
		store.on('change', changed)

		// Act
		store.update(() => new Map([[1, 'one']]))

		// Assert
		expect(changed).not.toHaveBeenCalled()
	})

	test('mutating an object stored as a Map value fires change', () => {
		// Arrange
		const store = createStore(new Map([[1, { title: 'Dune' }]]))
		const changed = vi.fn()
		store.on('change', changed)

		// Act
		store.update(map => {
			map.get(1)!.title = 'Piranesi'
		})

		// Assert
		expect(changed).toHaveBeenCalledTimes(1)
	})

	test('adding to a Set nested in object state fires change', () => {
		// Arrange
		const store = createStore({ tags: new Set(['sf']) })
		const changed = vi.fn()
		store.on('change', changed)

		// Act
		store.update(state => {
			state.tags.add('classics')
		})

		// Assert
		expect(changed).toHaveBeenCalledTimes(1)
	})

	test('deleting from a Set at the root fires change', () => {
		// Arrange
		const store = createStore(new Set(['sf', 'classics']))
		const changed = vi.fn()
		store.on('change', changed)

		// Act
		store.update(set => {
			set.delete('sf')
		})

		// Assert
		expect(changed).toHaveBeenCalledTimes(1)
	})
})

describe('hashState — Map and Set', () => {
	test('an empty Map, an empty Set and an empty object all hash differently', () => {
		// Act
		const hashes = new Set([hashState(new Map()), hashState(new Set()), hashState({})])

		// Assert
		expect(hashes.size).toBe(3)
	})

	test('a Map and a Set holding the same pairs hash differently', () => {
		// Act
		const map = hashState(new Map([[1, 'one']]))
		const set = hashState(new Set([[1, 'one']]))

		// Assert
		expect(map).not.toBe(set)
	})
})
