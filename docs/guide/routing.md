# Routing

Routing in rooted has three pieces:

- `route` declares a URL pattern bound to a component resolver.
- `gate` shows or hides content depending on whether a URL matches.
- `router` picks the best-matching route and renders it.

All three live in `@rooted/router`.

## Declaring a route

`route` is a tagged-template function. The pattern goes in the template string. Typed parameters go in interpolations.

```ts twoslash
import { component } from '@rooted/components'
const Article = component<{ id: number }>({ name: 'article', onMount() {} })
// ---cut---
import { route, token } from '@rooted/router/routes'

export const ArticleRoute = route`/articles/${token('id', Number)}/`({
  resolve: ({ create, tokens }) => create(Article, {
    //                ^?
    id: tokens.id
  }),
})
```

Patterns must start and end with a `/`. The route is just a value, so you can import it from anywhere to build a link.

`resolve` returns the element to render. It receives `create` (the component factory) and `tokens` (the parsed parameters, typed). It can be `async`, which is how you lazy-load route components.

`resolve` is also where a route's data loading goes. A route file, and everything it imports, is run in Node when the route manifest is built, so code at its module scope can't count on a browser. See [Route files run in Node](./application-model.md#route-files-run-in-node).

```ts
async resolve({ create, tokens }) {
  const { Article } = await import('./article.mts')
  return create(Article, {
    id: tokens.id
  })
}
```

### Token types

`token('id', Number)` parses the segment as a number. The token type flows through to `tokens.id` (which is typed `number`).

Built-ins: `String`, `Number`, `Boolean`, `BigInt`, `Date`. Pass any of them as the second argument to `token()`.

`Number`, `BigInt` and `Date` are strict about how the segment is written, so each value has one URL:

- `Number` matches a finite number written the way `String()` writes it: `16`, `-1.5`. Not `016`, `16.0`, `0x10`, `1.6e1` or `Infinity`.
- `BigInt` matches a whole number of any size, written the same way: `9007199254740993`, `-4`. Not `016`, `1.0` or `1n`. Use it for ids past `Number.MAX_SAFE_INTEGER`, which a `Number` token would round.
- `Date` matches an ISO date, `2026-12-09`, or an ISO timestamp with a `Z` or an offset, `2026-12-09T10:30:00Z`. A timestamp without one would be read in the visitor's time zone, so it doesn't match. Neither does anything else `new Date()` happens to accept, like `12`, which only some browsers read as a date at all.

`Boolean` is the exception, on purpose. It matches `true`, `True`, `TRUE`, `t`, `T` and `1` as `true`, and the same spellings of `false` (including `0`). `href.for` always writes `true` or `false`, and those are the canonical spellings: a route whose only dynamic parts are `Boolean` and [constant tokens](#constant-values) is prerendered and listed in the sitemap as `/true/` and `/false/`, and on any other spelling the canonical tag points at those. The other spellings still reach the page, on the server too.

If a page should take `Infinity` as well, give it a second route with a constant token for it: `` route`/limit/${token('limit', ['Infinity'])}/` `` next to the `Number` one, both resolving to the same component.

The text of a pattern itself can hold anything a URL path can, ``route`/über-uns/` `` included. It's compared with the percent-encoded path the browser has, and the adapters do the same for the requests they get.

An empty string for a token builds an empty segment, `/people//`, which no route matches. `href.for` still returns it, so a render doesn't break, but it warns in dev.

Token values are percent-encoded when `href.for` builds a path and decoded before a token reads them, so `tokens.name` is `'José'` and not `'Jos%C3%A9'`. The one value that can't be written is a segment that's only `.` or `..`: the URL resolves those away (percent-encoded too), so `href.for` throws instead of building a link to somewhere else. If such a value can come from data, a slug or a file name, check for it before you build the link. A `Date` is written as `2026-12-09` when it's midnight UTC and as a full `toISOString()` timestamp otherwise. That's UTC on purpose: a `Date` made from `'2026-12-09'` is midnight UTC, and the same date has to come back whatever time zone the visitor is in.

### Constant values

Pass an array instead of a constructor to only match the listed values. The matched value keeps its literal type.

```ts twoslash
import { component } from '@rooted/components'
import { route, token } from '@rooted/router/routes'
const PlanPage = component<{ plan: 'free' | 'pro' | 'team' }>({ name: 'plan-page', onMount() {} })
// ---cut---
export const PlanRoute = route`/plans/${token('plan', ['free', 'pro', 'team'])}/`({
  resolve: ({ create, tokens }) => create(PlanPage, {
    plan: tokens.plan
    //           ^?
  }),
})
// /plans/enterprise/ does not match
```

The array must hold values of one kind, all strings or all numbers. Because the possible values are known, routes whose only dynamic parts are constant tokens are unrolled to concrete paths at build time: each value gets its own prerendered page and sitemap entry. A `Boolean` token unrolls the same way, to `true` and `false`. Routes that mix a constant token with any other typed token or a wildcard stay dynamic.

### Wildcard

Use `wildcard()` as the last interpolation to match the rest of the path. Its key is `rest` by default.

```ts twoslash
import { component } from '@rooted/components'
const Archive = component<{ slug: string }>({ name: 'archive', onMount() {} })
// ---cut---
import { route, wildcard } from '@rooted/router/routes'

export const ArchiveRoute = route`/archive/${wildcard()}/`({
  resolve: ({ create, tokens }) => create(Archive, {
    slug: tokens.rest
    //           ^?
  }),
})
```

Wildcards must come last, and you can have at most one per pattern.

### Child routes

To compose a child URL onto a parent route, interpolate the parent route as the first value:

```ts twoslash
// @filename: articles/_routes.mts.ts
import { component } from '@rooted/components'
import { route, token } from '@rooted/router/routes'
const Article = component<{ id: number }>({ name: 'article', onMount() {} })
export const ArticleRoute = route`/articles/${token('id', Number)}/`({
  resolve: ({ create, tokens }) => create(Article, { id: tokens.id }),
})
// @filename: comments/_routes.ts
import { component } from '@rooted/components'
const Comments = component<{ articleId: number }>({ name: 'comments', onMount() {} })
// ---cut---
import { route } from '@rooted/router/routes'
import { ArticleRoute } from '../articles/_routes.mts'

export const CommentsRoute = route`/${ArticleRoute}/comments/`({
  resolve: ({ create, tokens }) => create(Comments, {
    //                ^?
    articleId: tokens.id
  }),
})
```

The child route inherits the parent's tokens (`tokens.id` is in scope without re-declaring it). Only the first interpolation can be a parent route.

### Returning `undefined`

Returning `undefined` from `resolve` means "this URL does not match this route after all". The router treats it as a non-match and falls through to the `notFound` component. It also blocks shorter parent routes from catching the URL by accident.

This is how you gate dynamic routes on real data:

```ts
async resolve({ create, tokens }) {
  const found = await loadCategory(tokens.slug)
  if (!found) return // 404, instead of rendering with broken data
  return create(Category, {
    slug: tokens.slug
  })
}
```

### Per-route SEO

Pass a `seo` field next to `resolve`:

```ts
export const SearchRoute = route`/search/`({
  resolve: ({ create }) => create(Search),
  seo: {
    title: 'Search recipes',
    description: 'Find recipes by keyword, category, or ingredient.',
  },
})
```

See [SEO](./seo.md) for the full set of fields and what happens at build time vs. runtime.

## The router

`router` takes a config object with `home`, `notFound`, and any number of named routes. The names are used only for duplicate detection in development.

```ts
import { router } from '@rooted/router/application'

import { appRoutes } from './_routes.g.mts'
import { Home } from './home.mts'
import { NotFound } from './not-found.mts'

const Router = router({
  home:     Home,
  notFound: NotFound,
  ...appRoutes,
})
```

Mount it like any other component:

```ts
append(
  create(Router)
)
```

### How routes are picked

On every navigation the router evaluates every registered route in parallel. The route whose pattern consumes the most characters wins. If two routes match the same length, the one without a wildcard wins.

A `resolve` that returns `undefined` blocks shorter parent routes from catching the URL on the way down (suppression). This is what makes the "return undefined for 404" pattern safe.

Nothing is cached. `resolve` runs again every time the path changes, including when Back returns to a page you've seen. A navigation that only changes the query string, the hash or the history state leaves the rendered route alone and doesn't call `resolve`. If a resolver does something expensive, like a `fetch`, keep the result yourself, in a [store](./state.md) or a module-level `Map`.

### Router options

Pass options as the second argument to `create(Router, ...)`:

```ts
create(Router, {
  viewTransition: true,
  scrollBehavior: { scrollToTop: 'on:end' },
  on: {
    navigate(event) {
      if (event.navigationType === 'start') showProgressBar()
      if (event.navigationType === 'end')   hideProgressBar()
    },
  },
})
```

| Option | What it does |
|--------|--------------|
| `viewTransition` | Wrap renders in `document.startViewTransition` when available. |
| `scrollBehavior.scrollToTop` | When to scroll to top: `on:start`, `on:end`, `on:start-and-end` (default), or `skip`. |
| `scrollBehavior.saveScrollBeforeNavigate` | Save the scroll position onto the entry a navigation leaves, so back restores it. Default `true`. |
| `scrollBehavior.target` | A custom scroll container. Defaults to `window`. |
| `on.navigate` | Fires twice per navigation, with `event.navigationType === 'start'` and `'end'`. A navigation that starts before the last one finished ends that one first, and the older page is dropped, so you always get `start` and `end` in pairs. |
| `on.error` | Fires when a route's `resolve` or lazy `seo` function throws. See [When a route fails](#when-a-route-fails). |

### When a route fails

If a route's `resolve` throws, the router renders `notFound`, the same as a URL nothing matches. In practice this is usually a lazy `import()` whose chunk couldn't be fetched, a stale chunk after a deploy for example.

The error isn't swallowed. It goes to `on.error` as a `NavigationErrorEvent`, with the error in `event.detail`, the failing route and the `href`. Unless the handler sets `event.errorHandled = true`, the router then passes it to `reportError`, so it shows up on `window`'s `error` event and in `on('global', 'unhandled-error')` like any uncaught exception.

```ts
create(Router, {
  on: {
    error(event) {
      // A reload picks up the new chunks after a deploy. Only once per page, or a chunk that's really gone reloads forever.
      if (!event.detail.message.includes('dynamically imported module')) return
      if (sessionStorage.getItem('reloaded-for') === event.href) return

      sessionStorage.setItem('reloaded-for', event.href)
      event.errorHandled = true
      location.reload()
    },
  },
})
```

The message check is only an illustration. The exact text differs per browser, so match whatever your bundler and target browsers produce.

A failing route competes on specificity like any other route. A broader route, a wildcard fallback for example, doesn't hide a more specific route that threw.

A lazy `seo` function that throws goes to `on.error` the same way, with the route and `href`. The page itself renders anyway, since only its meta failed: the title and description fall back to the defaults from your config.

## Navigation

Two ways to navigate.

### `Link`

`Link` is a component. It renders an `<a>` and intercepts clicks for in-app navigation.

```ts
import { href, Link } from '@rooted/router'

create(Link, {
  href: href.path('/about/'),
  children: 'About'
})
```

`href.path` puts the app's base path in front, so the link still points into the app when it's served from a subfolder, like `/my-repo/` on GitHub Pages. A plain string is used as the `<a>` element's `href` attribute exactly as written: `'/about/'` is the host's `/about/`, which is outside the app whenever there's a base path.
Use a string for links that aren't app routes. `Link` only handles a click itself when the target is on the same origin and under the app's base. Anything else (another site, `mailto:`, a page next to the app on the same host) is left to the browser, like a plain `<a>`. Without a base path every same-origin path counts as the app, so a link to a file or a server route (`/files/menu.pdf`, `/api/export`) needs a `target`, or a plain `element('a', ...)`.

So there are three kinds of target, and only the string ignores the base:

| Target | What ends up in the address bar under base `/gym/` |
| --- | --- |
| `'/about/'` | `/about/`, as written, outside the app, so the browser loads it |
| `href.path('/about/')`, `href.for(AboutRoute)` | `/gym/about/` |
| `href.current()` | the current page, `/gym/...`. Its own `href` and `pathOnly` leave the base off, so they compare against your routes |

If `target` is set (other than `_self`), the click is not intercepted and the browser handles the link.

To build a typed `href` from a route reference, use `href.for`:

```ts twoslash
// @filename: articles/_routes.mts.ts
import { component } from '@rooted/components'
import { route, token } from '@rooted/router/routes'
const Article = component<{ id: number }>({ name: 'article', onMount() {} })
export const ArticleRoute = route`/articles/${token('id', Number)}/`({
  resolve: ({ create, tokens }) => create(Article, { id: tokens.id }),
})
// @filename: articles/page.ts
import { createComponent as create } from '@rooted/components/elements'
// ---cut---
import { href, Link } from '@rooted/router'
import { ArticleRoute } from './_routes.mts'

create(Link, {
  href: href.for(ArticleRoute, { id: 42 }),
  //             ^?
  children: 'Read article',
})
```

`href.for` requires every parameter the route declares (and any inherited from a parent). TypeScript complains if you forget one.

### `navigate`

`navigate` is the imperative version. Call it from anywhere. It takes the same kinds of targets as `Link`, so a plain string is used as written, without the base path. A target outside the app is a normal page load (`location.assign`, or `location.replace` for `navigate.replace`).

```ts
import { href, navigate } from '@rooted/router'

navigate(href.path('/about/'))
navigate(href.for(ArticleRoute, {
  id: 42
}))
```

There is also a state-only overload that pushes history state without changing the URL. Useful for modal state that should be back-button- aware:

```ts
navigate({
  modal: 'confirm'
})
```

`navigate.state()` reads it back. Read it in a `popstate` listener, which fires for `navigate` as well as for back and forward, so one listener opens the dialog and closes it again when the user presses Back:

```ts
onMount({ on }) {
  on('window', 'popstate', () => {
    const open = navigate.state<{ modal?: string }>()?.modal === 'confirm'
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  })
}
```

The router keeps its saved scroll positions on the same history entry, under an `@rooted/router` key. `navigate.state()` leaves that key out, `history.state` doesn't. It gives back `undefined` when the entry holds nothing of yours, and the type parameter isn't checked at runtime, so validate anything that has to be a certain shape.

Calling `navigate` adds a history entry. `navigate.replace` overwrites the current one instead, and takes the same arguments:

```ts
navigate.replace(href.path('/en/'))
navigate.replace({
  modal: 'confirm'
})
```

That's what a redirect wants. A landing page that sends visitors to their remembered locale should not leave itself in history, or Back returns to it and immediately redirects forward again:

```ts
navigate.replace(href.for(HomeRoute, {
  locale: remembered
}))
```

To change one query parameter on the current page, like a filter, start from `href.current()`. It's the current path without the app's base path, so `pathOnly` compares straight against your routes, and `navigate` and `Link` put the base back when you pass it on:

```ts
const target = href.current()
target.query.set('muscle', 'legs')
navigate.replace(target)
```

A plain string is the exception. `navigate(href.current().href)` passes the path without the base, and under a base path that leaves the app.

### `restoreScrollPosition`

A push saves the scroll position onto the entry it leaves, and the router scrolls back to it when you return. It only does that for navigations it considers a route change, so a back that changes nothing but the query string or the hash leaves the page where it is. Call `restoreScrollPosition` when you want that one back:

```ts
import { href, restoreScrollPosition } from '@rooted/router'

on('window', 'popstate', () => {
  if (href.current().query.has('page')) restoreScrollPosition()
})
```

It takes no arguments: every mounted router is scrolled back to the position saved for it, in whatever container that router was given. It returns `false` when nothing was saved, which includes the case where scroll saving is switched off.

## Gates

A gate is a self-managing component that mounts and unmounts a piece of UI based on whether a route matches. Gates run independently of the router. They are the right tool when one shell needs to show different sub-content at different URLs.

```ts
// src/articles/_routes.mts
import { route, token } from '@rooted/router/routes'

export const ArticleRoute = route`/articles/${token('id', Number)}/`({
  async resolve({ create }) {
    const { ArticleShell } = await import('./article-shell.mts')
    return create(ArticleShell)
  },
})
```

```ts
// src/articles/article-shell.mts
import { component } from '@rooted/components'
import { gate } from '@rooted/router'

import { ArticleRoute } from './_routes.mts'
import { ArticleContent } from './article-content.mts'

export const ArticleShell = component({
  name: 'article-shell',
  onMount({ append, create }) {
    append(
      gate(ArticleRoute, ({ id }) => create(ArticleContent, {
        id,
      }))
    )
  },
})
```

`gate()` gives you an element, so build it inside `onMount`, where `create` is in scope, and append it like any other.

The gate calls its render function when the route matches and removes the rendered content when it stops matching. If the route stays matched but the tokens change (different article id), the content is re-rendered with the new tokens.

A navigation that only changes the query string, the hash or the history state doesn't touch the gate's content, the same as the router leaves its rendered route alone. Components inside keep their state and their `onMount` doesn't run again. If the content depends on the query, read it in a `popstate` listener inside the content:

```ts
on('window', 'popstate', () => {
  sortBy(href.current().query.get('sort'))
})
```

### Gates and child routes

The router renders one route at a time and swaps all of it when a different route wins. So a shell doesn't survive going from `/articles/42/` to a child route like `/articles/42/comments/`, even if both routes resolve to the same shell with a gate inside: the router builds the shell again for the new URL, and anything only the old one held (form input, scroll inside it, open details) goes with it.

A gate keeps the content around it when it's that content's own route that stays matched, like the article shell above, or when it sits outside the router altogether, in the app shell next to it. State that has to outlive a route change belongs in a [store](./state.md), not in the shell.
