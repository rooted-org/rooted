import { component } from '@rooted/components'

import { localization } from '../_shared/i18n/localization.mts'

import { careStatus, careStatuses, type CareStatus } from './care.mts'
import { readFilters, setFilter, sortOrders, type Filters, type SortOrder } from './filters.mts'
import { careLabel, lightLabel } from './labels.mts'
import styles from './plant-filters.css'
import { lights, type Plant } from './plant.mts'

import type { ReadonlyState } from '@rooted/store'

type PlantFiltersOptions = {
	/** The plants on this page before filtering, for the counts next to each care status. */
	plants: () => readonly ReadonlyState<Plant>[]
}

function sortLabel(order: SortOrder) {
	switch (order) {
		case 'thirsty': return localization.text`Most thirsty first`
		case 'name': return localization.text`A to Z`
	}
}

/**
 * The column left of the grid. Every choice is a button that sets one query parameter.
 * It's drawn again by the list page whenever the plants or the query change.
 */
export const PlantFilters = component<PlantFiltersOptions>({
	name: 'plant-filters',
	styles,
	onMount({ append, element, options }) {
		const filters = readFilters()
		const plants = options.plants()

		/** Pressing a chosen filter clears it. There's always a sort order, so pressing that one keeps it. */
		function toggle(key: keyof Filters, value: string) {
			const chosen = filters[key] === value
			if (chosen && key !== 'sort') setFilter(key, undefined)
			else setFilter(key, value)
		}

		function choice(key: keyof Filters, value: string, children: HTMLElement[]) {
			return element('button', {
				type: 'button',
				classes: styles.choice,
				aria: {
					pressed: String(filters[key] === value),
				},
				children,
				on: {
					click: () => toggle(key, value),
				},
			})
		}

		function text(label: string) {
			return element('span', {
				textContent: label,
			})
		}

		/** A care status with the coloured dot its tiles have, and how many plants on this page have it. */
		function careChoice(status: CareStatus) {
			return choice('care', status, [
				element('span', {
					classes: [
						styles.dot,
						styles[status],
					],
				}),
				text(careLabel(status)),
				element('span', {
					classes: styles.count,
					textContent: String(plants.filter(plant => careStatus(plant) === status).length),
				}),
			])
		}

		function group(heading: string, choices: HTMLElement[]) {
			return element('div', {
				classes: styles.group,
				role: 'group',
				aria: {
					label: heading,
				},
				children: [
					element('h2', {
						classes: styles.heading,
						textContent: heading,
					}),
					...choices,
				],
			})
		}

		append(element('div', {
			classes: styles.filters,
			children: [
				group(localization.text`Care`, careStatuses.map(careChoice)),
				group(localization.text`Light`, lights.map(light => choice('light', light, [text(lightLabel(light))]))),
				group(localization.text`Sort`, sortOrders.map(order => choice('sort', order, [text(sortLabel(order))]))),
			],
		}))
	},
})
