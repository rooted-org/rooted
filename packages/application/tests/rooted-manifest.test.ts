// @vitest-environment node
import { describe, expect, test } from 'vitest'

import { rootedManifest } from '../src/rooted-manifest.mts'

import type { RootedApplicationManifest } from '../src/rooted-manifest.mts'
import type { ConfigEnv, UserConfig } from 'vite'

const webManifest = { id: 'test-app', name: 'Test app' }

/** The code splitting rolldown gets for a production build of `manifest`. */
function codeSplitting(manifest: Partial<RootedApplicationManifest> = {}) {
	const config = rootedManifest({ webManifest, ...manifest }) as (environment: ConfigEnv) => UserConfig
	const output = config({ command: 'build', mode: 'production' }).build?.rolldownOptions?.output
	return (Array.isArray(output) ? output[0] : output)?.codeSplitting as Exclude<NonNullable<RootedApplicationManifest['codeSplitting']>, boolean>
}

function vendorTest() {
	const vendor = codeSplitting().groups?.find(group => group.name === 'vendor/@rooted')
	return vendor?.test as RegExp
}

describe('rootedManifest(), code splitting', () => {
	test.each([
		['/app/node_modules/@rooted/components/dist/components.mjs'],
		['/app/node_modules/.pnpm/@rooted+router@1.0.0-beta.3/node_modules/@rooted/router/dist/router.mjs'],
		[String.raw`C:\app\node_modules\@rooted\store\dist\store.mjs`],
	])('puts %s in the vendor/@rooted chunk', (id) => {
		// Act
		const matched = vendorTest().test(id)

		// Assert
		expect(matched).toBe(true)
	})

	test('leaves the app\'s own modules out of the vendor chunk, even in a folder called @rooted', () => {
		// Act
		const matched = vendorTest().test('/app/src/@rooted/thing.mts')

		// Assert
		expect(matched).toBe(false)
	})

	test('passes on code splitting options besides groups', () => {
		// Act
		const options = codeSplitting({ codeSplitting: { minSize: 20_000, groups: [] } })

		// Assert
		expect(options.minSize).toBe(20_000)
	})

	test('puts the app\'s groups after the vendor group', () => {
		// Act
		const options = codeSplitting({ codeSplitting: { groups: [{ name: 'charts', test: /chart/ }] } })

		// Assert
		expect(options.groups?.map(group => group.name).slice(0, 2)).toEqual(['vendor/@rooted', 'charts'])
	})
})
