import { component } from '@rooted/components'
import { href, Link } from '@rooted/router'

import { BookCover } from '../_shared/book-cover.mts'
import { books } from '../_shared/books.mts'
import { dayOf, longDate } from '../_shared/dates.mts'
import { BookRoute } from '../books/_routes.mts'

import styles from './day-page.css'

/** Everything read on one day. */
export const DayPage = component<{ day: Date }>({
	name: 'day-page',
	styles,
	onMount({ append, element, create, options }) {
		const entries = [...books.value.values()].flatMap(book => book.log
			.filter(entry => dayOf(entry.day) === dayOf(options.day))
			.map(entry => ({ book, pages: entry.pages })))

		const list = element('ul', {
			classes: styles.list,
			children: entries.map(({ book, pages }) => element('li', {
				classes: styles.entry,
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
								textContent: `${pages} pages`,
							}),
						],
					}),
				],
			})),
		})

		append(
			element('h1', {
				textContent: longDate(options.day, true),
			}),
			entries.length === 0
				? element('p', {
					classes: styles.empty,
					textContent: 'Nothing logged on this day.',
				})
				: list,
		)
	},
})
