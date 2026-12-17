import { describe, expect, test } from 'vitest'

import { buildCookieString, parseCookieHeader } from '../src/web/cookies/cookie-helper.mts'

describe('buildCookieString', () => {
	test('URL-encodes name and value', () => {
		expect(buildCookieString({ name: 'a b', value: 'c=d; e' }))
			.toBe('a%20b=c%3Dd%3B%20e; Secure')
	})

	test('includes Path, Domain, Expires, SameSite when provided', () => {
		const result = buildCookieString({
			name: 'session',
			value: 'abc',
			domain: 'example.com',
			path: '/',
			expires: Date.UTC(2030, 0, 1),
			sameSite: 'lax',
		})

		expect(result).toContain('session=abc')
		expect(result).toContain('Domain=example.com')
		expect(result).toContain('Path=/')
		expect(result).toContain('Expires=')
		expect(result).toContain(new Date(Date.UTC(2030, 0, 1)).toUTCString())
		expect(result).toContain('SameSite=Lax')
	})

	test.each(['none', 'lax', 'strict'] as const)('SameSite=%s is Secure', (sameSite) => {
		const result = buildCookieString({ name: 'x', value: '1', sameSite })
		expect(result).toMatch(/; Secure$/)
	})

	test('omits attributes when undefined, apart from Secure', () => {
		expect(buildCookieString({ name: 'x', value: '1' })).toBe('x=1; Secure')
	})
})

describe('parseCookieHeader', () => {
	test('returns empty map for empty header', () => {
		expect(parseCookieHeader('').size).toBe(0)
	})

	test('parses a single cookie', () => {
		const parsed = parseCookieHeader('a=1')
		expect(parsed.get('a')).toBe('1')
	})

	test('parses multiple cookies with whitespace', () => {
		const parsed = parseCookieHeader('a=1; b=2;c=3')
		expect(parsed.get('a')).toBe('1')
		expect(parsed.get('b')).toBe('2')
		expect(parsed.get('c')).toBe('3')
	})

	test('URL-decodes names and values', () => {
		const parsed = parseCookieHeader('a%20b=c%3Dd')
		expect(parsed.get('a b')).toBe('c=d')
	})

	test('handles values containing = signs', () => {
		const parsed = parseCookieHeader('token=abc=def=ghi')
		expect(parsed.get('token')).toBe('abc=def=ghi')
	})

	test('keeps a name or value that isn\'t valid percent-encoding as written', () => {
		// Arrange -- #691: a plain server cookie like this one used to vanish
		const header = 'valid=1; discount=50%; %ZZ=broken; other=2'

		// Act
		const parsed = parseCookieHeader(header)

		// Assert
		expect([...parsed]).toEqual([
			['valid', '1'],
			['discount', '50%'],
			['%ZZ', 'broken'],
			['other', '2'],
		])
	})

	test('keeps the first of two cookies with the same name, the one with the longest path', () => {
		// Arrange -- #691: the browser lists `Path=/my-repo` before a same-named cookie at `Path=/`
		const header = 'locale=nl-NL; locale=en-GB'

		// Act
		const parsed = parseCookieHeader(header)

		// Assert
		expect(parsed.get('locale')).toBe('nl-NL')
	})
})
