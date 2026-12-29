import { component } from '@rooted/components'

import { books } from '../_shared/books.mts'
import { BookGrid } from '../books/book-grid.mts'

/** The books that have every one of the tags in the URL. */
export const TagPage = component<{ tags: string[] }>({
	name: 'tag-page',
	onMount({ append, element, create, options }) {
		const matches = [...books.value.values()].filter(book => options.tags.every(tag => book.tags.has(tag)))
		append(
			element('h1', {
				textContent: options.tags.map(tag => `# ${tag}`).join(' + '),
			}),
			create(BookGrid, {
				books: matches,
				empty: 'No book has all of these tags.',
			}),
		)
	},
})
