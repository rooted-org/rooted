import { component } from '@rooted/components'
import { href, Link } from '@rooted/router'

import styles from './not-found.css'

export const NotFound = component({
	name: 'not-found',
	styles,
	onMount({ append, element, create }) {
		append(
			element('h1', {
				textContent: 'Not on the shelf',
			}),
			element('p', {
				classes: styles.text,
				textContent: "There's no page here. The book may have been removed, or the link is off.",
			}),
			create(Link, {
				href: href.path('/'),
				children: 'Back to your shelf',
			}),
		)
	},
})
