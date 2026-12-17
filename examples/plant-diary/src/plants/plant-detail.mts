import { component } from '@rooted/components'
import { href, Link } from '@rooted/router'

import { dayAndMonth } from '../_shared/dates.mts'
import { localization, type Locale } from '../_shared/i18n/localization.mts'

import { RoomRoute } from './_routes.mts'
import { CareActions } from './care-actions.mts'
import { careStatus, daysUntilWatering, lastWatered } from './care.mts'
import { DiaryLog } from './diary-log.mts'
import { lightLabel, roomLabel, wateringLabel } from './labels.mts'
import { PlantArt } from './plant-art.mts'
import styles from './plant-detail.css'
import { findPlant, plants } from './plant-store.mts'

import type { Plant } from './plant.mts'
import type { ReadonlyState } from '@rooted/store'

type PlantDetailOptions = {
	locale: Locale
	id: number
}

/** A plant's own page: a picture like a polaroid, the facts, buttons for what you just did, and the diary. */
export const PlantDetail = component<PlantDetailOptions>({
	name: 'plant-detail',
	styles,
	onMount({ append, create, element, options, signal }) {
		const { locale, id } = options

		function fact(label: string, value: string) {
			return element('div', {
				classes: styles.fact,
				children: [
					element('dt', {
						textContent: label,
					}),
					element('dd', {
						textContent: value,
					}),
				],
			})
		}

		function lastWateredText(plant: ReadonlyState<Plant>) {
			const date = lastWatered(plant)
			if (!date) return localization.text`Never`
			return dayAndMonth(date, locale)
		}

		function latinName(plant: ReadonlyState<Plant>) {
			if (!plant.latinName) return null
			return element('p', {
				classes: styles.latin,
				textContent: plant.latinName,
			})
		}

		function about(plant: ReadonlyState<Plant>) {
			return element('div', {
				classes: styles.about,
				children: [
					create(Link, {
						href: href.for(RoomRoute, {
							locale,
							room: plant.room,
						}),
						classes: styles.back,
						children: `← ${roomLabel(plant.room)}`,
					}),
					element('h1', {
						textContent: plant.name,
					}),
					latinName(plant),
					element('dl', {
						classes: styles.facts,
						children: [
							fact(localization.text`Light`, lightLabel(plant.light)),
							fact(localization.text`Water`, localization.text`Every ${plant.intervalDays} days`),
							fact(localization.text`Last watered`, lastWateredText(plant)),
						],
					}),
					element('p', {
						classes: [
							styles.status,
							styles[careStatus(plant)],
						],
						textContent: wateringLabel(daysUntilWatering(plant)),
					}),
					create(CareActions, {
						id,
					}),
				],
			})
		}

		const top = element('div', {
			classes: styles.top,
		})

		function render() {
			const plant = findPlant(id)
			if (!plant) return

			top.replaceChildren(
				element('div', {
					classes: [
						styles.polaroid,
						styles[plant.colour],
					],
					children: create(PlantArt, {
						shape: plant.shape,
					}),
				}),
				about(plant),
			)
		}

		append(
			top,
			create(DiaryLog, {
				locale,
				id,
			}),
		)

		render()
		plants.on('change', signal, render)
	},
})
