import { component } from '@rooted/components'

import { books } from '../_shared/books.mts'
import { BookCard } from '../books/book-card.mts'

export const TagPage = component<{ tags: string[] }>({
	name: 'tag-page',
	onMount({ append, element, create, options }) {
		const matches = [...books.value.values()].filter(book => options.tags.every(tag => book.tags.has(tag)))
		append(
			element('h1', { textContent: `Tagged ${options.tags.join(' + ')}` }),
			matches.length === 0
				? element('p', { textContent: 'No book has all of these tags.' })
				: element('div', { children: matches.map(book => create(BookCard, { book })) }),
		)
	},
})
