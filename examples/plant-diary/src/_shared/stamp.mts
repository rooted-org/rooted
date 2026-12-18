import { component } from '@rooted/components'

import styles from './stamp.css'

/** The stamp's ink. The care tones match the care statuses, `cover` is the notebook's green. */
export type StampTone = 'late' | 'today' | 'soon' | 'fine' | 'cover'

type StampOptions = {
	/** The big part, a number or a day. */
	value: string
	/** The small caps line under it. */
	label: string
	tone: StampTone
	size?: 'small' | 'large'
}

/** A round rubber stamp, a little crooked, like the date stamps in a library book. */
export const Stamp = component<StampOptions>({
	name: 'stamp',
	styles,
	onMount({ append, element, options }) {
		append(element('span', {
			classes: styles.stamp,
			dataSet: {
				tone: options.tone,
				size: options.size ?? 'small',
			},
			children: [
				element('span', {
					classes: styles.value,
					textContent: options.value,
				}),
				element('span', {
					classes: styles.label,
					textContent: options.label,
				}),
			],
		}))
	},
})
