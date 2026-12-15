import { NavigateEvent } from './navigate-event.mts'

import type { NavigateHandler } from './navigate-event.mts'

/** One navigation the router has started, as handed out by {@link navigationLifecycle}. */
export type RouterNavigation = {
	/** `false` once a newer navigation started. Whatever this one was waiting on is stale by then. */
	readonly isCurrent: boolean
	/** Fires `end` for this navigation. Only the first call does anything. */
	end(): void
}

/**
 * Hands out the router's navigations one at a time, so a slow one can't land on top of a newer one.
 *
 * Starting a navigation ends the one still in flight first. `on.navigate` sees `start` and `end` in strict pairs that way,
 * even when the user clicks again before the first page arrived, and a progress bar driven by it doesn't get switched off halfway.
 * The overtaken navigation reads `isCurrent` after each `await` and drops its result when it's `false`.
 */
export function navigationLifecycle(handler: NavigateHandler | undefined) {
	let current: RouterNavigation | undefined

	return function begin(href: string): RouterNavigation {
		current?.end()

		let ended = false
		const navigation: RouterNavigation = {
			get isCurrent() {
				return current === navigation
			},
			end() {
				if (ended) return
				ended = true
				handler?.(new NavigateEvent('end', href))
			},
		}

		current = navigation
		handler?.(new NavigateEvent('start', href))
		return navigation
	}
}
