import { component, type CssClass } from '@rooted/components'

import { localization } from '../_shared/i18n/localization.mts'

import styles from './care-actions.css'
import { writeEntry } from './plant-store.mts'

import type { DiaryEntry } from './plant.mts'

type CareActionsOptions = { id: number }

/** One button per thing you can do to a plant. Each writes a line in its diary, dated now. */
export const CareActions = component<CareActionsOptions>({
	name: 'care-actions',
	styles,
	onMount({ append, element, options }) {
		function action(label: string, kind: DiaryEntry['kind'], className: CssClass) {
			return element('button', {
				type: 'button',
				classes: className,
				textContent: label,
				on: {
					click: () => writeEntry(options.id, {
						kind,
					}),
				},
			})
		}

		append(element('div', {
			classes: styles.actions,
			children: [
				action(localization.text`Water now`, 'water', styles.water),
				action(localization.text`Fed it`, 'feed', styles.other),
				action(localization.text`Repotted it`, 'repot', styles.other),
			],
		}))
	},
})
