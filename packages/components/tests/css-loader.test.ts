// @vitest-environment node
import { describe, expect, test } from 'vitest'

import { scopeCSS } from '../plugins/css-loader/scope.mts'

const scopeId = 'abc'

describe('scopeCSS()', () => {
	test('prefixes a plain selector with the scope attribute', () => {
		// Arrange
		const css = '.title { color: red }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('[r="abc"] .title { color: red }')
	})

	test('leaves a selector that is :global() from start to end unscoped', () => {
		// Arrange
		const css = ':global(h1) { margin: 0 }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('h1 { margin: 0 }')
	})

	test('puts the scope after a leading :global() so a theme class on the page can style the component', () => {
		// Arrange
		const css = ':global(.dark) .title { color: white }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('.dark [r="abc"] .title { color: white }')
	})

	test('keeps the combinator after a leading :global()', () => {
		// Arrange
		const css = ':global(body.dark) > .title { color: white }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('body.dark > [r="abc"] .title { color: white }')
	})

	test('unwraps :global() inside a scoped selector', () => {
		// Arrange
		const css = '.list :global(.is-active) { font-weight: bold }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('[r="abc"] .list .is-active { font-weight: bold }')
	})

	test('scopes every selector in a list that has a :global() in it', () => {
		// Arrange
		const css = ':global(body.dark) .title, .x { color: red }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('body.dark [r="abc"] .title, [r="abc"] .x { color: red }')
	})

	test('does not mistake a :global() followed by more of the selector for a whole-selector :global()', () => {
		// Arrange
		const css = ':global(.dark) .title:not(.muted) { color: white }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('.dark [r="abc"] .title:not(.muted) { color: white }')
	})

	test.each([
		[':root .title', ':root [r="abc"] .title'],
		['html[data-theme="dark"] .title', 'html[data-theme="dark"] [r="abc"] .title'],
		['body .title', 'body [r="abc"] .title'],
	])('puts the scope after a leading document selector: %s', (selector, expected) => {
		// Arrange
		const css = `${selector} { color: white }`

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe(`${expected} { color: white }`)
	})

	test('leaves a :root rule unscoped', () => {
		// Arrange
		const css = ':root { --accent: green }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe(':root { --accent: green }')
	})

	test('does not treat an element whose name starts with html or body as the document', () => {
		// Arrange
		const css = 'bodyguard .title { color: red }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('[r="abc"] bodyguard .title { color: red }')
	})

	test('leaves view transition rules unscoped, inside @media too', () => {
		// Arrange
		const css = [
			':root::view-transition-old(root) { animation: none }',
			'@media (prefers-reduced-motion: reduce) { ::view-transition-new(root) { animation: none } }',
		].join('\n')

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe([
			':root::view-transition-old(root) { animation: none }',
			'@media (prefers-reduced-motion: reduce) { ::view-transition-new(root) { animation: none } }',
		].join('\n'))
	})

	test('does not split on a + or ~ inside brackets', () => {
		// Arrange
		const css = ':global(.dark) li:nth-child(2n+1) [title~="a b"] { color: red }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('.dark [r="abc"] li:nth-child(2n+1) [title~="a b"] { color: red }')
	})

	test('unwraps :global() in a nested rule without prefixing it', () => {
		// Arrange
		const css = '.title { color: black; :global(.dark) & { color: white } }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('[r="abc"] .title { color: black; .dark & { color: white } }')
	})

	test('unwraps :global() in a rule nested inside @media inside a rule', () => {
		// Arrange
		const css = '.title { @media (width > 40rem) { :global(.dark) & { color: white } } }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('[r="abc"] .title { @media (width > 40rem) { .dark & { color: white } } }')
	})

	test('leaves a nested block without :global() exactly as written', () => {
		// Arrange
		const css = '.title {\n\tcolor: red;\n\t&:hover{ color: blue }\n\t:root & { color: green }\n}'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('[r="abc"] .title {\n\tcolor: red;\n\t&:hover{ color: blue }\n\t:root & { color: green }\n}')
	})

	test('scopes a rule nested in a :global() rule, which has no scope of its own', () => {
		// Arrange
		const css = ':global(.dark) { .title { color: white } }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('.dark { [r="abc"] .title { color: white } }')
	})

	test('scopes a rule nested in html or :root and keeps their declarations', () => {
		// Arrange
		const css = 'html { --gap: 1rem; .title { margin: 0 } }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('html { --gap: 1rem; [r="abc"] .title { margin: 0 } }')
	})

	test('puts the scope after & in a rule nested in an unscoped one', () => {
		// Arrange
		const css = ':global(.dark) { & .title { color: white } }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('.dark { & [r="abc"] .title { color: white } }')
	})

	test('leaves a nested &-only selector unscoped and scopes what is nested in it', () => {
		// Arrange
		const css = ':global(.dark) { &.contrast { .title { color: white } } }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('.dark { &.contrast { [r="abc"] .title { color: white } } }')
	})

	test('scopes a rule nested in @media inside an unscoped rule', () => {
		// Arrange
		const css = ':global(.dark) { @media print { .title { color: black } } }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('.dark { @media print { [r="abc"] .title { color: black } } }')
	})

	test('splits a list of scoped and unscoped selectors when they have nested rules', () => {
		// Arrange
		const css = '.card, :global(.panel) { color: red; .title { margin: 0 } }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('[r="abc"] .card { color: red; .title { margin: 0 } }\n.panel { color: red; [r="abc"] .title { margin: 0 } }')
	})

	test('keeps a list of scoped and unscoped selectors together without nested rules', () => {
		// Arrange
		const css = '.card, :global(.panel) { color: red }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('[r="abc"] .card, .panel { color: red }')
	})

	test('leaves a custom property with a block value in an unscoped rule alone', () => {
		// Arrange
		const css = ':root { --mixin: { color: red }; --gap: 1rem }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe(':root { --mixin: { color: red }; --gap: 1rem }')
	})

	test('keeps a } that closes nothing and carries on after it (#693)', () => {
		// Arrange
		const css = '.a {} } .b { color: red }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('[r="abc"] .a {} } [r="abc"] .b { color: red }')
	})

	test('keeps a string that is never closed as written (#693)', () => {
		// Arrange
		const css = '.a "'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('.a "')
	})

	test('does not split a selector list on a bracket inside quotes (#694)', () => {
		// Arrange
		const css = '[title=")"], .title { color: red }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('[r="abc"] [title=")"], [r="abc"] .title { color: red }')
	})

	test('does not split a selector list on an escaped comma (#694)', () => {
		// Arrange
		const css = '.a\\,b { color: red }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('[r="abc"] .a\\,b { color: red }')
	})

	test('finds the end of a :global() past a bracket inside quotes (#694)', () => {
		// Arrange
		const css = ':global([title=")"]) .b { color: red }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('[title=")"] [r="abc"] .b { color: red }')
	})

	test('wraps a list inside a leading :global() in :is() (#695)', () => {
		// Arrange
		const css = ':global(.dark, .contrast) .title { color: white }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe(':is(.dark, .contrast) [r="abc"] .title { color: white }')
	})

	test('wraps a list inside a later :global() in :is() (#695)', () => {
		// Arrange
		const css = '.list :global(.a, .b) { color: red }'

		// Act
		const result = scopeCSS(css, scopeId)

		// Assert
		expect(result).toBe('[r="abc"] .list :is(.a, .b) { color: red }')
	})
})
