import { expressAdapter } from '@rooted-adapters/express'

import { rootedManifest } from '@rooted/application'
import { localizationDictionaryCheck, localizationSeo } from '@rooted/localization/vite'
import { rootedMarkdown } from '@rooted/markdown/vite'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'

export default rootedManifest({
	webManifest: {
		id: 'rooted-plant-diary',
		// Not deployed anywhere, this only feeds the canonical links, sitemap and hreflang alternates
		url: 'https://plants.example.com/',
		name: 'Plant diary',
		short_name: 'Plants',
		description: 'An example app for the @rooted/* framework, in English and Dutch',
	},
	seo: {
		titleSuffix: ' | Plant diary',
	},
	plugins: [
		rootedMarkdown(),
		generateRouteManifest({
			glob: './src/**/_routes.mts',
			routeManifestPath: './src/_routes.g.mts',
		}),
		// Before routeSeoPlugin, or the prerendered Dutch titles come out in English (#528)
		localizationSeo(),
		routeSeoPlugin(),
		localizationDictionaryCheck({ strict: true }),
		expressAdapter({ middlewarePath: './src/server-middleware' }),
	],
})
