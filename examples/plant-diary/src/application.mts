import { component } from '@rooted/components'
import { application } from '@rooted/components/application'
import { router } from '@rooted/router/application'

import { NotebookRings } from './_layout/notebook-rings.mts'
import { RoomTabs } from './_layout/room-tabs.mts'
import { TopBar } from './_layout/top-bar.mts'
import { UpdateBanner } from './_layout/update-banner.mts'
import { appRoutes } from './_routes.g.mts'
import { localization } from './_shared/i18n/localization.mts'
import styles from './application.css'
import { Home } from './home.mts'
import { NotFound } from './not-found.mts'
import { AddPlantDialog } from './plants/add-plant-dialog.mts'
import { resetPlants } from './plants/plant-store.mts'

const Router = router({
	home: Home,
	notFound: NotFound,
	...appRoutes,
})

// lang, hreflang alternates and og:locale on the live document
localization.observeDocument()

/** The leaf wallpaper is the page background. On it: the name and menu, then the notebook with a page from the router in it. */
export const Application = component({
	name: 'plant-diary-app',
	styles,
	onMount({ append, create, element, on }) {
		on('global', 'unhandled-error', event => {
			console.error('[plant-diary]', event.error)
		})

		function footer() {
			return element('footer', {
				classes: styles.footer,
				children: [
					element('span', {
						textContent: localization.text`Your plants stay in this browser.`,
					}),
					element('button', {
						type: 'button',
						classes: styles.reset,
						textContent: localization.text`Reset demo data`,
						on: {
							click() {
								if (confirm(localization.text`Put the starter plants back? Plants you added and your diary are removed.`)) resetPlants()
							},
						},
					}),
					element('span', {
						children: [
							localization.text`An example app for`,
							' ',
							element('a', {
								href: 'https://rooted-org.github.io/rooted/',
								textContent: 'rooted',
							}),
						],
					}),
				],
			})
		}

		append(element('div', {
			classes: styles.shell,
			children: [
				create(UpdateBanner),
				create(TopBar),
				element('div', {
					classes: styles.notebook,
					children: [
						create(NotebookRings),
						create(RoomTabs),
						element('main', {
							classes: styles.paper,
							children: create(Router, {
								viewTransition: true,
							}),
						}),
					],
				}),
				localization.localized(footer),
				// Here rather than on the plant list, so "Add a plant" works from every page
				create(AddPlantDialog),
			],
		}))
	},
})

application(Application)
