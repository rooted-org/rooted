import { afterEach, describe, expect, test, vi } from 'vitest'

import { ComponentContext } from '@rooted/components'

import { createElementFactory } from '../../elements/src/element-factory.mts'
import { current } from '../src/href.mts'
import { Link, LinkOptions } from '../src/navigation-link.mts'

// document.createElement's second parameter is options, not a namespace, so it can't be passed to the factory as it is
const createElement = (tag: string, namespace?: string) => namespace
	? document.createElementNS(namespace, tag)
	: document.createElement(tag)

/**
 * Mounts Link without registering a custom element. Only `options`, `append` and `element` are used by onMount,
 * so the rest of the context stays off.
 */
function mountLink(options: LinkOptions): HTMLAnchorElement {
	const controller = new AbortController()
	let anchor: HTMLAnchorElement | undefined

	Link.onMount({
		options,
		element: createElementFactory(createElement, controller.signal),
		append(node: HTMLAnchorElement) {
			anchor = node
			return node
		},
	} as unknown as ComponentContext<LinkOptions>)

	if (!anchor) throw new Error('Link did not append an anchor')
	return anchor
}

describe('Link children', () => {
	test('appends a mixed array of strings and nodes in order', () => {
		// Arrange
		const trailingIcon = document.createElement('span')
		trailingIcon.textContent = '↗'

		// Act
		const anchor = mountLink({
			href: '/about/',
			children: ['About us', trailingIcon],
		})

		// Assert
		const [label, icon] = anchor.childNodes
		expect(anchor.childNodes).toHaveLength(2)
		expect(label.textContent).toBe('About us')
		expect(icon).toBe(trailingIcon)
	})

	test('skips undefined and null entries in a children array', () => {
		// Arrange
		const label = document.createElement('span')

		// Act
		const anchor = mountLink({
			href: '/about/',
			children: [undefined, label, null],
		})

		// Assert
		expect(anchor.childNodes).toHaveLength(1)
		expect(anchor.firstChild).toBe(label)
	})

	test('appends a single string child', () => {
		// Act
		const anchor = mountLink({
			href: '/about/',
			children: 'About us',
		})

		// Assert
		expect(anchor.textContent).toBe('About us')
	})
})

describe('Link on', () => {
	test('runs a click handler and still navigates', () => {
		// Arrange
		history.replaceState(undefined, '', '/start/')
		let clicked = false
		const anchor = mountLink({
			href: '/about/',
			on: {
				click() { clicked = true },
			},
		})

		// Act
		anchor.click()

		// Assert
		expect(clicked).toBe(true)
		expect(location.pathname).toBe('/about/')
	})

	test('does not navigate when the click handler prevents the default', () => {
		// Arrange
		history.replaceState(undefined, '', '/start/')
		const anchor = mountLink({
			href: '/about/',
			on: {
				click(event) { event.preventDefault() },
			},
		})

		// Act
		anchor.click()

		// Assert
		expect(location.pathname).toBe('/start/')
	})

	test('passes other handlers through to the anchor', () => {
		// Arrange
		let focused = false
		const anchor = mountLink({
			href: '/about/',
			on: {
				focus() { focused = true },
			},
		})

		// Act
		anchor.dispatchEvent(new FocusEvent('focus'))

		// Assert
		expect(focused).toBe(true)
	})

	test('runs the click handler without intercepting when target is set', () => {
		// Arrange
		history.replaceState(undefined, '', '/start/')
		let clicked = false
		const anchor = mountLink({
			href: '/about/',
			target: '_blank',
			on: {
				click(event) {
					clicked = true
					// Keep happy-dom from opening a window
					event.preventDefault()
				},
			},
		})

		// Act
		anchor.click()

		// Assert
		expect(clicked).toBe(true)
		expect(location.pathname).toBe('/start/')
	})

	test.each(['ctrlKey', 'metaKey', 'shiftKey', 'altKey'] as const)('leaves a click with %s held to the browser', modifier => {
		// Arrange
		history.replaceState(undefined, '', '/start/')
		const anchor = mountLink({
			href: '/about/',
		})
		const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, [modifier]: true })
		// Stands in for the browser opening a tab, after Link had its turn
		anchor.addEventListener('click', event => event.preventDefault())

		// Act
		anchor.dispatchEvent(click)

		// Assert
		expect(location.pathname).toBe('/start/')
	})

	test('navigates on a plain click without a click handler', () => {
		// Arrange
		history.replaceState(undefined, '', '/start/')
		const anchor = mountLink({
			href: '/about/',
		})

		// Act
		anchor.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }))

		// Assert
		expect(location.pathname).toBe('/about/')
	})
})

describe('Link to somewhere outside the app', () => {
	afterEach(() => {
		vi.unstubAllEnvs()
		history.replaceState(undefined, '', '/')
	})

	/**
	 * Clicks the anchor and reports whether Link prevented the default.
	 * The default is prevented after that, from the document, so happy-dom doesn't actually leave the page.
	 */
	function clickAndCheckPrevented(anchor: HTMLAnchorElement): boolean {
		let prevented = false
		const controller = new AbortController()
		document.addEventListener('click', (event) => {
			prevented = event.defaultPrevented
			event.preventDefault()
		}, { signal: controller.signal })
		document.body.append(anchor)

		anchor.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }))

		anchor.remove()
		controller.abort()
		return prevented
	}

	test.each([
		['another site', 'https://example.com/'],
		['an email address', 'mailto:someone@example.com'],
	])('leaves a click on a link to %s to the browser', (_, href) => {
		// Arrange -- #690: pushState threw a SecurityError after the default was already prevented
		const anchor = mountLink({ href })
		const pushState = vi.spyOn(history, 'pushState')

		// Act
		const prevented = clickAndCheckPrevented(anchor)

		// Assert
		expect(prevented).toBe(false)
		expect(pushState).not.toHaveBeenCalled()
	})

	test('leaves a click on a page next to the app on the same host to the browser', () => {
		// Arrange
		vi.stubEnv('BASE_URL', '/gym/')
		history.replaceState(undefined, '', '/gym/')
		const anchor = mountLink({ href: '/about/' })

		// Act
		const prevented = clickAndCheckPrevented(anchor)

		// Assert
		expect(prevented).toBe(false)
		expect(location.pathname).toBe('/gym/')
	})

	test('still handles a click on a link into the app under a base', () => {
		// Arrange
		vi.stubEnv('BASE_URL', '/gym/')
		history.replaceState(undefined, '', '/gym/')
		const anchor = mountLink({ href: '/gym/exercises/' })

		// Act
		const prevented = clickAndCheckPrevented(anchor)

		// Assert
		expect(prevented).toBe(true)
		expect(location.pathname).toBe('/gym/exercises/')
	})
})

describe('Link href under a base path', () => {
	afterEach(() => {
		vi.unstubAllEnvs()
		history.replaceState(undefined, '', '/')
	})

	test('puts the base back on a Path from href.current()', () => {
		// Arrange -- #617
		vi.stubEnv('BASE_URL', '/gym/')
		history.replaceState(undefined, '', '/gym/exercises/?muscle=legs')

		// Act
		const anchor = mountLink({ href: current(), children: 'This page' })

		// Assert
		expect(anchor.getAttribute('href')).toBe('/gym/exercises/?muscle=legs')
	})
})

