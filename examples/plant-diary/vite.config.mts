import { expressAdapter } from '@rooted-adapters/express'
import { vercelStaticAdapter } from '@rooted-adapters/vercel-static'

import { rootedManifest } from '@rooted/application'
import { localizationDictionaryCheck, localizationSeo } from '@rooted/localization/vite'
import { rootedMarkdown } from '@rooted/markdown/vite'
import { generateRouteManifest } from '@rooted/router/manifest'
import { routeSeoPlugin } from '@rooted/seo/router'

// `pnpm build:vercel` builds the live demo, which runs on Vercel as a static site.
// Every other build uses the Express adapter, because showing that adapter is part of what this example is for.
const forVercel = process.argv.includes('--vercel')

function hostAdapter() {
	if (forVercel) return vercelStaticAdapter()
	return expressAdapter({ middlewarePath: './src/server-middleware' })
}

/** Feeds the canonical links, sitemap and hreflang alternates. Only the Vercel build is deployed, so only that one needs the real address. */
function deploymentUrl() {
	if (!forVercel) return 'https://plants.example.com/'

	const url = process.env.PLANT_DIARY_URL
	if (!url) throw new Error('Set PLANT_DIARY_URL to the demo\'s address, like https://rooted-plant-diary.vercel.app/, for a Vercel build.')
	return url
}

export default rootedManifest({
	webManifest: {
		id: 'rooted-plant-diary',
		url: deploymentUrl(),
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
		routeSeoPlugin(),
		localizationSeo(),
		localizationDictionaryCheck({ strict: true }),
		hostAdapter(),
	],
})
