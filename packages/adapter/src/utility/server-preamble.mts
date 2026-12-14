import { buildRouteTable } from './server-preamble/route-table.mts'
import { buildServerFileCheck } from './server-preamble/server-files.mts'

/**
 * The opening of a generated `server.mjs`, up to the point where the framework instance is created: the imports,
 * `routes.json`, the route table, the canonical-slash redirect,
 * and `isServerFile`, which keeps the static handler from serving `server.mjs`, `routes.json` and `middleware/`.
 *
 * It lives here because Fastify and Express only differ in how they register handlers. Everything before that is the same,
 * and if the two copies drift then the two servers start disagreeing about what a route is,
 * which is exactly the bug this is meant to prevent.
 *
 * The emitted code has no imports beyond node builtins and whatever `frameworkImports` adds,
 * so a deployed app never needs `@rooted/*` at runtime.
 *
 * Pair it with {@link nodeMiddlewareServer} and `routedNotFound` so `vite dev` answers the same way;
 * `createRouteMatcher` is the TypeScript twin of the `isRoute` this emits, and the two are meant to stay in step.
 *
 * @example
 * ```ts
 * return `${buildServerPreamble({
 *   frameworkImports: `import Fastify from 'fastify'`,
 *   hasMiddleware,
 * })}const app = Fastify()
 * ${middlewareBlock}
 * // ... framework-specific handlers
 * `
 * ```
 */
export function buildServerPreamble(options: {
	/** The framework's own imports, e.g. `import Fastify from 'fastify'`. */
	frameworkImports: string
	/** Whether the adapter wrote a `middleware` folder to load at startup. */
	hasMiddleware: boolean
}): string {
	const fsImport = options.hasMiddleware
		? `import { readFileSync, readdirSync } from 'node:fs'`
		: `import { readFileSync } from 'node:fs'`

	return `\
${fsImport}
import { fileURLToPath } from 'node:url'
import path from 'node:path'
${options.frameworkImports}

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const { base, staticRoutes, dynamicRoutes, fallback } = JSON.parse(
  readFileSync(path.join(__dirname, 'routes.json'), 'utf8')
)

const fallbackHtml = readFileSync(path.join(__dirname, fallback), 'utf8')

${buildServerFileCheck()}
${buildRouteTable()}`
}

/**
 * Declares `registerMiddleware(target)`, which runs the files an adapter wrote to `dist/middleware` on `target`,
 * in lexicographic order. The template decides where `target` lives: the middleware is mounted under the app's base path,
 * so a route it registers as `/api/ping` answers at `/gym/api/ping` when the base is `/gym/` (#618), the same as in `vite dev`.
 *
 * Returns an empty string when there is no middleware, so it can be dropped straight into a template.
 *
 * @example
 * ```ts
 * // Express: a sub-app, mounted the way Express strips a path
 * `${buildMiddlewareBlock(hasMiddleware)}
 * const middlewareApp = express()
 * await registerMiddleware(middlewareApp)
 * app.use(base, middlewareApp)`
 * ```
 */
export function buildMiddlewareBlock(hasMiddleware: boolean): string {
	if (!hasMiddleware) return ''
	return `
// User middleware -- mounted under the base path, before rooted's handlers
const middlewareDir = path.join(__dirname, 'middleware')
const middlewareFiles = readdirSync(middlewareDir).filter(f => f.endsWith('.mjs')).sort()
async function registerMiddleware(target) {
  for (const file of middlewareFiles) {
    const mod = await import(path.join(middlewareDir, file))
    if (mod.default) await mod.default(target)
  }
}
`
}
