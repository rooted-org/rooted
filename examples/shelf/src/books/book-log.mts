import { component } from '@rooted/components'
import { href, Link } from '@rooted/router'

import { books, logPages } from '../_shared/books.mts'
import { longDate, today } from '../_shared/dates.mts'
import { DayRoute } from '../log/_routes.mts'

import styles from './book-log.css'

/** The days a book was read, newest first, and a form to log another one. */
export const BookLog = component<{ id: number }>({
	name: 'book-log',
	styles,
	onMount({ append, element, create, options, signal }) {
		const list = element('ul', {
			classes: styles.list,
		})

		function entryRow(entry: { day: Date, pages: number }) {
			return element('li', {
				classes: styles.entry,
				children: [
					create(Link, {
						href: href.for(DayRoute, { day: entry.day }),
						children: longDate(entry.day),
					}),
					element('span', {
						classes: styles.pages,
						textContent: `${entry.pages} pages`,
					}),
				],
			})
		}

		function render() {
			const entries = books.value.get(options.id)?.log ?? []
			if (entries.length === 0) {
				list.replaceChildren(element('li', {
					classes: styles.empty,
					textContent: 'Nothing logged yet.',
				}))
				return
			}

			const newestFirst = [...entries].sort((a, b) => b.day.getTime() - a.day.getTime())
			list.replaceChildren(...newestFirst.map(entryRow))
		}

		const form = element('form', {
			classes: styles.form,
			on: {
				submit(event) {
					event.preventDefault()
					const data = new FormData(event.currentTarget)
					logPages(options.id, {
						day: new Date(String(data.get('day'))),
						pages: Number(data.get('pages')),
					})
					event.currentTarget.reset()
				},
			},
			children: [
				element('label', {
					classes: styles.field,
					children: [
						'Day',
						element('input', {
							type: 'date',
							name: 'day',
							required: true,
							value: today(),
						}),
					],
				}),
				element('label', {
					classes: styles.field,
					children: [
						'Pages',
						element('input', {
							type: 'number',
							name: 'pages',
							min: '1',
							required: true,
							classes: styles.pagesInput,
						}),
					],
				}),
				element('button', {
					classes: styles.submit,
					textContent: 'Log pages',
				}),
			],
		})

		render()
		books.on('change', signal, render)
		append(list, form)
	},
})
