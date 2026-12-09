import { component } from '@rooted/components'
import { href, Link } from '@rooted/router'
import { cookieStorage } from '@rooted/storage/web'

import { localization, type Locale } from './_shared/i18n/localization.mts'
import { AboutRoute } from './about/_routes.mts'
import { PlantsRoute } from './plants/_routes.mts'
import styles from './shell.css'

const otherLocale = (locale: Locale): Locale => locale === 'en-GB' ? 'nl-NL' : 'en-GB'

/**
 * The menu above every page. It outlives the routes, so it's wrapped in `localized` to follow a locale change.
 *
 * `localized` doesn't re-run on navigations within one locale, so the language link goes to the other locale's plant list,
 * not to the same page in the other language.
 */
export const Menu = component({
	name: 'menu',
	styles,
	onMount({ append, create, element }) {
		append(
			localization.localized(locale => element('nav', {
				classes: styles.menu,
				children: [
					create(Link, {
						href: href.for(PlantsRoute, {
							locale,
						}),
						children: localization.text`My plants`,
					}),
					create(Link, {
						href: href.for(AboutRoute, {
							locale,
						}),
						children: localization.text`About`,
					}),
					create(Link, {
						href: href.for(PlantsRoute, {
							locale: otherLocale(locale),
						}),
						children: otherLocale(locale),
						on: {
							click: () => cookieStorage.set('locale', otherLocale(locale)),
						},
					}),
				],
			})),
		)
	},
})
