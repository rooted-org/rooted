import fc from 'fast-check'
import { afterEach, describe, expect, test } from 'vitest'

import { ComponentContext } from '@rooted/components'

import { createElementFactory } from '../../elements/src/element-factory.mts'
import { path, url } from '../src/href.mts'
import { Link, LinkOptions } from '../src/navigation-link.mts'

/**
 * Property tests for when `Link` takes a click over from the browser.
 * The example tests in navigation-link.test.ts pin down single cases, these generate hrefs and clicks and check what has to hold for all of them.
 * A failure prints the seed and the smallest input that still fails.
 */

const createElement = (tag: string, namespace?: string) => namespace
	? document.createElementNS(namespace, tag)
	: document.createElement(tag)

/** Mounts Link without registering a custom element, the same way navigation-link.test.ts does. */
function mountLink(options: LinkOptions): HTMLAnchorElement {
	let anchor: HTMLAnchorElement | undefined

	Link.onMount({
		options,
		element: createElementFactory(createElement, new AbortController().signal),
		append(node: HTMLAnchorElement) {
			anchor = node
			return node
		},
	} as unknown as ComponentContext<LinkOptions>)

	if (!anchor) throw new Error('Link did not append an anchor')
	return anchor
}

/**
 * Clicks the link and says whether Link took the click over.
 * A listener added after Link's own reads that, then stops happy-dom from following the link itself.
 */
function clickTakenOver(anchor: HTMLAnchorElement, init: MouseEventInit = {}): boolean {
	let takenOver = false
	anchor.addEventListener('click', (event) => {
		takenOver = event.defaultPrevented
		event.preventDefault()
	})
	anchor.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init }))
	return takenOver
}

afterEach(() => {
	history.replaceState(undefined, '', '/')
})

const segment = fc.stringMatching(/^[\w~-]{1,8}$/)
const appPath = fc.tuple(fc.array(segment, { maxLength: 3 }), fc.option(segment, { nil: undefined }), fc.option(segment, { nil: undefined }))
	.map(([parts, query, hash]) => '/' + parts.join('/') + (query === undefined ? '' : `?q=${query}`) + (hash === undefined ? '' : `#${hash}`))
const otherOrigin = fc.webUrl({ withQueryParameters: true, withFragments: true })
	.filter((address) => new URL(address).origin !== location.origin)
const otherScheme = fc.tuple(fc.constantFrom('mailto:', 'tel:', 'sms:', 'data:text/plain,', 'javascript:void'), segment)
	.map(([scheme, rest]) => scheme + rest)

describe('Link', () => {
	test('takes over a plain click on a link into the app, and lands on its address', () => {
		fc.assert(fc.property(appPath, fc.boolean(), (target, asPath) => {
			// Arrange
			const href = asPath ? path(target) : target
			const anchor = mountLink({ href })

			// Act
			const takenOver = clickTakenOver(anchor)

			// Assert
			expect(takenOver).toBe(true)
			expect(location.pathname + location.search + location.hash).toBe(String(href))
		}))
	})

	test('leaves a click to the browser when a modifier is held, another button is used, or the link has a target', () => {
		const click = fc.record({
			button: fc.constantFrom(0, 1, 2),
			ctrlKey: fc.boolean(),
			metaKey: fc.boolean(),
			shiftKey: fc.boolean(),
			altKey: fc.boolean(),
		})
		const target = fc.constantFrom(undefined, '_self', '_blank', '_parent', '_top', 'preview')
		fc.assert(fc.property(appPath, click, target, (href, init, linkTarget) => {
			// Arrange
			const plainClick = init.button === 0 && !init.ctrlKey && !init.metaKey && !init.shiftKey && !init.altKey
			const sameTab = linkTarget === undefined || linkTarget === '_self'
			const anchor = mountLink({ href, target: linkTarget })

			// Act
			const takenOver = clickTakenOver(anchor, init)

			// Assert
			expect(takenOver).toBe(plainClick && sameTab)
		}))
	})

	// #690: Link takes over every plain click, so pushState throws for another origin or scheme and the link is dead.
	test.skip('leaves a link to another origin or scheme to the browser (#690)', () => {
		fc.assert(fc.property(fc.oneof(otherOrigin, otherScheme), fc.boolean(), (address, asUrl) => {
			// Arrange
			const anchor = mountLink({ href: asUrl && URL.canParse(address) ? url(address) : address })

			// Act
			const takenOver = clickTakenOver(anchor)

			// Assert
			expect(takenOver).toBe(false)
		}))
	})
})
