import { route, token } from '@rooted/router/routes'

import { localization } from '../_shared/i18n/localization.mts'

export const PlantsRoute = route`/${localization.parameter}/plants/`({
	async resolve({ create, tokens }) {
		await localization.load()
		const { PlantList } = await import('./plant-list.mts')
		return create(PlantList, {
			locale: tokens.locale,
		})
	},
	seo: () => ({
		title: localization.text`Your plants`,
	}),
})

// Mixes the locale with a typed token, so it isn't prerendered. The server still only answers it for configured locales.
export const PlantRoute = route`/${PlantsRoute}/${token('id', Number)}/`({
	async resolve({ create, tokens }) {
		await localization.load()
		const { plants } = await import('./plant-store.mts')
		// A plant that doesn't exist is a 404, not an empty page
		if (!plants.value.some(plant => plant.id === tokens.id)) return

		const { PlantDetail } = await import('./plant-detail.mts')
		return create(PlantDetail, {
			id: tokens.id,
		})
	},
})
