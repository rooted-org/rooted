import { component } from '@rooted/components'
import { resizeObserver } from '@rooted/observers'

import styles from './notebook-rings.css'

/** Room between two rings, in pixels, centre to centre. */
const ringSpacing = 46

/**
 * The silver binding down the left of the notebook. The notebook grows with the page in it,
 * so this watches its own height and draws as many rings as fit.
 */
export const NotebookRings = component({
	name: 'notebook-rings',
	styles,
	onMount({ append, element, signal }) {
		const binding = append(element('div', {
			classes: styles.binding,
			aria: {
				hidden: 'true',
			},
		}))

		function ring() {
			return element('span', {
				classes: styles.ring,
			})
		}

		function draw(height: number) {
			const count = Math.max(1, Math.floor(height / ringSpacing))
			if (binding.childElementCount === count) return
			binding.replaceChildren(...Array.from({ length: count }, ring))
		}

		resizeObserver({
			targets: binding,
			signal,
			on: {
				resize({ entries }) {
					draw(entries[0]?.contentRect.height ?? 0)
				},
			},
		})
	},
})
