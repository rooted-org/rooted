import { localStorage } from '@rooted/storage/web'
import { createStore } from '@rooted/store'

import { starterBooks } from './starter-books.mts'

export type Status = 'want' | 'reading' | 'done'
export const statuses: Status[] = ['want', 'reading', 'done']

/** How each status reads in the UI. The values stay short because they're in the URLs, `/status/done/`. */
export const statusLabels: Record<Status, string> = {
	want: 'To read',
	reading: 'Reading',
	done: 'Read',
}

export type LogEntry = { day: Date, pages: number }

export type Book = {
	id: number
	title: string
	author: string
	status: Status
	rating: number
	/** The book's length, when it's known. Without it there's no progress bar. */
	pages?: number
	/** Open Library's id for the cover image. Without it the book gets a made-up cover. */
	coverId?: number
	tags: Set<string>
	added: Date
	log: LogEntry[]
}

// What localStorage holds: JSON has no Set or Date, so those go in as an array and ISO strings
type StoredBook = Omit<Book, 'tags' | 'added' | 'log'> & {
	tags: string[]
	added: string
	log: { day: string, pages: number }[]
}

const storageKey = 'shelf:books'
/** Where a book's notes live in localStorage. */
export const notesKey = (id: number) => `shelf:notes:${id}`

function byId(list: Book[]) {
	return new Map(list.map(book => [book.id, book]))
}

/** Every book on the shelf, by id. */
export const books = createStore.from(() => {
	const stored = localStorage.get<StoredBook[]>(storageKey)
	const list = stored?.map((book): Book => ({
		...book,
		tags: new Set(book.tags),
		added: new Date(book.added),
		log: book.log.map(entry => ({ day: new Date(entry.day), pages: entry.pages })),
	})) ?? starterBooks()

	return byId(list)
})

books.on('change', ({ detail }) => {
	const list: StoredBook[] = [...detail.state.values()].map(book => ({
		...book,
		tags: [...book.tags],
		added: book.added.toISOString(),
		log: book.log.map(entry => ({ day: entry.day.toISOString(), pages: entry.pages })),
	}))
	localStorage.set(storageKey, list)
})

/** The books on one shelf, in the order they were added. */
export function booksWithStatus(status: Status) {
	return [...books.value.values()].filter(book => book.status === status)
}

/** Pages logged so far. */
export function pagesRead(book: { log: readonly { pages: number }[] }) {
	return book.log.reduce((total, entry) => total + entry.pages, 0)
}

/** How far along a book is, from 0 to 100, or `undefined` when its length isn't known. */
export function progress(book: { log: readonly { pages: number }[], pages?: number }) {
	if (!book.pages) return undefined
	return Math.min(100, Math.round(pagesRead(book) / book.pages * 100))
}

export type NewBook = Pick<Book, 'title' | 'author' | 'pages' | 'coverId'> & {
	tags: string[]
}

/** Puts a book on the "To read" shelf. */
export function addBook(book: NewBook) {
	books.update(shelf => {
		const id = Math.max(0, ...shelf.keys()) + 1
		shelf.set(id, {
			...book,
			id,
			status: 'want',
			rating: 0,
			tags: new Set(book.tags),
			added: new Date(),
			log: [],
		})
	})
}

export function moveBook(id: number, status: Status) {
	books.update(shelf => {
		const book = shelf.get(id)
		if (book) book.status = status
	})
}

export function rateBook(id: number, rating: number) {
	books.update(shelf => {
		const book = shelf.get(id)
		if (book) book.rating = rating
	})
}

export function logPages(id: number, entry: LogEntry) {
	books.update(shelf => {
		shelf.get(id)?.log.push(entry)
	})
}

/** Puts the starter books back and drops every note. A public demo needs a way back once someone empties the board. */
export function resetBooks() {
	for (const id of books.value.keys()) localStorage.removeItem(notesKey(id))
	books.update(() => byId(starterBooks()))
}

