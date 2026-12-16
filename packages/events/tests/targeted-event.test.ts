import { describe, expect, test } from 'vitest'

import { targetEvent } from '../src/targeted-event.mts'

function dispatchTo(element: Element, event: Event): Event {
	element.addEventListener(event.type, () => {}, { once: true })
	element.dispatchEvent(event)
	return event
}

describe('targetEvent', () => {
	test('keeps currentTarget after dispatch is over', () => {
		// Arrange
		const button = document.createElement('button')
		const event = dispatchTo(button, new MouseEvent('click'))

		// Act
		const targeted = targetEvent(event, button)

		// Assert
		expect(targeted.currentTarget).toBe(button)
	})

	test('hands back the real event from getDomEvent', () => {
		// Arrange
		const button = document.createElement('button')
		const event = new MouseEvent('click')

		// Act
		const targeted = targetEvent(event, button)

		// Assert
		expect(targeted.getDomEvent()).toBe(event)
	})

	test('reads other properties from the real event', () => {
		// Arrange
		const button = document.createElement('button')
		const event = new MouseEvent('click', { clientX: 12 })

		// Act
		const targeted = targetEvent(event, button)

		// Assert
		expect(targeted.clientX).toBe(12)
	})

	test('runs methods against the real event', () => {
		// Arrange
		const button = document.createElement('button')
		const event = new MouseEvent('click', { cancelable: true })
		const targeted = targetEvent(event, button)

		// Act
		targeted.preventDefault()

		// Assert
		expect(event.defaultPrevented).toBe(true)
	})

	test('writes to the real event', () => {
		// Arrange
		const button = document.createElement('button')
		const event = new MouseEvent('click')
		const targeted = targetEvent(event, button) as unknown as { handledBy?: string }

		// Act
		targeted.handledBy = 'menu'

		// Assert
		expect((event as unknown as { handledBy?: string }).handledBy).toBe('menu')
	})

	test('still passes instanceof checks for the event type', () => {
		// Arrange
		const button = document.createElement('button')

		// Act
		const targeted = targetEvent(new MouseEvent('click'), button)

		// Assert
		expect(targeted).toBeInstanceOf(MouseEvent)
	})
})
