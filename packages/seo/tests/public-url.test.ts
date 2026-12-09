import { describe, test, expect } from 'vitest'

import { resolvePublicUrl } from '../plugins/public-url.mts'

describe('resolvePublicUrl()', () => {
	test('resolves a root-relative path against the deployment URL, base included', () => {
		// Act
		const result = resolvePublicUrl('/og/site.png', 'https://username.github.io/my-app/', '/my-app/')

		// Assert
		expect(result).toBe('https://username.github.io/my-app/og/site.png')
	})

	test('treats a relative path the same as a root-relative one', () => {
		// Act
		const result = resolvePublicUrl('og/site.png', 'https://username.github.io/my-app/', '/my-app/')

		// Assert
		expect(result).toBe('https://username.github.io/my-app/og/site.png')
	})

	test('leaves an absolute URL alone', () => {
		// Act
		const result = resolvePublicUrl('https://cdn.example.com/og.png', 'https://username.github.io/my-app/', '/my-app/')

		// Assert
		expect(result).toBe('https://cdn.example.com/og.png')
	})

	test('leaves a protocol-relative URL alone', () => {
		// Act
		const result = resolvePublicUrl('//cdn.example.com/og.png', 'https://username.github.io/my-app/', '/my-app/')

		// Assert
		expect(result).toBe('//cdn.example.com/og.png')
	})

	test('puts the base in front when there is no deployment URL', () => {
		// Act
		const result = resolvePublicUrl('/og/site.png', undefined, '/my-app/')

		// Assert
		expect(result).toBe('/my-app/og/site.png')
	})
})
