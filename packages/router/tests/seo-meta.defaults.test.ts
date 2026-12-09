import { afterEach, describe, expect, test, vi } from 'vitest'

import { readSeoDefaults } from '../src/seo-meta.defaults.mts'

describe('readSeoDefaults()', () => {
	afterEach(() => {
		vi.unstubAllEnvs()
	})

	test('reads the values rootedManifest defines', () => {
		// Arrange
		vi.stubEnv('ROOTED_DEFAULT_TITLE', 'From index.html')
		vi.stubEnv('ROOTED_DEFAULT_DESCRIPTION', 'Described in index.html')
		vi.stubEnv('ROOTED_DEPLOYMENT_URL', 'https://example.com/app/')
		vi.stubEnv('ROOTED_TITLE_SUFFIX', ' | App')
		vi.stubEnv('ROOTED_DEFAULT_OG_IMAGE', 'https://example.com/app/og.png')

		// Act
		const result = readSeoDefaults()

		// Assert
		expect(result).toEqual({
			title: 'From index.html',
			description: 'Described in index.html',
			deploymentUrl: 'https://example.com/app/',
			titleSuffix: ' | App',
			defaultOgImage: 'https://example.com/app/og.png',
		})
	})

	test('is empty when nothing is defined', () => {
		// Act
		const result = readSeoDefaults()

		// Assert
		expect(result).toEqual({ title: '', description: '', deploymentUrl: undefined, titleSuffix: undefined, defaultOgImage: undefined })
	})

	test('treats the empty strings rootedManifest defines for unset settings as unset', () => {
		// Arrange
		vi.stubEnv('ROOTED_DEPLOYMENT_URL', '')
		vi.stubEnv('ROOTED_TITLE_SUFFIX', '')
		vi.stubEnv('ROOTED_DEFAULT_OG_IMAGE', '')

		// Act
		const result = readSeoDefaults()

		// Assert
		expect(result).toMatchObject({ deploymentUrl: undefined, titleSuffix: undefined, defaultOgImage: undefined })
	})
})
