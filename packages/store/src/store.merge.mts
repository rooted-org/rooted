import { isBinaryData } from './binary-data.mts'
import { Immutable } from './immutable.mts'

/**
 * Whether a value returned from `update` gets merged into the state as a partial, rather than replacing it.
 *
 * Only keyed records merge: plain objects and class instances. Arrays, `Date`, `Map`, `Set`, `RegExp`, `Error` and binary data are objects too, but spreading one into `{}` turns it into a plain object, so those replace the state outright. So does an {@link Immutable}, whose value sits in a private field with nothing to merge.
 */
export function mergesAsPartial(value: unknown): value is object {
	if (typeof value !== 'object' || value === null) return false
	if (Array.isArray(value) || isBinaryData(value)) return false
	return !(
		value instanceof Date
		|| value instanceof Map
		|| value instanceof Set
		|| value instanceof RegExp
		|| value instanceof Error
		|| value instanceof Immutable
	)
}
