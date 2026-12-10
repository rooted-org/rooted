/**
 * Props that browsers reflect to an attribute, but happy-dom (what prerendering runs in) doesn't.
 * Set as a property there, they'd never reach the prerendered HTML. Writing the attribute does the same thing in a browser, and works in happy-dom too.
 *
 * Each entry turns the prop's value into the attribute's, or `undefined` to leave the attribute off.
 */
const reflectedAttributes: Record<string, (value: unknown) => [name: string, value: string | undefined]> = {
	accessKey: value => ['accesskey', String(value)],
	autocapitalize: value => ['autocapitalize', String(value)],
	draggable: value => ['draggable', String(value)],
	enterKeyHint: value => ['enterkeyhint', String(value)],
	fetchPriority: value => ['fetchpriority', String(value)],
	inputMode: value => ['inputmode', String(value)],
	spellcheck: value => ['spellcheck', String(value)],
	// The attribute is yes or no, the property a boolean.
	translate: value => ['translate', value ? 'yes' : 'no'],
	// Boolean attributes: there or not.
	allowFullscreen: value => ['allowfullscreen', value ? '' : undefined],
	playsInline: value => ['playsinline', value ? '' : undefined],
	// The `selected` attribute is what `defaultSelected` reflects.
	defaultSelected: value => ['selected', value ? '' : undefined],
}

/** Writes `key` as its attribute when it's one of the props happy-dom doesn't reflect. Returns `false` for any other key. */
export function setReflectedAttribute(element: Element, key: string, value: unknown): boolean {
	const toAttribute = reflectedAttributes[key]
	if (!toAttribute) return false

	const [name, attributeValue] = toAttribute(value)
	if (attributeValue === undefined) element.removeAttribute(name)
	else element.setAttribute(name, attributeValue)
	return true
}
