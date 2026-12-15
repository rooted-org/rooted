/**
 * Spec: the gate component, mounted
 *
 * What a gate shows as the URL changes under it, including when its render is slow and navigations overlap.
 */
import { afterEach, describe, expect, test, vi } from 'vitest'

vi.mock('../src/dev-helper.mts', () => ({ devHelper: {} }))

import { gate, type GateRenderFunction } from '../src/gate.mts'
import { navigate } from '../src/navigation.mts'
import { route } from '../src/route.mts'
import { token } from '../src/route.tokens.mts'

const ArticleRoute = route`/articles/${token('id', Number)}/`({ resolve: () => undefined })

function settle() {
	return new Promise(resolve => setTimeout(resolve))
}

/** A promise you resolve from the outside, to decide when a slow render finishes. */
function gateKeeper() {
	let open!: () => void
	const opened = new Promise<void>(resolve => { open = resolve })
	return { open, opened }
}

function paragraph(text: string) {
	const element = document.createElement('p')
	element.textContent = text
	return element
}

/** Mounts a gate on {@link ArticleRoute} at `startPath` and waits for its first check. */
async function mountGate(startPath: string, render: GateRenderFunction<typeof ArticleRoute>) {
	history.replaceState(undefined, '', startPath)
	const host = gate(ArticleRoute, render)
	document.body.append(host)
	await settle()
	return host
}

afterEach(() => {
	document.body.replaceChildren()
})

describe('gate', () => {
	test('a slower render that started first does not replace a newer one', async () => {
		// Arrange
		const first = gateKeeper()
		const render = async ({ id }: { id: number }) => {
			if (id === 1) await first.opened
			return paragraph(`article ${id}`)
		}
		const host = await mountGate('/', render)
		navigate('/articles/1/')
		navigate('/articles/2/')
		await settle()

		// Act
		first.open()
		await settle()

		// Assert
		expect(host.textContent).toBe('article 2')
	})

	test('a slower render does not come back after the route was left', async () => {
		// Arrange
		const first = gateKeeper()
		const render = async ({ id }: { id: number }) => {
			await first.opened
			return paragraph(`article ${id}`)
		}
		const host = await mountGate('/', render)
		navigate('/articles/1/')
		navigate('/elsewhere/')
		await settle()

		// Act
		first.open()
		await settle()

		// Assert
		expect(host.textContent).toBe('')
	})

	test('a query-only navigation keeps the rendered content', async () => {
		// Arrange
		const render = vi.fn(({ id }: { id: number }) => paragraph(`article ${id}`))
		const host = await mountGate('/articles/1/', render)
		const rendered = host.firstElementChild

		// Act
		navigate('/articles/1/?sort=price')
		await settle()

		// Assert
		expect(render).toHaveBeenCalledOnce()
		expect(host.firstElementChild).toBe(rendered)
	})

	test('a hash-only navigation keeps the rendered content', async () => {
		// Arrange
		const render = vi.fn(({ id }: { id: number }) => paragraph(`article ${id}`))
		await mountGate('/articles/1/', render)

		// Act
		navigate('/articles/1/#comments')
		await settle()

		// Assert
		expect(render).toHaveBeenCalledOnce()
	})

	test('a state-only navigation keeps the rendered content', async () => {
		// Arrange
		const render = vi.fn(({ id }: { id: number }) => paragraph(`article ${id}`))
		await mountGate('/articles/1/', render)

		// Act
		navigate({ modal: true })
		await settle()

		// Assert
		expect(render).toHaveBeenCalledOnce()
	})

	test('new token values render the content again', async () => {
		// Arrange
		const render = vi.fn(({ id }: { id: number }) => paragraph(`article ${id}`))
		const host = await mountGate('/articles/1/', render)

		// Act
		navigate('/articles/2/')
		await settle()

		// Assert
		expect(render).toHaveBeenCalledTimes(2)
		expect(host.textContent).toBe('article 2')
	})

	test('coming back to the route renders the content again', async () => {
		// Arrange
		const render = vi.fn(({ id }: { id: number }) => paragraph(`article ${id}`))
		const host = await mountGate('/articles/1/', render)
		navigate('/elsewhere/')
		await settle()

		// Act
		navigate('/articles/1/')
		await settle()

		// Assert
		expect(render).toHaveBeenCalledTimes(2)
		expect(host.textContent).toBe('article 1')
	})

	test('a Date token with the same time keeps the rendered content', async () => {
		// Arrange
		const DayRoute = route`/days/${token('day', Date)}/`({ resolve: () => undefined })
		const render = vi.fn(() => paragraph('day'))
		history.replaceState(undefined, '', '/days/2026-12-15/')
		document.body.append(gate(DayRoute, render))
		await settle()

		// Act
		navigate('/days/2026-12-15/?view=week')
		await settle()

		// Assert
		expect(render).toHaveBeenCalledOnce()
	})
})
