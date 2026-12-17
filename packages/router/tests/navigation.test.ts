import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { current, join, path, url } from '../src/href.mts'
import { navigate } from '../src/navigation.mts'
import { getSavedScrollOffset, registerScrollSaving, type ScrollRegistration } from '../src/scroll.mts'

/** The `popstate` events dispatched during the current test, in order. */
let events: PopStateEvent[] = []
let listener: AbortController
/** The scroll registry is module state, so every test has to hand back what it signed up. */
let registration: ScrollRegistration | undefined

/** A stand-in for a custom scroll container, which is all the scroll module reads off one. */
function scrollContainer(scrollTop: number, scrollLeft = 0) {
	return { scrollTop, scrollLeft } as unknown as Element
}

beforeEach(() => {
	events = []
	listener = new AbortController()
	globalThis.addEventListener(
		'popstate',
		(event) => events.push(event as PopStateEvent),
		{ signal: listener.signal },
	)

	history.pushState(undefined, '', '/start/')
})

afterEach(() => {
	listener.abort()
	registration?.unregister()
	registration = undefined
	vi.restoreAllMocks()
})

describe('navigate()', () => {
	test('pushes a new history entry for a string href', () => {
		// Arrange
		const entriesBefore = history.length

		// Act
		navigate('/categories/italian/')

		// Assert
		expect(location.pathname).toBe('/categories/italian/')
		expect(history.length).toBe(entriesBefore + 1)
	})

	test('dispatches a popstate event so the router re-evaluates the URL', () => {
		// Act
		navigate('/categories/italian/')

		// Assert
		expect(events).toHaveLength(1)
		expect(events[0].state).toBeNull()
	})

	test('accepts a Path', () => {
		// Act
		navigate(path('/categories/italian/'))

		// Assert
		expect(location.pathname).toBe('/categories/italian/')
	})

	test('accepts a Url', () => {
		// Act
		navigate(url(`${location.origin}/categories/italian/`))

		// Assert
		expect(location.pathname).toBe('/categories/italian/')
	})

	test('replaces the current entry instead of pushing when called through replace', () => {
		// Arrange
		const entriesBefore = history.length

		// Act
		navigate.replace('/en/')

		// Assert
		expect(location.pathname).toBe('/en/')
		expect(history.length).toBe(entriesBefore)
		expect(events).toHaveLength(1)
	})

	test('pushes history state without changing the URL', () => {
		// Arrange
		const entriesBefore = history.length

		// Act
		navigate({ modal: 'confirm', id: 42 })

		// Assert
		expect(location.pathname).toBe('/start/')
		expect(history.state).toEqual({ modal: 'confirm', id: 42 })
		expect(history.length).toBe(entriesBefore + 1)
	})

	test('passes the pushed state along on the popstate event', () => {
		// Act
		navigate({ modal: 'confirm', id: 42 })

		// Assert
		expect(events).toHaveLength(1)
		expect(events[0].state).toEqual({ modal: 'confirm', id: 42 })
	})

	test('replaces the current entry for a state-only navigation through replace', () => {
		// Arrange
		const entriesBefore = history.length

		// Act
		navigate.replace({ modal: 'confirm' })

		// Assert
		expect(location.pathname).toBe('/start/')
		expect(history.state).toEqual({ modal: 'confirm' })
		expect(history.length).toBe(entriesBefore)
	})
})

describe('navigate() scroll saving', () => {
	test('saves the scroll position onto the entry it leaves, before pushing', () => {
		// Arrange
		registration = registerScrollSaving(scrollContainer(540))
		const replaceState = vi.spyOn(history, 'replaceState')
		const pushState = vi.spyOn(history, 'pushState')

		// Act
		navigate('/categories/italian/')

		// Assert
		expect(getSavedScrollOffset(replaceState.mock.calls[0][0], registration.id)).toEqual([0, 540])
		expect(replaceState.mock.invocationCallOrder[0]).toBeLessThan(pushState.mock.invocationCallOrder[0])
	})

	test('leaves the entry alone when no router asked for scroll saving', () => {
		// Arrange
		const replaceState = vi.spyOn(history, 'replaceState')

		// Act
		navigate('/categories/italian/')

		// Assert
		expect(replaceState).not.toHaveBeenCalled()
	})

	test('saves nothing for a replace, because that entry is being overwritten', () => {
		// Arrange
		registration = registerScrollSaving(scrollContainer(540))

		// Act
		navigate.replace('/en/')

		// Assert
		expect(getSavedScrollOffset(history.state, registration.id)).toBeUndefined()
	})
})

