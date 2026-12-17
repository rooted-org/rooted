import { component } from '@rooted/components'

import { localization } from '../_shared/i18n/localization.mts'

import styles from './add-plant-form.css'
import { lightLabel, roomLabel, shapeLabel } from './labels.mts'
import { addPlant } from './plant-store.mts'
import { lights, rooms, shapes, type Light, type Room, type Shape } from './plant.mts'

/** An empty field is no value at all, not an empty string. */
function optionalText(value: FormDataEntryValue | null) {
	const text = String(value ?? '').trim()
	return text || undefined
}

/** The fields for a new plant. Saving and cancelling both go back in history, which is what closes the dialog around it. */
export const AddPlantForm = component({
	name: 'add-plant-form',
	styles,
	onMount({ append, element }) {
		function option(value: string, label: string) {
			return element('option', {
				value,
				textContent: label,
			})
		}

		function hintFor(text: string | undefined) {
			if (!text) return null
			return element('span', {
				classes: styles.hint,
				textContent: text,
			})
		}

		function field(label: string, control: HTMLElement, hint?: string) {
			return element('label', {
				classes: styles.field,
				children: [
					element('span', {
						classes: styles.label,
						textContent: label,
					}),
					control,
					hintFor(hint),
				],
			})
		}

		function save(form: HTMLFormElement) {
			const data = new FormData(form)
			addPlant({
				name: String(data.get('name')),
				latinName: optionalText(data.get('latinName')),
				room: data.get('room') as Room,
				light: data.get('light') as Light,
				shape: data.get('shape') as Shape,
				intervalDays: Number(data.get('intervalDays')),
			})
			form.reset()
			history.back()
		}

		append(element('form', {
			method: 'dialog',
			classes: styles.form,
			children: [
				field(localization.text`Name`, element('input', {
					name: 'name',
					required: true,
				})),
				field(localization.text`Latin name`, element('input', {
					name: 'latinName',
				}), localization.text`Optional, it's on the label from the garden centre.`),
				element('div', {
					classes: styles.row,
					children: [
						field(localization.text`Room`, element('select', {
							name: 'room',
							children: rooms.map(room => option(room, roomLabel(room))),
						})),
						field(localization.text`Light`, element('select', {
							name: 'light',
							children: lights.map(light => option(light, lightLabel(light))),
						})),
					],
				}),
				element('div', {
					classes: styles.row,
					children: [
						field(localization.text`Looks like`, element('select', {
							name: 'shape',
							children: shapes.map(shape => option(shape, shapeLabel(shape))),
						})),
						field(localization.text`Water every`, element('input', {
							name: 'intervalDays',
							type: 'number',
							min: '1',
							value: '7',
							required: true,
						}), localization.text`Days`),
					],
				}),
				element('div', {
					classes: styles.actions,
					children: [
						element('button', {
							type: 'button',
							classes: styles.cancel,
							textContent: localization.text`Cancel`,
							on: {
								click: () => history.back(),
							},
						}),
						element('button', {
							type: 'submit',
							classes: styles.save,
							textContent: localization.text`Add plant`,
						}),
					],
				}),
			],
			on: {
				submit: event => save(event.currentTarget),
			},
		}))
	},
})
