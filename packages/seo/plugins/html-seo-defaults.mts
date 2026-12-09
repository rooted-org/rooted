import { readFile } from 'node:fs/promises'
import path from 'node:path'

/** The site-wide title and description, as written in `index.html`. */
export type HtmlSeoDefaults = {
	title: string | undefined
	description: string | undefined
}

/**
 * The SEO settings from `rootedManifest` that the router needs at runtime too.
 * Leave one out and the runtime has no default for it.
 */
/** A whole `<meta>` tag, including quoted values that contain `>`. */
const META_TAG = /<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi
/** `name="description"`, as its own attribute, so `data-name` doesn't match. */
const DESCRIPTION_NAME = /\sname\s*=\s*(?:"description"|'description'|description(?=[\s/>]))/i
/** The `content` value, in whichever of the three quoting styles it's written. */
const CONTENT_ATTRIBUTE = /\scontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i

/**
 * Reads the `<title>` and the description meta out of the `<head>` of an HTML document.
 *
 * Regex, not a parser, so loading the config doesn't pull in a DOM library. It skips comments,
 * handles `>` inside quoted attribute values, and only looks at the head, so an `<svg><title>` in the body doesn't count.
 * Every pattern is linear, so no input makes it slow.
 */
export function readHtmlSeoDefaults(html: string): HtmlSeoDefaults {
	const withoutComments = html.replaceAll(/<!--[\s\S]*?(?:-->|$)/g, '')
	const head = /<head\b[\s\S]*?<\/head>/i.exec(withoutComments)?.[0] ?? withoutComments

	const title = /<title\b[^>]*>([^<]*)<\/title>/i.exec(head)?.[1]
	const description = head.match(META_TAG)
		?.find(tag => DESCRIPTION_NAME.test(tag))
		?.match(CONTENT_ATTRIBUTE)
		?.slice(1)
		.find(value => value !== undefined)

	return {
		title: title === undefined ? undefined : decodeEntities(title),
		description: description === undefined ? undefined : decodeEntities(description),
	}
}

/**
 * Reads the title and description out of the `index.html` in `root`, or `undefined` when there's no `index.html`.
 */
export async function readIndexHtmlSeoDefaults(root: string): Promise<HtmlSeoDefaults | undefined> {
	const html = await readFile(path.join(root, 'index.html'), 'utf8').catch(() => undefined)
	return html === undefined ? undefined : readHtmlSeoDefaults(html)
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'' }

function decodeEntities(text: string): string {
	return text.replaceAll(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity: string, code: string) => {
		if (code.startsWith('#x') || code.startsWith('#X')) return String.fromCodePoint(Number.parseInt(code.slice(2), 16))
		if (code.startsWith('#')) return String.fromCodePoint(Number.parseInt(code.slice(1), 10))
		return ENTITIES[code.toLowerCase()] ?? entity
	})
}
