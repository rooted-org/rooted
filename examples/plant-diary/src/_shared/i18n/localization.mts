import { configureLocalization } from '@rooted/localization'

export const localization = configureLocalization({
	default: 'en-GB',
	dictionaries: {
		'nl-NL': () => import('./dictionaries/nl-NL.mts'),
	},
})

export type Locale = typeof localization.Locale
