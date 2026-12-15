/**
 * Spec: the router component, mounted
 *
 * What a router does on a real navigation: what it renders, what it tells `on.navigate`, and what happens when navigations overlap.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('../src/dev-helper.mts', () => ({ devHelper: {} }))

import { component, type Component } from '@rooted/components'
import { createComponent } from '@rooted/components/elements'

import { navigate } from '../src/navigation.mts'
import { route, type AnyRoute } from '../src/route.mts'
import { token } from '../src/route.tokens.mts'
import { router, type RouterOptions } from '../src/router.mts'

import type { NavigateEvent, NavigationErrorEvent } from '../src/navigate-event.mts'

let nameCount = 0

/** A component that renders `text` and nothing else. */
function page(text: string): Component {
	return component({
		name: `router-spec-${nameCount++}`,
		onMount({ append }) {
			append(text)
		},
	})
}

/** A promise you resolve from the outside, to decide when a slow `resolve` finishes. */
function gateKeeper() {
	let open!: () => void
	const opened = new Promise<void>(resolve => { open = resolve })
	return { open, opened }
}

function settle() {
	return new Promise(resolve => setTimeout(resolve))
}

const Home = page('home')
const NotFound = page('not found')
const Fast = page('fast')
const Slow = page('slow')

let slowResolve: ReturnType<typeof gateKeeper>
const SlowRoute = route`/slow/`({
	resolve: async ({ create }) => {
		await slowResolve.opened
		return create(Slow)
	},
})
const FastRoute = route`/fast/`({ resolve: ({ create }) => create(Fast) })
const TitledRoute = route`/titled/`({
	resolve: ({ create }) => create(Fast),
	seo: {
		title: 'Titled',
	},
})
const ThrowingSeoRoute = route`/throwing-seo/`({
	resolve: ({ create }) => create(Fast),
	seo: () => {
		throw new Error('seo failed')
	},
})

const FlagsRoute = route`/flags/${token('enabled', Boolean)}/`({ resolve: ({ create }) => create(Fast) })

/** An `on.error` handler that keeps errors the test expects away from `reportError`. */
function handleQuietly(event: NavigationErrorEvent) {
	event.errorHandled = true
}

/** Mounts a router on `/` with the slow and fast routes, plus `extraRoutes`, and waits for its first render. */
async function mountRouter(options: RouterOptions = {}, extraRoutes: Record<string, AnyRoute> = {}) {
	history.replaceState(undefined, '', '/')
	const App = router({
		home: Home,
		notFound: NotFound,
		slow: SlowRoute,
		fast: FastRoute,
		...extraRoutes,
	})
	const host = createComponent(App, {
		scrollBehavior: { scrollToTop: 'skip', saveScrollBeforeNavigate: false },
		...options,
	})
	document.body.append(host)
	await settle()
	return host
}

beforeEach(() => {
	slowResolve = gateKeeper()
})

afterEach(() => {
	document.body.replaceChildren()
})

describe('router', () => {
	test('a slower navigation that started first does not render over a newer one', async () => {
		// Arrange
		const host = await mountRouter()
		navigate('/slow/')
		navigate('/fast/')
		await settle()

		// Act
		slowResolve.open()
		await settle()

		// Assert
		expect(location.pathname).toBe('/fast/')
		expect(host.textContent).toBe('fast')
	})

	test('an overtaken navigation ends before the newer one starts', async () => {
		// Arrange
		const events: string[] = []
		const navigateHandler = (event: NavigateEvent) => events.push(`${event.navigationType} ${event.href}`)
		await mountRouter({ on: { navigate: navigateHandler } })
		events.length = 0
		navigate('/slow/')

		// Act
		navigate('/fast/')
		slowResolve.open()
		await settle()

		// Assert
		expect(events).toEqual([
			'start /slow/',
			'end /slow/',
			'start /fast/',
			'end /fast/',
		])
	})

	test('an overtaken navigation whose route throws still reports the error', async () => {
		// Arrange
		const errors: string[] = []
		const failing = route`/failing/`({
			resolve: async () => {
				await slowResolve.opened
				throw new Error('chunk failed')
			},
		})
		const errorHandler = (event: NavigationErrorEvent) => {
			errors.push(event.detail.message)
			event.errorHandled = true
		}
		const host = await mountRouter({ on: { error: errorHandler } }, { failing })
		navigate('/failing/')
		navigate('/fast/')
		await settle()

		// Act
		slowResolve.open()
		await settle()

		// Assert
		expect(errors).toEqual(['chunk failed'])
		expect(host.textContent).toBe('fast')
	})

	test('a lazy seo function that throws still renders the page', async () => {
		// Arrange
		const host = await mountRouter({ on: { error: handleQuietly } }, { throwingSeo: ThrowingSeoRoute })

		// Act
		navigate('/throwing-seo/')
		await settle()

		// Assert
		expect(host.textContent).toBe('fast')
	})

	test('a lazy seo function that throws falls back to the default seo meta', async () => {
		// Arrange
		await mountRouter({ on: { error: handleQuietly } }, { titled: TitledRoute, throwingSeo: ThrowingSeoRoute })
		navigate('/titled/')
		await settle()

		// Act
		navigate('/throwing-seo/')
		await settle()

		// Assert
		expect(document.title).not.toBe('Titled')
		expect(document.head.querySelector('meta[property="og:title"]')).toBeNull()
	})

	test('a lazy seo function that throws goes to on.error with its route', async () => {
		// Arrange
		const errors: NavigationErrorEvent[] = []
		const errorHandler = (event: NavigationErrorEvent) => {
			errors.push(event)
			event.errorHandled = true
		}
		await mountRouter({ on: { error: errorHandler } }, { throwingSeo: ThrowingSeoRoute })

		// Act
		navigate('/throwing-seo/')
		await settle()

		// Assert
		expect(errors).toHaveLength(1)
		expect(errors[0].detail.message).toBe('seo failed')
		expect(errors[0].route).toBe(ThrowingSeoRoute)
		expect(errors[0].href).toBe('/throwing-seo/')
	})

	test('points the canonical of another Boolean spelling at the one the build prerenders', async () => {
		// Arrange
		await mountRouter({}, { flags: FlagsRoute })

		// Act
		navigate('/flags/T/')
		await settle()

		// Assert
		const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
		expect(canonical?.href).toBe(`${location.origin}/flags/true/`)
	})
})
