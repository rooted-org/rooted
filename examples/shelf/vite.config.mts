import { cloudflarePagesAdapter } from '@rooted-adapters/cloudflare-pages'

import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'

export default rootedManifest({
	webManifest: {
		id: 'rooted-shelf',
		// Where the live demo is. Cloudflare Pages builds it from main, see README.md
		url: 'https://rooted-shelf.pages.dev/',
		name: 'Shelf',
		description: 'A small reading log, an example app for the @rooted/* framework',
	},
	seo: {
		titleSuffix: ' | Shelf',
	},
	plugins: [
		generateRouteManifest({
			glob: './src/**/_routes.mts',
			routeManifestPath: './src/_routes.g.mts',
		}),
		routeSeoPlugin(),
		cloudflarePagesAdapter(),
	],
})
