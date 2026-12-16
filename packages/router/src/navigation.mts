import { hostHref, Path, Url } from './href.mts'
import { isInApp } from './navigation.in-app.mts'
import { ROUTER_KEY, saveScrollOffsets } from './scroll.mts'

/**
 * The two ways to name a navigation target: a URL to go to, or history state on its own.
 * Shared by {@link navigate} and `navigate.replace`.
 */
export type NavigateCall = {
	/**
	 * Navigate to a path. A string is used as written, `href.path()` adds the app's base path,
	 * and a Path from `href.current()` gets back the base it was read without.
	 * A target outside the app (another origin, `mailto:`, a path outside the base) is a normal page load instead:
	 * ```ts
	 * navigate(href.path('/categories/italian/'))
	 * ```
	 */
	(href: string | Url | Path): void
	/** @deprecated Use `href.url()` or `href.path()` to construct the target. */
	(href: URL): void
	/**
	 * Write arbitrary history state without changing the URL. Useful for modal or drawer state that doesn't need its own path:
	 * ```ts
	 * navigate({
	 *   modal: 'confirm',
	 *   id: 42
	 * })
	 * ```
	 */
	<T extends object>(state: T): void
}

/** The shape of {@link navigate}: callable on its own, plus a `replace` sibling. */
export type Navigate = NavigateCall & {
	/**
	 * Overwrites the current history entry instead of adding one, then re-evaluates the URL the same way {@link navigate} does.
	 *
	 * This is what a redirect wants. If a redirect pushes,
	 * Back lands on the page that redirects and the user gets bounced straight forward again:
	 * ```ts
	 * navigate.replace(href.for(HomeRoute, {
	 *   locale: remembered
	 * }))
	 * ```
	 */
	readonly replace: NavigateCall
	/**
	 * Reads back what a state-only {@link navigate} wrote on the current history entry, or `undefined` when there's none.
	 *
	 * The router keeps its own scroll positions on the same entry. This leaves those out,
	 * so you only see your own keys. The type parameter is a promise you make: nothing checks the shape.
	 * Call it in a `popstate` listener, which fires on `navigate` as well as on back and forward:
	 * ```ts
	 * on('window', 'popstate', () => {
	 *   const open = navigate.state<{ modal?: string }>()?.modal === 'add-book'
	 *   if (open && !dialog.open) dialog.showModal()
	 *   if (!open && dialog.open) dialog.close()
	 * })
	 * ```
	 */
	readonly state: <T extends object>() => T | undefined
}

/**
 * Performs client-side navigation by writing to the browser history and dispatching a `popstate` event so the router re-evaluates the current URL.
 * No full-page reload occurs.
 *
 * Calling `navigate` pushes a new history entry. Call {@link Navigate.replace} to overwrite the current one instead:
 *
 * ```ts
 * navigate(href.path('/categories/italian/'))
 * navigate.replace(href.path('/en/'))
 * ```
 *
 * A push saves the current scroll position onto the entry it's leaving, so back restores it. `replace` doesn't,
 * because it overwrites that entry.
 * Switch it off with `scrollBehavior.saveScrollBeforeNavigate: false` on the router.
 *
 * @see {@link Link} for a component that calls `navigate` on click
 */
export const navigate = Object.freeze(Object.assign(
	(hrefOrState: string | Url | Path | URL | object) => write(hrefOrState, false),
	{
		replace: (hrefOrState: string | Url | Path | URL | object) => write(hrefOrState, true),
		state: readState,
	},
)) as Navigate

/** Writes to history and tells the router about it. The only difference between push and replace. */
function write(hrefOrState: string | Url | Path | URL | object, replace: boolean): void {
	const href = resolveHref(hrefOrState)
	const state = href === undefined ? hrefOrState : undefined

	// Somewhere the router can't show: a normal page load, the same as a plain link
	if (href !== undefined && !isInApp(href)) {
		if (replace) location.replace(href)
		else location.assign(href)
		return
	}

	if (replace) {
		history.replaceState(state, '', href)
	}
	else {
		saveScrollOffsets()
		history.pushState(state, '', href)
	}

	globalThis.dispatchEvent(new PopStateEvent('popstate', { state }))
}

/** Returns the target URL, or `undefined` when the argument is history state rather than a destination. */
function resolveHref(hrefOrState: string | Url | Path | URL | object): string | undefined {
	if (typeof hrefOrState === 'string' || hrefOrState instanceof Path || hrefOrState instanceof Url || hrefOrState instanceof URL) return hostHref(hrefOrState)

	return undefined
}

/** The current entry's state without the router's own key. `undefined` when nothing else is on it. */
function readState<T extends object>(): T | undefined {
	const current: unknown = history.state
	if (typeof current !== 'object' || current === null) return undefined

	const { [ROUTER_KEY]: _router, ...own } = current as Record<string, unknown>
	return Object.keys(own).length === 0 ? undefined : own as T
}
