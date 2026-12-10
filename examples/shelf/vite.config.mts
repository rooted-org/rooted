import { githubPagesAdapter } from '@rooted-adapters/github-pages'

import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'

export default rootedManifest({
	webManifest: {
		id: 'rooted-shelf',
		// Not deployed anywhere. The path is what puts the app under a base, the way GitHub Pages serves a project site
		url: 'https://rooted-org.github.io/shelf/',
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
		githubPagesAdapter(),
	],
})
