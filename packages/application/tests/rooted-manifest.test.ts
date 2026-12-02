// @vitest-environment node
import { expect, test } from 'vitest'

import { rootedManifest } from '../src/rooted-manifest.mts'

import type { ConfigEnv, UserConfig, UserConfigFnObject } from 'vite'

const buildEnvironment: ConfigEnv = { command: 'build', mode: 'production' }

test('minifies css with lightningcss, which vite ships, so apps do not need esbuild', () => {
	// Arrange
	const configure = rootedManifest({ webManifest: { id: 'test-app' } }) as UserConfigFnObject

	// Act
	const config = configure(buildEnvironment) as UserConfig

	// Assert
	expect(config.build?.cssMinify).toBe('lightningcss')
})
