# [`@rooted/components`](https://www.npmjs.com/package/@rooted/components)

The component model for the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework. A component is a plain object with a `name`, optional `styles`, and an `onMount` function. The runtime wraps it in a custom element when you mount it. There's no template language, no JSX and no virtual DOM.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add @rooted/components@beta
pnpm add -D @rooted/application@beta vite typescript
```

`@rooted/application` is the Vite config that wires up the CSS loader, and the rest of the build. You can run components without it, but scoped CSS imports need the loader from `@rooted/components/css-loader`.

## Usage

```ts
// src/greeting.mts
import { component } from '@rooted/components'

import styles from './greeting.css'

export const Greeting = component({
  name: 'greeting',
  styles,
  onMount({ append, element }) {
    append(
      element('p', {
        classes: styles.message,
        textContent: 'Hello from rooted!',
      })
    )
  },
})
```

```ts
// src/main.mts
import { application } from '@rooted/components/application'
import { component } from '@rooted/components'

import { Greeting } from './greeting.mts'

const App = component({
  name: 'app',
  onMount({ append, create }) {
    append(
      create(Greeting)
    )
  },
})

application(App)
```

`application(App)` mounts the app inside `#app`, or another element if you pass `{ selector }` or `{ element }`. Add the ambient types so `.css` imports type-check:

```ts
// src/vite-env.d.ts
/// <reference types="@rooted/components/types" />
```

## The mount context

`onMount` gets a context object. This is the whole DOM API:

| Member | What it does |
|--------|--------------|
| `append(...nodes)`, `prepend(...nodes)` | Add nodes, strings or created components to the host. |
| `insertBefore(node, ref)`, `swap(newNode, oldChild)` | Insert before a child, or replace one. |
| `replace(...nodes)`, `remove(...nodes)` | Replace all children, or remove some. |
| `element(tag, props)` | Build a typed HTML or SVG element without mounting it. |
| `create(Component, options?)` | Make another component's element without appending it. |
| `options` | The options passed to `create`, typed by `component<TOptions>()`. |
| `signal` | An `AbortSignal` that aborts when the component unmounts. |
| `on(target, key, handler)` | Listen on `'window'`, `'document'` or `'global'`, removed on unmount. |

Listeners added through `element(..., { on })` or the context's `on` are removed when the component unmounts. You don't track them.

### Typed options

```ts
type GreetingOptions = { name: string }

export const Greeting = component<GreetingOptions>({
  name: 'greeting',
  onMount({ append, element, options }) {
    append(
      element('p', {
        textContent: `Hello, ${options.name}`,
      })
    )
  },
})

append(create(Greeting, {
  name: 'world',
}))
```

Options are passed once, at mount time, and don't update. For a value that changes, use [`@rooted/store`](https://www.npmjs.com/package/@rooted/store).

## Entry points

| Import | What's in it |
|--------|--------------|
| `@rooted/components` | `component()`, the context types, `cssClass`, `cssClasses`, `optional`, `choice`, `match` and `environment`. |
| `@rooted/components/application` | `application(component, options?)`, the app bootstrap. |
| `@rooted/components/elements` | Everything from [`@rooted/elements`](https://www.npmjs.com/package/@rooted/elements), plus `createComponent`, for building elements outside a component. |
| `@rooted/components/events` | Everything from [`@rooted/events`](https://www.npmjs.com/package/@rooted/events). |
| `@rooted/components/css-loader` | The Vite plugin that turns `.css` imports into scoped CSS modules. `@rooted/application` adds it for you. |
| `@rooted/components/types` | Ambient types for `.css` imports. |

## Things to know

- `onMount` can be `async`. The host is in the DOM right away and the body runs after, so a slow `onMount` shows an empty host for a moment.
- An error thrown in `onMount` is caught and logged as `[component] Mounting <name> failed`, and in development rendered into the host. It isn't rethrown, so wrap the body in `try`/`catch` if you report errors somewhere.
- Moving a component on the page doesn't remount it. Taking it out and putting it back later does, with a fresh `signal`.
- The host element is `display: contents`, so it has no box of its own. Put padding or borders on an element inside it.
- Component names must be unique across the app. Development builds warn about duplicates with the source location.
- The console gets a message on every page load: a "Generated with rooted" banner in development, a self-XSS "Stop!" warning in production. Neither can be turned off.

## Documentation

- [Getting started](https://rooted-org.github.io/rooted/guide/getting-started)
- [Components guide](https://rooted-org.github.io/rooted/guide/components)
- [Styling](https://rooted-org.github.io/rooted/guide/styling)
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/components)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
