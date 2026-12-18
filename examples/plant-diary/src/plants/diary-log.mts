import { component } from '@rooted/components'

import { stampDate } from '../_shared/dates.mts'
import { localization, type Locale } from '../_shared/i18n/localization.mts'

import styles from './diary-log.css'
import { entryLabel } from './labels.mts'
import { findPlant, plants, writeEntry } from './plant-store.mts'

import type { DiaryEntry } from './plant.mts'
import type { ReadonlyState } from '@rooted/store'

type DiaryLogOptions = {
	locale: Locale
	id: number
}

/** The ruled part of a plant's page: a line to write on, and everything that happened to it, newest first. */
export const DiaryLog = component<DiaryLogOptions>({
	name: 'diary-log',
	styles,
	onMount({ append, element, options, signal }) {
		const { locale, id } = options

		function line(entry: ReadonlyState<DiaryEntry>) {
			const { day, month } = stampDate(entry.date, locale)
			return element('li', {
				classes: [
					styles.entry,
					styles[entry.kind],
				],
				children: [
					element('time', {
						classes: styles.date,
						dateTime: entry.date.toISOString(),
						textContent: `${day} ${month}`,
					}),
					element('span', {
						classes: styles.text,
						textContent: entryLabel(entry),
					}),
				],
			})
		}

		const note = element('input', {
			name: 'note',
			classes: styles.input,
			placeholder: localization.text`Write something…`,
			required: true,
			aria: {
				label: localization.text`Diary note`,
			},
		})
		const log = element('ol', {
			classes: styles.log,
		})

		function entries() {
			return findPlant(id)?.diary ?? []
		}

		function render() {
			log.replaceChildren(...entries().map(line))
		}

		append(element('section', {
			classes: styles.diary,
			children: [
				element('h2', {
					textContent: localization.text`Diary`,
				}),
				element('form', {
					classes: styles.write,
					children: [
						note,
						element('button', {
							type: 'submit',
							classes: styles.save,
							textContent: localization.text`Add to diary`,
						}),
					],
					on: {
						submit(event) {
							event.preventDefault()
							writeEntry(id, {
								kind: 'note',
								text: note.value.trim(),
							})
							note.value = ''
						},
					},
				}),
				log,
			],
		}))

		render()
		plants.on('change', signal, render)
	},
})
