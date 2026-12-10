import { component } from '@rooted/components'
import { localStorage } from '@rooted/storage/web'

/** A textarea that saves as you type. */
export const BookNotes = component<{ id: number }>({
	name: 'book-notes',
	onMount({ append, element, options }) {
		const key = `shelf:notes:${options.id}`
		append(element('textarea', {
			rows: 8,
			cols: 60,
			aria: { label: 'Notes' },
			defaultValue: localStorage.get<string>(key) ?? '',
			on: {
				input: event => localStorage.set(key, event.currentTarget.value),
			},
		}))
	},
})
