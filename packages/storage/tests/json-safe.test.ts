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

	test('a Set round-trips', () => {
		// Arrange
		const tags = new Set(['sf', 'classics'])

		// Act
		localStorage.set('tags', tags)

		// Assert
		expect(localStorage.get<Set<string>>('tags')).toEqual(tags)
	})

	test('a Map with number keys round-trips', () => {
		// Arrange
		const ratings = new Map([[1, 5], [2, 3]])

		// Act
		localStorage.set('ratings', ratings)

		// Assert
		expect(localStorage.get<Map<number, number>>('ratings')).toEqual(ratings)
	})

	test('a Set nested in an object round-trips', () => {
		// Arrange
		type Book = { title: string, tags: Set<string> }
		const book: Book = { title: 'Piranesi', tags: new Set(['fantasy']) }

		// Act
		localStorage.set('book', book)

		// Assert
		expect(localStorage.get<Book>('book')).toEqual(book)
	})

	test('a Map is stored as readable entries', () => {
		// Act
		localStorage.set('ratings', new Map([['piranesi', 5]]))

		// Assert
		expect(localStorage.getItem('ratings')).toBe('{"$map":[["piranesi",5]]}')
	})

	test('an object with $set next to other keys stays an object', () => {
		// Arrange
		const value = { $set: [1], note: 'mine' }

		// Act
		localStorage.set('own', value)

		// Assert
		expect(localStorage.get('own')).toEqual(value)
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

	test('a Set holding a Date', () => {
		// Act
		// @ts-expect-error the Date inside doesn't survive JSON
		localStorage.set('days', new Set([new Date('2026-12-15T00:00:00.000Z')]))

		// Assert
		expect(localStorage.get('days')).toEqual(new Set(['2026-12-15T00:00:00.000Z']))
	})

	test('undefined in a Set, which reads back as null', () => {
		// Act
		// @ts-expect-error undefined in a Set becomes null
		localStorage.set('slots', new Set(['a', undefined]))

		// Assert
		expect(localStorage.get('slots')).toEqual(new Set(['a', null]))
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
