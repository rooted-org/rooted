import { component } from '@rooted/components'
import { navigate } from '@rooted/router'

import { books, moveBook, statuses, type Status } from '../_shared/books.mts'

import { AddBookDialog } from './add-book-dialog.mts'
import styles from './board.css'
import { BookCard } from './book-card.mts'

const labels: Record<Status, string> = {
	want: 'Want to read',
	reading: 'Reading',
	done: 'Done',
}

/** The home page: one column per status. Drag a card to another column to move the book. */
export const Board = component({
	name: 'board',
	styles,
	onMount({ append, element, create, signal }) {
		const columns = new Map<Status, HTMLElement>()

		function column(status: Status) {
			const list = element('div', { classes: styles.list })
			columns.set(status, list)

			return element('section', {
				classes: styles.column,
				dataSet: { status },
				on: {
					dragover(event) {
						event.preventDefault()
					},
					drop(event) {
						event.preventDefault()
						const id = Number(event.dataTransfer?.getData('text/plain'))
						if (id) moveBook(id, status)
					},
				},
				children: [
					element('h2', { textContent: labels[status] }),
					list,
				],
			})
		}

		function render() {
			for (const [status, list] of columns) {
				list.replaceChildren(...[...books.value.values()]
					.filter(book => book.status === status)
					.map(book => create(BookCard, { book })))
			}
		}

		append(
			element('div', {
				classes: styles.wrapper,
				children: [
					element('button', {
						textContent: 'Add a book',
						// History state instead of a URL, so Back closes the dialog
						on: { click: () => navigate({ modal: 'add-book' }) },
					}),
					element('div', {
						classes: styles.board,
						children: statuses.map(column),
					}),
				],
			}),
			create(AddBookDialog),
		)

		render()
		books.on('change', signal, render)
	},
})
