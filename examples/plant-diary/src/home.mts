import { component } from '@rooted/components'
import { href, Link, navigate } from '@rooted/router'
import { cookieStorage } from '@rooted/storage/web'

import { localization, type Locale } from './_shared/i18n/localization.mts'
import { PlantsRoute } from './plants/_routes.mts'

/** The language landing page at `/`. Sends people who picked a language before straight there. */
export const Home = component({
	name: 'home',
	onMount({ append, create, element }) {
		const remembered = cookieStorage.get<Locale>('locale')
		if (remembered && localization.supportedLocales.includes(remembered)) {
			// replace, so Back doesn't land here and bounce forward again
			navigate.replace(href.for(PlantsRoute, {
				locale: remembered,
			}))
			return
		}

		append(
			element('h1', {
				textContent: 'Plant diary',
			}),
			element('ul', {
				children: [
					languageLink('en-GB', 'English'),
					languageLink('nl-NL', 'Nederlands'),
				],
			}),
		)

		function languageLink(locale: Locale, label: string) {
			return element('li', {
				children: create(Link, {
					href: href.for(PlantsRoute, {
						locale,
					}),
					children: label,
					on: {
						click: () => cookieStorage.set('locale', locale),
					},
				}),
			})
		}
	},
})
