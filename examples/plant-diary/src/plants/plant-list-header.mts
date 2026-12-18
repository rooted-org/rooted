import { component } from '@rooted/components'

import { notebookDate } from '../_shared/dates.mts'
import { localization, type Locale } from '../_shared/i18n/localization.mts'
import { Stamp } from '../_shared/stamp.mts'

import { openAddPlant } from './add-plant-dialog.mts'
import { careStatus, type CareStatus } from './care.mts'
import { roomLabel } from './labels.mts'
import styles from './plant-list-header.css'
import { plants, plantsIn } from './plant-store.mts'

import type { Room } from './plant.mts'

type PlantListHeaderOptions = {
	locale: Locale
	room?: Room
}

/** Today's date like it's written in pen, the room, an add button, and three stamps with what needs doing. */
export const PlantListHeader = component<PlantListHeaderOptions>({
	name: 'plant-list-header',
	styles,
	onMount({ append, create, element, options, signal }) {
		const { locale, room } = options

		function countOf(status: CareStatus) {
			return String(plantsIn(room).filter(plant => careStatus(plant) === status).length)
		}

		function title() {
			if (room) return roomLabel(room)
			return localization.text`My plants`
		}

		const stamps = element('div', {
			classes: styles.stamps,
		})

		function renderStamps() {
			stamps.replaceChildren(
				create(Stamp, {
					value: countOf('late'),
					label: localization.text`late`,
					tone: 'late',
					size: 'large',
				}),
				create(Stamp, {
					value: countOf('today'),
					label: localization.text`today`,
					tone: 'today',
					size: 'large',
				}),
				create(Stamp, {
					value: String(plantsIn(room).length),
					label: localization.text`plants`,
					tone: 'cover',
					size: 'large',
				}),
			)
		}

		append(element('header', {
			classes: styles.header,
			children: [
				element('div', {
					classes: styles.title,
					children: [
						element('p', {
							classes: styles.date,
							textContent: notebookDate(new Date(), locale),
						}),
						element('h1', {
							textContent: title(),
						}),
					],
				}),
				element('button', {
					type: 'button',
					classes: styles.add,
					textContent: localization.text`+ Add a plant`,
					on: {
						click: openAddPlant,
					},
				}),
				stamps,
			],
		}))

		renderStamps()
		plants.on('change', signal, renderStamps)
	},
})
