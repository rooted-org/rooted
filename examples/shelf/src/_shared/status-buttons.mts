import { component, cssClass } from '@rooted/components'

import { books, moveBook, statuses, statusLabels, type Status } from './books.mts'
import { icon } from './icons.mts'
import styles from './status-buttons.css'

type StatusButtonsOptions = {
	id: number
	/** Show the words under the icons. Without them each button only has an `aria-label`. */
	labelled?: boolean
}

/**
 * Three toggle buttons, one per shelf, with the current one pressed. Clicking another moves the book.
 * This is how a book moves on a phone or with a keyboard, where drag and drop doesn't work.
 */
export const StatusButtons = component<StatusButtonsOptions>({
	name: 'status-buttons',
	styles,
	onMount({ append, element, options, signal }) {
		const { id, labelled } = options

		function button(status: Status) {
			return element('button', {
				type: 'button',
				classes: [
					styles.button,
					cssClass(labelled, styles.labelled),
				],
				aria: {
					label: labelled ? null : statusLabels[status],
				},
				on: {
					click: () => moveBook(id, status),
				},
				children: [
					icon(element, status, labelled ? 18 : 14),
					labelled ? statusLabels[status] : undefined,
				],
			})
		}

		const buttons = new Map(statuses.map(status => [status, button(status)]))

		function render() {
			const current = books.value.get(id)?.status
			for (const [status, statusButton] of buttons) {
				statusButton.ariaPressed = String(status === current)
			}
		}

		append(element('div', {
			classes: styles.group,
			role: 'group',
			aria: {
				label: 'Shelf',
			},
			children: [...buttons.values()],
		}))

		render()
		books.on('change', signal, render)
	},
})
