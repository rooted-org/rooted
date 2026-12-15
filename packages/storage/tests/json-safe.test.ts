import { beforeEach, describe, expect, test } from 'vitest'

import { cookieStorage } from '../src/web/cookies/cookie-storage.mts'
import { localStorage } from '../src/web/local-storage/local-storage.mts'

// The type errors here are the point: each value that doesn't come back the way it went in has to fail to compile. The runtime half shows what you'd have got instead.

beforeEach(() => {
	globalThis.localStorage.clear()
})

describe('values JSON can hold', () => {
	test('an object with an optional property round-trips', () => {
		// Arrange
		type Plant = { name: string, note?: string, tags: string[] }
		const plant: Plant = { name: 'Monstera', tags: ['big'] }

		// Act
		localStorage.set('plant', plant)

		// Assert
		expect(localStorage.get<Plant>('plant')).toEqual(plant)
	})

	test('an interface compiles too', () => {
		// Arrange
		interface Card { front: string, back: string }
		const card: Card = { front: 'hond', back: 'dog' }

		// Act
		localStorage.set('card', card)

		// Assert
		expect(localStorage.get<Card>('card')).toEqual(card)
	})

	test('a record of unknown values compiles, since it claims nothing', () => {
		// Arrange
		const settings: Record<string, unknown> = { compact: true }

		// Act
		localStorage.set('settings', settings)

		// Assert
		expect(localStorage.get<Record<string, unknown>>('settings')).toEqual(settings)
	})
})

describe('values JSON can\'t hold are type errors', () => {
	test('a Date, which reads back as a string', () => {
		// Act
		// @ts-expect-error a Date doesn't survive JSON
		localStorage.set('due', { due: new Date('2026-12-15T00:00:00.000Z') })

		// Assert
		expect(localStorage.get('due')).toEqual({ due: '2026-12-15T00:00:00.000Z' })
	})

	test('a Map, which reads back as an empty object', () => {
		// Act
		// @ts-expect-error a Map doesn't survive JSON
		localStorage.set('lookup', new Map([['a', 1]]))

		// Assert
		expect(localStorage.get('lookup')).toEqual({})
	})

	test('a Set, which reads back as an empty object', () => {
		// Act
		// @ts-expect-error a Set doesn't survive JSON
		localStorage.set('tags', { tags: new Set(['a']) })

		// Assert
		expect(localStorage.get('tags')).toEqual({ tags: {} })
	})

	test('undefined in an array, which reads back as null', () => {
		// Act
		// @ts-expect-error undefined in an array becomes null
		localStorage.set('slots', ['a', undefined])

		// Assert
		expect(localStorage.get('slots')).toEqual(['a', null])
	})

	test('undefined on its own, which is stored as a string', () => {
		// Act
		// @ts-expect-error undefined on its own isn't JSON
		localStorage.set('nothing', undefined)

		// Assert
		expect(localStorage.get('nothing')).toBe('undefined')
	})

	test('a bigint, which JSON.stringify throws on', () => {
		// Act
		// @ts-expect-error a bigint doesn't survive JSON
		const write = () => localStorage.set('id', 1n)

		// Assert
		expect(write).toThrow(TypeError)
	})

	test('a function, which is dropped', () => {
		// Act
		// @ts-expect-error a function doesn't survive JSON
		localStorage.set('handler', { name: 'save', run: () => {} })

		// Assert
		expect(localStorage.get('handler')).toEqual({ name: 'save' })
	})

	test('asking get for a Date', () => {
		// Arrange
		localStorage.set('due', '2026-12-15T00:00:00.000Z')

		// Act
		// @ts-expect-error get can't hand back a Date
		const due = localStorage.get<Date>('due')

		// Assert
		expect(typeof due).toBe('string')
	})

	test('a Date in the init form of cookieStorage.set', () => {
		// Act
		cookieStorage.set({
			name: 'visit',
			// @ts-expect-error a Date doesn't survive JSON
			value: { at: new Date('2026-12-15T00:00:00.000Z') },
		})

		// Assert
		expect(cookieStorage.get('visit')).toEqual({ at: '2026-12-15T00:00:00.000Z' })
	})
})
