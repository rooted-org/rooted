import { stringEnd } from './literal.mts'
import { findBlockEnd } from './scope.block.mts'
import { scopeSelector, splitSelectors, unwrapGlobal } from './selector.mts'

/**
 * Transforms a CSS string so that every qualified rule selector is prefixed with `[r="${scopeId}"] `, producing a flat,
 * well-supported stylesheet.
 *
 * - `@keyframes` and `@font-face` blocks are passed through unchanged.
 * - `@media`, `@supports`, `@container`, `@layer` etc. are recurse-processed.
 * - Each selector goes through {@link scopeSelector}, which knows about `:global()`, `:root` and view transitions.
 * - Rules nested in a scoped rule (CSS nesting) aren't prefixed, they're relative to a rule that already is.
 *   Only their `:global()` wrappers are taken off: `:global(.dark) &` inside `.title { }` becomes `.dark &`.
 * - Rules nested in a rule that isn't scoped (`:global(.dark) { }`, `:root { }`, `html { }`) are scoped the way a top-level one is,
 *   with `&` counting as document context: `.title` and `& .title` in `:global(.dark) { }` become `[r="id"] .title` and `& [r="id"] .title`.
 *   A selector list with scoped and unscoped parts is split in two rules, so each part gets the nested rules it needs.
 *   Nesting works in all modern browsers (Chrome 112+, Firefox 117+, Safari 16.5+).
 */
export function scopeCSS(css: string, scopeId: string): string {
	return scopeRules(css, `[r="${scopeId}"]`, false)
}

/**
 * The rules in `css`, at the top level of a stylesheet or of an at-rule, or inside another rule's block.
 * `inScope` is `true` inside a rule that already has the scope: selectors there are relative to it, so they're only unwrapped.
 * Everywhere else they're scoped.
 */
function scopeRules(css: string, prefix: string, inScope: boolean): string {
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
				// Slicing rather than adding a character at a time, so a string that's never closed can't read past the end
				const end = stringEnd(css, index)
				prelude += css.slice(index, end)
				index = end
				continue
			}
			// Simple @statements like @import …; @charset …; @layer name;
			if (css[index] === ';') {
				prelude += css[index++]
				break
			}
			prelude += css[index++]
		}

		// A `}` that closes nothing (a typo, a bad merge). Blocks are cut off before their own `}`, so any one seen here is stray.
		// Keep it, so the browser drops the rule it breaks the same way it would have without us, and move past it.
		if (css[index] === '}') {
			result += prelude + '}'
			index++
			continue
		}

		// Simple statement (no block), emit as-is.
		if (index >= css.length || prelude.trimEnd().endsWith(';')) {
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
			result += trimmedPrelude + ' {' + scopeRules(blockContent, prefix, inScope) + '}'
		}
		else if (inScope) {
			// Relative to a scoped rule: only unwrap `:global()`.
			const selectors = splitSelectors(trimmedPrelude)
				.map((selector) => selector.trim())
				.filter(Boolean)
				.map((selector) => unwrapGlobal(selector))
			result += selectors.join(', ') + ' {' + scopeNestedRules(blockContent, prefix, true) + '}'
		}
		else if (trimmedPrelude.startsWith('--')) {
			// A custom property whose value is a `{ }` block, not a rule.
			result += prelude + '{' + blockContent + '}'
		}
		else {
			result += scopeRule(trimmedPrelude, blockContent, prefix)
		}
	}

	return result
}

/**
 * A qualified rule that isn't inside a scoped one: each selector is scoped, and the nested rules follow from that.
 * A selector that stays unscoped (`:global(.dark)`, `:root`) needs its nested rules scoped, a scoped one doesn't,
 * so a list with both is written as two rules when their blocks come out different.
 */
function scopeRule(prelude: string, block: string, prefix: string): string {
	const selectors = splitSelectors(prelude)
		.map((selector) => selector.trim())
		.filter(Boolean)
		.map((selector) => scopeSelector(selector, prefix))
	const scoped = selectors.filter((selector) => selector.includes(prefix))
	const unscoped = selectors.filter((selector) => !selector.includes(prefix))

	const scopedBlock = scopeNestedRules(block, prefix, true)
	const unscopedBlock = scopeNestedRules(block, prefix, false)
	if (unscoped.length === 0) return selectors.join(', ') + ' {' + scopedBlock + '}'
	if (scoped.length === 0 || scopedBlock === unscopedBlock) return selectors.join(', ') + ' {' + unscopedBlock + '}'
	return scoped.join(', ') + ' {' + scopedBlock + '}\n' + unscoped.join(', ') + ' {' + unscopedBlock + '}'
}

/**
 * A rule's block: declarations, and maybe nested rules.
 * In a scoped rule, only a block with a `:global(` in it goes through {@link scopeRules}, so everything else stays exactly as written.
 */
function scopeNestedRules(block: string, prefix: string, inScope: boolean): string {
	if (inScope && !block.includes(':global(')) return block
	return scopeRules(block, prefix, inScope)
}
