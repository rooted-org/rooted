import { scopeSelector, splitSelectors, unwrapGlobal } from './selector.mts'

/**
 * Returns the index of the closing `}` that matches the opening `{` at `start - 1`.
 * Skips comments and strings to avoid false positives.
 */
function findBlockEnd(css: string, start: number): number {
	let depth = 1
	let index = start
	while (index < css.length && depth > 0) {
		const ch = css[index]
		if (ch === '/' && css[index + 1] === '*') {
			const end = css.indexOf('*/', index + 2)
			index = end === -1 ? css.length : end + 2
			continue
		}
		switch (ch) {
			case '"':
			case '\'': {
				const q = ch
				index++
				while (index < css.length && css[index] !== q) {
					if (css[index] === '\\') index++
					index++
				}
				break
			}
			case '{': {
				depth++
				break
			}
			case '}': {
				depth--
				break
			}
		}
		if (depth > 0) index++
	}
	return index
}

/**
 * Transforms a CSS string so that every qualified rule selector is prefixed with `[r="${scopeId}"] `, producing a flat,
 * well-supported stylesheet.
 *
 * - `@keyframes` and `@font-face` blocks are passed through unchanged.
 * - `@media`, `@supports`, `@container`, `@layer` etc. are recurse-processed.
 * - Each selector goes through {@link scopeSelector}, which knows about `:global()`, `:root` and view transitions.
 * - Nested rules (CSS nesting) aren't prefixed, they're relative to a rule that already is.
 *   Only their `:global()` wrappers are taken off: `:global(.dark) &` inside `.title { }` becomes `.dark &`.
 *   Nesting works in all modern browsers (Chrome 112+, Firefox 117+, Safari 16.5+).
 */
export function scopeCSS(css: string, scopeId: string): string {
	return scopeRules(css, `[r="${scopeId}"]`, false)
}

/**
 * The rules in `css`, at the top level of a stylesheet or of an at-rule (`nested` is `false`),
 * or inside another rule's block, where the selectors are relative to it (`nested` is `true`).
 */
function scopeRules(css: string, prefix: string, nested: boolean): string {
	let result = ''
	let index = 0

	while (index < css.length) {
		// Preserve leading whitespace / newlines
		const wsStart = index
		while (index < css.length && /\s/.test(css[index])) index++
		result += css.slice(wsStart, index)
		if (index >= css.length) break

		// Preserve block comments
		if (css[index] === '/' && css[index + 1] === '*') {
			const end = css.indexOf('*/', index + 2)
			if (end === -1) {
				result += css.slice(index)
				break
			}
			result += css.slice(index, end + 2)
			index = end + 2
			continue
		}

		// Collect prelude (selector or at-rule keyword + params) until `{` or `;`
		let prelude = ''
		while (index < css.length && css[index] !== '{' && css[index] !== '}') {
			// Inline comment inside prelude
			if (css[index] === '/' && css[index + 1] === '*') {
				const end = css.indexOf('*/', index + 2)
				if (end === -1) {
					prelude += css.slice(index)
					index = css.length
					break
				}
				prelude += css.slice(index, end + 2)
				index = end + 2
				continue
			}
			// String inside prelude (e.g. @charset "UTF-8" or content: "…")
			if (css[index] === '"' || css[index] === '\'') {
				const q = css[index]
				prelude += q
				index++
				while (index < css.length && css[index] !== q) {
					if (css[index] === '\\') prelude += css[index++]
					prelude += css[index++]
				}
				prelude += css[index++]
				continue
			}
			// Simple @statements like @import …; @charset …; @layer name;
			if (css[index] === ';') {
				prelude += css[index++]
				break
			}
			prelude += css[index++]
		}

		// Simple statement (no block), emit as-is.
		if (index >= css.length || css[index] === '}' || prelude.trimEnd().endsWith(';')) {
			result += prelude
			continue
		}

		// css[index] === '{', consume and capture block content.
		index++ // skip '{'
		const blockEnd = findBlockEnd(css, index)
		const blockContent = css.slice(index, blockEnd)
		index = blockEnd + 1 // skip '}'

		const trimmedPrelude = prelude.trim()

		if (/^@(-webkit-|-moz-|-ms-)?keyframes\b/.test(trimmedPrelude)
			|| /^@font-face\b/i.test(trimmedPrelude)) {
			// Pass through unchanged. Selectors inside are percentages or from/to.
			result += trimmedPrelude + ' {' + blockContent + '}'
		}
		else if (trimmedPrelude.startsWith('@')) {
			// Conditional group rules (@media, @supports, @container, @layer, …)
			// Recurse into the block so the rules inside get prefixed
			result += trimmedPrelude + ' {' + scopeRules(blockContent, prefix, nested) + '}'
		}
		else {
			// Qualified rule. Prefix each selector in the list, or only unwrap `:global()` in a nested one.
			const selectors = splitSelectors(trimmedPrelude)
				.map((selector) => selector.trim())
				.filter(Boolean)
				.map((selector) => nested ? unwrapGlobal(selector) : scopeSelector(selector, prefix))
			result += selectors.join(', ') + ' {' + scopeNestedRules(blockContent, prefix) + '}'
		}
	}

	return result
}

/**
 * A rule's block: declarations, and maybe nested rules.
 * Only a block with a `:global(` in it goes through {@link scopeRules}, so everything else stays exactly as written.
 */
function scopeNestedRules(block: string, prefix: string): string {
	return block.includes(':global(') ? scopeRules(block, prefix, true) : block
}
