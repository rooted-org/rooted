import matter from 'gray-matter'
import MagicString from 'magic-string'

import type { SourceMap } from 'magic-string'
import type { Marked, TokensList } from 'marked'

/** What the plugin's transform hands back to Vite. */
export type MarkdownModule = {
	code: string
	map: SourceMap
}

/**
 * Builds the JavaScript module for one markdown file, with a source map back to the markdown.
 *
 * The module is written over the markdown itself with `magic-string`: the frontmatter block becomes the `frontmatter` export,
 * and every top-level block (a heading, a paragraph, a list) is replaced by its own rendered HTML inside the `html` string.
 * So each block's HTML maps to the line it came from, which is what devtools and error overlays point at.
 *
 * Minifying can merge or drop markup across blocks (optional end tags, whitespace between them),
 * so blocks are minified one by one and only kept apart when that gives the same result as minifying the whole.
 * When it doesn't, the whole `html` maps to the first line of the body instead. The output is the same either way.
 *
 * @param source - The markdown file's content.
 * @param id - The module id, used as the map's source.
 * @param marked - The plugin's private `Marked` instance.
 * @param minify - Minifies HTML, or hands it back as it is when minifying is off.
 */
export async function renderMarkdownModule(
	source: string,
	id: string,
	marked: Marked,
	minify: (html: string) => Promise<string>,
): Promise<MarkdownModule> {
	// marked normalises line endings before lexing, so token offsets only line up with normalised source
	const markdown = source.replaceAll(/\r\n?/g, '\n')
	const { data, content } = readFrontmatter(markdown, id)
	const bodyStart = markdown.length - content.length

	const tokens = marked.lexer(content)
	const blocks = await renderBlocks(tokens, marked, minify)

	const output = new MagicString(markdown)
	const opening = `export const frontmatter = ${JSON.stringify(data)}\nexport const html = "`
	if (bodyStart > 0) output.overwrite(0, bodyStart, opening)
	else output.prepend(opening)

	let offset = bodyStart
	for (const { raw, html } of blocks) {
		const end = offset + raw.length
		if (end > offset) replace(output, offset, end, escapeForString(html))
		offset = end
	}
	output.append('"\nexport default { frontmatter, html }')

	return {
		code: output.toString(),
		map: output.generateMap({ source: id, includeContent: true, hires: 'boundary' }),
	}
}

/**
 * Splits off the frontmatter, but only when the block between the fences is a YAML mapping.
 * A file can open with a `---` thematic break, and the prose up to the next one is valid YAML too (a string),
 * which would otherwise disappear into `frontmatter` and out of the page.
 */
function readFrontmatter(markdown: string, id: string): { data: Record<string, unknown>, content: string } {
	const { data, content } = matter(markdown, { engines: codeEngines(id) })
	const isMapping = typeof data === 'object' && data !== null && !Array.isArray(data)
	return isMapping ? { data, content } : { data: {}, content: markdown }
}

/**
 * gray-matter picks its parser from the opening fence, and `---js` (or `---javascript`, `---coffee`) would run the block as code.
 * Markdown is content, often written by someone who can't run code in the build, so those fences are a build error instead.
 */
function codeEngines(id: string): Record<string, () => never> {
	const refuse = (): never => {
		throw new Error(`[@rooted/markdown] ${id}: frontmatter must be YAML or JSON. A code fence like \`---js\` would run as code at build time, so it isn't supported.`)
	}
	return { javascript: refuse, coffee: refuse }
}

/** A piece of the markdown body and the HTML that replaces it. */
type RenderedBlock = { raw: string, html: string }

/** Each top-level token rendered on its own, so it can take the place of its own markdown. */
async function renderBlocks(
	tokens: TokensList,
	marked: Marked,
	minify: (html: string) => Promise<string>,
): Promise<RenderedBlock[]> {
	// Reference-style links are defined anywhere in the file, so every block needs the whole list
	const blocks = tokens.map(token => ({
		raw: token.raw,
		html: marked.parser(Object.assign([token], { links: tokens.links })),
	}))
	const minified = await Promise.all(blocks.map(async block => ({ ...block, html: await minify(block.html) })))
	const whole = await minify(blocks.map(block => block.html).join(''))
	if (minified.map(block => block.html).join('') === whole) return minified

	// Minifying the blocks apart changed the result, so map the whole html to where the body starts
	return [{ raw: blocks.map(block => block.raw).join(''), html: whole }]
}

function replace(output: MagicString, start: number, end: number, content: string): void {
	if (content === '') output.remove(start, end)
	else output.overwrite(start, end, content)
}

/** The inside of a double-quoted string literal, quotes left off. */
function escapeForString(html: string): string {
	return JSON.stringify(html).slice(1, -1)
}
