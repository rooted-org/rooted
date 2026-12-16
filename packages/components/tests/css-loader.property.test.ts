// @vitest-environment node
import fc from 'fast-check'
import { describe, expect, test } from 'vitest'

import { scopeCSS } from '../plugins/css-loader/scope.mts'

/**
 * Property tests for `scopeCSS`. The examples in css-loader.test.ts pin down single cases,
 * these generate selectors, declarations and at-rules and check what has to hold for all of them.
 * A failure prints the seed and the smallest input that still fails.
 */

const scopeId = 'abc'
const prefix = '[r="abc"]'

/** What the scoper does to `:global(x)` outside the leading context: drop the wrapper. The generated ones never nest. */
function unwrap(selector: string): string {
	return selector.replaceAll(/:global\(([^()]*)\)/g, '$1')
}

/** A generated selector, and what it should come out as. */
type SelectorCase = {
	source: string
	expected: string
}

const typeSelector = fc.constantFrom('a', 'li', 'p', 'button', 'svg', 'html-card', 'bodyguard', 'body-text')
const simpleSelector = fc.constantFrom(
	'.title',
	'.card-body',
	'#main',
	'[data-state="open"]',
	'[title~="a b"]',
	'[href^="https:"]',
	':hover',
	':nth-child(2n+1)',
	':not(.a, .b)',
	':is(.a .b)',
	':has(> img)',
	'::before',
)
const compound = fc.tuple(fc.option(typeSelector), fc.array(simpleSelector, { maxLength: 3 }))
	.filter(([type, simple]) => type !== null || simple.length > 0)
	.map(([type, simple]) => (type ?? '') + simple.join(''))
/** A compound further along, which may have a `:global()` in it, or be one. */
const laterCompound = fc.oneof(
	compound,
	compound.map((text) => `${text}:global(.is-active)`),
	fc.constant(':global(.is-active)'),
)
/** A compound about the document rather than the component. These stay in front of the scope. */
const contextCompound = fc.constantFrom(
	':root',
	':root.dark',
	'html',
	'html.dark',
	'body',
	'body[data-theme="dark"]',
	':global(.dark)',
	':global(html.dark)',
	':global([data-theme="dark"])',
)
const combinator = fc.constantFrom(' ', ' > ', ' + ', ' ~ ', '\n\t')

/** Joins compounds with generated combinators, so `a > b c` as well as `a b c`. */
function joinWith(compounds: string[], combinators: string[]): string {
	return compounds.reduce((joined, part, index) => index === 0 ? part : joined + combinators[index - 1] + part, '')
}

function collapse(whitespace: string): string {
	return whitespace.trim() === '' ? ' ' : ` ${whitespace.trim()} `
}

const scopedSelector: fc.Arbitrary<SelectorCase> = fc.record({
	context: fc.array(contextCompound, { maxLength: 2 }),
	first: compound,
	rest: fc.array(laterCompound, { maxLength: 2 }),
	combinators: fc.array(combinator, { minLength: 4, maxLength: 4 }),
}).map(({ context, first, rest, combinators }) => {
	const contextText = joinWith(context, combinators)
	const scopedText = joinWith([first, ...rest], combinators.slice(1))
	if (context.length === 0) return { source: scopedText, expected: `${prefix} ${unwrap(scopedText)}` }

	const between = combinators.at(-1)!
	return {
		source: contextText + between + scopedText,
		expected: unwrap(contextText) + collapse(between) + `${prefix} ${unwrap(scopedText)}`,
	}
})
/** Only document context, or a view transition: neither can be inside the component, so neither gets the scope. */
const unscopedSelector: fc.Arbitrary<SelectorCase> = fc.oneof(
	fc.array(contextCompound, { minLength: 1, maxLength: 2 }).map((context) => context.join(' ')),
	fc.constantFrom('::view-transition-old(root)', ':root::view-transition-group(*)', ':global(html)::view-transition-new(card)'),
).map((source) => ({ source, expected: unwrap(source) }))
const anySelector = fc.oneof(scopedSelector, unscopedSelector)

/** Declarations that look like structure to a careless parser: braces and semicolons in strings, urls and comments. */
const declaration = fc.constantFrom(
	'color: red;',
	'--gap: 1rem;',
	'content: "}";',
	'content: \'{\';',
	'content: "\\"}";',
	'font-family: "a;b", serif;',
	'background: url("data:image/svg+xml;utf8,<svg></svg>");',
	'/* } { ; */',
	'margin: 0 !important;',
)
const block = fc.array(declaration, { maxLength: 4 }).map((declarations) => ` ${declarations.join(' ')} `)

const rule = fc.tuple(fc.array(anySelector, { minLength: 1, maxLength: 3 }), block)
	.map(([selectors, body]) => ({
		source: `${selectors.map(({ source }) => source).join(',\n')} {${body}}`,
		expected: `${selectors.map(({ expected }) => expected).join(', ')} {${body}}`,
	}))

const conditionalPrelude = fc.constantFrom(
	'@media (min-width: 40em)',
	'@media screen and (width > 600px)',
	'@supports (content: "{")',
	'@supports selector(:has(a))',
	'@layer components',
	'@container card (width > 400px)',
)

