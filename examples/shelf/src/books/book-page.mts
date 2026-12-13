import { component } from '@rooted/components'
import { gate, href, Link } from '@rooted/router'

import { books, logPages, rateBook } from '../_shared/books.mts'
import { StarRating } from '../_shared/star-rating.mts'
import { DayRoute } from '../log/_routes.mts'
import { TagRoute } from '../tags/_routes.mts'

import { BookNotesRoute, BookRoute } from './_routes.mts'
import { BookNotes } from './book-notes.mts'
import styles from './book-page.css'

export const BookPage = component<{ id: number }>({
	name: 'book-page',
	styles,
	onMount({ append, element, create, options, signal }) {
		const book = books.value.get(options.id)
		if (!book) return

		const log = element('ul')
		function renderLog() {
			const entries = books.value.get(options.id)?.log ?? []
			log.replaceChildren(...entries.map(entry => element('li', {
				children: [
					create(Link, {
						href: href.for(DayRoute, { day: entry.day }),
						children: entry.day.toDateString(),
					}),
					` - ${entry.pages} pages`,
				],
			})))
		}
		renderLog()
		books.on('change', signal, renderLog)

		append(
			element('h1', { textContent: book.title }),
			element('p', { textContent: `by ${book.author}` }),
			create(StarRating, {
				value: book.rating,
				onRate: value => rateBook(book.id, value),
			}),
			element('p', {
				children: [...book.tags].map(tag => create(Link, {
					href: href.for(TagRoute, { rest: tag }),
					children: `#${tag} `,
				})),
			}),
			element('h2', { textContent: 'Reading log' }),
			log,
			element('form', {
				classes: styles.log,
				on: {
					submit(event) {
						event.preventDefault()
						const data = new FormData(event.currentTarget)
						logPages(book.id, {
							day: new Date(String(data.get('day'))),
							pages: Number(data.get('pages')),
						})
					},
				},
				children: [
					element('input', {
						type: 'date',
						name: 'day',
						required: true,
						aria: {
							label: 'Day',
						},
						value: today(),
					}),
					element('input', {
						type: 'number',
						name: 'pages',
						min: '1',
						required: true,
						aria: {
							label: 'Pages',
						},
					}),
					element('button', {
						textContent: 'Log pages',
					}),
				],
			}),
			element('nav', {
				children: [
					create(Link, { href: href.for(BookRoute, { id: book.id }), children: 'Overview' }),
					' | ',
					create(Link, { href: href.for(BookNotesRoute, { id: book.id }), children: 'Notes' }),
				],
			}),
			// Both routes render this page, the gate decides whether the notes show
			gate(BookNotesRoute, ({ id }) => create(BookNotes, { id })),
		)
	},
})

/** Today's date the way a date input writes it, `yyyy-mm-dd`. */
function today(): string {
	return new Date().toISOString().slice(0, 10)
}
