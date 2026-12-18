import { component } from '@rooted/components'
import { href, Link } from '@rooted/router'

import { stampDate } from '../_shared/dates.mts'
import { type Locale } from '../_shared/i18n/localization.mts'
import { Stamp } from '../_shared/stamp.mts'

import { PlantRoute } from './_routes.mts'
import { careStatus, daysUntilWatering, nextWatering } from './care.mts'
import { wateringLabel } from './labels.mts'
import { PlantArt } from './plant-art.mts'
import styles from './plant-tile.css'

import type { Plant } from './plant.mts'
import type { ReadonlyState } from '@rooted/store'

type PlantTileOptions = {
	plant: ReadonlyState<Plant>
	locale: Locale
}

/** A plant on the grid: its drawing on its own colour, a stamp with the day it wants water, and the name under it. */
export const PlantTile = component<PlantTileOptions>({
	name: 'plant-tile',
	styles,
	onMount({ append, create, element, options }) {
		const { plant, locale } = options
		const status = careStatus(plant)
		const due = stampDate(nextWatering(plant), locale)

		function latinName() {
			if (!plant.latinName) return null
			return element('span', {
				classes: styles.latin,
				textContent: plant.latinName,
			})
		}

		append(create(Link, {
			href: href.for(PlantRoute, {
				locale,
				id: plant.id,
			}),
			classes: [
				styles.tile,
				styles[plant.colour],
			],
			children: [
				element('span', {
					classes: styles.picture,
					children: [
						create(PlantArt, {
							shape: plant.shape,
						}),
						element('span', {
							classes: styles.stamp,
							children: create(Stamp, {
								value: due.day,
								label: due.month,
								tone: status,
							}),
						}),
					],
				}),
				element('span', {
					classes: styles.name,
					textContent: plant.name,
				}),
				latinName(),
				element('span', {
					classes: [
						styles.status,
						styles[status],
					],
					textContent: wateringLabel(daysUntilWatering(plant)),
				}),
			],
		}))
	},
})
