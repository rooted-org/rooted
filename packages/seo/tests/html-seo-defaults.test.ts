import { describe, expect, test } from 'vitest'

import { readHtmlSeoDefaults } from '../plugins/html-seo-defaults.mts'

describe('readHtmlSeoDefaults()', () => {
	test('reads the title and the description', () => {
		// Arrange
		const html = '<head><title>My App</title><meta name="description" content="What it does"></head>'

		// Act
		const result = readHtmlSeoDefaults(html)

		// Assert
		expect(result).toEqual({ title: 'My App', description: 'What it does' })
	})

	test('finds the description whatever order the attributes are in', () => {
		// Arrange
		const html = `<meta content='Content first' name="description" />`

		// Act
		const result = readHtmlSeoDefaults(html)

		// Assert
		expect(result.description).toBe('Content first')
	})

	test('decodes entities', () => {
		// Arrange
		const html = '<title>Salt &amp; Pepper &#8211; &#x1F336;</title>'

		// Act
		const result = readHtmlSeoDefaults(html)

		// Assert
		expect(result.title).toBe('Salt & Pepper – 🌶')
	})

	test('ignores a data-name attribute', () => {
		// Arrange
		const html = '<meta data-name="description" content="wrong"><meta name="description" content="right">'

		// Act
		const result = readHtmlSeoDefaults(html)

		// Assert
		expect(result.description).toBe('right')
	})

	test('keeps a > inside a quoted value', () => {
		// Arrange
		const html = '<meta name="description" content="1 > 0 is true">'

		// Act
		const result = readHtmlSeoDefaults(html)

		// Assert
		expect(result.description).toBe('1 > 0 is true')
	})

	test('skips commented-out tags', () => {
		// Arrange
		const html = '<!-- <title>Old</title> --><title>Current</title>'

		// Act
		const result = readHtmlSeoDefaults(html)

		// Assert
		expect(result.title).toBe('Current')
	})

	test('only reads the head, not an svg title in the body', () => {
		// Arrange
		const html = '<head><title>Page</title></head><body><svg><title>Icon</title></svg></body>'

		// Act
		const result = readHtmlSeoDefaults(html)

		// Assert
		expect(result.title).toBe('Page')
	})

	test('leaves out what isn\'t there', () => {
		// Act
		const result = readHtmlSeoDefaults('<head><meta name="viewport" content="width=device-width"></head>')

		// Assert
		expect(result).toEqual({ title: undefined, description: undefined })
	})
})
