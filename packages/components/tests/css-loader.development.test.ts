// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, test } from 'vitest'

import { cssLoader } from '../plugins/css-loader.mts'

type Request = { url: string }
type Response = { setHeader(): void, end(body: string): void }
type Middleware = (request: Request, response: Response, next: () => void) => void

type DevelopmentHooks = {
	configResolved(config: { root: string, command: 'serve' }): void
	configureServer(server: { middlewares: { use(middleware: Middleware): void } }): void
	resolveId(source: string, importer: string): string
	load(this: { addWatchFile(file: string): void }, id: string): { code: string }
}

let root: string

beforeEach(async () => {
	root = await mkdtemp(path.join(tmpdir(), 'rooted-css-dev-'))
})

afterEach(async () => {
	await rm(root, { recursive: true, force: true })
})

/** Runs the loader the way `vite dev` does and returns a way to load a stylesheet and to ask the dev server for a URL. */
function startDevelopmentLoader() {
	const hooks = cssLoader()[0] as unknown as DevelopmentHooks
	let middleware: Middleware = () => {}
	hooks.configResolved({ root, command: 'serve' })
	hooks.configureServer({ middlewares: { use: (handler) => { middleware = handler } } })

	return {
		load(file: string): string {
			const id = hooks.resolveId(`./${path.basename(file)}`, path.join(path.dirname(file), 'component.mts'))
			const { code } = hooks.load.call({ addWatchFile: () => {} }, id)
			return /href: "([^"]+)"/.exec(code)?.[1] ?? ''
		},
		serve(url: string): string {
			let body = ''
			middleware({ url }, { setHeader: () => {}, end: (text) => { body = text } }, () => {})
			return body
		},
	}
}

async function writeStylesheet(relativePath: string, css: string): Promise<string> {
	const file = path.join(root, relativePath)
	await mkdir(path.dirname(file), { recursive: true })
	await writeFile(file, css, 'utf8')
	return file
}

describe('cssLoader() in dev', () => {
	test('gives two stylesheets with the same name in different folders their own URL', async () => {
		// Arrange
		const plants = await writeStylesheet('src/plants/card.css', '.card { color: red }')
		const garden = await writeStylesheet('src/garden/card.css', '.card { color: blue }')
		const loader = startDevelopmentLoader()

		// Act
		const plantsHref = loader.load(plants)
		const gardenHref = loader.load(garden)

		// Assert
		expect(plantsHref).not.toBe(gardenHref)
		expect(loader.serve(plantsHref)).toContain('color: red')
		expect(loader.serve(gardenHref)).toContain('color: blue')
	})
})
