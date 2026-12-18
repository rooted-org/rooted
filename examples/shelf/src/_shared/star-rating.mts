import { component } from '@rooted/components'

import styles from './star-rating.css'

type StarRatingOptions = {
	value: number
	onRate(value: number): void
}

/** Five star buttons. Clicking one sets the rating to that star. */
export const StarRating = component<StarRatingOptions>({
	name: 'star-rating',
	styles,
	onMount({ append, element, options }) {
		let current = options.value

		const stars = [1, 2, 3, 4, 5].map(value => element('button', {
			type: 'button',
			classes: styles.star,
			textContent: '★',
			aria: {
				label: `${value} stars`,
			},
			on: {
				click() {
					current = value
					render()
					options.onRate(value)
				},
			},
		}))

		function render() {
			for (const [index, star] of stars.entries()) {
				star.ariaPressed = String(index < current)
			}
		}

		render()
		append(element('div', {
			classes: styles.rating,
			role: 'group',
			aria: {
				label: 'Rating',
			},
			children: stars,
		}))
	},
})
