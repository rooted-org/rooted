import { component, cssClass } from '@rooted/components'

import styles from './book-cover.css'
import { coverUrl } from './open-library.mts'

import type { Book } from './books.mts'

type BookCoverOptions = {
	book: Pick<Book, 'title' | 'author' | 'coverId'>
	large?: boolean
}

// Background and text colour pairs, picked so the text passes contrast on its background
const palette = [
	{ background: '#23324d', text: '#f2e9d8' },
	{ background: '#b5442e', text: '#fff7ee' },
	{ background: '#3f6b4a', text: '#f4f1e6' },
	{ background: '#e9e4d8', text: '#1a1a1a' },
	{ background: '#d9a441', text: '#2b1d05' },
	{ background: '#cfe3d6', text: '#1d3b2c' },
	{ background: '#1a1a1a', text: '#f5d547' },
	{ background: '#f1e6c8', text: '#3a2a12' },
	{ background: '#5b3e6b', text: '#f6eefa' },
]

/** The same title always lands on the same colours, so a book keeps its cover between visits. */
function coloursFor(title: string) {
	let hash = 0
	for (const character of title) hash = (hash * 31 + character.charCodeAt(0)) >>> 0
	return palette[hash % palette.length]
}

function surname(author: string) {
	return author.split(' ').at(-1) ?? author
}

/**
 * The book's cover from Open Library when it has a `coverId`, with a made-up cover underneath:
 * the title and the author's surname on a colour picked from the title.
 * The made-up one shows while the image loads, when it fails (offline, say), and for books without a cover id.
 */
export const BookCover = component<BookCoverOptions>({
	name: 'book-cover',
	styles,
	onMount({ append, element, options }) {
		const { book, large } = options
		const colours = coloursFor(book.title)

		function image(coverId: number | undefined) {
			if (!coverId) return null
			return element('img', {
				classes: styles.image,
				src: coverUrl(coverId, large ? 'L' : 'M'),
				alt: '',
				loading: 'lazy',
				on: {
					// Drop it so the made-up cover underneath shows instead of a broken image
					error: event => event.currentTarget.remove(),
				},
			})
		}

		append(element('div', {
			classes: [
				styles.cover,
				cssClass(large, styles.large),
			],
			style: {
				backgroundColor: colours.background,
				color: colours.text,
			},
			aria: {
				hidden: 'true',
			},
			children: [
				element('span', {
					classes: styles.coverTitle,
					textContent: book.title,
				}),
				element('span', {
					classes: styles.coverAuthor,
					textContent: surname(book.author),
				}),
				image(book.coverId),
			],
		}))
	},
})
