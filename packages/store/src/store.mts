import { deepClone } from './deepClone.mts'
import { deepFreeze } from './deepFreeze.mts'
import { hashState } from './hash.mts'
import { Immutable } from './immutable.mts'
import { storeAbortSignal } from './store-abort-signal.mts'
import { mergesAsPartial } from './store.merge.mts'

type StoreEventDetail<TState> = { state: ReadonlyState<TState> }

export type StoreEvent<TState> = CustomEvent<StoreEventDetail<TState>>

/**
 * Handler passed to {@link Store.on}. Gets the dispatched event; the new state sits on `event.detail.state`.
 */
export type StoreEventHandler<TState> = (event: StoreEvent<TState>) => void

/**
 * The single values a {@link Store} may hold, as opposed to the object shapes in {@link StateObject}.
 */
export type StatePrimitive = Date | string | boolean | number | bigint

/**
 * Rules out functions and awaitables by subtracting the keys they carry.
 *
 * `Symbol.hasInstance` is the reliable marker: every function type carries it through the `Function` interface, plain data never does. `call`, `apply` and `bind` each rule out functions on their own too, and are here so the intent reads without a lookup. The cost is state that genuinely has one of those three as a property, which gets rejected for a reason nobody could guess.
 */
type ConcreteType = { then?: never, call?: never, apply?: never, bind?: never, [Symbol.hasInstance]?: never }

/**
 * Object state: anything object-shaped that isn't a function or an awaitable on its own. Plain objects, class instances, arrays, `Map`, `Set` and the rest all qualify.
 */
export type StateObject = object & ConcreteType

/**
 * The set of value types a {@link Store} may hold. Covers all common serialisable primitives, objects, dates, arrays thereof, and `undefined` (for stores created without an initial value).
 *
 * Two things are ruled out at the top level, because on their own they mean something else. A function is a factory, not state, so pass it to `createStore.from` instead. An awaitable can't be state either: `store.value` is read synchronously, so a promise sitting there never resolves into anything useful, and `createStore.from` awaits one before the store exists.
 *
 * Both are fine nested on a property of object state, which is where they usually belong.
 */
export type StateType = StatePrimitive | StateObject | undefined | null

/**
 * A recursively-readonly view of a state value.
 *
 * Marks every nested object, array, tuple, `Map`, `Set`, `Date`, `RegExp`, and `Error` as readonly. Stops at functions (there's no meaningful "readonly function"), promises (the snapshot holds the caller's promise, not a copy of it), {@link Immutable} (its `value` is readonly already) and primitives.
 */
export type ReadonlyState<T> =
	T extends (...arguments_: never) => unknown ? T :
		T extends PromiseLike<unknown> | Immutable<unknown> ? T :
			T extends Date | RegExp | Error ? Readonly<T> :
				T extends Map<infer K, infer V> ? ReadonlyMap<ReadonlyState<K>, ReadonlyState<V>> :
					T extends ReadonlyMap<infer K, infer V> ? ReadonlyMap<ReadonlyState<K>, ReadonlyState<V>> :
						T extends Set<infer V> ? ReadonlySet<ReadonlyState<V>> :
							T extends ReadonlySet<infer V> ? ReadonlySet<ReadonlyState<V>> :
								T extends ReadonlyArray<infer V>
									? number extends T['length']
										? ReadonlyArrayState<T, V>
										: { readonly [K in keyof T]: ReadonlyState<T[K]> }
									: T extends object ? { readonly [K in keyof T]: ReadonlyState<T[K]> }
										: T

// Keys an array carries on top of being an array, like a symbol-keyed brand. The snapshot keeps them, so the type does too.
type ArrayExtraKeys<T> = Exclude<keyof T, keyof unknown[]>
type ReadonlyArrayState<T, V> = [ArrayExtraKeys<T>] extends [never]
	? ReadonlyArray<ReadonlyState<V>>
	: ReadonlyArray<ReadonlyState<V>> & { readonly [K in ArrayExtraKeys<T>]: ReadonlyState<T[K]> }

// Only keyed records merge a partial, see `mergesAsPartial`. Everything else is replaced by what the setter returns.
type SetterResult<TState> =
	TState extends ReadonlyArray<unknown> | Date | ReadonlyMap<unknown, unknown> | ReadonlySet<unknown> | RegExp | Error | ArrayBuffer | ArrayBufferView | Immutable<unknown>
		? TState | void
		: TState extends object ? Partial<TState> | void : TState | void

/**
 * A synchronous shared state container for inter-component communication.
 *
 * Dispatches two event types that mirror native `input` and `change`:
 * - `'update'` fires on every {@link Store.update} call.
 * - `'change'` fires only when the state hash differs from the previous value.
 */
