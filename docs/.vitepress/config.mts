import { transformerTwoslash } from '@shikijs/vitepress-twoslash'
import { defineConfig } from 'vitepress'

import { sourceLinks } from './source-links.mts'

// Internal notes, read on GitHub rather than on the site.
const excluded = ['ideas', 'learnings']

export default defineConfig({
	title: 'rooted',
	description: 'A TypeScript framework for web apps. Rooted in custom elements, typed end-to-end, batteries included.',
	base: '/rooted/',
	srcExclude: excluded.map(folder => `${folder}/**`),
	// Links to source files and repo-root markdown go to GitHub, see source-links.mts
	markdown: {
		config: sourceLinks(excluded),
		// Blocks fenced as ```ts twoslash are type checked at build time and get editor-style hovers.
		// They read the packages' sources through the `source` export condition, so the docs need no package build first.
		codeTransformers: [
			transformerTwoslash({
				// Shows `// ^?` answers as a line under the code, instead of a popup that covers what comes after it
				queryRendering: 'line',
				twoslashOptions: {
					compilerOptions: {
						customConditions: ['source'],
						allowImportingTsExtensions: true,
						noEmit: true,
					},
				},
			}),
		],
		languages: ['js', 'ts'],
	},
	// `head` paths don't get `base` added, so it's spelled out here.
	head: [
		['link', { rel: 'icon', href: '/rooted/favicon.ico', sizes: '16x16 32x32 48x48' }],
	],

	themeConfig: {
		nav: [
			{ text: 'Guide', link: '/guide/getting-started', activeMatch: '/guide/' },
			{ text: 'Advanced', link: '/advanced/elements', activeMatch: '/advanced/' },
			{ text: 'Contributing', link: '/contributing/overview', activeMatch: '/contributing/' },
		],

		sidebar: [
			{
				text: 'Guide',
				items: [
					{ text: 'Getting started', link: '/guide/getting-started' },
					{ text: 'Beta program', link: '/guide/beta' },
					{ text: 'Application model', link: '/guide/application-model' },
					{ text: 'Components', link: '/guide/components' },
					{ text: 'Routing', link: '/guide/routing' },
					{ text: 'Localization', link: '/guide/localization' },
					{ text: 'Markdown', link: '/guide/markdown' },
					{ text: 'Styling', link: '/guide/styling' },
					{ text: 'State', link: '/guide/state' },
					{ text: 'Storage', link: '/guide/storage' },
					{ text: 'SEO', link: '/guide/seo' },
					{ text: 'PWA', link: '/guide/pwa' },
					{ text: 'Adapters', link: '/guide/adapters' },
					{ text: 'FAQ', link: '/guide/faq' },
				],
			},
			{
				text: 'Advanced',
				items: [
					{ text: 'Elements', link: '/advanced/elements' },
					{ text: 'Events', link: '/advanced/events' },
					{ text: 'Observers', link: '/advanced/observers' },
					{ text: 'Internals', link: '/advanced/internals' },
					{ text: 'Server middleware', link: '/advanced/server-middleware' },
				],
			},
			{
				text: 'Contributing',
				items: [
					{ text: 'Overview', link: '/contributing/overview' },
					{ text: 'Commits', link: '/contributing/commits' },
					{ text: 'Pull requests', link: '/contributing/pull-requests' },
				],
			},
			{
				text: 'Maintainers',
				items: [
					{ text: 'Coding style', link: '/maintainers/coding-style' },
					{ text: 'Package design', link: '/maintainers/package-design' },
					{ text: 'Adding packages', link: '/maintainers/adding-packages' },
					{ text: 'Vite plugins', link: '/maintainers/vite-plugins' },
					{ text: 'Open beta plan', link: '/maintainers/open-beta-plan' },
				],
			},
		],

		socialLinks: [
			{ icon: 'github', link: 'https://github.com/rooted-org/rooted' },
		],
	},
})
