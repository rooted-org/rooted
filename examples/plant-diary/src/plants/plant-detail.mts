import { component } from '@rooted/components'

import { localization } from '../_shared/i18n/localization.mts'

import { plants, waterPlant } from './plant-store.mts'

type PlantDetailOptions = { id: number }

export const PlantDetail = component<PlantDetailOptions>({
	name: 'plant-detail',
	onMount({ append, element, options, signal }) {
		const heading = element('h1')
		const interval = element('p')
		const watered = element('p')

		append(
			heading,
			interval,
			watered,
			element('button', {
				textContent: localization.text`Water now`,
				on: {
					click: () => waterPlant(options.id),
				},
			}),
		)

		const render = () => {
			const plant = plants.value.find(candidate => candidate.id === options.id)
			if (!plant) return

			const days = plant.intervalDays
			const date = plant.lastWatered?.toLocaleDateString(localization.currentLocale)
			heading.textContent = plant.name
			interval.textContent = localization.text`Every ${days} days`
			watered.textContent = date === undefined
				? localization.text`Never watered`
				: localization.text`Last watered ${date}`
		}
		render()
		plants.on('change', signal, render)
	},
})
