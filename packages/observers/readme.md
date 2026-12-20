# [`@rooted/observers`](https://www.npmjs.com/package/@rooted/observers)

`IntersectionObserver`, `MutationObserver` and `ResizeObserver` that disconnect themselves when an `AbortSignal` aborts. Usable on its own, or alongside the rest of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Why

`addEventListener` takes a `{ signal }` option, the observer constructors don't. So every observer is four separate steps, and forgetting the last one leaks quietly:

```ts
const observer = new IntersectionObserver(entries => {
  if (!entries.some(entry => entry.isIntersecting)) return
  observer.disconnect()
  reroll()
}, { rootMargin: '0px 0px -10% 0px' })
observer.observe(table)
signal.addEventListener('abort', () => observer.disconnect())
```

This package is three thin wrappers that fold those steps into one call. There's no dependency on the rest of rooted, so it works in any app that has an `AbortSignal` to hand. Inside a rooted component, use the mount context's `signal` and the observer disconnects on unmount.

## Install

```sh
pnpm add @rooted/observers@beta
```

## Usage

```ts
import { intersectionObserver } from '@rooted/observers'

intersectionObserver({
  targets: table,
  rootMargin: '0px 0px -10% 0px',
  signal,
  on: {
    intersect({ entries, observer }) {
      if (!entries.some(entry => entry.isIntersecting)) return
      observer.disconnect()
      reroll()
    },
  },
})
```

Every wrapper takes the same three keys, plus its own observer's options:

- **`targets`.** One element, or any iterable of them. A `NodeList` from `querySelectorAll` works as it is. Each target is observed, so there's no separate `observe()` call.
- **`signal`.** Required. The observer disconnects when it aborts. A signal that's already aborted observes nothing.
- **`on`.** A map of handlers. Handlers get `{ entries, observer }`, or nothing if you don't need either. They may be `async`, but the promise isn't awaited (the browser doesn't wait for an observer callback either), so catch your own rejections.

Each one returns the real observer, so `disconnect()` and `unobserve()` still work, also from inside a handler.

## API

| Export | Observer options | Handler |
|--------|------------------|---------|
| `intersectionObserver(properties)` | `root`, `rootMargin`, `threshold` (passed to the constructor) | `on.intersect` |
| `mutationObserver(properties)` | `MutationObserverInit` (passed to `observe()`, the same for every target) | `on.mutate` |
| `resizeObserver(properties)` | `box` (passed to `observe()`) | `on.resize` |
| `ObserverHandler<TEntry, TObserver>` | Type of a handler, for when you accept one in your own options | |
| `ObserverTargets<TTarget>` | One target or an iterable of them | |

### Watching an attribute

```ts
import { mutationObserver } from '@rooted/observers'

mutationObserver({
  targets: document.documentElement,
  attributes: true,
  attributeFilter: ['data-theme'],
  signal,
  on: {
    mutate() {
      repaint(document.documentElement.dataset.theme)
    },
  },
})
```

The batch is called `entries` here too, even though the DOM calls them records. They're still `MutationRecord` objects. One name across the three wrappers seemed worth more than matching the platform on one of them.

### Following an element's size

```ts
import { resizeObserver } from '@rooted/observers'

resizeObserver({
  targets: row,
  box: 'border-box',
  signal,
  on: {
    resize({ entries }) {
      for (const entry of entries) reposition(entry.target, entry.contentRect)
    },
  },
})
```

### Typing a handler in your own options

```ts
import type { ObserverHandler } from '@rooted/observers'

type LazyImageOptions = {
  source: string
  on?: {
    intersect?: ObserverHandler<IntersectionObserverEntry, IntersectionObserver>
  }
}
```

## What this doesn't do

- **No `PerformanceObserver`.** It takes a list of entry types rather than targets, so it doesn't fit the same shape.
- **No form without a signal.** An observer with no signal never disconnects, which is the bug this package is here to fix.
- **No polyfills or feature detection.** If a browser doesn't have the constructor, this throws the same way `new IntersectionObserver()` would.

## Documentation

- [Observers](https://rooted-org.github.io/rooted/advanced/observers) on the docs site
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/observers)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
