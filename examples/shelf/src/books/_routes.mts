import { route, token } from '@rooted/router/routes'

import { books } from '../_shared/books.mts'

export const BookRoute = route`/books/${token('id', Number)}/`({
	async resolve({ create, tokens }) {
		// A book that isn't on the shelf is a 404, not an empty page
		if (!books.value.has(tokens.id)) return
		const { BookPage } = await import('./book-page.mts')
		return create(BookPage, {
			id: tokens.id,
			tab: 'log',
		})
	},
	seo: ({ tokens }) => ({
		title: books.value.get(tokens.id)?.title ?? 'Book',
	}),
})

/** The same page with the notes open. The router builds the page again for it, see the gate in book-page.mts. */
export const BookNotesRoute = route`/${BookRoute}/notes/`({
	async resolve({ create, tokens }) {
		if (!books.value.has(tokens.id)) return
		const { BookPage } = await import('./book-page.mts')
		return create(BookPage, {
			id: tokens.id,
			tab: 'notes',
		})
	},
	seo: {
		title: 'Notes',
		noIndex: true,
	},
})
