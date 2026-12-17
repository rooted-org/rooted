import { component } from '@rooted/components'
import { navigate } from '@rooted/router'
import { sessionStorage } from '@rooted/storage/web'

import { addBook } from '../_shared/books.mts'

import styles from './add-book-dialog.css'

type Draft = { title: string, author: string, tags: string, pages: string }
const draftKey = 'shelf:add-draft'

type FieldOptions = {
	required?: boolean
	type?: 'text' | 'number'
	min?: string
	hint?: string
}

/**
 * Opens when the history entry says `modal: 'add-book'`, so Back closes it and Forward opens it again.
 * What you type is kept in sessionStorage until you save, so a reload doesn't lose it.
 */
export const AddBookDialog = component({
	name: 'add-book-dialog',
	styles,
	onMount({ append, element, on }) {
		const draft = sessionStorage.get<Draft>(draftKey)

		function hintFor(text: string | undefined) {
			if (!text) return null
			return element('span', {
				classes: styles.hint,
				textContent: text,
			})
		}

		function field(label: string, name: keyof Draft, options: FieldOptions = {}) {
			return element('label', {
				classes: styles.field,
				children: [
					label,
					element('input', {
						name,
						type: options.type ?? 'text',
						min: options.min,
						required: options.required ?? false,
						value: draft?.[name],
					}),
					hintFor(options.hint),
				],
			})
		}

		const form = element('form', {
			method: 'dialog',
			classes: styles.form,
			children: [
				field('Title', 'title', {
					required: true,
				}),
				field('Author', 'author', {
					required: true,
				}),
				field('Tags', 'tags', {
					hint: 'Comma separated, like sf, classics.',
				}),
				field('Pages', 'pages', {
					type: 'number',
					min: '1',
					hint: 'Optional. With it, the board shows how far along you are.',
				}),
				element('div', {
					classes: styles.actions,
					children: [
						element('button', {
							type: 'button',
							classes: styles.cancel,
							textContent: 'Cancel',
							on: {
								click: () => history.back(),
							},
						}),
						element('button', {
							type: 'submit',
							classes: styles.save,
							textContent: 'Save',
						}),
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
						Number(data.get('pages')) || undefined,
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
