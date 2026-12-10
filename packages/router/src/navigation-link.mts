import { component } from '@rooted/components'
import { Aria, CssClasses, ElementChildren } from '@rooted/components/elements'
import { ElementOnHandlers } from '@rooted/components/events'

import { Path, Url } from './href.mts'
import { navigate } from './navigation.mts'

/**
 * Options for {@link Link}.
 */
export type LinkOptions = {
	/** The destination URL passed to {@link navigate} on click. */
	href: string | Url | Path
	/** CSS class name applied to the rendered `<a>` element. */
	classes?: CssClasses
	/** {@inheritdoc ElementChildren} */
	children?: ElementChildren
	/**
	 * Maps to the `<a>` element's `target` attribute.
	 * When set, SPA navigation is skipped and the browser handles the link natively.
	 */
	target?: string
	/** Maps to the `<a>` element's `rel` attribute. */
	rel?: string
	aria?: Aria
	/**
	 * Event handlers for the `<a>` element, the same as the `on` prop of `element('a', ...)`.
	 *
	 * A `click` handler runs before the link navigates.
	 * Call `event.preventDefault()` in it to stop the navigation. That has to happen before the first `await`,
	 * the same as with a plain `<a>`.
	 *
	 * @example Remember the language someone picked
	 * ```ts
	 * create(Link, {
	 *   href: href.for(HomeRoute, { locale: 'nl-NL' }),
	 *   children: 'Nederlands',
	 *   on: {
	 *     click: () => cookieStorage.set('locale', 'nl-NL'),
	 *   },
	 * })
	 * ```
	 */
	on?: ElementOnHandlers<HTMLAnchorElement>
}

/**
 * Whether the browser would open the link somewhere else: Ctrl or Cmd for a new tab, Shift for a new window, Alt to download.
 * Those clicks are left to the browser, the same as a link with a `target`.
 */
function opensElsewhere(event: MouseEvent): boolean {
	return event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey
}

/**
 * A built-in component that renders a client-side navigation link.
 *
 * `Link` renders a plain `<a>` element and intercepts clicks to perform SPA navigation via {@link navigate} instead of a full-page reload.
 * The click listener is removed automatically when the component unmounts (bound to the component's lifetime signal).
 *
 * Because the wrapper element uses `display: contents`, `Link` is layout transparent.
 * The inner `<a>` participates directly in the parent's flex or grid context as if the wrapper weren't there.
 *
 * Import from `@rooted/router`:
 * ```ts
 * import { Link } from '@rooted/router'
 * ```
 *
 * A string `href` is the `<a>` attribute as written, so it doesn't get the app's base path.
 * Use `href.path()` or `href.for()` for links into the app:
 *
 * @example Text link
 * ```ts
 * create(Link, {
 *   href: href.path('/about/'),
 *   children: 'About us'
 * })
 * ```
 *
 * @example Link mixing a label with an element, and a CSS class
 * ```ts
 * create(Link, {
 *   href: href.path(`/categories/${slug}/`),
 *   classes: styles.categoryCard,
 *   children: [
 *     label,
 *     element('span', {
 *       classes: styles.count,
 *       textContent: `${recipeCount} recipes`,
 *     }),
 *   ],
 * })
 * ```
 *
 * @see {@link navigate} for programmatic navigation without a link element
 * @see {@link LinkOptions}
 */
export const Link = component<LinkOptions>({
	name: '@rooted/navigation-link',
	onMount({ options, append, element }) {
		const { href, classes, children, target, rel, on, ...aria } = options
		const handlers = on ?? {}
		const ownClick = handlers.click

		function navigateToHref(event: PointerEvent & { currentTarget: HTMLAnchorElement }) {
			// Not awaited: like the browser's own default action, only a synchronous preventDefault() counts
			const handled = ownClick?.(event)
			if (!event.defaultPrevented && !opensElsewhere(event)) {
				event.preventDefault()
				navigate(href)
			}
			return handled
		}

		const click = target === undefined || target === '_self'
			? navigateToHref
			: ownClick

		append(
			element('a', {
				...aria,
				href: typeof href === 'string' ? href : href.href,
				children,
				classes,
				target,
				rel,
				on: {
					...handlers,
					click,
				},
			}),
		)
	},
})
