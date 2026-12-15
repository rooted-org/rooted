import { parseFirstStackFrame } from './stack-frame.mts'
import { type TargetedEvent, targetEvent } from './targeted-event.mts'

/**
 * Event names rooted exposes on the `'global'` channel of the mount context's `on(target, key, handler)`.
 * Currently only `'unhandled-error'`, which folds `window.error` and `window.unhandledrejection` into a single typed event.
 */
export type GlobalEventMap = {
	'unhandled-error': UnhandledErrorEvent
}

/** Handler type for events on the `'global'` channel. */
export type GlobalEventHandler<K extends keyof GlobalEventMap>
	= ((event: TargetedEvent<GlobalEventMap[K], Window>) => void | Promise<void>)
	| (() => void | Promise<void>)

/**
 * @internal
 * Wraps a handler so it only fires for app-origin promise rejections (filters out cross-origin and extension noise).
 * Used by the mount context's `on('global', 'unhandled-error', ...)` wiring.
 */
export function mapUnhandledRejection(handler: GlobalEventHandler<'unhandled-error'>) {
	return (rejectionEvent: PromiseRejectionEvent) => {
		if (!isApplicationErrorError(rejectionEvent)) return
		void handler(UnhandledErrorEvent.forRejection(rejectionEvent))
	}
}

/**
 * @internal
 * Wraps a handler so it only fires for app-origin synchronous errors (filters out cross-origin and extension noise).
 * Used by the mount context's `on('global', 'unhandled-error', ...)` wiring.
 */
export function mapUnhandledError(handler: GlobalEventHandler<'unhandled-error'>) {
	return (event: ErrorEvent) => {
		if (!isApplicationErrorError(event)) return
		void handler(UnhandledErrorEvent.forError(event))
	}
}

/**
 * The event passed to a `'global'`, `'unhandled-error'` handler.
 * A subclass of `ErrorEvent` so it's structurally compatible with anything that already accepts `ErrorEvent`.
 *
 * Wraps both `window.error` (sync exceptions) and `window.unhandledrejection` (async rejections).
 * Use `instanceof UnhandledErrorEvent` to access the original `.innerEvent` and (for rejections) `.promise`.
 *
 * @example
 * ```ts
 * onMount({ on }) {
 *   on('global', 'unhandled-error', (event) => {
 *     if (event instanceof UnhandledErrorEvent && event.promise) {
 *       // came from a promise rejection
 *     }
 *     reportToTelemetry(event.error)
 *   })
 * }
 * ```
 */
export class UnhandledErrorEvent extends ErrorEvent {
	public static forRejection(innerEvent: PromiseRejectionEvent): TargetedEvent<UnhandledErrorEvent, Window> {
		const reason: unknown = innerEvent.reason
		const reasonObject = typeof reason === 'object' && reason !== null && 'stack' in reason
			? (reason as { stack?: string, message?: string })
			: undefined
		const frame = parseFirstStackFrame(reasonObject?.stack)
		const init: ErrorEventInit = {
			bubbles: innerEvent.bubbles,
			cancelable: innerEvent.cancelable,
			error: reason,
			message: reasonObject?.message ?? '',
			filename: frame?.filename ?? '',
			lineno: frame?.lineno ?? 0,
			colno: frame?.colno ?? 0,
		}

		return targetEvent(new UnhandledErrorEvent(innerEvent, init, innerEvent.promise), globalThis.window)
	}

	public static forError(innerEvent: ErrorEvent): TargetedEvent<UnhandledErrorEvent, Window> {
		const init: ErrorEventInit = {
			bubbles: innerEvent.bubbles,
			cancelable: innerEvent.cancelable,
			// eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
			error: innerEvent.error,
			message: innerEvent.message ?? '',
			filename: innerEvent.filename ?? '',
			lineno: innerEvent.lineno ?? 0,
			colno: innerEvent.colno ?? 0,
		}
		return targetEvent(new UnhandledErrorEvent(innerEvent, init), globalThis.window)
	}

	private constructor(
		public readonly innerEvent: PromiseRejectionEvent | ErrorEvent,
		init: ErrorEventInit,
		public readonly promise?: Promise<unknown>,
	) {
		super('unhandled-error', init)
	}
}

const extensionProtocols = [
	'chrome-extension://',
	'moz-extension://',
	'safari-extension://',
]

// A srcdoc frame shares the page's origin unless it's sandboxed, and its contentDocument is only readable then
function hasSameOriginSrcdocFrame(): boolean {
	return [...document.querySelectorAll('iframe[srcdoc]')].some((frame) => {
		try {
			return (frame as HTMLIFrameElement).contentDocument !== null
		}
		catch {
			return false
		}
	})
}

/**
 * Returns `true` when the error came from the app rather than from something else running on the page.
 * Filters out:
 *
 * - Cross-origin script errors (`'Script error.'`, or `lineno` and `colno` both 0). Browsers strip the details, so there's nothing useful to report.
 * - Errors whose first stack frame is in a browser extension (`chrome-extension://`, `moz-extension://`, `safari-extension://`).
 * - Errors whose first stack frame is in an `about:srcdoc` frame, unless the page has a srcdoc iframe on its own origin. Extensions inject those too, so without one of yours it's taken as theirs.
 * - Errors whose first stack frame is a script on another origin, like a CDN-hosted library or an analytics snippet.
 *
 * A rejection with nothing to check, because its reason isn't an `Error` or has no stack (`Promise.reject('timeout')`, `reject()`),
 * is kept: it came from code on the page, and that's the app far more often than not.
 * Stacks are read in the formats Chrome, Firefox and Safari write.
 *
 * Used internally by the `'global'`, `'unhandled-error'` channel. If you need unfiltered events,
 * listen on `window.error` directly.
 */
export function isApplicationErrorError(event: ErrorEvent | PromiseRejectionEvent): boolean {
	if (event instanceof ErrorEvent) {
		if (!event.error) return false
		// Browser-specific cross-origin signals, which only apply to ErrorEvents
		if (event.message === 'Script error.' || (event.lineno === 0 && event.colno === 0)) return false
	}

	const error: unknown = event instanceof ErrorEvent ? event.error : event.reason
	const stack = typeof error === 'object' && error !== null && 'stack' in error
		? (error as { stack?: unknown }).stack
		: undefined

	// An ErrorEvent carries its filename, a rejection only has the reason's stack
	const filename = (event instanceof ErrorEvent && event.filename)
		|| parseFirstStackFrame(typeof stack === 'string' ? stack : undefined)?.filename

	if (!filename) return !(event instanceof ErrorEvent)
	if (extensionProtocols.some(protocol => filename.includes(protocol))) return false
	if (filename.startsWith('about:srcdoc')) return hasSameOriginSrcdocFrame()

	return filename.startsWith(`${globalThis.location.origin}/`)
}
