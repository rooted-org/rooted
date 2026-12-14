/**
 * Spec: createElementFactory — element creation
 *
 * Illustrates how createElement() builds DOM elements using the tag, DOM properties, classes, aria, and children options.
 */
import { describe, expect, test } from 'vitest'

import { cssClasses } from '../src/classes.mts'
import { createElementFactory } from '../src/element-factory.mts'

// document.createElement's second parameter is options, not a namespace, so it can't be passed to the factory as it is
const createElement = (tag: string, namespace?: string) => namespace
	? document.createElementNS(namespace, tag)
	: document.createElement(tag)

const element = createElementFactory(createElement, new AbortController().signal)

describe('element creation', () => {
	test('creates element with the correct tag', () => {
		const div = element('div')
		expect(div.tagName.toLowerCase()).toBe('div')
	})

	test('sets writable DOM string properties', () => {
		const input = element('input', { type: 'search', placeholder: 'Search…' })
		expect(input.type).toBe('search')
		expect(input.placeholder).toBe('Search…')
	})

	test('sets boolean DOM property', () => {
		const input = element('input', { readOnly: true })
		expect(input.readOnly).toBe(true)
	})

	test('skips null property values', () => {
		const input = element('input', { placeholder: null as unknown as string })
		expect(input.placeholder).toBe('')
	})

	test('skips undefined property values', () => {
		const input = element('input', { placeholder: undefined })
		expect(input.placeholder).toBe('')
	})

	test('copies the dataSet prop onto the element\'s dataset', () => {
		const li = element('li', { dataSet: { id: 42, paidBy: 'Ann', settled: false, note: undefined } })
		expect(li.dataset).toEqual({ id: '42', paidBy: 'Ann', settled: 'false' })
		expect(li.getAttribute('data-paid-by')).toBe('Ann')
	})

	test('writes a dashed dataSet key as the attribute, which dataset itself would throw on', () => {
		const li = element('li', { dataSet: { 'paid-by': 'Ann' } })
		expect(li.outerHTML).toBe('<li data-paid-by="Ann"></li>')
	})

	test('puts template children in its content', () => {
		const template = element('template', { children: element('p', {}) })
		expect(template.content.childNodes).toHaveLength(1)
	})

	test('copies the dataSet prop on svg elements too', () => {
		const circle = element('svg:circle', { dataSet: { id: 1 } })
		expect(circle.getAttribute('data-id')).toBe('1')
	})

	test('returns element of the correct type', () => {
		const button = element('button')
		expect(button).toBeInstanceOf(HTMLButtonElement)
	})
})

describe('classes option', () => {
	test('single string sets className', () => {
		const div = element('div', { classes: 'card' })
		expect(div.className).toBe('card')
	})

	test('array of strings joins them', () => {
		const div = element('div', { classes: ['card', 'active'] })
		expect(div.className).toBe('card active')
	})

	test('cssClasses composes inside the array', () => {
		const div = element('div', { classes: [cssClasses('card'), cssClasses(false, 'active'), cssClasses({ selected: true })] })
		expect(div.className).toBe('card selected')
	})

	test('array filters falsy entries', () => {
		const div = element('div', { classes: ['card', '', false, null, 'active'] as string[] })
		expect(div.className).toBe('card active')
	})

	test('no classes option leaves className empty', () => {
		const div = element('div')
		expect(div.className).toBe('')
	})
})

describe('style option', () => {
	test('sets each property of the object on the inline style', () => {
		const div = element('div', { style: { color: 'red', paddingTop: '4px' } })
		expect(div.style.color).toBe('red')
		expect(div.style.paddingTop).toBe('4px')
	})
})

