import { ElementOnHandlers, targetEvent } from '@rooted/events'

import { type Aria, buildAriaProperties } from './aria.mts'
import { ElementChildren } from './children.mts'
import { CssClasses } from './classes.mts'
import { buildDataSet, type DataAttributes } from './data-set.mts'
import { HtmlElementProperties } from './html-element-properties.mts'
import { setInitialState } from './initial-state.mts'
import { setReflectedAttribute } from './reflected-attributes.mts'
import { SvgElementProperties, SvgTagElement, SvgTagName } from './svg-element-properties.mts'

function buildOnHandlers<TElement extends Element>(
	on: ElementOnHandlers<TElement> | undefined,
	element: TElement,
	signal: AbortSignal,
): void {
	if (!on) return
	for (const [key, handler] of Object.entries(on)) {
		if (!handler) continue
		element.addEventListener(
			key,
			event => void (handler as (event?: Event) => void | Promise<void>)(targetEvent(event, element)),
			signal ? { signal } : undefined,
		)
	}
}

function buildClassList(classes: CssClasses | undefined) {
	if (classes === null || classes === undefined) return {}
	if (Array.isArray(classes)) return { className: classes.filter(Boolean).join(' ') }

	return { className: String(classes) }
}

function isWritableDomProperty(element: Element, key: string): boolean {
	let prototype: object | null = element
	while (prototype) {
		const desc = Object.getOwnPropertyDescriptor(prototype, key)
		if (desc) return !!(desc.writable || desc.set)
		prototype = Object.getPrototypeOf(prototype) as object | null
	}
	return false
}

export type ElementCreator = (key: string, ns?: string) => Element

/**
 * The overloaded function type returned by {@link createElementFactory}.
 * Accepts HTML or SVG tag names and returns the matching element type.
 */
export interface ElementCreatorFunction {
	(tag: 'svg', properties?: SvgElementProperties<'svg'>): SVGSVGElement
	<K extends Exclude<SvgTagName, 'svg'>>(tag: K, properties?: SvgElementProperties<K>): SvgTagElement<K>
	<K extends keyof HTMLElementTagNameMap>(tag: K, properties?: NoInfer<HtmlElementProperties<K>>): HTMLElementTagNameMap[K]
}

