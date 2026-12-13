import type { Window } from 'happy-dom'

/** Attributes that hold one URL. */
const urlAttributes = ['href', 'src', 'action', 'formaction', 'poster', 'data']
/** Attributes where a URL can sit somewhere inside the value. */
const embeddedUrlAttributes = ['srcset', 'imagesrcset', 'style']

/**
 * Writes the document out as HTML, doctype included, with every URL on the made-up `origin` made root-relative.
 * The origin would point at the visitor's own machine. Vite's preload helper writes its links that way,
 * and so does anything else built from `import.meta.url`, like an image's `srcset` or an `og:image` the app sets.
 *
 * Covered: single-URL attributes (`href`, `src`, `action`, `formaction`, `poster`, `data`), a `<meta>` tag's `content`,
 * and every occurrence inside `srcset`, `imagesrcset` and inline `style`. Text content isn't touched,
 * so a URL the app writes into a sentence stays as it is.
 */
export function serialize(document: Window['document'], origin: string): string {
	const prefix = `${origin}/`

	for (const attribute of urlAttributes) {
		for (const element of document.querySelectorAll(`[${attribute}^="${prefix}"]`)) {
			element.setAttribute(attribute, element.getAttribute(attribute)!.slice(origin.length))
		}
	}
	for (const element of document.querySelectorAll(`meta[content^="${prefix}"]`)) {
		element.setAttribute('content', element.getAttribute('content')!.slice(origin.length))
	}
	for (const attribute of embeddedUrlAttributes) {
		for (const element of document.querySelectorAll(`[${attribute}*="${prefix}"]`)) {
			element.setAttribute(attribute, element.getAttribute(attribute)!.replaceAll(prefix, '/'))
		}
	}

	const doctype = document.doctype ? `<!DOCTYPE ${document.doctype.name}>\n` : ''
	return doctype + document.documentElement.outerHTML
}
