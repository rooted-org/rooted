/**
 * A DOM event as rooted hands it to your handler, with `currentTarget` typed as the element (or `window`, or `document`) the listener is on.
 *
 * In plain DOM code `currentTarget` turns `null` as soon as dispatch is over, so after the first `await` in an async handler it's gone. Here it isn't: rooted hands your handler a wrapper around the event that keeps `currentTarget` pointing at the element, so it reads the same before and after an `await`. Everything else reads from and writes to the real event.
 *
 * The wrapper isn't the event itself. When an API needs the real `Event` object (passing it to `dispatchEvent`, say, or comparing identity with an event you got elsewhere), call `getDomEvent()`. The other properties on the real event still change as dispatch ends, the same as in plain DOM code: `eventPhase` goes to `0` and `composedPath()` comes back empty.
 *
 * @typeParam TEvent - The underlying DOM event type (e.g. `MouseEvent`).
 * @typeParam TTarget - The element type the listener is attached to.
 *
 * @example
 * ```ts
 * element('input', {
 *   type: 'file',
 *   on: {
 *     async change(event) {
 *       const file = event.currentTarget.files?.[0]
 *       if (!file) return
 *       await importCards(await file.text())
 *       // Still the input, after the await
 *       event.currentTarget.value = ''
 *     },
 *   },
 * })
 * ```
 */
export type TargetedEvent<TEvent extends Event, TTarget extends EventTarget>
	= Omit<TEvent, 'currentTarget'> & {
		readonly currentTarget: TTarget
		/** The real DOM event behind this wrapper, for APIs that need the `Event` object itself. Its own `currentTarget` is `null` once dispatch is over. */
		getDomEvent(): TEvent
	}

/**
 * Wraps a DOM event so `currentTarget` stays `currentTarget` after dispatch, and adds `getDomEvent()`. See {@link TargetedEvent}.
 *
 * @internal Used by the element `on:` prop and the mount context's `on`.
 */
export function targetEvent<TEvent extends Event, TTarget extends EventTarget>(
	event: TEvent,
	currentTarget: TTarget,
): TargetedEvent<TEvent, TTarget> {
	const boundMethods = new Map<PropertyKey, unknown>()
	const getDomEvent = () => event

	return new Proxy(event, {
		get(target, key) {
			if (key === 'currentTarget') return currentTarget
			if (key === 'getDomEvent') return getDomEvent

			// Event getters and methods read internal slots, so they have to run against the real event, not the proxy.
			const value: unknown = Reflect.get(target, key, target)
			if (typeof value !== 'function') return value
			if (!boundMethods.has(key)) boundMethods.set(key, (value as (...arguments_: unknown[]) => unknown).bind(target))
			return boundMethods.get(key)
		},
		set(target, key, value) {
			return Reflect.set(target, key, value, target)
		},
	}) as unknown as TargetedEvent<TEvent, TTarget>
}
