import { component } from '@rooted/components'

import { localization } from '../_shared/i18n/localization.mts'

import { addPlant } from './plant-store.mts'

export const AddPlantForm = component({
	name: 'add-plant-form',
	onMount({ append, element }) {
		const name = element('input', {
			placeholder: localization.text`Name`,
			required: true,
		})

		append(element('form', {
			children: [
				name,
				element('button', {
					textContent: localization.text`Add plant`,
				}),
			],
			on: {
				submit(event) {
					event.preventDefault()
					addPlant(name.value, 7)
					name.value = ''
				},
			},
		}))
	},
})
