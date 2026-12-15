// @vitest-environment node
import { describe, expect, test } from 'vitest'

import { route, token, wildcard } from '@rooted/router/routes'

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

	test('lists a Boolean token route as true and false, and as a pattern for the other spellings', () => {
		// Arrange
		const manifestApi = manifest([route`/flags/${token('enabled', Boolean)}/`({ resolve: noContent })])

		// Act
		const resolved = resolveAdapterRoutes(manifestApi, undefined)

		// Assert
		expect(resolved.staticPaths).toEqual(['/', '/flags/true/', '/flags/false/'])
		expect(resolved.dynamicPatterns).toEqual(['/flags/:enabled/'])
	})

	test('gives a constant-values route no pattern, since every value is prerendered', () => {
		// Arrange
		const manifestApi = manifest([route`/${token('locale', ['en-GB', 'nl-NL'])}/about/`({ resolve: noContent })])

		// Act
		const resolved = resolveAdapterRoutes(manifestApi, undefined)

		// Assert
		expect(resolved.dynamicPatterns).toEqual([])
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

	test('writes a wildcard as *key, so it can take more than one segment', () => {
		// Arrange
		const manifestApi = manifest([route`/tags/${wildcard()}/`({ resolve: noContent })])

		// Act
		const resolved = resolveAdapterRoutes(manifestApi, undefined)

		// Assert
		expect(resolved.dynamicPatterns).toEqual(['/tags/*rest/'])
	})

	test('keeps a parameter before a wildcard as a :param', () => {
		// Arrange
		const manifestApi = manifest([route`/docs/${token('version', Number)}/${wildcard('path')}/`({ resolve: noContent })])

		// Act
		const resolved = resolveAdapterRoutes(manifestApi, undefined)

		// Assert
		expect(resolved.dynamicPatterns).toEqual(['/docs/:version/*path/'])
	})

	test('treats a manual route with a wildcard as dynamic', () => {
		// Act
		const resolved = resolveAdapterRoutes(undefined, ['/tags/*rest/'])

		// Assert
		expect(resolved).toEqual({ staticPaths: [], dynamicPatterns: ['/tags/*rest/'] })
	})
})
