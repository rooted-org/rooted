// @vitest-environment node
import { describe, expect, test } from 'vitest'

import { route, token } from '@rooted/router/routes'

import { resolveAdapterRoutes } from '../src/utility/adapter-routes.mts'

import type { RouteManifestApi } from '@rooted/router/manifest'

function manifest(routes: unknown[]): RouteManifestApi {
	return { routes: routes as RouteManifestApi['routes'], routeManifestPath: '', routeSourceFiles: new Map() }
}

const noContent = () => Promise.resolve(void 0)

describe('resolveAdapterRoutes()', () => {
	test('lists the home page as static when there is a route manifest', () => {
		// Arrange
		const manifestApi = manifest([route`/about/`({ resolve: noContent })])

		// Act
		const resolved = resolveAdapterRoutes(manifestApi, undefined)

		// Assert
		expect(resolved.staticPaths).toEqual(['/', '/about/'])
	})

	test('lists the home page even when the manifest has no routes', () => {
		// Act
		const resolved = resolveAdapterRoutes(manifest([]), undefined)

		// Assert
		expect(resolved.staticPaths).toEqual(['/'])
	})

	test('leaves the home page out without a route manifest', () => {
		// Act
		const resolved = resolveAdapterRoutes(undefined, ['/about/'])

		// Assert
		expect(resolved.staticPaths).toEqual(['/about/'])
	})

	test('lists the home page once when it is also passed by hand', () => {
		// Act
		const resolved = resolveAdapterRoutes(manifest([]), ['/'])

		// Assert
		expect(resolved.staticPaths).toEqual(['/'])
	})

	test('spells out a constant-values token in a dynamic route, one pattern per value', () => {
		// Arrange
		const manifestApi = manifest([route`/${token('locale', ['en-GB', 'nl-NL'])}/plants/${token('id', Number)}/`({ resolve: noContent })])

		// Act
		const resolved = resolveAdapterRoutes(manifestApi, undefined)

		// Assert
		expect(resolved.dynamicPatterns).toEqual(['/en-GB/plants/:id/', '/nl-NL/plants/:id/'])
	})

	test('spells out a constant-values token inherited from a parent route', () => {
		// Arrange
		const plants = route`/${token('locale', ['en-GB', 'nl-NL'])}/plants/`({ resolve: noContent })
		const plant = route`/${plants}/${token('id', Number)}/`({ resolve: noContent })

		// Act
		const resolved = resolveAdapterRoutes(manifest([plants, plant]), undefined)

		// Assert
		expect(resolved.dynamicPatterns).toEqual(['/en-GB/plants/:id/', '/nl-NL/plants/:id/'])
	})

	test('keeps dynamic routes out of the static paths', () => {
		// Arrange
		const manifestApi = manifest([route`/recipe/${token('id', Number)}/`({ resolve: noContent })])

		// Act
		const resolved = resolveAdapterRoutes(manifestApi, undefined)

		// Assert
		expect(resolved).toEqual({ staticPaths: ['/'], dynamicPatterns: ['/recipe/:id/'] })
	})
})