// These are checked by `pnpm typecheck`: each `@ts-expect-error` fails the check once the line compiles.
// The calls are wrapped in functions that never run, so only their types are under test.
describe('prop types', () => {
	test('a string for style is a type error', () => {
		// @ts-expect-error style only takes an object, a string throws in the browser (#549)
		const typed = () => element('div', { style: 'color: red' })
		expect(typed).toBeTypeOf('function')
	})

	test('a key the element does not have is a type error', () => {
		// @ts-expect-error a typo is not a prop (#550)
		const typo = () => element('div', { textContnet: 'typo' })
		// @ts-expect-error data attributes go in the dataSet prop
		const attribute = () => element('div', { 'data-id': '1' })
		// @ts-expect-error the DOM's dataset is read-only, use dataSet
		const dataset = () => element('div', { dataset: { id: '1' } })
		// @ts-expect-error classList is read-only, use classes
		const classList = () => element('div', { classList: 'x' })
		expect([typo, attribute, dataset, classList]).toHaveLength(4)
	})

	test('form state props are only spelled the way the HTML attribute is', () => {
		// @ts-expect-error value is the default, there's no second spelling (#552)
		const inputDefault = () => element('input', { defaultValue: 'x' })
		// @ts-expect-error checked is the default, there's no second spelling
		const checkedDefault = () => element('input', { defaultChecked: true })
		// @ts-expect-error selected is the default, there's no second spelling
		const optionDefault = () => element('option', { defaultSelected: true })
		// @ts-expect-error a select has no value attribute, mark the option selected
		const selectValue = () => element('select', { value: 'a' })
		// @ts-expect-error nor a selected index
		const selectIndex = () => element('select', { selectedIndex: 0 })
		// @ts-expect-error muted is the default, there's no second spelling
		const mutedDefault = () => element('video', { defaultMuted: true })
		expect([inputDefault, checkedDefault, optionDefault, selectValue, selectIndex, mutedDefault]).toHaveLength(6)
	})

	test('an input value and a textarea text have one name each', () => {
		// @ts-expect-error valueAsNumber is current state only, use value (#616)
		const asNumber = () => element('input', { valueAsNumber: 5 })
		// @ts-expect-error valueAsDate is current state only, use value
		const asDate = () => element('input', { valueAsDate: new Date() })
		// @ts-expect-error a textarea's text is its value
		const textareaChildren = () => element('textarea', { children: ['text'] })
		// @ts-expect-error a textarea's text is its value
		const textareaText = () => element('textarea', { textContent: 'text' })
		expect([asNumber, asDate, textareaChildren, textareaText]).toHaveLength(4)
	})

	test('a tag that could be any element still takes innerHTML, only a textarea on its own doesn\'t', () => {
		const tag = 'article' as keyof HTMLElementTagNameMap
		const article = element(tag, { innerHTML: '<p>text</p>' })
		expect(article.innerHTML).toBe('<p>text</p>')
	})

	test('value stays an ordinary prop where it already writes the attribute', () => {
		const typed = () => [element('progress', { value: 0.5 }), element('button', { value: 'save' }), element('li', { value: 3 })]
		expect(typed).toBeTypeOf('function')
	})

	test('a form keeps its own properties typed', () => {
		const typed = () => element('form', { method: 'dialog', noValidate: true })
		// @ts-expect-error method is a string
		const wrong = () => element('form', { method: 1 })
		expect([typed, wrong]).toHaveLength(2)
	})
})

describe('aria option', () => {
	test('writes aria-label, so it ends up in the markup', () => {
		const button = element('button', { aria: { label: 'Close dialog' } })
		expect(button.outerHTML).toBe('<button aria-label="Close dialog"></button>')
	})

	test('lowercases a multi-word name the way ARIA attributes are spelled', () => {
		const button = element('button', { aria: { hasPopup: 'menu', expanded: 'false' } })
		expect(button.getAttribute('aria-haspopup')).toBe('menu')
		expect(button.getAttribute('aria-expanded')).toBe('false')
	})

	test('leaves an attribute off for null', () => {
		const button = element('button', { aria: { label: null } })
		expect(button.hasAttribute('aria-label')).toBe(false)
	})

	test('writes an element reference with an id as the id, so it reaches prerendered markup', () => {
		const label = element('span', { id: 'name-label' })
		const button = element('button', { aria: { labelledBy: label, controls: label } })
		expect(button.outerHTML).toBe('<button aria-labelledby="name-label" aria-controls="name-label"></button>')
	})

	test('sets role attribute', () => {
		const div = element('div', { role: 'button' })
		expect(div.getAttribute('role')).toBe('button')
	})
})

// happy-dom, which prerendering runs in, doesn't reflect these props to attributes, so element() writes the attributes itself.
describe('props that have to reach prerendered markup', () => {
	test('input hints', () => {
		const input = element('input', { inputMode: 'numeric', enterKeyHint: 'done', spellcheck: false, autocapitalize: 'off' })
		expect(input.outerHTML).toBe('<input inputmode="numeric" enterkeyhint="done" spellcheck="false" autocapitalize="off">')
	})

	test('translate is written as yes or no', () => {
		const name = element('span', { translate: false })
		expect(name.getAttribute('translate')).toBe('no')
	})

	test('accessKey and draggable', () => {
		const div = element('div', { accessKey: 's', draggable: true })
		expect(div.outerHTML).toBe('<div accesskey="s" draggable="true"></div>')
	})

	test('boolean attributes are there when true and left off when false', () => {
		const video = element('video', { playsInline: true })
		const frame = element('iframe', { allowFullscreen: false })
		expect([video.outerHTML, frame.outerHTML]).toEqual(['<video playsinline=""></video>', '<iframe></iframe>'])
	})

	test('fetchPriority', () => {
		const image = element('img', { fetchPriority: 'high' })
		expect(image.getAttribute('fetchpriority')).toBe('high')
	})
})

