import { component } from '@rooted/components'
import { application } from '@rooted/components/application'
import { router } from '@rooted/router/application'

import { Sidebar } from './_layout/sidebar.mts'
import { appRoutes } from './_routes.g.mts'
import { resetBooks } from './_shared/books.mts'
import styles from './application.css'
import { AddBookDialog } from './books/add-book-dialog.mts'
import { Board } from './books/board.mts'
import { NotFound } from './not-found.mts'

const Router = router({
	home: Board,
	notFound: NotFound,
	...appRoutes,
})

export const Application = component({
	name: 'shelf-app',
	styles,
	onMount({ append, element, create }) {
		const footer = element('footer', {
			classes: styles.footer,
			children: [
				element('span', {
					textContent: 'Your books stay in this browser.',
				}),
				element('span', {
					children: [
						'Covers and book lookups come from ',
						element('a', {
							href: 'https://openlibrary.org/',
							textContent: 'Open Library',
						}),
						', so your browser asks the Internet Archive for them.',
					],
				}),
				element('button', {
					type: 'button',
					classes: styles.reset,
					textContent: 'Reset demo data',
					on: {
						click() {
							if (confirm('Put the starter books back? Books you added and your notes are removed.')) resetBooks()
						},
					},
				}),
				element('span', {
					children: [
						'An example app for ',
						element('a', {
							href: 'https://rooted-org.github.io/rooted/',
							textContent: 'rooted',
						}),
					],
				}),
			],
		})

		append(element('div', {
			classes: styles.shell,
			children: [
				element('aside', {
					classes: styles.side,
					children: create(Sidebar),
				}),
				element('main', {
					children: create(Router, {
						viewTransition: true,
					}),
				}),
				footer,
				// Here rather than on the board, so "Add a book" works from every page
				create(AddBookDialog),
			],
		}))
	},
})

application(Application)
