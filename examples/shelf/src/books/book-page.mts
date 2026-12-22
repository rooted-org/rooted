import { component, cssClass } from '@rooted/components'
import { gate, href, Link } from '@rooted/router'

import { BookCover } from '../_shared/book-cover.mts'
import { books, pagesRead, progress, rateBook } from '../_shared/books.mts'
import { icon } from '../_shared/icons.mts'
import { StarRating } from '../_shared/star-rating.mts'
import { StatusButtons } from '../_shared/status-buttons.mts'
import { TagRoute } from '../tags/_routes.mts'

import { BookNotesRoute, BookRoute } from './_routes.mts'
import { BookLog } from './book-log.mts'
import { BookNotes } from './book-notes.mts'
import styles from './book-page.css'

export type BookTab = 'log' | 'notes'

/** One book: the big cover, its shelf, rating and tags, then the reading log or the notes. */
export const BookPage = component<{ id: number, tab: BookTab }>({
	name: 'book-page',
	styles,
	onMount({ append, element, create, options, signal }) {
		const book = books.value.get(options.id)
		if (!book) return

		const progressRow = element('div', {
			classes: styles.progress,
		})

		function renderProgress() {
			const current = books.value.get(options.id)
			const percent = current ? progress(current) : undefined
			if (!current || percent === undefined) {
				progressRow.replaceChildren()
				return
			}

			progressRow.replaceChildren(
				element('progress', {
					max: 100,
					value: percent,
					aria: {
						label: 'Progress',
					},
				}),
				`${pagesRead(current)} of ${current.pages} pages`,
			)
		}

		function tabHref(target: BookTab) {
			if (target === 'notes') return href.for(BookNotesRoute, { id: options.id })
			return href.for(BookRoute, { id: options.id })
		}

		function tab(label: string, target: BookTab) {
			return create(Link, {
				href: tabHref(target),
				classes: [
					styles.tab,
					cssClass(options.tab === target, styles.current),
				],
				aria: {
					current: options.tab === target ? 'page' : null,
				},
				children: label,
			})
		}

		append(
			create(Link, {
				href: href.path('/'),
				classes: styles.back,
				children: [
					icon(element, 'back', 14),
					'Your shelf',
				],
			}),
			element('div', {
				classes: styles.hero,
				children: [
					create(BookCover, {
						book,
						large: true,
					}),
					element('div', {
						classes: styles.info,
						children: [
							element('h1', {
								textContent: book.title,
							}),
							element('p', {
								classes: styles.author,
								textContent: book.author,
							}),
							create(StatusButtons, {
								id: book.id,
								labelled: true,
							}),
							progressRow,
							element('div', {
								classes: styles.meta,
								children: [
									create(StarRating, {
										value: book.rating,
										onRate: value => rateBook(book.id, value),
									}),
									...[...book.tags].map(tag => create(Link, {
										href: href.for(TagRoute, { rest: tag }),
										classes: styles.tag,
										children: `# ${tag}`,
									})),
								],
							}),
						],
					}),
				],
			}),
			element('section', {
				classes: styles.panel,
				children: [
					element('nav', {
						classes: styles.tabs,
						children: [
							tab('Reading log', 'log'),
							tab('Notes', 'notes'),
						],
					}),
					// Both routes render this page, the gates decide which half shows
					gate(BookRoute, ({ id }) => create(BookLog, { id })),
					gate(BookNotesRoute, ({ id }) => create(BookNotes, { id })),
				],
			}),
		)

		renderProgress()
		books.on('change', signal, renderProgress)
	},
})
