import { Marked } from 'marked'
import { describe, expect, test } from 'vitest'

import { rootedMarkdown } from '../plugins/markdown.mts'

import type { Plugin, ResolvedConfig } from 'vite'

type TransformHook = (this: unknown, code: string, id: string) => Promise<{ code: string } | undefined>
type EmittedModule = { frontmatter: unknown, html: string }

/** Transforms one file the way Vite would and evaluates the module it emits. */
async function load(markdown: string, command: ResolvedConfig['command'] = 'serve'): Promise<EmittedModule> {
	const plugin = rootedMarkdown() as Plugin & { transform: TransformHook }
	const configResolved = plugin.configResolved as (config: ResolvedConfig) => void
	configResolved.call(plugin, { command } as ResolvedConfig)
	const result = await plugin.transform.call(plugin, markdown, '/src/page.md')
	return await import(`data:text/javascript,${encodeURIComponent(result!.code)}`) as EmittedModule
}

/** What marked renders for the same body in one go, which the block-by-block output has to equal. */
function renderedInOneGo(body: string): string {
	return new Marked().parse(body) as string
}

describe('rootedMarkdown(), files that are easy to get wrong', () => {
	test.each([
		['tab-indented code and list items', '# Title\n\n\tcode\n\n-\titem\n'],
		['a reference link defined after it is used', 'See [the site][site].\n\n[site]: https://example.com\n'],
		['no newline at the end', 'hello'],
		['an html block with markdown inside', '<div>\n*not emphasis*\n</div>\n\nparagraph\n'],
		['a line separator character', 'one two\n'],
	])('renders %s the same as marked does', async (_name, markdown) => {
		// Act
		const module = await load(markdown)

		// Assert
		expect(module.html).toBe(renderedInOneGo(markdown))
	})

	test('an empty file gives empty html and no frontmatter', async () => {
		// Act
		const module = await load('')

		// Assert
		expect(module).toMatchObject({ frontmatter: {}, html: '' })
	})

	test('a file with only frontmatter gives empty html', async () => {
		// Act
		const module = await load('---\ntitle: Empty\n---\n')

		// Assert
		expect(module).toMatchObject({ frontmatter: { title: 'Empty' }, html: '' })
	})

	test('a byte order mark in front of the frontmatter is ignored', async () => {
		// Act
		const module = await load('﻿---\ntitle: Marked\n---\n# Hi\n')

		// Assert
		expect(module.frontmatter).toEqual({ title: 'Marked' })
		expect(module.html).toBe('<h1>Hi</h1>\n')
	})

	test('a yaml date in the frontmatter arrives as an ISO string, not a Date', async () => {
		// Act
		const module = await load('---\npublished: 2024-01-02\n---\nbody\n')

		// Assert
		expect(module.frontmatter).toEqual({ published: '2024-01-02T00:00:00.000Z' })
	})

	test('minifying keeps the whitespace inside a code block', async () => {
		// Act
		const module = await load('```\n  a   b\n\n\n  c\n```\n', 'build')

		// Assert
		expect(module.html).toBe('<pre><code>  a   b\n\n\n  c\n</code></pre>')
	})

	test('minifying keeps the whitespace inside a textarea', async () => {
		// Act
		const module = await load('<textarea>\n  keep\n</textarea>\n', 'build')

		// Assert
		expect(module.html).toBe('<textarea>\n  keep\n</textarea>')
	})

	test('a file that opens with a --- rule keeps its first section in the html', async () => {
		// Act
		const module = await load('---\n\nSome intro\n\n---\n\nBody\n')

		// Assert
		expect(module.frontmatter).toEqual({})
		expect(module.html).toBe(renderedInOneGo('---\n\nSome intro\n\n---\n\nBody\n'))
	})

	test('a frontmatter block that is a yaml list is kept as markdown, so frontmatter is always an object', async () => {
		// Act
		const module = await load('---\n- a\n- b\n---\nBody\n')

		// Assert
		expect(module.frontmatter).toEqual({})
		expect(module.html).toContain('<li>a</li>')
	})
})

describe('rootedMarkdown(), frontmatter fences that would run code', () => {
	test.each(['js', 'javascript', 'JS', 'coffee'])('a ---%s block is a build error and runs nothing', async (fence) => {
		// Arrange
		const probe = globalThis as { markdownFrontmatterRan?: boolean }
		delete probe.markdownFrontmatterRan
		const markdown = `---${fence}\n{ ran: (globalThis.markdownFrontmatterRan = true) }\n---\n# Hi\n`

		// Act
		const loading = load(markdown)

		// Assert
		await expect(loading).rejects.toThrow('/src/page.md: frontmatter must be YAML or JSON')
		expect(probe.markdownFrontmatterRan).toBeUndefined()
	})

	test('a ---json block still becomes the frontmatter', async () => {
		// Act
		const module = await load('---json\n{ "title": "Hi" }\n---\nBody\n')

		// Assert
		expect(module.frontmatter).toEqual({ title: 'Hi' })
	})
})
