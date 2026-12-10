import { component } from '@rooted/components'
import { href, Link } from '@rooted/router'

import { BookRoute } from './_routes.mts'
import styles from './book-card.css'

import type { Book } from '../_shared/books.mts'
import type { ReadonlyState } from '@rooted/store'

export const BookCard = component<{ book: ReadonlyState<Book> }>({
	name: 'book-card',
	styles,
	onMount({ append, element, create, options }) {
		const { book } = options
		append(
			element('article', {
				classes: styles.card,
				draggable: true,
				dataSet: { id: String(book.id) },
				on: {
					dragstart(event) {
						event.dataTransfer?.setData('text/plain', String(book.id))
					},
				},
				children: [
					create(Link, {
						href: href.for(BookRoute, { id: book.id }),
						children: book.title,
					}),
					element('p', { classes: styles.author, textContent: book.author }),
					element('ul', {
						classes: styles.tags,
						children: [...book.tags].map(tag => element('li', { textContent: tag })),
					}),
				],
			}),
		)
	},
})