describe('navigate.state()', () => {
	test('reads back what a state-only navigate wrote', () => {
		// Arrange
		navigate({ modal: 'add-book' })

		// Act
		const state = navigate.state<{ modal: string }>()

		// Assert
		expect(state).toEqual({ modal: 'add-book' })
	})

	test('leaves out the scroll positions the router keeps on the entry', () => {
		// Arrange -- what the entry looks like after a later push saved the scroll position onto it
		history.replaceState({ modal: 'add-book', '@rooted/router': { '#1': [0, 120] } }, '')

		// Act
		const state = navigate.state<{ modal: string }>()

		// Assert
		expect(state).toEqual({ modal: 'add-book' })
	})

	test('is undefined when the entry only holds the router\'s own state', () => {
		// Arrange
		history.replaceState({ '@rooted/router': { '#1': [0, 0] } }, '')

		// Act
		const state = navigate.state()

		// Assert
		expect(state).toBeUndefined()
	})

	test('is undefined for an entry without state', () => {
		// Act
		const state = navigate.state()

		// Assert
		expect(state).toBeUndefined()
	})
})

describe('navigate() with href.current() under a base path', () => {
	beforeEach(() => {
		vi.stubEnv('BASE_URL', '/gym/')
		history.replaceState(undefined, '', '/gym/exercises/')
	})

	afterEach(() => {
		vi.unstubAllEnvs()
	})

	test('stays in the app when one query parameter changes', () => {
		// Arrange -- #617: the base-less Path from current() was written to the address bar as it was
		const target = current()
		target.query.set('muscle', 'legs')

		// Act
		navigate.replace(target)

		// Assert
		expect(location.pathname + location.search).toBe('/gym/exercises/?muscle=legs')
	})

	test('keeps the base on a path joined onto href.current()', () => {
		// Arrange
		const target = join(current(), path('/legs/', false))

		// Act
		navigate(target)

		// Assert
		expect(location.pathname).toBe('/gym/exercises/legs/')
	})
})


describe('navigate() to somewhere outside the app', () => {
	afterEach(() => {
		vi.unstubAllEnvs()
	})

	test('loads another site the normal way instead of pushing it', () => {
		// Arrange -- #690: pushState throws a SecurityError for another origin
		const assign = vi.spyOn(location, 'assign').mockImplementation(() => {})
		const pushState = vi.spyOn(history, 'pushState')

		// Act
		navigate('https://example.com/')

		// Assert
		expect(assign).toHaveBeenCalledWith('https://example.com/')
		expect(pushState).not.toHaveBeenCalled()
		expect(events).toHaveLength(0)
	})

	test('replaces the page for another site when called through replace', () => {
		// Arrange
		const replace = vi.spyOn(location, 'replace').mockImplementation(() => {})

		// Act
		navigate.replace('mailto:someone@example.com')

		// Assert
		expect(replace).toHaveBeenCalledWith('mailto:someone@example.com')
	})

	test('loads a page on the same host but outside the base the normal way', () => {
		// Arrange
		vi.stubEnv('BASE_URL', '/gym/')
		const assign = vi.spyOn(location, 'assign').mockImplementation(() => {})

		// Act
		navigate('/about/')

		// Assert
		expect(assign).toHaveBeenCalledWith('/about/')
	})

	test('still pushes the base path itself without its trailing slash', () => {
		// Arrange
		vi.stubEnv('BASE_URL', '/gym/')

		// Act
		navigate('/gym')

		// Assert
		expect(location.pathname).toBe('/gym')
	})
})
