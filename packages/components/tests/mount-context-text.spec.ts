/**
 * Spec: text in the mount context's remove and replace
 *
 * `append` and `prepend` take strings, so `remove` and `replace` have to deal with a host that holds text too.
 */
import { beforeEach, describe, expect, test } from 'vitest'

import { create } from '../src/component-factory.mts'
import { component, type ComponentContext } from '../src/component.mts'

let nameCount = 0

/** Mounts a fresh component and hands back its host plus the context its `onMount` got. */
function mount() {
	let context!: ComponentContext
	const host = create(component({
		name: `mount-context-text-${nameCount++}`,
		onMount(mountContext) {
			context = mountContext
		},
	}))
	document.body.append(host)
	return { host, context }
}

beforeEach(() => {
	document.body.replaceChildren()
})

describe('remove with a string', () => {
	test('removes the text node with that content and returns it', () => {
		// Arrange
		const { host, context } = mount()
		const appended = context.append('hi')

		// Act
		const removed = context.remove('hi')

		// Assert
		expect(removed).toBe(appended)
		expect(host.childNodes).toHaveLength(0)
	})

	test('removes only the first matching text node', () => {
		// Arrange
		const { host, context } = mount()
		context.append('same', context.element('span', {}), 'same')

		// Act
		context.remove('same')

		// Assert
		expect([...host.childNodes].map(node => node.nodeName)).toEqual(['SPAN', '#text'])
	})

	test('removes one text node per string when the same text is given twice', () => {
		// Arrange
		const { host, context } = mount()
		context.append('same', 'same', 'other')

		// Act
		context.remove('same', 'same')

		// Assert
		expect(host.textContent).toBe('other')
	})

	test('leaves an element with the same text content alone', () => {
		// Arrange
		const { host, context } = mount()
		const span = context.append(context.element('span', { textContent: 'hi' }))

		// Act
		const removeText = () => context.remove('hi')

		// Assert
		expect(removeText).toThrow(expect.objectContaining({ name: 'NotFoundError' }))
		expect(host.firstChild).toBe(span)
	})
})

describe('replace without arguments', () => {
	test('clears a host that only holds text', () => {
		// Arrange
		const { host, context } = mount()
		context.append('Loading...')

		// Act
		context.replace()

		// Assert
		expect(host.childNodes).toHaveLength(0)
	})
})
