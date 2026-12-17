import { literalEnd } from './literal.mts'

/** A compound selector and where it sits in the selector it came from. */
type Compound = {
	text: string
	start: number
	end: number
}

const GLOBAL_OPEN = ':global('

/**
 * Splits a CSS selector list on commas, ignoring commas inside pseudo-functions like `:is()`, `:not()`, `:has()`,
 * `:where()`, attribute selectors `[…]`, quoted strings and `\` escapes.
 */
export function splitSelectors(selectorList: string): string[] {
	const selectors: string[] = []
	let depth = 0
	let start = 0
	for (let index = 0; index < selectorList.length; index++) {
		const skipTo = literalEnd(selectorList, index)
		if (skipTo !== undefined) {
			index = skipTo - 1
			continue
		}
		const ch = selectorList[index]
		if (ch === '(' || ch === '[') depth++
		else if (ch === ')' || ch === ']') depth--
		else if (ch === ',' && depth === 0) {
			selectors.push(selectorList.slice(start, index))
			start = index + 1
		}
	}
	const last = selectorList.slice(start)
	if (last.trim()) selectors.push(last)
	return selectors
}

/** Splits one selector into its compounds, on the combinators (whitespace, `>`, `+`, `~`) outside brackets. */
function splitCompounds(selector: string): Compound[] {
	const compounds: Compound[] = []
	let depth = 0
	let start = -1
	for (let index = 0; index < selector.length; index++) {
		const skipTo = literalEnd(selector, index)
		if (skipTo !== undefined) {
			if (start === -1) start = index
			index = skipTo - 1
			continue
		}
		const ch = selector[index]
		if (ch === '(' || ch === '[') depth++
		else if (ch === ')' || ch === ']') depth--
		const isCombinator = depth === 0 && (/\s/.test(ch) || ch === '>' || ch === '+' || ch === '~')
		if (isCombinator) {
			if (start !== -1) compounds.push({ text: selector.slice(start, index), start, end: index })
			start = -1
		}
		else if (start === -1) start = index
	}
	if (start !== -1) compounds.push({ text: selector.slice(start), start, end: selector.length })
	return compounds
}

/** Returns the index just past the `)` that closes the `(` at `open`. */
function closingParenthesis(text: string, open: number): number {
	let depth = 0
	for (let index = open; index < text.length; index++) {
		const skipTo = literalEnd(text, index)
		if (skipTo !== undefined) {
			index = skipTo - 1
			continue
		}
		if (text[index] === '(') depth++
		else if (text[index] === ')' && --depth === 0) return index + 1
	}
	return text.length
}

/**
 * Replaces every `:global(x)` in `selector` with `x`, nested ones too.
 *
 * A list inside, `:global(.dark, .contrast)`, becomes `:is(.dark, .contrast)`.
 * Taken out as it is, its commas would split the selector around it in two, and the first part would lose the scope.
 * `:is()` takes the specificity of the most specific selector in it, so `:is(.dark, #app)` counts as an id everywhere, not only when `#app` is the one that matched.
 */
export function unwrapGlobal(selector: string): string {
	const open = selector.indexOf(GLOBAL_OPEN)
	if (open === -1) return selector
	const close = closingParenthesis(selector, open + GLOBAL_OPEN.length - 1)
	const inner = unwrapGlobal(selector.slice(open + GLOBAL_OPEN.length, close - 1))
	const unwrapped = splitSelectors(inner).length > 1 ? `:is(${inner})` : inner
	return selector.slice(0, open) + unwrapped + unwrapGlobal(selector.slice(close))
}

/**
 * Whether a compound at the start of a selector is about the document rather than the component:
 * `:global(...)`, `:root`, `html` or `body`.
 * The component's scope attribute sits on an element inside the body, so prefixing these can never match.
 * A compound starting with `&` counts too: it only shows up nested in a rule that isn't scoped (and at the top level it means `:root`).
 */
function isDocumentContext(compound: string): boolean {
	return compound.startsWith(GLOBAL_OPEN)
		|| compound.startsWith('&')
		|| /^:root(?![\w-])/.test(compound)
		|| /^(html|body)(?![\w-])/i.test(compound)
}

/**
 * Scopes one selector to a component by putting `prefix` in front of it.
 *
 * Compounds at the start that are about the document (`:global(...)`, `:root`, `html`, `body`) stay in front of the prefix,
 * so a theme class on `<html>` can style the component.
 * A selector made of nothing else, or one with a `::view-transition` pseudo-element (those only exist on the root), isn't scoped at all.
 * `:global()` anywhere else just has its wrapper removed, which leaves that part unscoped inside the component's scope.
 *
 * @example
 * ```ts
 * scopeSelector('.title', '[r="abc"]')                // '[r="abc"] .title'
 * scopeSelector(':global(.dark) .title', '[r="abc"]') // '.dark [r="abc"] .title'
 * scopeSelector(':root::view-transition-old(root)', '[r="abc"]') // unchanged
 * ```
 */
export function scopeSelector(selector: string, prefix: string): string {
	if (selector.includes('::view-transition')) return unwrapGlobal(selector)

	const compounds = splitCompounds(selector)
	const contextCount = compounds.findIndex((compound) => !isDocumentContext(compound.text))
	if (contextCount === -1) return unwrapGlobal(selector)
	if (contextCount === 0) return `${prefix} ${unwrapGlobal(selector)}`

	const lastContext = compounds[contextCount - 1]
	const firstScoped = compounds[contextCount]
	const context = selector.slice(0, lastContext.end)
	const combinator = selector.slice(lastContext.end, firstScoped.start).trim()
	const scoped = selector.slice(firstScoped.start)
	const parts = combinator
		? [context, combinator, prefix, scoped]
		: [context, prefix, scoped]
	return unwrapGlobal(parts.join(' '))
}