describe('scopeCSS() properties', () => {
	test('scopes every selector in a list, keeping leading document context in front of the scope', () => {
		fc.assert(fc.property(rule, ({ source, expected }) => {
			// Act
			const result = scopeCSS(source, scopeId)

			// Assert
			expect(result).toBe(expected)
		}))
	})

	test('never leaves a :global() in the output', () => {
		fc.assert(fc.property(fc.array(rule, { maxLength: 4 }), (rules) => {
			// Arrange
			const css = rules.map(({ source }) => source).join('\n')

			// Act
			const result = scopeCSS(css, scopeId)

			// Assert
			expect(result).not.toContain(':global(')
		}))
	})

	test('scopes a stylesheet the same as each of its rules on its own', () => {
		const separator = fc.constantFrom('', '\n', '\n\n', ' /* between */ ')
		fc.assert(fc.property(fc.array(fc.tuple(rule, separator), { maxLength: 4 }), (parts) => {
			// Arrange
			const pieces = parts.map(([{ source }, before]) => before + source)

			// Act
			const result = scopeCSS(pieces.join(''), scopeId)

			// Assert
			expect(result).toBe(pieces.map((piece) => scopeCSS(piece, scopeId)).join(''))
		}))
	})

	test('scopes the rules inside a conditional at-rule the same as at the top level', () => {
		fc.assert(fc.property(conditionalPrelude, fc.array(rule, { minLength: 1, maxLength: 3 }), (prelude, rules) => {
			// Arrange
			const inner = rules.map(({ source }) => `\n\t${source}`).join('') + '\n'

			// Act
			const result = scopeCSS(`${prelude} {${inner}}`, scopeId)

			// Assert
			expect(result).toBe(`${prelude} {${scopeCSS(inner, scopeId)}}`)
		}))
	})

	test('passes @keyframes, @font-face and statements through as written', () => {
		const passThrough = fc.constantFrom(
			'@keyframes spin { from { rotate: 0 } to { rotate: 1turn } }',
			'@-webkit-keyframes fade { 0% { opacity: 0 } 100% { opacity: 1 } }',
			'@font-face { font-family: "Brand"; src: url("brand.woff2") format("woff2") }',
			'@import "theme.css" layer(theme);',
			'@layer reset, components;',
			'@charset "UTF-8";',
		)
		fc.assert(fc.property(fc.array(passThrough, { minLength: 1, maxLength: 4 }), (statements) => {
			// Arrange
			const css = statements.join('\n')

			// Act
			const result = scopeCSS(css, scopeId)

			// Assert
			expect(result).toBe(css)
		}))
	})

	test('only unwraps :global() in a rule nested in a scoped rule, and adds no second scope', () => {
		const nested = fc.tuple(laterCompound, fc.constantFrom('&', '& ', '')).map(([text, ampersand]) => ampersand + text)
		fc.assert(fc.property(scopedSelector, nested, block, ({ source, expected }, child, body) => {
			// Arrange
			const css = `${source} { color: black; :global(.dark) & { color: white } ${child} {${body}} }`

			// Act
			const result = scopeCSS(css, scopeId)

			// Assert
			expect(result).toBe(`${expected} { color: black; .dark & { color: white } ${unwrap(child)} {${body}} }`)
		}))
	})

	// #688: a rule nested in a :global()/:root/html/body block isn't scoped, so it styles the whole app.
	test.skip('scopes a rule nested in a rule that has no scope of its own (#688)', () => {
		fc.assert(fc.property(unscopedSelector, compound, ({ source }, child) => {
			// Arrange
			const css = `${source} { ${child} { color: white } }`

			// Act
			const result = scopeCSS(css, scopeId)

			// Assert
			expect(result).toContain(prefix)
		}))
	})

	// #693: a `}` with no `{` before it never moves the parser on, so the build or dev server hangs on a typo.
	test.skip('returns for any input, balanced or not (#693)', () => {
		const piece = fc.constantFrom('.a', ' ', '{', '}', ';', '"', '(', ')', '/*', '*/', ',', ':global(', '@media x')
		fc.assert(fc.property(fc.string({ unit: piece, maxLength: 12 }), (css) => {
			// Act
			const result = scopeCSS(css, scopeId)

			// Assert
			expect(typeof result).toBe('string')
		}))
	})

	// #694: splitting a selector list or a :global() counts brackets inside quotes and escapes, so the rest of the list loses its scope.
	test.skip('scopes every selector in a list, whatever is quoted or escaped in it (#694)', () => {
		const tricky = fc.constantFrom('[title=")"]', '[title="("]', '[title="a,b"]', '[data-x=\']\']', '.a\\,b', '.w-1\\/2')
		fc.assert(fc.property(tricky, compound, (quoted, other) => {
			// Arrange
			const css = `${quoted}, ${other} { color: red }`

			// Act
			const result = scopeCSS(css, scopeId)

			// Assert
			expect(result).toBe(`${prefix} ${quoted}, ${prefix} ${other} { color: red }`)
		}))
	})

	// #695: `:global(.a, .b) .c` comes out as `.a, .b [r] .c`, so `.a` on its own styles the whole app.
	test.skip('gives every selector the scope when a leading :global() holds a list (#695)', () => {
		const list = fc.array(fc.constantFrom('.dark', '.contrast', '[data-theme="dark"]'), { minLength: 2, maxLength: 3 })
		fc.assert(fc.property(list, compound, (themes, child) => {
			// Arrange
			const css = `:global(${themes.join(', ')}) ${child} { color: red }`

			// Act
			const result = scopeCSS(css, scopeId)

			// Assert
			const selectors = result.slice(0, result.indexOf(' {')).split(/,(?![^(]*\))/)
			expect(selectors.every((selector) => selector.includes(prefix))).toBe(true)
		}))
	})
})
