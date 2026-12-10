import { component } from '@rooted/components'
import { application } from '@rooted/components/application'
import { href, Link } from '@rooted/router'
import { router } from '@rooted/router/application'

import { appRoutes } from './_routes.g.mts'
import { Board } from './books/board.mts'
import { NotFound } from './not-found.mts'
import { StatusRoute } from './status/_routes.mts'

const Router = router({
	home: Board,
	notFound: NotFound,
	...appRoutes,
})

const statusLinks = (['want', 'reading', 'done'] as const).map(status => ({
	status,
	href: href.for(StatusRoute, { status }),
}))

application(component({
	name: 'shelf-app',
	onMount({ append, element, create }) {
		append(
			element('header', {
				children: [
					create(Link, { href: href.path('/'), children: 'Shelf' }),
					...statusLinks.map(({ status, href }) => create(Link, { href, children: ` ${status} ` })),
				],
			}),
			element('main', {
				children: create(Router, { viewTransition: true }),
			}),
		)
	},
}))