export type ElementFactory = ElementCreatorFunction
export function createElementFactory(constructElement: ElementCreator, signal: AbortSignal): ElementCreatorFunction {
	/**
	 * Creates an HTML or SVG element. The element is NOT appended to the document; pass it to `append`, `prepend`,
	 * or set it as `children` of another element.
	 *
	 * HTML tags use the regular `HTMLElementTagNameMap` keys.
	 * SVG tags use `'svg'` for the root and `'svg:<name>'` for everything else (the prefix keeps them from colliding with same-named HTML tags).
	 *
	 * Properties:
	 * - `classes`: a class string or a {@link CssClasses} array. Falsy
	 *   entries are filtered out.
	 * - `aria`: ARIA attributes. Accepts string IDs or `Element` references
	 *   for IDL reflection properties (e.g. `aria-labelledby`).
	 * - `dataSet`: `data-*` attributes, keyed like the DOM's `dataset`
	 *   (`paidBy` is `data-paid-by`). Copied onto it key by key.
	 * - `on`: an object of event handlers. Each listener is removed when the
	 *   component unmounts.
	 * - `children`: a single `Node` or an array; appended in order. `undefined`
	 *   and `null` entries are skipped, same as `classes`.
	 * - Other props are set as DOM properties (so `htmlFor` not `for`,
	 *   `readOnly` not `readonly`). On HTML, any other key is a type error.
	 *   On SVG, anything that isn't a writable DOM property falls back to
	 *   `setAttribute`.
	 * - `value`, `checked`, `selected` and `muted` on form controls and media
	 *   are the markup defaults, like the HTML attributes. `form.reset()` goes
	 *   back to them. Change the current state later through the element, like
	 *   `input.checked = true`. A `select` takes no `value`, mark the option
	 *   `selected` instead.
	 *
	 * @example
	 * ```ts
	 * const div = element('div', {
	 *   classes: 'card',
	 *   aria: {
	 *     label: 'Card',
	 *     labelledBy: headingEl,
	 *   },
	 *   children: [
	 *     element('h2', {
	 *       textContent: 'Title',
	 *     }),
	 *     element('p', {
	 *       textContent: 'Body',
	 *     }),
	 *   ],
	 * })
	 *
	 * const icon = element('svg', {
	 *   viewBox: '0 0 24 24',
	 *   aria: {
	 *     hidden: 'true',
	 *   },
	 *   children: element('svg:use', {
	 *     href: spriteUrl,
	 *   }),
	 * })
	 * ```
	 */
	function createElement(tag: 'svg', properties?: SvgElementProperties<'svg'>): SVGSVGElement
	function createElement<K extends Exclude<SvgTagName, 'svg'>>(tag: K, properties?: SvgElementProperties<K>): SvgTagElement<K>
	function createElement<KElement extends keyof HTMLElementTagNameMap>(tag: KElement, properties?: NoInfer<HtmlElementProperties<KElement>>): HTMLElementTagNameMap[KElement]
	function createElement(tag: string, properties?: Record<string, unknown>): Element {
		if (tag === 'svg' || tag.startsWith('svg:')) {
			const actualTag = tag === 'svg' ? 'svg' : tag.slice(4)
			const { classes, children, aria, dataSet, on, style, ...attributes } = properties ?? {}
			const newElement = constructElement(actualTag, 'http://www.w3.org/2000/svg') as SVGElement

			for (const [key, value] of Object.entries(attributes)) {
				if (value === undefined || value === null) continue
				if (isWritableDomProperty(newElement, key)) {
					;(newElement as unknown as Record<string, unknown>)[key] = value
				}
				else if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
					newElement.setAttribute(key, String(value))
				}
			}

			const { className } = buildClassList(classes as CssClasses | undefined)
			if (className) newElement.setAttribute('class', className)

			if (style) Object.assign(newElement.style, style)
			buildAriaProperties(aria as Aria | undefined, newElement)
			buildDataSet(dataSet as DataAttributes | undefined, newElement)
			buildOnHandlers(on as ElementOnHandlers<Element> | undefined, newElement, signal)

			appendChildren(newElement, children as ElementChildren)

			return newElement
		}

		const { aria, children, classes, dataSet, on, style, ...assignableProperties } = properties ?? {}
		const newElement = constructElement(tag) as HTMLElement

		const { className } = buildClassList(classes as CssClasses | undefined)
		if (className) newElement.className = className

		for (const [key, value] of Object.entries(assignableProperties)) {
			if (value === undefined || value === null) continue
			if (setInitialState(newElement, key, value)) continue
			if (setReflectedAttribute(newElement, key, value)) continue
			if (isWritableDomProperty(newElement, key)) {
				;(newElement as unknown as Record<string, unknown>)[key] = value
			}
			else if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
				newElement.setAttribute(key, String(value))
			}
		}

		if (style) Object.assign(newElement.style, style)
		buildAriaProperties(aria as Aria | undefined, newElement)
		buildDataSet(dataSet as DataAttributes | undefined, newElement)
		buildOnHandlers(on as ElementOnHandlers<HTMLElement> | undefined, newElement, signal)
		appendChildren(newElement, children as ElementChildren)

		return newElement
	}

	return createElement
}

function appendChildren(element: Element, children: ElementChildren): void {
	// A template's children belong in its content, which is what the browser parses them into and what gets cloned
	const parent = element.localName === 'template' ? (element as HTMLTemplateElement).content : element
	if (Array.isArray(children)) {
		for (const child of children) {
			if (child === undefined || child === null) continue
			parent.append(child)
		}
	}
	else if (children) {
		parent.append(children)
	}
}
