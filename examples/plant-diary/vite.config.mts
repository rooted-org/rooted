import { vercelStaticAdapter } from '@rooted-adapters/vercel-static'

import { rootedManifest } from '@rooted/application'
import { localizationDictionaryCheck, localizationSeo } from '@rooted/localization/vite'
import { rootedMarkdown } from '@rooted/markdown/vite'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'

/**
 * Feeds the canonical links, sitemap and hreflang alternates. The deploy workflow sets it to the demo's address on Vercel.
 * Local builds get a placeholder, so they have something to point at.
 */
function deploymentUrl() {
	return process.env.PLANT_DIARY_URL || 'https://plants.example.com/'
}

export default rootedManifest({
	webManifest: {
		id: 'rooted-plant-diary',
		url: deploymentUrl(),
		name: 'Plant diary',
		short_name: 'Plants',
		description: 'An example app for the @rooted/* framework, in English and Dutch',
		// The leaf wallpaper's green, so the splash screen and title bar match the page behind the notebook
		theme_color: '#16291e',
		background_color: '#16291e',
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
		routeSeoPlugin(),
		localizationSeo(),
		localizationDictionaryCheck({ strict: true }),
		vercelStaticAdapter(),
	],
})
