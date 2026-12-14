type StripAria<S extends string> = S extends `aria${infer Rest}` ? Uncapitalize<Rest> : S

type AriaStringProperties = {
	[P in keyof ARIAMixin as ARIAMixin[P] extends string | null ? StripAria<string & P> : never]?: string | null
}

// Properties that only exist as Element[] in ARIAMixin. Accepts a string ID or an Element directly.
type AriaIdReferenceProperties = {
	/** {@inheritdoc ARIAMixin['ariaActiveDescendantElement']} */
	activeDescendant?: string | Element | null
	/** {@inheritdoc ARIAMixin['ariaControlsElements']} */
	controls?: string | Element | null
	/** {@inheritdoc ARIAMixin['ariaDescribedByElements']} */
	describedBy?: string | Element | null
	/** {@inheritdoc ARIAMixin['ariaDetailsElements']} */
	details?: string | Element | null
	/** {@inheritdoc ARIAMixin['ariaErrorMessageElements']} */
	errorMessage?: string | Element | null
	/** {@inheritdoc ARIAMixin['ariaFlowToElements']} */
	flowTo?: string | Element | null
	/** {@inheritdoc ARIAMixin['ariaLabelledByElements']} */
	labelledBy?: string | Element | null
	/** {@inheritdoc ARIAMixin['ariaOwnsElements']} */
	owns?: string | Element | null
}

/**
 * Shape of the `aria` prop on `element(...)`. Accepts every ARIA attribute defined on `ARIAMixin`,
 * with the `aria` prefix stripped (so `aria-label` becomes `label`, `aria-describedby` becomes `describedBy`).
 *
 * For ID-reference attributes (`aria-labelledby`, `aria-controls`, etc.) the value can be a string ID or an `Element`.
 * An element with an `id` is written as that id, so it's in the markup like a string would be.
 * One without an id is linked through the element reflection property (`ariaLabelledByElements` and friends).
 * That works in the browser, but it's not markup: a prerendered page doesn't have it, so give the element an `id` when it matters there.
 *
 * @example
 * ```ts
 * element('button', {
 *   aria: {
 *     label: 'Save',
 *     describedBy: helpTextElement,
 *     pressed: 'false',
 *   },
 * })
 * ```
 */
export type Aria = AriaStringProperties & AriaIdReferenceProperties

const ariaIdReferenceAttributes: Record<keyof AriaIdReferenceProperties, string> = {
	activeDescendant: 'aria-activedescendant',
	controls: 'aria-controls',
	describedBy: 'aria-describedby',
	details: 'aria-details',
	errorMessage: 'aria-errormessage',
	flowTo: 'aria-flowto',
	labelledBy: 'aria-labelledby',
	owns: 'aria-owns',
}

// ariaActiveDescendantElement is singular; the rest take Element[]
const ariaIdReferenceElementProperties: Record<keyof AriaIdReferenceProperties, string> = {
	activeDescendant: 'ariaActiveDescendantElement',
	controls: 'ariaControlsElements',
	describedBy: 'ariaDescribedByElements',
	details: 'ariaDetailsElements',
	errorMessage: 'ariaErrorMessageElements',
	flowTo: 'ariaFlowToElements',
	labelledBy: 'ariaLabelledByElements',
	owns: 'ariaOwnsElements',
}

function setProperty(element: Element, key: string, value: unknown): void {
	(element as unknown as Record<string, unknown>)[key] = value
}

export function buildAriaProperties(aria: Aria | undefined, element: Element): void {
	if (!aria) return
	for (const [key, value] of Object.entries(aria)) {
		if (!(key in ariaIdReferenceAttributes)) {
			// The attribute rather than the ariaLabel-style property: happy-dom, which prerendering runs in, doesn't reflect those, so they'd never reach the HTML.
			// ARIA attribute names are the property name lowercased, `hasPopup` is `aria-haspopup`.
			const attribute = `aria-${key.toLowerCase()}`
			if (value === null || value === undefined) element.removeAttribute(attribute)
			else element.setAttribute(attribute, String(value))
			continue
		}
		if (value === null || value === undefined) {
			element.removeAttribute(ariaIdReferenceAttributes[key as keyof AriaIdReferenceProperties])
			continue
		}
		// An id survives prerendering and serializing, the reflection property doesn't: it writes the attribute as ""
		if (value instanceof Element && value.id) {
			element.setAttribute(ariaIdReferenceAttributes[key as keyof AriaIdReferenceProperties], value.id)
			continue
		}
		if (value instanceof Element) {
			const idlKey = ariaIdReferenceElementProperties[key as keyof AriaIdReferenceProperties]
			setProperty(element, idlKey, idlKey.endsWith('Elements') ? [value] : value)
			continue
		}
		element.setAttribute(ariaIdReferenceAttributes[key as keyof AriaIdReferenceProperties], value)
	}
}
