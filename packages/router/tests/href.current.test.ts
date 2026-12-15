import { afterEach, describe, expect, test, vi } from 'vitest'

import { current } from '../src/href.mts'

function visit(location: string) {
	const url = new URL(location)
	vi.stubGlobal('location', { pathname: url.pathname, search: url.search, hash: url.hash, href: url.href, origin: url.origin })
}

afterEach(() => {
	vi.unstubAllGlobals()
	vi.unstubAllEnvs()
})

describe('current()', () => {
	test('is path-only without a base path', () => {
		// Arrange
		visit('http://localhost/books/?page=2#top')

		// Act
		const result = current()

		// Assert
		expect(result.href).toBe('/books/?page=2#top')
	})

	test('keeps the query string and hash under a base path', () => {
		// Arrange
		vi.stubEnv('BASE_URL', '/shelf/')
		visit('http://localhost/shelf/books/?page=2#top')

		// Act
		const result = current()

		// Assert
		expect(result.href).toBe('/books/?page=2#top')
	})

	test('reads the query under a base path', () => {
		// Arrange
		vi.stubEnv('BASE_URL', '/shelf/')
		visit('http://localhost/shelf/books/?page=2')

		// Act
		const result = current().query.get('page')

		// Assert
		expect(result).toBe('2')
	})

	test('the base path without its trailing slash is the app root', () => {
		// Arrange
		vi.stubEnv('BASE_URL', '/shelf/')
		visit('http://localhost/shelf')

		// Act
		const result = current()

		// Assert
		expect(result.pathOnly).toBe('/')
	})

	test('leaves a path that only starts with the same letters as the base alone', () => {
		// Arrange
		vi.stubEnv('BASE_URL', '/shelf/')
		visit('http://localhost/shelfish/books/')

		// Act
		const result = current()

		// Assert
		expect(result.pathOnly).toBe('/shelfish/books/')
	})

	test('keeps the first segment of a doubled slash under a base path', () => {
		// Arrange
		vi.stubEnv('BASE_URL', '/shelf/')
		visit('http://localhost/shelf//foo/bar/?q=1')

		// Act
		const result = current()

		// Assert
		expect(result.href).toBe('//foo/bar/?q=1')
	})

	test('keeps a doubled slash without a base path', () => {
		// Arrange
		visit('http://localhost//foo/bar/?q=1')

		// Act
		const result = current()

		// Assert
		expect(result.href).toBe('//foo/bar/?q=1')
	})
})
