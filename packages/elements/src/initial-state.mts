/**
 * Form and media props that `element()` writes as their markup default, the way the same-named HTML attribute works.
 *
 * Set as plain DOM properties, these are current state only. They don't reach the markup (so they're lost in prerendered HTML), and `form.reset()` throws them away.
 * Each entry writes the default instead, which also sets the current state while nobody has touched the control yet.
 */
const initialState: Record<string, Record<string, (element: Element, value: unknown) => void>> = {
	input: {
		value: (element, value) => element.setAttribute('value', String(value)),
		checked: (element, value) => element.toggleAttribute('checked', !!value),
	},
	// A textarea's default value is its text, there's no attribute for it.
	textarea: {
		value: (element, value) => { (element as HTMLTextAreaElement).defaultValue = String(value) },
	},
	option: {
		selected: (element, value) => element.toggleAttribute('selected', !!value),
	},
	audio: {
		muted: setMuted,
	},
	video: {
		muted: setMuted,
	},
}

// The muted attribute is only read when the parser creates the element, so on one made in script it mutes nothing.
// The property does, and the attribute keeps it in prerendered HTML.
function setMuted(element: Element, value: unknown): void {
	element.toggleAttribute('muted', !!value)
	;(element as HTMLMediaElement).muted = !!value
}

/** Writes `key` as its markup default when it's one of the initial state props for this element. Returns `false` for any other key. */
export function setInitialState(element: Element, key: string, value: unknown): boolean {
	const write = initialState[element.localName]?.[key]
	if (!write) return false

	write(element, value)
	return true
}

// The docs on these props are what a hover shows, they replace lib.dom's.
type InputInitialState = {
	/**
	 * The `value` attribute: what the field starts with and what `form.reset()` goes back to.
	 * Read or change what's in the field now through `input.value`.
	 * `null` and `undefined` leave the attribute off, so `value: draft?.title` needs no fallback.
	 */
	value?: string | null
	/**
	 * The `checked` attribute: whether the box starts checked, and what `form.reset()` goes back to.
	 * Read or change whether it's checked now through `input.checked`.
	 */
	checked?: boolean
}
type TextAreaInitialState = {
	/**
	 * The text between the tags: what the field starts with and what `form.reset()` goes back to.
	 * Read or change what's in the field now through `textarea.value`.
	 * `null` and `undefined` leave it empty. A `textarea` takes no `children` or `textContent`, this is where its text goes.
	 */
	value?: string | null
}
type OptionInitialState = {
	/**
	 * The `selected` attribute: whether the option starts selected, and what `form.reset()` goes back to.
	 * This is how a `select` gets its starting value, it has no `value` prop of its own.
	 * Read or change the selection now through `option.selected` or `select.value`.
	 */
	selected?: boolean
}
type MediaInitialState = {
	/**
	 * Whether it starts muted. Writes the `muted` attribute and mutes it, because a browser only reads that attribute from parsed HTML.
	 * Read or change whether it's muted now through `media.muted`.
	 */
	muted?: boolean
}

/**
 * The DOM props `element()` doesn't take as they are, because they're current state with no markup.
 * Each is either replaced by one of the initial state props, or (the `default*` ones and `valueAsNumber`/`valueAsDate`) spelled by it, so there's one name for each.
 * A `select` takes none of its own: mark the option with `selected` instead, the way HTML does.
 */
export type InitialStateKeys<TElement extends HTMLElement>
	= TElement extends HTMLInputElement ? 'value' | 'checked' | 'defaultValue' | 'defaultChecked' | 'valueAsNumber' | 'valueAsDate'
		: TElement extends HTMLTextAreaElement ? 'value' | 'defaultValue'
			: TElement extends HTMLOptionElement ? 'selected' | 'defaultSelected'
				: TElement extends HTMLSelectElement ? 'value' | 'selectedIndex'
					: TElement extends HTMLMediaElement ? 'muted' | 'defaultMuted'
						: never

/**
 * The text props a `textarea` doesn't take, because its starting text is its `value` and there's no second way to write it.
 * Not distributed: `element(tag, ...)` with a union of tags (like `tag ?? 'div'`) keeps `innerHTML` for the others.
 */
export type TextAreaTextKeys<TElement extends HTMLElement>
	= [TElement] extends [HTMLTextAreaElement] ? 'textContent' | 'innerText' | 'innerHTML' : never

/** The props `element()` writes as their markup default, for the element type `TElement`. */
export type InitialStateProperties<TElement extends HTMLElement>
	= TElement extends HTMLInputElement ? InputInitialState
		: TElement extends HTMLTextAreaElement ? TextAreaInitialState
			: TElement extends HTMLOptionElement ? OptionInitialState
				: TElement extends HTMLMediaElement ? MediaInitialState
					: unknown
