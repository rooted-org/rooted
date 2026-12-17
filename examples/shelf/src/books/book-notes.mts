import { component } from '@rooted/components'
import { localStorage } from '@rooted/storage/web'

import { notesKey } from '../_shared/books.mts'

import styles from './book-notes.css'

/** A textarea that saves as you type. */
export const BookNotes = component<{ id: number }>({
	name: 'book-notes',
	styles,
	onMount({ append, element, options }) {
		const key = notesKey(options.id)
		append(element('textarea', {
			classes: styles.notes,
			rows: 10,
			placeholder: 'What stood out, quotes, where you left off…',
			aria: {
				label: 'Notes',
			},
			value: localStorage.get<string>(key),
			on: {
				input: event => localStorage.set(key, event.currentTarget.value),
			},
		}))
	},
})
