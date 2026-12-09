import { originalPositionFor, TraceMap } from '@jridgewell/trace-mapping'
import { describe, test, expect } from 'vitest'

import { rootedMarkdown, type MarkdownPluginOptions } from '../plugins/markdown.mts'

import type { SourceMapInput } from '@jridgewell/trace-mapping'
import type { Plugin, ResolvedConfig } from 'vite'

type TransformHook = (this: unknown, code: string, id: string) => Promise<{ code: string, map?: unknown } | undefined>

/** Drives the plugin's hooks the way Vite would, without booting Vite. */
function transformer(command: ResolvedConfig['command'] = 'serve', options?: MarkdownPluginOptions) {
	const plugin = rootedMarkdown(options) as Plugin & { transform: TransformHook }
	const configResolved = plugin.configResolved as (config: ResolvedConfig) => void
	configResolved.call(plugin, { command } as ResolvedConfig)
	return (code: string, id: string) => plugin.transform.call(plugin, code, id)
}

/** Evaluates the emitted module so tests assert on real exports, not on source text. */
async function evaluate(code: string) {
	const module = await import(`data:text/javascript,${encodeURIComponent(code)}`) as {
		frontmatter: Record<string, unknown>
		html: string
		default: { frontmatter: Record<string, unknown>, html: string }
	}
	return module
}

const source = `---
title: About us
tags: [one, two]
---

# Hello

Some *emphasis* and a [link](https://example.com).
`

describe('rootedMarkdown()', () => {
	test('is named so it shows up in vite plugin output', () => {
		// Act
		const plugin = rootedMarkdown()

		// Assert
		expect(plugin.name).toBe('vite-plugin:rooted-markdown')
	})

	test('extracts frontmatter and renders the body', async () => {
		// Act
		const result = await transformer()(source, '/src/about.md')

		// Assert
		expect(result).toBeDefined()
		const module = await evaluate(result!.code)
		expect(module.frontmatter).toEqual({ title: 'About us', tags: ['one', 'two'] })
		expect(module.html).toContain('<h1>Hello</h1>')
		expect(module.html).toContain('<em>emphasis</em>')
		expect(module.html).toContain('href="https://example.com"')
	})

	test('the frontmatter block itself is not rendered into the html', async () => {
		// Act
		const result = await transformer()(source, '/src/about.md')

		// Assert
		const module = await evaluate(result!.code)
		expect(module.html).not.toContain('About us')
	})

	test('exports html by name so a module namespace is a valid Markdown source', async () => {
		// Act
		const result = await transformer()(source, '/src/about.md')

		// Assert: what `create(Markdown, { source: await import('./about.md') })` relies on
		const module = await evaluate(result!.code)
		expect(typeof module.html).toBe('string')
		expect(module.default).toEqual({ frontmatter: module.frontmatter, html: module.html })
	})

	test('handles a file with no frontmatter', async () => {
		// Act
		const result = await transformer()('# Just a heading\n', '/src/plain.md')

		// Assert
		const module = await evaluate(result!.code)
		expect(module.frontmatter).toEqual({})
		expect(module.html).toContain('<h1>Just a heading</h1>')
	})

	test('ignores files that are not markdown', async () => {
		// Act
		const result = await transformer()('body {}', '/src/styles.css')

		// Assert
		expect(result).toBeUndefined()
	})

	test('leaves query-suffixed imports for vite to handle', async () => {
		// Arrange
		const transform = transformer()

		// Act
		const raw = await transform(source, '/src/about.md?raw')
		const url = await transform(source, '/src/about.md?url')

		// Assert
		expect(raw).toBeUndefined()
		expect(url).toBeUndefined()
	})

	test('does not minify when serving', async () => {
		// Act
		const result = await transformer('serve')(source, '/src/about.md')

		// Assert
		const module = await evaluate(result!.code)
		expect(module.html).toContain('\n')
	})

	test('minifies when building', async () => {
		// Act
		const result = await transformer('build')(source, '/src/about.md')

		// Assert
		const module = await evaluate(result!.code)
		expect(module.html).not.toContain('\n')
		expect(module.html).toContain('<h1>Hello</h1>')
	})

	test('the minify option overrides the command', async () => {
		// Act
		const served = await transformer('serve', { minify: true })(source, '/src/about.md')
		const built = await transformer('build', { minify: false })(source, '/src/about.md')

		// Assert
		expect((await evaluate(served!.code)).html).not.toContain('\n')
		expect((await evaluate(built!.code)).html).toContain('\n')
	})

	test('escapes content that would otherwise break the emitted module', async () => {
		// Arrange
		const tricky = '---\ntitle: "quote \\" and `tick`"\n---\n\nA line with `code` and "quotes".\n'

		// Act
		const result = await transformer()(tricky, '/src/tricky.md')

		// Assert
		const module = await evaluate(result!.code)
		expect(module.frontmatter['title']).toBe('quote " and `tick`')
		expect(module.html).toContain('<code>code</code>')
	})
})

/** The 1-based line in the markdown that the first occurrence of `needle` in the emitted module maps back to. */
function sourceLineOf(result: { code: string, map?: unknown }, needle: string): number | null {
	const index = result.code.indexOf(needle)
	const before = result.code.slice(0, index).split('\n')
	const position = { line: before.length, column: before.at(-1)!.length }
	return originalPositionFor(new TraceMap(result.map as SourceMapInput), position).line
}

describe('rootedMarkdown() source maps', () => {
	test('maps the frontmatter export to the top of the file', async () => {
		// Act
		const result = await transformer()(source, '/src/about.md')

		// Assert
		expect(sourceLineOf(result!, 'export const frontmatter')).toBe(1)
	})

	test('maps each block\'s html to the line it was written on', async () => {
		// Act
		const result = await transformer()(source, '/src/about.md')

		// Assert
		expect(sourceLineOf(result!, '<h1>Hello')).toBe(6)
		expect(sourceLineOf(result!, '<p>Some')).toBe(8)
	})

	test('still maps blocks to their lines when the html is minified', async () => {
		// Act
		const result = await transformer('build')(source, '/src/about.md')

		// Assert
		expect(sourceLineOf(result!, '<h1>Hello')).toBe(6)
		expect(sourceLineOf(result!, '<p>Some')).toBe(8)
	})

	test('keeps the lines right in a file with Windows line endings', async () => {
		// Act
		const result = await transformer()(source.replaceAll('\n', '\r\n'), '/src/about.md')

		// Assert
		expect(sourceLineOf(result!, '<p>Some')).toBe(8)
	})

	test('names the markdown file as the source and carries its content', async () => {
		// Act
		const result = await transformer()(source, '/src/about.md')

		// Assert
		const map = result!.map as { sources: string[], sourcesContent: string[] }
		expect(map.sources).toEqual(['/src/about.md'])
		expect(map.sourcesContent[0]).toContain('# Hello')
	})

	test('renders the same html block by block as it would in one go', async () => {
		// Arrange: a reference-style link, whose definition sits in a different block than its use
		const markdown = 'See [the docs][docs].\n\n- one\n- two\n\n[docs]: https://example.com\n'

		// Act
		const module = await evaluate((await transformer()(markdown, '/src/refs.md'))!.code)

		// Assert
		expect(module.html).toBe('<p>See <a href="https://example.com">the docs</a>.</p>\n<ul>\n<li>one</li>\n<li>two</li>\n</ul>\n')
	})
})
