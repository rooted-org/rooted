/**
 * Checks that a value comes back from storage the way it went in.
 *
 * Storage writes JSON, so only what JSON can hold makes the round trip: strings, numbers, booleans, `null`, and arrays and plain objects of those. `Set` and `Map` come back too, because storage writes them as `{ "$set": [...] }` and `{ "$map": [[key, value], ...] }` and turns those back on the way out. `get` and `set` use this as the bound on their type parameter, so anything else is a type error instead of a surprise after the next reload:
 *
 * - `Date` comes back as an ISO string, a `RegExp` as `{}`.
 * - `bigint` throws in `JSON.stringify`.
 * - `undefined` on its own, or inside an array, `Set` or `Map`, doesn't come back. An optional property is fine, it's just left out.
 * - Functions, and so class instances with methods, are dropped.
 * - `NaN` and `Infinity` come back as `null`, and `-0` as `0`. Their type is `number`, so this one isn't caught.
 *
 * Each value JSON can't hold maps to `never`, so the type error points at the property that's wrong. A `Date` on its own gets a long error listing every `Date` method, that's the same rule. Store such values in a shape JSON can hold, and convert on the way in and out.
 *
 * You won't usually write `JsonSafe` yourself. It's exported so the bound on `get` and `set` reads as something you can look up.
 *
 * @example
 * ```ts
 * import { localStorage } from '@rooted/storage/web'
 *
 * type Card = { front: string, due: Date }
 * // What storage holds: the date as an ISO string
 * type StoredCard = Omit<Card, 'due'> & { due: string }
 *
 * function toStored(card: Card): StoredCard {
 *   return { ...card, due: card.due.toISOString() }
 * }
 *
 * localStorage.set('cards', cards.map(toStored))
 * localStorage.set('cards', cards) // error: Type 'Date' is not assignable to type 'never'
 * ```
 */
export type JsonSafe<T> = JsonRoot & {
	[K in keyof T]:
	T extends ReadonlySet<infer Value> ? WhenItemsAreSafe<[Value], T[K]>
		: T extends ReadonlyMap<infer Key, infer Value> ? WhenItemsAreSafe<[Key, Value], T[K]>
			: T extends ReadonlyArray<unknown> ? JsonSafeValue<Exclude<T[K], undefined>>
				: JsonSafeValue<T[K]>
}

// A `Set` or `Map` is stored as an array, so its members pass as they are when every value (and key) passes the same check an array item does.
type WhenItemsAreSafe<Items extends unknown[], Member> =
	Items extends { [I in keyof Items]: JsonSafeValue<Exclude<Items[I], undefined>> } ? Member : never

// What may stand on its own at the top. Leaves out `undefined` (stored as the string 'undefined') and `bigint` (throws), which the mapped type above would let through as they are.
type JsonRoot = string | number | boolean | object | null

// One value inside an object or array. `unknown` and `any` pass, since they don't claim anything. `undefined` passes here for optional properties: JSON leaves them out, and reading them back gives `undefined` all the same. In an array it would come back as `null`, so `JsonSafe` takes it out of array items before they get here.
type JsonSafeValue<T> =
	unknown extends T ? T
		: T extends string | number | boolean | null | undefined ? T
			: T extends Date | RegExp | ArrayBuffer | ArrayBufferView | PromiseLike<unknown> | ((...arguments_: never) => unknown) ? never
				: T extends object ? JsonSafe<T>
					: never

