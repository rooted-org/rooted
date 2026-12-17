import { component } from '@rooted/components'

import { books, booksWithStatus, moveBook, statuses, statusLabels, type Status } from '../_shared/books.mts'

import styles from './board.css'
import { BookCard } from './book-card.mts'

/** "8 books, 2 in progress." */
function summary() {
	const total = books.value.size
	const reading = booksWithStatus('reading').length
	return `${total} ${total === 1 ? 'book' : 'books'}, ${reading} in progress.`
}

/** The home page: one column per status. Drag a card to another column to move the book, or use the buttons on it. */
export const Board = component({
	name: 'board',
	styles,
	onMount({ append, element, create, signal }) {
		const columns = new Map<Status, { list: HTMLElement, count: HTMLElement }>()
		const intro = element('p', {
			classes: styles.intro,
		})

		function column(status: Status) {
			const list = element('div', {
				classes: styles.list,
			})
			const count = element('span', {
				classes: styles.count,
			})
			columns.set(status, { list, count })

			return element('section', {
				classes: styles.column,
				dataSet: {
					status,
				},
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
					element('h2', {
						classes: styles.heading,
						children: [
							statusLabels[status],
							count,
						],
					}),
					list,
				],
			})
		}

		function render() {
			intro.textContent = `${summary()} Drag a book to another column, or use the buttons under it.`
			for (const [status, { list, count }] of columns) {
				const shelf = booksWithStatus(status)
				count.textContent = String(shelf.length)
				list.replaceChildren(...shelf.map(book => create(BookCard, {
					book,
				})))
			}
		}

		append(
			element('h1', {
				textContent: 'Your shelf',
			}),
			intro,
			element('div', {
				classes: styles.wrapper,
				children: element('div', {
					classes: styles.board,
					children: statuses.map(column),
				}),
			}),
		)

		render()
		books.on('change', signal, render)
	},
})
