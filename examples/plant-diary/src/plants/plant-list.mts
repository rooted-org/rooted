import { component } from '@rooted/components'

import { localization, type Locale } from '../_shared/i18n/localization.mts'

import { applyFilters, readFilters } from './filters.mts'
import { PlantFilters } from './plant-filters.mts'
import { PlantListHeader } from './plant-list-header.mts'
import styles from './plant-list.css'
import { plants, plantsIn } from './plant-store.mts'
import { PlantTile } from './plant-tile.mts'
import { Tip } from './tip.mts'

import type { Plant, Room } from './plant.mts'
import type { ReadonlyState } from '@rooted/store'

type PlantListOptions = {
	locale: Locale
	/** Leave it out for every room. */
	room?: Room
}

/** One page of the notebook: the header, the filters with a tip under them, and a tile per plant. */
export const PlantList = component<PlantListOptions>({
	name: 'plant-list',
	styles,
	onMount({ append, create, element, on, options, signal }) {
		const { locale, room } = options

		const filters = element('aside', {
			classes: styles.filters,
		})
		const grid = element('section', {
			classes: styles.grid,
			aria: {
				label: localization.text`Plants`,
			},
		})

		function inRoom() {
			return plantsIn(room)
		}

		function emptyText() {
			if (inRoom().length === 0) return localization.text`Nothing in this room yet.`
			return localization.text`No plants match these filters.`
		}

		function tile(plant: ReadonlyState<Plant>) {
			return create(PlantTile, {
				plant,
				locale,
			})
		}

		function render() {
			filters.replaceChildren(create(PlantFilters, {
				plants: inRoom,
			}))

			const shown = applyFilters(inRoom(), readFilters())
			if (shown.length > 0) grid.replaceChildren(...shown.map(tile))
			else grid.replaceChildren(element('p', {
				classes: styles.empty,
				textContent: emptyText(),
			}))
		}

		append(
			create(PlantListHeader, {
				locale,
				room,
			}),
			element('div', {
				classes: styles.body,
				children: [
					element('div', {
						classes: styles.side,
						children: [
							filters,
							create(Tip, {
								locale,
							}),
						],
					}),
					grid,
				],
			}),
		)

		render()
		plants.on('change', signal, render)
		// The filters are in the query string, and a query change doesn't build the page again
		on('window', 'popstate', render)
	},
})