export type Store<TState extends StateType | Array<StateType>> = {
	/**
	 * A frozen snapshot of the current state.
	 *
	 * Computed lazily on first read after an `update` and cached until the next `update`, so `store.value === store.value` between updates. Useful for downstream memoisation.
	 */
	readonly value: ReadonlyState<TState>
	/**
	 * Updates the store state synchronously.
	 *
	 * The setter receives the **live** state reference (not a clone). You can mutate it at any depth directly: `s.pad.aces = score` works.
	 *
	 * - For **object** state (a plain object or class instance): return `void` to keep your mutations as-is, or return a `Partial<TState>` to merge specific keys on top of the current state.
	 * - For **primitive** state, and for arrays, `Date`, `Map`, `Set` and binary data: return the new value, and it replaces the state. Returning `void` keeps your mutations.
	 *
	 * @example
	 * ```ts
	 * const favourites = createStore<number[]>([])
	 * favourites.update(ids => [...ids, 42])
	 * favourites.update(ids => ids.filter(id => id !== 42))
	 * ```
	 *
	 * Calling `update` invalidates the cached snapshot, so the next `value` read reflects the new state.
	 *
	 * If the setter throws, the state goes back to what it was before the call, no event fires, and the error is rethrown. To make that possible, `update` copies the state before running the setter, and the restored state is that copy (see `deepClone` for what a copy keeps). Don't use a throw to reject a value though: a store only stores. Check the value in the component before you call `update`.
	 */
	update(setter: (currentValue: TState) => SetterResult<TState>): void
	/**
	 * Subscribes to `'update'` events, which fire on **every** call to {@link Store.update} regardless of whether the state changed.
	 *
	 * The `signal` controls listener lifetime. Inside a component, pass the component's `signal` so the listener is cleaned up on unmount.
	 */
	on(event: 'update', signal: AbortSignal, handler: StoreEventHandler<TState>): void
	/**
	 * Subscribes to `'update'` events for as long as the store itself lives.
	 *
	 * Use this at module scope, where there's no unmount to hang cleanup off. The listener is cleaned up when the page unloads instead. Inside a component, use the overload that takes the component's `signal` instead.
	 */
	on(event: 'update', handler: StoreEventHandler<TState>): void
	/**
	 * Subscribes to `'change'` events, which fire only when the **state hash differs** from the previous value (structural change detected).
	 *
	 * The `signal` controls listener lifetime. Inside a component, pass the component's `signal` so the listener is cleaned up on unmount.
	 */
	on(event: 'change', signal: AbortSignal, handler: StoreEventHandler<TState>): void
	/**
	 * Subscribes to `'change'` events for as long as the store itself lives.
	 *
	 * Use this at module scope, where there's no unmount to hang cleanup off. The listener is cleaned up when the page unloads instead. Inside a component, use the overload that takes the component's `signal` instead.
	 */
	on(event: 'change', handler: StoreEventHandler<TState>): void
}

/**
 * The concrete {@link Store}. Not exported from the package; `createStore` in `store.create.mts` is the only way to build one.
 */
export class StoreImpl<TState extends StateType | Array<StateType>> extends EventTarget implements Store<TState> {
	#state: TState
	#hash: string
	#snapshot: ReadonlyState<TState> | undefined

	constructor(initial: TState) {
		super()
		this.#state = initial
		this.#hash = hashState(initial)
	}

	get #holdsObject(): boolean {
		// eslint-disable-next-line unicorn/no-null
		return typeof this.#state === 'object' && this.#state !== null
	}

	get value(): ReadonlyState<TState> {
		if (!this.#holdsObject) return this.#state as ReadonlyState<TState>
		return this.#snapshot ??= deepFreeze(deepClone(this.#state)) as ReadonlyState<TState>
	}

	update(setter: (currentValue: TState) => SetterResult<TState>): void {
		const result = this.#runSetter(setter)

		if (result !== undefined) {
			this.#state = mergesAsPartial(this.#state) && mergesAsPartial(result)
				? Object.assign({}, this.#state, result) as TState
				: result as TState
		}
		this.#snapshot = undefined

		this.dispatchEvent(new CustomEvent<StoreEventDetail<TState>>('update', { detail: { state: this.value } }))

		const newHash = hashState(this.#state)
		if (newHash !== this.#hash) {
			this.#hash = newHash
			this.dispatchEvent(new CustomEvent<StoreEventDetail<TState>>('change', { detail: { state: this.value } }))
		}
	}

	// Runs the setter on the live state, and puts the state back the way it was if the setter throws, so a half-done update never sticks around unannounced.
	#runSetter(setter: (currentValue: TState) => SetterResult<TState>): SetterResult<TState> {
		const before = deepClone(this.#state)
		try {
			return setter(this.#state)
		}
		catch (error) {
			this.#state = before
			throw error
		}
	}

	/** Subscribes to `'change'` until the page unloads. */
	on(event: 'change', handler: StoreEventHandler<TState>): void
	/** Subscribes to `'change'` until `signal` aborts. */
	on(event: 'change', signal: AbortSignal, handler: StoreEventHandler<TState>): void
	/** Subscribes to `'update'` until the page unloads. */
	on(event: 'update', handler: StoreEventHandler<TState>): void
	/** Subscribes to `'update'` until `signal` aborts. */
	on(event: 'update', signal: AbortSignal, handler: StoreEventHandler<TState>): void
	on(
		event: 'change' | 'update',
		signalOrHandler: AbortSignal | StoreEventHandler<TState>,
		handler?: StoreEventHandler<TState>,
	): void {
		if (typeof signalOrHandler === 'function') {
			this.addEventListener(event, signalOrHandler as EventListener, { signal: storeAbortSignal })
			return
		}

		this.addEventListener(
			event,
			handler as EventListener,
			{ signal: signalOrHandler },
		)
	}
}
