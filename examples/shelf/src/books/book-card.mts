import { component } from '@rooted/components'
import { href, Link } from '@rooted/router'

import { BookCover } from '../_shared/book-cover.mts'
import { progress } from '../_shared/books.mts'
import { StatusButtons } from '../_shared/status-buttons.mts'

import { BookRoute } from './_routes.mts'
import styles from './book-card.css'

import type { Book } from '../_shared/books.mts'
import type { ReadonlyState } from '@rooted/store'

/** `★★★★☆` for a rating of 4. */
function starText(rating: number) {
	return '★'.repeat(rating) + '☆'.repeat(5 - rating)
}

/** A book on the board: cover, title, author, how far along it is or its rating, and the status buttons. Drag it to move it. */
export const BookCard = component<{ book: ReadonlyState<Book> }>({
	name: 'book-card',
	styles,
	onMount({ append, element, create, options }) {
		const { book } = options
		const percent = progress(book)

		append(
			element('article', {
				classes: styles.card,
				draggable: true,
				dataSet: {
					id: String(book.id),
				},
				on: {
					dragstart(event) {
						event.dataTransfer?.setData('text/plain', String(book.id))
					},
				},
				children: [
					create(BookCover, {
						book,
					}),
					element('div', {
						classes: styles.details,
						children: [
							create(Link, {
								href: href.for(BookRoute, { id: book.id }),
								classes: styles.title,
								children: book.title,
							}),
							element('span', {
								classes: styles.author,
								textContent: book.author,
							}),
							book.status === 'reading' && percent !== undefined
								? element('div', {
									classes: styles.progress,
									children: [
										element('progress', {
											max: 100,
											value: percent,
											aria: {
												label: 'Progress',
											},
										}),
										`${percent}%`,
									],
								})
								: null,
							book.status === 'done' && book.rating > 0
								? element('span', {
									classes: styles.stars,
									textContent: starText(book.rating),
									role: 'img',
									aria: {
										label: `Rated ${book.rating} of 5`,
									},
								})
								: null,
							create(StatusButtons, {
								id: book.id,
							}),
						],
					}),
				],
			}),
		)
	},
})
