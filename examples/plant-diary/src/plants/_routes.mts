import { route, token } from '@rooted/router/routes'

import { localization } from '../_shared/i18n/localization.mts'

import { roomLabel } from './labels.mts'
import { rooms } from './plant.mts'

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

// Only constant tokens, so every locale and room gets its own prerendered page
export const RoomRoute = route`/${PlantsRoute}/${token('room', rooms)}/`({
	async resolve({ create, tokens }) {
		await localization.load()
		const { PlantList } = await import('./plant-list.mts')
		return create(PlantList, {
			locale: tokens.locale,
			room: tokens.room,
		})
	},
	seo: ({ tokens }) => ({
		title: roomLabel(tokens.room),
	}),
})

// Mixes the locale with a typed token, so it isn't prerendered. The server still only answers it for configured locales.
export const PlantRoute = route`/${PlantsRoute}/${token('id', Number)}/`({
	async resolve({ create, tokens }) {
		await localization.load()
		const { findPlant } = await import('./plant-store.mts')
		// A plant that doesn't exist is a 404, not an empty page
		if (!findPlant(tokens.id)) return

		const { PlantDetail } = await import('./plant-detail.mts')
		return create(PlantDetail, {
			locale: tokens.locale,
			id: tokens.id,
		})
	},
})