// These set the markup default, like the HTML attribute does (#552), so form.reset() goes back to them and prerendering keeps them.
describe('form and media state', () => {
	test('value on an input is the value attribute', () => {
		const input = element('input', { name: 'title', value: 'Dune' })
		expect(input.outerHTML).toBe('<input name="title" value="Dune">')
	})

	test('value on an input is also what the field holds', () => {
		const input = element('input', { value: 'Dune' })
		expect(input.value).toBe('Dune')
	})

	test('a reset goes back to the value', () => {
		// Arrange
		const input = element('input', { value: 'Dune' })
		const form = element('form', { children: input })
		input.value = 'Emma'

		// Act
		form.reset()

		// Assert
		expect(input.value).toBe('Dune')
	})

	test('a null or undefined value leaves the attribute off', () => {
		const inputs = [element('input', { value: null }), element('input', { value: undefined })]
		expect(inputs.map(input => input.outerHTML)).toEqual(['<input>', '<input>'])
	})

	test('checked is the checked attribute', () => {
		const input = element('input', { type: 'checkbox', checked: true })
		expect([input.outerHTML, input.checked]).toEqual(['<input type="checkbox" checked="">', true])
	})

	test('a reset goes back to checked', () => {
		// Arrange
		const input = element('input', { type: 'checkbox', checked: true })
		const form = element('form', { children: input })
		input.checked = false

		// Act
		form.reset()

		// Assert
		expect(input.checked).toBe(true)
	})

	test('checked false leaves the attribute off', () => {
		const input = element('input', { type: 'checkbox', checked: false })
		expect(input.outerHTML).toBe('<input type="checkbox">')
	})

	test('value on a textarea is its text', () => {
		const textarea = element('textarea', { value: 'Notes' })
		expect([textarea.outerHTML, textarea.value]).toEqual(['<textarea>Notes</textarea>', 'Notes'])
	})

	test('selected on an option is the selected attribute', () => {
		const option = element('option', { value: 'oz', selected: true })
		expect(option.outerHTML).toBe('<option value="oz" selected=""></option>')
	})

	test('a select starts on the option marked selected', () => {
		const select = element('select', {
			children: [
				element('option', { value: 'g' }),
				element('option', { value: 'oz', selected: true }),
			],
		})
		expect(select.value).toBe('oz')
	})

	test('muted on media is the muted attribute and the property', () => {
		const video = element('video', { muted: true })
		expect(video.outerHTML).toBe('<video muted=""></video>')
		expect(video.muted).toBe(true)
	})

	test('value on other elements is set as it was', () => {
		const progress = element('progress', { value: 0.5 })
		expect(progress.outerHTML).toBe('<progress value="0.5"></progress>')
	})
})

describe('children option', () => {
	test('single Node child is appended', () => {
		const span = element('span', { textContent: 'inner' })
		const div = element('div', { children: span })
		expect(div.firstElementChild).toBe(span)
	})

	test('array of Nodes is appended in order', () => {
		const a = element('span', { textContent: 'a' })
		const b = element('span', { textContent: 'b' })
		const div = element('div', { children: [a, b] })
		expect(div.children[0]).toBe(a)
		expect(div.children[1]).toBe(b)
	})

	test('string child is appended as text', () => {
		const p = element('p', { children: 'Hello' })
		expect(p.textContent).toBe('Hello')
	})

	test('array skips null entries', () => {
		const a = element('span', { textContent: 'a' })
		const b = element('span', { textContent: 'b' })
		const div = element('div', { children: [a, null, b] })
		expect(div.childNodes.length).toBe(2)
		expect(div.textContent).toBe('ab')
	})

	test('array skips undefined entries', () => {
		const a = element('span', { textContent: 'a' })
		const div = element('div', { children: [a, undefined] })
		expect(div.childNodes.length).toBe(1)
		expect(div.textContent).toBe('a')
	})

	test('conditional child renders nothing when the condition is false', () => {
		const selected: boolean = false
		const label = element('span', { textContent: 'Dutch' })
		const div = element('div', { children: [label, selected ? element('span', { textContent: '✓' }) : null] })
		expect(div.childNodes.length).toBe(1)
		expect(div.textContent).toBe('Dutch')
	})

	test('single null child appends nothing', () => {
		const div = element('div', { children: null })
		expect(div.childNodes.length).toBe(0)
	})
})
