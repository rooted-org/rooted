/**
 * Spec: the DOM methods on the mount context
 *
 * The components guide lists them as the whole DOM API, so these pin what each one does to the host and what it hands back.
 */
import { beforeEach, describe, expect, test } from 'vitest'

import { create } from '../src/component-factory.mts'
import { component, type ComponentContext } from '../src/component.mts'

let nameCount = 0

/** Mounts a fresh component and hands back its host plus the context its `onMount` got. */
function mount() {
	let context!: ComponentContext
	const host = create(component({
		name: `mount-context-${nameCount++}`,
		onMount(mountContext) {
			context = mountContext
		},
	}))
	document.body.append(host)
	return { host, context }
}

function settle() {
	return new Promise(resolve => setTimeout(resolve))
}

beforeEach(() => {
	document.body.replaceChildren()
})

describe('the mount context', () => {
	test('append turns a string into a text node and returns it', () => {
		// Arrange
		const { host, context } = mount()

		// Act
		const node = context.append('hello')

		// Assert
		expect(node).toBeInstanceOf(Text)
		expect(host.lastChild).toBe(node)
	})

	test('append with several nodes returns them all, in order', () => {
		// Arrange
		const { host, context } = mount()
		const first = context.element('span', {})

		// Act
		const nodes = context.append(first, 'second')

		// Assert
		expect(nodes).toHaveLength(2)
		expect([...host.childNodes]).toEqual(nodes)
	})

	test('prepend puts nodes before what is already there', () => {
		// Arrange
		const { host, context } = mount()
		context.append('last')

		// Act
		context.prepend('first')

		// Assert
		expect(host.textContent).toBe('firstlast')
	})

	test('insertBefore without a reference node appends', () => {
		// Arrange
		const { host, context } = mount()
		context.append('first')
		const node = context.element('span', { textContent: 'second' })

		// Act
		context.insertBefore(node, undefined)

		// Assert
		expect(host.lastChild).toBe(node)
	})

	test('swap returns the child it replaced', () => {
		// Arrange
		const { host, context } = mount()
		const old = context.append(context.element('span', { textContent: 'old' }))

		// Act
		const replaced = context.swap(context.element('span', { textContent: 'new' }), old)

		// Assert
		expect(replaced).toBe(old)
		expect(host.textContent).toBe('new')
	})

	test('replace swaps out every child', () => {
		// Arrange
		const { host, context } = mount()
		context.append(context.element('span', {}), context.element('span', {}))

		// Act
		context.replace('only')

		// Assert
		expect(host.childNodes).toHaveLength(1)
		expect(host.textContent).toBe('only')
	})

	test('remove takes a node out of the host', () => {
		// Arrange
		const { host, context } = mount()
		const node = context.append(context.element('span', {}))

		// Act
		context.remove(node)

		// Assert
		expect(host.contains(node)).toBe(false)
	})

	test('the signal aborts once the host is removed', async () => {
		// Arrange
		const { host, context } = mount()

		// Act
		host.remove()
		await settle()

		// Assert
		expect(context.signal.aborted).toBe(true)
	})

	test('the signal survives moving the host somewhere else', async () => {
		// Arrange
		const { host, context } = mount()
		const elsewhere = document.createElement('section')
		document.body.append(elsewhere)

		// Act
		elsewhere.append(host)
		await settle()

		// Assert
		expect(context.signal.aborted).toBe(false)
	})
})
