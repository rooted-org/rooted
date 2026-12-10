import { component } from '@rooted/components'

import { books, type Status } from '../_shared/books.mts'
import { BookCard } from '../books/book-card.mts'

export const StatusPage = component<{ status: Status }>({
	name: 'status-page',
	onMount({ append, element, create, options, signal }) {
		const list = element('div')
		function render() {
			list.replaceChildren(...[...books.value.values()]
				.filter(book => book.status === options.status)
				.map(book => create(BookCard, { book })))
		}
		render()
		books.on('change', signal, render)

		append(element('h1', { textContent: options.status }), list)
	},
})
