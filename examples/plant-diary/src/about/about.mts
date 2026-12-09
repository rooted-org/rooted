import { component } from '@rooted/components'
import { Markdown } from '@rooted/markdown'

import { localization } from '../_shared/i18n/localization.mts'

export const About = component({
	name: 'about-page',
	async onMount({ append, create }) {
		// One file per locale, only the current one is downloaded
		const source = await localization.branch({
			'en-GB': () => import('./about.en-GB.md'),
			'nl-NL': () => import('./about.nl-NL.md'),
		})

		append(create(Markdown, {
			source,
			tag: 'article',
		}))
	},
})
