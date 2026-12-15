// Globals copied from the window onto globalThis even when Node has its own, like `Event` and `EventTarget`:
// DOM code needs the window's. Everything else the window has is only added where Node has nothing by that name (see `missingGlobals`),
// so Node built-ins (setTimeout, process, Buffer, URL, …) are left alone.
// That's also why this isn't @happy-dom/global-registrator: it copies every window property that differs,
// which replaces 33 things Node already has, timers, queueMicrotask, Buffer, URL, crypto and fetch among them.
const WINDOW_GLOBALS = [
	'document', 'customElements',
	'HTMLElement', 'Element', 'Node', 'EventTarget', 'DocumentFragment', 'ShadowRoot',
	'HTMLDivElement', 'HTMLSpanElement', 'HTMLAnchorElement', 'HTMLButtonElement',
	'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLSelectElement', 'HTMLOptionElement',
	'HTMLImageElement', 'HTMLVideoElement', 'HTMLAudioElement',
	'HTMLParagraphElement', 'HTMLHeadingElement', 'HTMLLinkElement', 'HTMLScriptElement',
	'HTMLStyleElement', 'HTMLMetaElement', 'HTMLTitleElement', 'HTMLBodyElement',
	'HTMLHtmlElement', 'HTMLFormElement', 'HTMLLabelElement', 'HTMLLIElement',
	'HTMLUListElement', 'HTMLOListElement', 'HTMLUnknownElement',
	'HTMLSlotElement', 'HTMLTemplateElement', 'HTMLDialogElement',
	'Text', 'Comment',
	'SVGElement', 'SVGSVGElement', 'SVGGraphicsElement',
	'Event', 'CustomEvent', 'PopStateEvent', 'MouseEvent', 'KeyboardEvent',
	'InputEvent', 'FocusEvent', 'PointerEvent', 'WheelEvent', 'TouchEvent',
	'HashChangeEvent', 'ErrorEvent', 'ProgressEvent', 'SubmitEvent', 'UIEvent',
	'MutationObserver', 'PerformanceObserver', 'IntersectionObserver', 'ResizeObserver',
	'DOMParser', 'XMLSerializer', 'Range', 'Attr', 'NodeList', 'HTMLCollection',
	'CSS', 'CSSStyleSheet',
	'getComputedStyle',
	'requestAnimationFrame', 'cancelAnimationFrame',
	// Newer Node versions have their own, which isn't the page's
	'localStorage', 'sessionStorage',
] as const

// Node has its own versions of these, so they're only replaced when asked for.
const FETCH_GLOBALS = ['fetch', 'Request', 'Response', 'Headers', 'FormData', 'Blob', 'File'] as const

// In a browser globalThis is the window, so a bare `dispatchEvent(...)` or `globalThis.addEventListener(...)` reaches it.
// Here they're two objects, so these are bound to the window to keep that working. `navigate` dispatches its popstate this way.
const EVENT_TARGET_METHODS = ['addEventListener', 'removeEventListener', 'dispatchEvent'] as const

// Installed as live accessors rather than copied values: `location` and `history` change as the window navigates,
// and Node 21+ defines `globalThis.navigator` as a getter-only property that a plain assignment
// cannot overwrite (it throws in strict mode).
const DYNAMIC_GLOBALS = ['location', 'history', 'navigator', 'screen'] as const

// On the window, but not something page code reaches for
const NOT_GLOBALS = new Set(['constructor', 'happyDOM'])

// Puts `window` and its DOM classes onto globalThis, and returns a function that puts back exactly what was there before.
// Captured and restored as property descriptors, not values, so `location` and `navigator` keep their original shape:
// replacing an accessor with a plain value breaks later build code that assigns or deletes them.
// Keys the window doesn't have are skipped, checked with `in`, so a Proxy window that answers every `get` is fine.
// Nothing stops two installs from overlapping, which is why only withDomGlobals calls this.
export function installDomGlobals(window: object, includeFetch = false): () => void {
	const source = window as Record<string, unknown>
	const copied = includeFetch ? [...WINDOW_GLOBALS, ...FETCH_GLOBALS] : WINDOW_GLOBALS
	const installed = ['window', ...DYNAMIC_GLOBALS, ...EVENT_TARGET_METHODS, ...copied]
	const missing = missingGlobals(window, new Set(installed))
	const saved = captureGlobals([...installed, ...missing.keys()])

	try {
		define('window', { value: window, writable: true, configurable: true })

		for (const key of DYNAMIC_GLOBALS) {
			define(key, { get: () => source[key], configurable: true })
		}

		for (const key of EVENT_TARGET_METHODS) {
			const method = key in window ? source[key] : undefined
			if (typeof method !== 'function') continue
			define(key, { value: method.bind(window) as unknown, writable: true, configurable: true })
		}

		for (const key of copied) {
			if (!(key in window)) continue
			define(key, { value: source[key], writable: true, configurable: true })
		}

		for (const [key, descriptor] of missing) {
			define(key, asGlobal(window, key, descriptor))
		}
	}
	catch (error) {
		// A half-installed DOM is worse than none
		restoreGlobals(saved)
		throw error
	}

	return () => restoreGlobals(saved)
}

// Every name the window has, own or inherited, that globalThis doesn't, so a bare `matchMedia`, `innerWidth` or
// `getSelection()` works like it does in a browser, where globalThis is the window (#648).
// Read as descriptors, so no getter runs just to be looked at.
function missingGlobals(window: object, installed: ReadonlySet<string>): Map<string, PropertyDescriptor> {
	const missing = new Map<string, PropertyDescriptor>()

	for (let level: object | null = window; level && level !== Object.prototype; level = Object.getPrototypeOf(level) as object | null) {
		for (const key of Object.getOwnPropertyNames(level)) {
			if (missing.has(key) || installed.has(key) || NOT_GLOBALS.has(key) || key in globalThis) continue
			const descriptor = Object.getOwnPropertyDescriptor(level, key)
			if (descriptor) missing.set(key, descriptor)
		}
	}

	return missing
}

// Methods are bound to the window, because a bare call has no `this`. Classes are copied as they are:
// a bound class has no `prototype`, so `class extends` would break. Everything else reads and writes through to the window,
// so values that change, like `scrollY` or `onerror`, stay live.
function asGlobal(window: object, key: string, descriptor: PropertyDescriptor): PropertyDescriptor {
	const value: unknown = descriptor.value
	if (typeof value === 'function') {
		const isClass = /^[A-Z]/.test(key)
		return { value: isClass ? value : value.bind(window) as unknown, writable: true, configurable: true }
	}

	return {
		get: () => Reflect.get(window, key) as unknown,
		set: (next: unknown) => Reflect.set(window, key, next),
		configurable: true,
	}
}

type SavedDescriptors = Map<string, PropertyDescriptor | undefined>

function captureGlobals(keys: readonly string[]): SavedDescriptors {
	const saved: SavedDescriptors = new Map()
	for (const key of keys) {
		saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
	}
	return saved
}

function restoreGlobals(saved: SavedDescriptors): void {
	for (const [key, descriptor] of saved) {
		if (descriptor) Object.defineProperty(globalThis, key, descriptor)
		else Reflect.deleteProperty(globalThis, key)
	}
}

function define(key: string, descriptor: PropertyDescriptor): void {
	Object.defineProperty(globalThis, key, descriptor)
}
