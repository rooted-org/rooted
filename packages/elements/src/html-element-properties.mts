import { ElementOnHandlers } from '@rooted/events'

import { type Aria } from './aria.mts'
import { ElementChildren } from './children.mts'
import { CssClasses } from './classes.mts'
import { type DataAttributes } from './data-set.mts'
import { FunctionKeys, InlineStyle, KnownKeys, NonWritableKeys, OnHandlerKeys } from './element-type-utilities.mts'
import { type InitialStateKeys, type InitialStateProperties, type TextAreaTextKeys } from './initial-state.mts'

type SanitizedHtmlProperties<TElement extends HTMLElement> = Omit<
	KnownKeys<TElement>,
	| NonWritableKeys<KnownKeys<TElement>>
	| FunctionKeys<KnownKeys<TElement>>
	| Exclude<keyof ARIAMixin, 'role'>
	| OnHandlerKeys<KnownKeys<TElement>>
	| InitialStateKeys<TElement>
	| TextAreaTextKeys<TElement>
	| 'children' | 'className' | 'classList' | 'style'
>

type HtmlElementPropertiesMapped<TElement extends HTMLElement>
	= Partial<SanitizedHtmlProperties<TElement>>
	& InitialStateProperties<TElement>
	& {
		// A textarea's text is its `value`
		children?: [TElement] extends [HTMLTextAreaElement] ? never : ElementChildren
		classes?: CssClasses
		style?: InlineStyle
		aria?: Aria
		dataSet?: DataAttributes
		on?: ElementOnHandlers<TElement>
	}

/**
 * Typed properties for the HTML element with tag `KElement`.
 * Returned as the second argument to `element(tag, props)` for HTML tags.
 *
 * Includes the writable DOM properties of the element, plus rooted's own `classes`, `style`, `aria`, `on`,
 * `dataSet` and `children` shorthands. Any other key is a type error, so a typo doesn't compile (#550).
 *
 * On form controls and media, `value`, `checked`, `selected` and `muted` are the markup defaults, like the HTML attributes of the same name (#552).
 * They're what `form.reset()` goes back to, and they end up in prerendered HTML. The `default*` spellings aren't taken, and a `select` has no `value`: mark its option `selected`.
 */
export type HtmlElementProperties<KElement extends keyof HTMLElementTagNameMap>
	= HtmlElementPropertiesMapped<HTMLElementTagNameMap[KElement]>
