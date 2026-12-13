import { component } from '@rooted/components'
import { navigate } from '@rooted/router'
import { sessionStorage } from '@rooted/storage/web'

import { addBook } from '../_shared/books.mts'

import styles from './add-book-dialog.css'

type Draft = { title: string, author: string, tags: string }
const draftKey = 'shelf:add-draft'

/**
 * Opens when the history entry says `modal: 'add-book'`, so Back closes it and Forward opens it again.
 * What you type is kept in sessionStorage until you save, so a reload doesn't lose it.
 */
export const AddBookDialog = component({
	name: 'add-book-dialog',
	styles,
	onMount({ append, element, on }) {
		const draft = sessionStorage.get<Draft>(draftKey)

		function field(label: string, name: keyof Draft, required: boolean) {
			return element('label', {
				children: [
					`${label} `,
					element('input', {
						name,
						required,
						value: draft?.[name],
					}),
				],
			})
		}

		const form = element('form', {
			method: 'dialog',
			classes: styles.form,
			children: [
				field('Title', 'title', true),
				field('Author', 'author', true),
				field('Tags, comma separated', 'tags', false),
				element('menu', {
					children: [
						element('button', { type: 'submit', textContent: 'Save' }),
						element('button', { type: 'button', textContent: 'Cancel', on: { click: () => history.back() } }),
					],
				}),
			],
			on: {
				input(event) {
					const data = new FormData(event.currentTarget)
					sessionStorage.set(draftKey, Object.fromEntries(data) as Draft)
				},
				submit(event) {
					const data = new FormData(event.currentTarget)
					addBook(
						String(data.get('title')),
						String(data.get('author')),
						String(data.get('tags')).split(',').map(tag => tag.trim()).filter(Boolean),
					)
					sessionStorage.removeItem(draftKey)
					event.currentTarget.reset()
					history.back()
				},
			},
		})

		const dialog = append(element('dialog', {
			classes: styles.dialog,
			on: {
				// Escape goes back through history too, or the entry stays and Forward would do nothing
				cancel(event) {
					event.preventDefault()
					history.back()
				},
			},
			children: [
				element('h2', { textContent: 'Add a book' }),
				form,
			],
		}))

		function sync() {
			const open = navigate.state<{ modal?: string }>()?.modal === 'add-book'
			if (open && !dialog.open) dialog.showModal()
			if (!open && dialog.open) dialog.close()
		}

		on('window', 'popstate', sync)
		sync()
	},
})
