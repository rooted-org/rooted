/**
 * Spec: element() in a real browser
 *
 * happy-dom is more forgiving than a browser in a few places that matter to element(), so what has to hold in a browser is checked in Chromium.
 */
import { describe, expect, test } from 'vitest'

import { createElementFactory } from '../src/element-factory.mts'

const createElement = (tag: string, namespace?: string) => namespace
	? document.createElementNS(namespace, tag)
	: document.createElement(tag)

const element = createElementFactory(createElement, new AbortController().signal)

describe('form and media props in a browser', () => {
	test('muted mutes the media, not just the markup', () => {
		// #613: the muted attribute is only read when the parser creates the element
		const video = element('video', {
			muted: true,
			autoplay: true,
		})

		expect(video.muted).toBe(true)
		expect(video.outerHTML).toBe('<video muted="" autoplay=""></video>')
	})

	test('checked is what form.reset() goes back to', () => {
		const checkbox = element('input', {
			type: 'checkbox',
			checked: true,
		})
		const form = element('form', {
			children: checkbox,
		})

		checkbox.checked = false
		form.reset()

		expect(checkbox.checked).toBe(true)
	})

	test('value is what form.reset() goes back to', () => {
		const input = element('input', {
			value: 'start',
		})
		const form = element('form', {
			children: input,
		})

		input.value = 'typed'
		form.reset()

		expect(input.value).toBe('start')
	})

	test('a select starts on the option marked selected', () => {
		const select = element('select', {
			children: [
				element('option', {
					value: 'g',
				}),
				element('option', {
					value: 'oz',
					selected: true,
				}),
			],
		})

		expect(select.value).toBe('oz')
	})
})

describe('aria element references in a browser', () => {
	test('a referenced element with an id is written as the attribute', () => {
		// #614: the reflection property alone serializes as aria-labelledby=""
		const label = element('span', {
			id: 'browser-label',
			textContent: 'Name',
		})
		document.body.append(label)

		const button = element('button', {
			aria: {
				labelledBy: label,
			},
		})
		document.body.append(button)

		expect(button.getAttribute('aria-labelledby')).toBe('browser-label')
		expect(button.ariaLabelledByElements).toEqual([label])
		button.remove()
		label.remove()
	})
})

describe('dataSet and children in a browser', () => {
	test('a dashed dataSet key is written as the attribute, not thrown on', () => {
		// #616: dataset['x-y'] throws in browsers
		const div = element('div', {
			dataSet: {
				'paid-by': 'Ann',
			},
		})

		expect(div.outerHTML).toBe('<div data-paid-by="Ann"></div>')
	})

	test('template children go into its content', () => {
		const template = element('template', {
			children: element('p', {
				textContent: 'row',
			}),
		})

		expect(template.content.childNodes).toHaveLength(1)
		expect(template.outerHTML).toBe('<template><p>row</p></template>')
	})
})
