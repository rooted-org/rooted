import { component } from '@rooted/components'

import { BookCard } from './book-card.mts'
import styles from './book-grid.css'

import type { Book } from '../_shared/books.mts'
import type { ReadonlyState } from '@rooted/store'

type BookGridOptions = {
	books: ReadonlyState<Book>[]
	/** Shown instead of the grid when there are no books. */
	empty: string
}

/** Book cards in as many columns as fit. The status and tag pages use it. */
export const BookGrid = component<BookGridOptions>({
	name: 'book-grid',
	styles,
	onMount({ append, element, create, options }) {
		if (options.books.length === 0) {
			append(element('p', {
				classes: styles.empty,
				textContent: options.empty,
			}))
			return
		}

		append(element('div', {
			classes: styles.grid,
			children: options.books.map(book => create(BookCard, {
				book,
			})),
		}))
	},
})
