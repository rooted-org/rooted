import { component } from '@rooted/components'
import { href, Link, type Path } from '@rooted/router'

import { localization, type Locale } from '../_shared/i18n/localization.mts'
import { PlantsRoute, RoomRoute } from '../plants/_routes.mts'
import { roomLabel } from '../plants/labels.mts'
import { rooms } from '../plants/plant.mts'

import styles from './room-tabs.css'

/** The page the tab is for is the page we're on, so the tab gets `aria-current`, which the CSS also uses to bring it forward. */
function currentPage(target: Path) {
	if (target.pathOnly !== location.pathname) return undefined
	return {
		current: 'page',
	}
}

/**
 * The coloured tabs sticking out of the notebook, one per room. They live in the shell, outside the router,
 * so they're drawn again on every navigation to mark the open one.
 */
export const RoomTabs = component({
	name: 'room-tabs',
	styles,
	onMount({ append, create, element, on }) {
		function tab(target: Path, tone: string, label: string) {
			return create(Link, {
				href: target,
				classes: [
					styles.tab,
					styles[tone],
				],
				aria: currentPage(target),
				children: label,
			})
		}

		function tabsFor(locale: Locale) {
			return [
				tab(href.for(PlantsRoute, {
					locale,
				}), 'all', localization.text`All`),
				...rooms.map(room => tab(href.for(RoomRoute, {
					locale,
					room,
				}), room, roomLabel(room))),
			]
		}

		let drawn: { nav: HTMLElement, locale: Locale } | undefined

		append(localization.localized(locale => {
			const nav = element('nav', {
				classes: styles.tabs,
				aria: {
					label: localization.text`Rooms`,
				},
				children: tabsFor(locale),
			})
			drawn = {
				nav,
				locale,
			}
			return nav
		}))

		// navigate() fires popstate too, not just Back and Forward
		on('window', 'popstate', () => drawn?.nav.replaceChildren(...tabsFor(drawn.locale)))
	},
})
