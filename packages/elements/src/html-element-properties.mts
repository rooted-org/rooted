import { ElementOnHandlers } from '@rooted/events'

import { type Aria } from './aria.mts'
import { ElementChildren } from './children.mts'
import { CssClasses } from './classes.mts'
import { FunctionKeys, InlineStyle, KnownKeys, NonWritableKeys, OnHandlerKeys } from './element-type-utilities.mts'

type SanitizedHtmlProperties<TElement extends HTMLElement> = Omit<
	KnownKeys<TElement>,
	| NonWritableKeys<KnownKeys<TElement>>
	| FunctionKeys<KnownKeys<TElement>>
	| Exclude<keyof ARIAMixin, 'role'>
	| OnHandlerKeys<KnownKeys<TElement>>
	| 'children' | 'className' | 'classList' | 'style'
>

type HtmlElementPropertiesMapped<TElement extends HTMLElement>
	= Partial<SanitizedHtmlProperties<TElement>>
	& {
		// data-* attributes are the only keys that aren't DOM properties. Anything else unknown is a type error, so a typo doesn't compile (#550).
		[key: `data-${string}`]: string | number | boolean
		children?: ElementChildren
		classes?: CssClasses
		style?: InlineStyle
		aria?: Aria
		on?: ElementOnHandlers<TElement>
	}

/**
 * Typed properties for the HTML element with tag `KElement`.
 * Returned as the second argument to `element(tag, props)` for HTML tags.
 *
 * Includes the writable DOM properties of the element, plus rooted's own `classes`, `style`, `aria`, `on`,
 * and `children` shorthands. `data-*` keys are written as attributes. Any other key that isn't one of these is a type error.
 *
 * @example
 * ```ts
 * element('li', { 'data-id': 42, textContent: 'Hotel' }) // <li data-id="42">Hotel</li>
 * ```
 */
export type HtmlElementProperties<KElement extends keyof HTMLElementTagNameMap>
	= HtmlElementPropertiesMapped<HTMLElementTagNameMap[KElement]>
