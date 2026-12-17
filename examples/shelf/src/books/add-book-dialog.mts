import { component } from '@rooted/components'
import { navigate } from '@rooted/router'
import { sessionStorage } from '@rooted/storage/web'

import { addBook } from '../_shared/books.mts'

import styles from './add-book-dialog.css'
import { TitleSearch } from './title-search.mts'

import type { BookMatch } from '../_shared/open-library.mts'

type Draft = { title: string, author: string, tags: string, pages: string, coverId: string }
const draftKey = 'shelf:add-draft'

type InputOptions = {
	required?: boolean
	type?: 'text' | 'number' | 'hidden'
	min?: string
}

/**
 * Opens when the history entry says `modal: 'add-book'`, so Back closes it and Forward opens it again.
 * What you type is kept in sessionStorage until you save, so a reload doesn't lose it.
 */
export const AddBookDialog = component({
	name: 'add-book-dialog',
	styles,
	onMount({ append, element, create, on }) {
		const draft = sessionStorage.get<Draft>(draftKey)

		function hintFor(text: string | undefined) {
			if (!text) return null
			return element('span', {
				classes: styles.hint,
				textContent: text,
			})
		}

		function input(name: keyof Draft, options: InputOptions = {}) {
			return element('input', {
				name,
				type: options.type ?? 'text',
				min: options.min,
				required: options.required ?? false,
				value: draft?.[name],
			})
		}

		function field(label: string, control: HTMLInputElement, hint?: string) {
			return element('label', {
				classes: styles.field,
				children: [
					label,
					control,
					hintFor(hint),
				],
			})
		}

		function optionalNumber(value: FormDataEntryValue | null) {
			return Number(value) || undefined
		}

		const author = input('author', {
			required: true,
		})
		const pages = input('pages', {
			type: 'number',
			min: '1',
		})
		// Not something you type: it's set when you pick a match, and cleared when you change the title after that
		const coverId = input('coverId', {
			type: 'hidden',
		})

		function fillIn(match: BookMatch) {
			author.value = match.author ?? author.value
			pages.value = match.pages ? String(match.pages) : pages.value
			coverId.value = match.coverId ? String(match.coverId) : ''
			saveDraft()
		}

		function saveDraft() {
			const data = new FormData(form)
			sessionStorage.set(draftKey, Object.fromEntries(data) as Draft)
		}

		const form = element('form', {
			method: 'dialog',
			classes: styles.form,
			children: [
				create(TitleSearch, {
					value: draft?.title,
					onPick: fillIn,
					onEdit: () => {
						coverId.value = ''
					},
				}),
				field('Author', author),
				field('Tags', input('tags'), 'Comma separated, like sf, classics.'),
				field('Pages', pages, 'Optional. With it, the board shows how far along you are.'),
				coverId,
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
				input: saveDraft,
				submit(event) {
					const data = new FormData(event.currentTarget)
					addBook({
						title: String(data.get('title')),
						author: String(data.get('author')),
						tags: String(data.get('tags')).split(',').map(tag => tag.trim()).filter(Boolean),
						pages: optionalNumber(data.get('pages')),
						coverId: optionalNumber(data.get('coverId')),
					})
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
