import { component, GenericComponent } from '@rooted/components'
import { createComponent } from '@rooted/components/elements'

import { AnyRoute, RouteParameterDictionary } from './route.mts'

/**
 * Creates a self-managing gate component that mounts and unmounts its content based on whether a route's URL pattern matches the current path.
 *
 * Unlike {@link import('./router.mts').router | router}, a gate activates solely on its own URL match.
 * It's unaffected by which route the router considers the best match. This makes gates the composition mechanism for shell components:
 * a shell that covers multiple child URLs can use gates to show the correct sub-content at each depth.
 *
 * When the route matches, the `render` function is called with the typed token values and the returned `Element`(s) are appended.
 * When the route no longer matches, the elements are removed. If the tokens change without leaving the route (e.g.
 * navigating from one article to another), the content is replaced with freshly rendered elements.
 * A navigation that only changes the query string, the hash or the history state leaves the content alone,
 * so components inside keep their state. Listen for `popstate` in the content if it depends on the query.
 *
 * @param route - The {@link import('./route.mts').route | route} whose URL pattern drives this gate's visibility.
 * @param render - A {@link GateRenderFunction} called with the matched token
 *   values. May return a single `Element` or an array of `Element`s. May be
 *   async to enable lazy loading.
 * @returns A self-managing component ready to be appended to any parent.
 *
 * @example
 * ```ts
 * import { component } from '@rooted/components'
 * import { gate } from '@rooted/router'
 * import { route, token } from '@rooted/router/routes'
 *
 * export const ArticleRoute = route`/articles/${token('id', Number)}/`({
 *   resolve: ({ create }) => create(ArticleShell),
 * })
 *
 * const ArticleShell = component({
 *   name: 'article-shell',
 *   onMount({ append, create }) {
 *     // Renders ArticleContent while at /articles/:id/
 *     append(
 *       gate(ArticleRoute, ({ id }) => create(ArticleContent, {
 *         id,
 *       }))
 *     )
 *   },
 * })
 * ```
 *
 * @see {@link import('./route.mts').route}
 * @see {@link import('./router.mts').router}
 * @see {@link GateRenderFunction}
 */
export function gate<TRoute extends AnyRoute>(
	route: TRoute,
	render: GateRenderFunction<TRoute>,
): GenericComponent {
	const renderGate = render as GateRenderFunction<AnyRoute>
	return createComponent(Gate, { routeReference: route, renderGate })
}

type GateOptions<TRoute extends AnyRoute> = {
	routeReference: AnyRoute
	renderGate: GateRenderFunction<TRoute>
}
const Gate = component<GateOptions<AnyRoute>>({
	name: 'sling:gate',
	async onMount({ options, replace, remove, on }) {
		const { routeReference, renderGate } = options
		let innerNodes: Element[] | undefined
		/** The tokens the current content was rendered with, `undefined` while nothing is shown. */
		let renderedTokens: Record<string, unknown> | undefined
		let checkCount = 0

		async function checkGate() {
			// A newer check owns the gate once it starts, so this one drops what it was waiting for.
			const check = ++checkCount
			const isStale = () => check !== checkCount

			const match = await routeReference.match()
			if (isStale()) return

			if (!match.success) {
				innerNodes = void remove(...innerNodes ?? [])
				renderedTokens = undefined
				return
			}

			// Only the query, hash or history state changed: the content stays as it is.
			if (renderedTokens && hasSameTokens(renderedTokens, match.tokens)) return

			const newComponents = await renderGate(match.tokens)
			if (isStale()) return
			innerNodes = Array.isArray(newComponents) ? newComponents : [newComponents]
			renderedTokens = match.tokens
			replace(...innerNodes)
		}

		on('window', 'popstate', checkGate)
		await checkGate()
	},
})

// Dates are new objects on every match, so they compare by time. Everything else a token holds is a primitive.
function hasSameTokens(previous: Record<string, unknown>, next: Record<string, unknown>) {
	const keys = Object.keys(next)
	if (keys.length !== Object.keys(previous).length) return false

	return keys.every(key => isSameTokenValue(previous[key], next[key]))
}

function isSameTokenValue(previous: unknown, next: unknown) {
	if (previous instanceof Date && next instanceof Date) return previous.getTime() === next.getTime()
	return Object.is(previous, next)
}

/**
 * A sync or async function passed to {@link gate} that receives the matched route token values and returns one or more `Element` nodes to render.
 *
 * Use an `async` function to lazy-load the content module on first match.
 */
export type GateRenderFunction<TRoute extends AnyRoute> = AsyncGateRenderFunction<TRoute> | SyncGateRenderFunction<TRoute>
type SyncGateRenderFunction<TRoute extends AnyRoute> = (tokens: RouteParameterDictionary<TRoute>) => Element | Element[]
type AsyncGateRenderFunction<TRoute extends AnyRoute> = (tokens: RouteParameterDictionary<TRoute>) => Promise<Element | Element[]>
