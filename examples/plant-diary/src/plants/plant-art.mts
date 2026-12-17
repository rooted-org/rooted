import { component, type CssClass } from '@rooted/components'

import styles from './plant-art.css'
import { drawings } from './plant-art.shapes.mts'

import type { Shape } from './plant.mts'

type PlantArtOptions = { shape: Shape }

/**
 * A line drawing of a plant, ink on cream, as big as the box around it. It's decoration, so it's hidden from screen readers:
 * the plant's name is always next to it.
 */
export const PlantArt = component<PlantArtOptions>({
	name: 'plant-art',
	styles,
	onMount({ append, element, options }) {
		const drawing = drawings[options.shape]

		function part(className: CssClass, d: string) {
			return element('svg:path', {
				classes: className,
				d,
			})
		}

		append(element('svg', {
			viewBox: '0 0 110 120',
			classes: styles.art,
			aria: {
				hidden: 'true',
			},
			children: [
				...drawing.stems.map(d => part(styles.stem, d)),
				...drawing.leaves.map(d => part(styles.leaf, d)),
				...(drawing.dots ?? []).map(d => part(styles.dot, d)),
			],
		}))
	},
})
