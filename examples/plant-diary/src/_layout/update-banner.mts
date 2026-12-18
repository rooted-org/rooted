import { component } from '@rooted/components'
import { ApplyUpdateButton, UpdateNotification } from '@rooted/pwa/components'

import { localization } from '../_shared/i18n/localization.mts'

import styles from './update-banner.css'

/**
 * A note above the notebook that only shows up once the service worker has a new version waiting.
 * rooted never swaps a running page, so without this the new version only arrives once every tab of the demo is closed.
 */
export const UpdateBanner = component({
	name: 'update-banner',
	styles,
	onMount({ append, create, element }) {
		append(
			localization.localized(() => create(UpdateNotification, {
				children: element('div', {
					classes: styles.note,
					role: 'status',
					children: [
						element('span', {
							textContent: localization.text`A new version of the plant diary is ready.`,
						}),
						create(ApplyUpdateButton, {
							label: localization.text`Reload`,
							classes: styles.reload,
						}),
					],
				}),
			})),
		)
	},
})
