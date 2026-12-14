import { component } from '@rooted/components'
import { resizeObserver } from '@rooted/observers'
import { href, Link } from '@rooted/router'

import { localization, type Locale } from '../_shared/i18n/localization.mts'

import { PlantRoute } from './_routes.mts'
import { AddPlantForm } from './add-plant-form.mts'
import styles from './plant-list.css'
import { plants } from './plant-store.mts'

type PlantListOptions = { locale: Locale }

export const PlantList = component<PlantListOptions>({
	name: 'plant-list',
	styles,
	onMount({ append, create, element, options, signal }) {
		const list = element('ul', {
			classes: styles.list,
		})
		const tip = element('p', {
			classes: styles.tip,
		})

		append(
			element('h1', {
				textContent: localization.text`My plants`,
			}),
			list,
			create(AddPlantForm),
			tip,
		)

		const render = () => list.replaceChildren(...plants.value.map(plant => element('li', {
			classes: styles.item,
			children: create(Link, {
				href: href.for(PlantRoute, {
					locale: options.locale,
					id: plant.id,
				}),
				children: plant.name,
			}),
		})))
		render()
		plants.on('change', signal, render)

		// Two columns once the list has the room
		resizeObserver({
			targets: list,
			signal,
			on: {
				resize({ entries }) {
					list.toggleAttribute('data-wide', (entries[0]?.contentRect.width ?? 0) > 600)
				},
			},
		})

		void showTip(tip, options.locale, signal)
	},
})

/** The middleware is mounted under the app's base path, so the URL is built like any other path in the app. */
function tipUrl(locale: Locale) {
	const url = href.path('/api/tip')
	url.query.set('locale', locale)
	return url
}

/** From the Express middleware in `src/server-middleware/`. Runs in `vite dev` and `vite preview` too. */
async function showTip(target: HTMLElement, locale: Locale, signal: AbortSignal) {
	try {
		const response = await fetch(tipUrl(locale).href, { signal })
		if (!response.ok) return
		const { tip } = await response.json() as { tip: string }
		target.textContent = localization.text`Tip: ${tip}`
	}
	catch {
		// No server behind a static preview, or the page moved on. The tip is optional.
	}
}
