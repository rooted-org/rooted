import { component } from '@rooted/components'
import { href, Link } from '@rooted/router'

export const NotFound = component({
	name: 'not-found',
	onMount({ append, element, create }) {
		append(
			element('h1', { textContent: 'Not on the shelf' }),
			create(Link, { href: href.path('/'), children: 'Back to the board' }),
		)
	},
})
