import { component } from '@rooted/components'
import { href, Link } from '@rooted/router'

import { books } from '../_shared/books.mts'
import { BookRoute } from '../books/_routes.mts'

const dayOf = (date: Date) => date.toISOString().slice(0, 10)

export const DayPage = component<{ day: Date }>({
	name: 'day-page',
	onMount({ append, element, create, options }) {
		const entries = [...books.value.values()].flatMap(book => book.log
			.filter(entry => dayOf(entry.day) === dayOf(options.day))
			.map(entry => ({ book, pages: entry.pages })))

		append(
			element('h1', { textContent: options.day.toDateString() }),
			entries.length === 0
				? element('p', { textContent: 'Nothing logged on this day.' })
				: element('ul', {
					children: entries.map(({ book, pages }) => element('li', {
						children: [
							create(Link, { href: href.for(BookRoute, { id: book.id }), children: book.title }),
							` - ${pages} pages`,
						],
					})),
				}),
		)
	},
})
