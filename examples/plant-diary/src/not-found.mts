import { component } from '@rooted/components'

import { localization } from './_shared/i18n/localization.mts'

export const NotFound = component({
	name: 'not-found',
	onMount({ append, element }) {
		append(element('h1', {
			textContent: localization.text`Page not found`,
		}))
	},
})
