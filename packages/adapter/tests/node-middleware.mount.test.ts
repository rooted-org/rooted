// @vitest-environment node
import { describe, expect, test } from 'vitest'

import { mountAtBase } from '../src/node-middleware/mount.mts'

import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Connect } from 'vite'

/** Runs `url` through the mounted handler and reports the URL the handler saw, and the one `next` saw. */
function run(base: string, url: string) {
	const seen: { handler?: string, next?: string } = {}
	const handler: Connect.NextHandleFunction = (request, _response, next) => {
		seen.handler = request.url
		next()
	}
	const request = { url } as IncomingMessage
	mountAtBase(base, handler)(request, {} as ServerResponse, () => { seen.next = request.url })
	return seen
}

describe('mountAtBase()', () => {
	test('hands the handler the path below the base', () => {
		// Act
		const seen = run('/gym/', '/gym/api/ping?x=1')

		// Assert
		expect(seen.handler).toBe('/api/ping?x=1')
	})

	test('puts the URL back before falling through', () => {
		// Act
		const seen = run('/gym/', '/gym/api/ping')

		// Assert
		expect(seen.next).toBe('/gym/api/ping')
	})

	test('skips the handler outside the base', () => {
		// Act
		const seen = run('/gym/', '/api/ping')

		// Assert
		expect(seen).toEqual({ next: '/api/ping' })
	})

	test('leaves a path that only starts with the same letters as the base alone', () => {
		// Act
		const seen = run('/gym/', '/gymnastics/')

		// Assert
		expect(seen.handler).toBeUndefined()
	})

	test('the base without its slash is the root below it', () => {
		// Act
		const seen = run('/gym/', '/gym?x=1')

		// Assert
		expect(seen.handler).toBe('/?x=1')
	})

	test('mounts at the root for a root or relative base', () => {
		// Act
		const seen = [run('/', '/api/ping').handler, run('./', '/api/ping').handler]

		// Assert
		expect(seen).toEqual(['/api/ping', '/api/ping'])
	})
})
