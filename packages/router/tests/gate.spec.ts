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
})
