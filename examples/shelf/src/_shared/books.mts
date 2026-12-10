import { localStorage } from '@rooted/storage/web'
import { createStore } from '@rooted/store'

export type Status = 'want' | 'reading' | 'done'
export const statuses: Status[] = ['want', 'reading', 'done']

export type LogEntry = { day: Date, pages: number }

export type Book = {
	id: number
	title: string
	author: string
	status: Status
	rating: number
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

const starterBooks: Book[] = [
	{ id: 1, title: 'The Left Hand of Darkness', author: 'Ursula K. Le Guin', status: 'done', rating: 5, tags: new Set(['sf', 'classics']), added: new Date('2026-11-01'), log: [{ day: new Date('2026-11-02'), pages: 40 }] },
	{ id: 2, title: 'Piranesi', author: 'Susanna Clarke', status: 'reading', rating: 0, tags: new Set(['fantasy']), added: new Date('2026-12-01'), log: [] },
	{ id: 3, title: 'Thinking in Systems', author: 'Donella Meadows', status: 'want', rating: 0, tags: new Set(['nonfiction', 'systems']), added: new Date('2026-12-05'), log: [] },
]

/** Every book on the shelf, by id. */
export const books = createStore.from(() => {
	const stored = localStorage.get<StoredBook[]>(storageKey)
	const list = stored?.map((book): Book => ({
		...book,
		tags: new Set(book.tags),
		added: new Date(book.added),
		log: book.log.map(entry => ({ day: new Date(entry.day), pages: entry.pages })),
	})) ?? starterBooks

	return new Map(list.map(book => [book.id, book]))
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

export function addBook(title: string, author: string, tags: string[]) {
	books.update(shelf => {
		const id = Math.max(0, ...shelf.keys()) + 1
		shelf.set(id, { id, title, author, status: 'want', rating: 0, tags: new Set(tags), added: new Date(), log: [] })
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
