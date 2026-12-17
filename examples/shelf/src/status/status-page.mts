import { component } from '@rooted/components'

import { books, booksWithStatus, statusLabels, type Status } from '../_shared/books.mts'
import { BookGrid } from '../books/book-grid.mts'

/** One shelf on its own, as a grid. */
export const StatusPage = component<{ status: Status }>({
	name: 'status-page',
	onMount({ append, element, create, options, signal }) {
		const grid = element('div')

		function render() {
			grid.replaceChildren(create(BookGrid, {
				books: booksWithStatus(options.status),
				empty: 'Nothing on this shelf yet.',
			}))
		}

		append(
			element('h1', {
				textContent: statusLabels[options.status],
			}),
			grid,
		)

		render()
		books.on('change', signal, render)
	},
})
