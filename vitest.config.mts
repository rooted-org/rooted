import { fileURLToPath } from 'node:url'

import { playwright } from '@vitest/browser-playwright'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
	resolve: {
		alias: [
			// More specific aliases first
			{
				find: '@rooted/util/dev',
				replacement: fileURLToPath(new URL('packages/util/src/_module/dev.mts', import.meta.url)),
			},
			{
				find: '@rooted/util',
				replacement: fileURLToPath(new URL('packages/util/src/_module/util.mts', import.meta.url)),
			},
			{
				find: '@rooted/store',
				replacement: fileURLToPath(new URL('packages/store/src/_module/store.mts', import.meta.url)),
			},
			{
				find: '@rooted/storage/web',
				replacement: fileURLToPath(new URL('packages/storage/src/_module/web.mts', import.meta.url)),
			},
			{
				find: '@rooted/observers',
				replacement: fileURLToPath(new URL('packages/observers/src/_module/observers.mts', import.meta.url)),
			},
			{
				find: '@rooted/events',
				replacement: fileURLToPath(new URL('packages/events/src/_module/events.mts', import.meta.url)),
			},
			{
				find: '@rooted/elements/events',
				replacement: fileURLToPath(new URL('packages/elements/src/_module/events.mts', import.meta.url)),
			},
			{
				find: '@rooted/elements',
				replacement: fileURLToPath(new URL('packages/elements/src/_module/elements.mts', import.meta.url)),
			},
			{
				find: '@rooted/components/css-loader',
				replacement: fileURLToPath(new URL('packages/components/plugins/_module/css-loader.mts', import.meta.url)),
			},
			{
				find: '@rooted/components/elements',
				replacement: fileURLToPath(new URL('packages/components/src/_module/elements.mts', import.meta.url)),
			},
			{
				find: '@rooted/components',
				replacement: fileURLToPath(new URL('packages/components/src/_module/components.mts', import.meta.url)),
			},
			{
				find: '@rooted/pwa/components',
				replacement: fileURLToPath(new URL('packages/pwa/src/_module/components.mts', import.meta.url)),
			},
			{
				find: '@rooted/pwa',
				replacement: fileURLToPath(new URL('packages/pwa/src/_module/pwa.mts', import.meta.url)),
			},
			{
				find: '@rooted/seo',
				replacement: fileURLToPath(new URL('packages/seo/plugins/_module/seo.mts', import.meta.url)),
			},
			{
				find: '@rooted/dom-globals',
				replacement: fileURLToPath(new URL('packages/dom-globals/src/_module/dom-globals.mts', import.meta.url)),
			},
			{
				find: '@rooted/prerender',
				replacement: fileURLToPath(new URL('packages/prerender/src/_module/prerender.mts', import.meta.url)),
			},
			{
				find: '@rooted/adapter',
				replacement: fileURLToPath(new URL('packages/adapter/src/_module/adapter.mts', import.meta.url)),
			},
			{
				find: '@rooted/router/routes',
				replacement: fileURLToPath(new URL('packages/router/src/_module/routes.mts', import.meta.url)),
			},
			{
				find: '@rooted/router',
				replacement: fileURLToPath(new URL('packages/router/src/_module/router.mts', import.meta.url)),
			},
		],
	},
	test: {
		globals: true,
		projects: [
			{
				extends: true,
				test: {
					name: 'node',
					// The brace covers packages/<name>, the adapter packages one level deeper, and tooling/<name>.
					// A bare ** would reach into every nested node_modules.
					include: ['{packages/{*,adapters/*},tooling/*}/tests/**/*.{test,spec}.ts'],
					exclude: [...configDefaults.exclude, '**/*.browser.{test,spec}.ts'],
					// Individual files opt out with a `// @vitest-environment node` docblock.
					environment: 'happy-dom',
				},
			},
			{
				extends: true,
				test: {
					// happy-dom is more forgiving than a browser (it mutes a video from the attribute alone, takes any dataset key),
					// so what has to hold in a real browser is checked in one, in `*.browser.spec.ts` files.
					name: 'browser',
					include: ['packages/{*,adapters/*}/tests/**/*.browser.{test,spec}.ts'],
					browser: {
						enabled: true,
						headless: true,
						// CI keeps no artifacts, and the assertion says what went wrong
						screenshotFailures: false,
						provider: playwright(),
						instances: [{ browser: 'chromium' }],
					},
				},
			},
		],
		coverage: {
			provider: 'v8',
			include: ['packages/{*,adapters/*}/src/**/*.{ts,mts}'],
			exclude: ['**/*.d.ts', '**/index.ts'],
		},
	},
})
