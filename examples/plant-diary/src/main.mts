import { component } from '@rooted/components'
import { application } from '@rooted/components/application'
import { router } from '@rooted/router/application'

import { appRoutes } from './_routes.g.mts'
import { localization } from './_shared/i18n/localization.mts'
import { Home } from './home.mts'
import { NotFound } from './not-found.mts'
import { Menu } from './shell.mts'

const Router = router({
	home: Home,
	notFound: NotFound,
	...appRoutes,
})

// lang, hreflang alternates and og:locale on the live document
localization.observeDocument()

application(
	component({
		name: 'app',
		onMount({ append, create, on }) {
			on('global', 'unhandled-error', event => {
				console.error('[plant-diary]', event.error)
			})
			append(
				create(Menu),
				create(Router),
			)
		},
	}),
)
