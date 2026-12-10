import { describe, expect, test, vi } from 'vitest'

import { createStore } from '../src/store.create.mts'

describe('change detection for values JSON writes as something else', () => {
	test('a different RegExp fires change', () => {
		// Arrange
		const store = createStore({ filter: /books/ })
		const handler = vi.fn()
		store.on('change', handler)

		// Act
		store.update(() => ({ filter: /films/ }))

		// Assert
		expect(handler).toHaveBeenCalledOnce()
	})

	test('a RegExp with other flags fires change', () => {
		// Arrange
		const store = createStore({ filter: /books/ })
		const handler = vi.fn()
		store.on('change', handler)

		// Act
		store.update(() => ({ filter: /books/i }))

		// Assert
		expect(handler).toHaveBeenCalledOnce()
	})

	test('an equal RegExp in a new instance is no change', () => {
		// Arrange
		const store = createStore({ filter: /books/ })
		const handler = vi.fn()
		store.on('change', handler)

		// Act
		store.update(() => ({ filter: /books/ }))

		// Assert
		expect(handler).not.toHaveBeenCalled()
	})

	test.each([
		[Infinity, -Infinity],
		[Number.NaN, Infinity],
		[Number.NaN, null],
	])('going from %s to %s fires change', (from, to) => {
		// Arrange
		const store = createStore<{ ratio: number | null }>({ ratio: from })
		const handler = vi.fn()
		store.on('change', handler)

		// Act
		store.update(() => ({ ratio: to }))

		// Assert
		expect(handler).toHaveBeenCalledOnce()
	})

	test('NaN again is no change', () => {
		// Arrange
		const store = createStore(Number.NaN)
		const handler = vi.fn()
		store.on('change', handler)

		// Act
		store.update(() => Number.NaN)

		// Assert
		expect(handler).not.toHaveBeenCalled()
	})
})

type TreeNode = { name: string, parent?: TreeNode, children: TreeNode[] }

function tree(): TreeNode {
	const root: TreeNode = { name: 'root', children: [] }
	root.children.push({ name: 'leaf', parent: root, children: [] })
	return root
}

describe('cyclic state', () => {
	test('a store can be created with it', () => {
		// Act
		const store = createStore(tree())

		// Assert
		expect(store.value.children[0].parent).toBe(store.value)
	})

	test('a change inside the cycle fires change', () => {
		// Arrange
		const store = createStore(tree())
		const handler = vi.fn()
		store.on('change', handler)

		// Act
		store.update(state => {
			state.children[0].name = 'branch'
		})

		// Assert
		expect(handler).toHaveBeenCalledOnce()
	})

	test('pointing the cycle at another ancestor fires change', () => {
		// Arrange
		const store = createStore(tree())
		const handler = vi.fn()
		store.on('change', handler)

		// Act
		store.update(state => {
			const leaf = state.children[0]
			leaf.parent = leaf
		})

		// Assert
		expect(handler).toHaveBeenCalledOnce()
	})

	test('an update that changes nothing is no change', () => {
		// Arrange
		const store = createStore(tree())
		const handler = vi.fn()
		store.on('change', handler)

		// Act
		store.update(() => undefined)

		// Assert
		expect(handler).not.toHaveBeenCalled()
	})
})
