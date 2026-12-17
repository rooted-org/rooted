/**
 * Book lookups against Open Library (openlibrary.org), the Internet Archive's free book catalogue.
 * No key needed. Their rules: real-time lookups for a person are fine, crawling and bulk downloads aren't,
 * and unidentified clients get about one request a second. See https://openlibrary.org/developers/api.
 */

/** What the add dialog can fill in from a match. Anything Open Library doesn't know is left out. */
export type BookMatch = {
	title: string
	author?: string
	pages?: number
	coverId?: number
}

type SearchResponse = {
	docs: {
		title: string
		author_name?: string[]
		number_of_pages_median?: number
		cover_i?: number
	}[]
}

const searchUrl = 'https://openlibrary.org/search.json'
const fields = 'title,author_name,number_of_pages_median,cover_i'

/**
 * Books whose title matches, best match first.
 * Throws when the request fails or is aborted, so the caller decides what an error looks like.
 */
export async function searchBooks(title: string, signal: AbortSignal): Promise<BookMatch[]> {
	const url = new URL(searchUrl)
	url.searchParams.set('title', title)
	url.searchParams.set('fields', fields)
	url.searchParams.set('limit', '5')

	const response = await fetch(url, { signal })
	if (!response.ok) throw new Error(`Open Library search failed with ${response.status}`)

	const { docs } = await response.json() as SearchResponse
	return docs.map(document_ => ({
		title: document_.title,
		author: document_.author_name?.[0],
		pages: document_.number_of_pages_median,
		coverId: document_.cover_i,
	}))
}

/**
 * Where a cover image lives. Covers are looked up by their id, not by ISBN:
 * ISBN lookups are capped at 100 per IP every 5 minutes, id lookups aren't.
 * `default=false` makes a missing cover a 404 instead of a blank image, so the image's error event fires.
 */
export function coverUrl(coverId: number, size: 'S' | 'M' | 'L') {
	return `https://covers.openlibrary.org/b/id/${coverId}-${size}.jpg?default=false`
}
