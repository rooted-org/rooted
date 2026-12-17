import { component } from '@rooted/components'
import { navigate } from '@rooted/router'

import { localization } from '../_shared/i18n/localization.mts'

import styles from './add-plant-dialog.css'
import { AddPlantForm } from './add-plant-form.mts'

const modal = 'add-plant'

/** Opens the dialog. It's history state rather than a URL, so Back closes it and it works from every page. */
export function openAddPlant() {
	navigate({
		modal,
	})
}

/** Opens when the history entry says `modal: 'add-plant'`, so Back closes it and Forward opens it again. */
export const AddPlantDialog = component({
	name: 'add-plant-dialog',
	styles,
	onMount({ append, create, element, on }) {
		let dialog: HTMLDialogElement | undefined

		function sync() {
			const open = navigate.state<{ modal?: string }>()?.modal === modal
			if (open && !dialog?.open) dialog?.showModal()
			if (!open && dialog?.open) dialog.close()
		}

		append(localization.localized(() => {
			dialog = element('dialog', {
				classes: styles.dialog,
				on: {
					// Escape goes back through history too, or the entry stays and Forward would do nothing
					cancel(event) {
						event.preventDefault()
						history.back()
					},
				},
				children: [
					element('h2', {
						textContent: localization.text`Add a plant`,
					}),
					create(AddPlantForm),
				],
			})
			return dialog
		}))

		on('window', 'popstate', sync)
		sync()
	},
})
