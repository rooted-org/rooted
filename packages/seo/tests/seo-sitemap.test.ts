import { describe, test, expect } from 'vitest'

import { buildSitemapIndexXml, buildSitemapXml } from '../plugins/seo-sitemap.mts'

const aboutAlternates = [
	{ hreflang: 'en-GB', href: 'https://example.com/en-GB/about/' },
	{ hreflang: 'nl-NL', href: 'https://example.com/nl-NL/about/' },
	{ hreflang: 'x-default', href: 'https://example.com/en-GB/about/' },
]

describe('buildSitemapXml()', () => {
	test.each([
		[0.85, '0.85'],
		[0.05, '0.05'],
		[1, '1.0'],
		[0, '0.0'],
	])('writes priority %s as %s', (priority, expected) => {
		// Arrange
		const entries = [{ loc: 'https://example.com/about/', priority }]

		// Act
		const xml = buildSitemapXml(entries)

		// Assert
		expect(xml).toContain(`<priority>${expected}</priority>`)
	})

	test.each([2, -1, Number.NaN, Number.POSITIVE_INFINITY])('a priority of %s fails with the page in the message', (priority) => {
		// Arrange
		const entries = [{ loc: 'https://example.com/about/', priority }]

		// Act
		const build = () => buildSitemapXml(entries)

		// Assert
		expect(build).toThrow('https://example.com/about/: sitemap priority has to be between 0 and 1')
	})

	test('writes alternates as xhtml:link elements inside the url', () => {
		// Arrange
		const entries = [{ loc: 'https://example.com/nl-NL/about/', alternates: aboutAlternates }]

		// Act
		const xml = buildSitemapXml(entries)

		// Assert
		expect(xml).toContain([
			'\t<url>',
			'\t\t<loc>https://example.com/nl-NL/about/</loc>',
			'\t\t<xhtml:link rel="alternate" hreflang="en-GB" href="https://example.com/en-GB/about/" />',
			'\t\t<xhtml:link rel="alternate" hreflang="nl-NL" href="https://example.com/nl-NL/about/" />',
			'\t\t<xhtml:link rel="alternate" hreflang="x-default" href="https://example.com/en-GB/about/" />',
			'\t</url>',
		].join('\n'))
	})

	test('declares the xhtml namespace when any entry has alternates', () => {
		// Arrange
		const entries = [
			{ loc: 'https://example.com/' },
			{ loc: 'https://example.com/nl-NL/about/', alternates: aboutAlternates },
		]

		// Act
		const xml = buildSitemapXml(entries)

		// Assert
		expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">')
	})

	test('leaves the xhtml namespace out without alternates', () => {
		// Arrange
		const entries = [{ loc: 'https://example.com/', alternates: [] }]

		// Act
		const xml = buildSitemapXml(entries)

		// Assert
		expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')
		expect(xml).not.toContain('xhtml')
	})

	test('escapes alternate attribute values', () => {
		// Arrange
		const entries = [{
			loc: 'https://example.com/about/',
			alternates: [{ hreflang: 'en-GB', href: 'https://example.com/about/?a=1&b="2"' }],
		}]

		// Act
		const xml = buildSitemapXml(entries)

		// Assert
		expect(xml).toContain('href="https://example.com/about/?a=1&amp;b=&quot;2&quot;"')
	})
})

describe('XML escaping of locations', () => {
	test('escapes an & in a page loc', () => {
		// Arrange
		const entries = [{ loc: 'https://example.com/tags/salt&pepper/' }]

		// Act
		const xml = buildSitemapXml(entries)

		// Assert
		expect(xml).toContain('<loc>https://example.com/tags/salt&amp;pepper/</loc>')
	})

	test('escapes an & in an image loc', () => {
		// Arrange
		const entries = [{ loc: 'https://example.com/books/', images: [{ loc: 'https://cdn.example.com/cover.png?w=1200&h=630' }] }]

		// Act
		const xml = buildSitemapXml(entries)

		// Assert
		expect(xml).toContain('<image:loc>https://cdn.example.com/cover.png?w=1200&amp;h=630</image:loc>')
	})

	test('escapes an & in a sitemap index loc', () => {
		// Act
		const xml = buildSitemapIndexXml([{ loc: 'https://example.com/sitemap.xml?part=1&of=2', lastmod: '2026-12-10' }])

		// Assert
		expect(xml).toContain('<loc>https://example.com/sitemap.xml?part=1&amp;of=2</loc>')
	})
})
