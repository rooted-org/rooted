import { route } from '@rooted/router/routes'

import { localization } from '../_shared/i18n/localization.mts'

export const AboutRoute = route`/${localization.parameter}/about/`({
	async resolve({ create }) {
		await localization.load()
		const { About } = await import('./about.mts')
		return create(About)
	},
	seo: () => ({
		title: localization.text`About`,
	}),
})
