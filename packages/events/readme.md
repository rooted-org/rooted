# [`@rooted/events`](https://www.npmjs.com/package/@rooted/events)

Typed event helpers and global error filtering. Usable on its own, or as the event layer for the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

Most of the time you don't install this yourself: `@rooted/components` and `@rooted/elements` use it for the `on:` prop and the mount context's `on`. You need it directly when you type event handlers in your own options, or when you want rooted's filtered error channel outside a component.

## Install

```sh
pnpm add @rooted/events@beta
```

## Usage

Type a handler you accept as part of a component's options:

```ts
import type { EventHandler } from '@rooted/events'

type ButtonOptions = {
  label: string
  on?: {
    click?: EventHandler<'button', 'click'>
  }
}
```

`EventHandler<'button', 'click'>` takes a `TargetedEvent<MouseEvent, HTMLButtonElement>` and returns `void` or `Promise<void>`. It can also take no arguments at all.

## API

| Export | What it is |
|--------|------------|
| `EventHandler<Tag, EventKey>` | A handler for one event on one element type, by tag name or element type. |
| `ElementOnHandlers<TElement>` | The type of the `on:` prop: every event of that element, each handler optional. |
| `TargetedEvent<TEvent, TTarget>` | The event type with `currentTarget` narrowed to the element, plus `getDomEvent()`. |
| `createEventBuilder(element, signal)` | The mount context's `on(target, key, handler)`, for `'window'`, `'document'` and `'global'`. Every listener is removed when `signal` aborts. |
| `UnhandledErrorEvent` | What `'global'` / `'unhandled-error'` hands you: one event for both `error` and `unhandledrejection`, with the original on `innerEvent`. |
| `isApplicationErrorError(event)` | The filter behind `'unhandled-error'`: `true` when an error came from your app rather than something else on the page. |
| `GlobalEventMap`, `GlobalEventHandler` | Types for the `'global'` target. |
| `ElementKeys`, `ElementMap`, `ElementEventMap`, `TagSpecificEventMap` | The tag and event maps the handler types are built from. |

### `currentTarget` survives an `await`

In plain DOM code `currentTarget` turns `null` once dispatch is over. A `TargetedEvent` keeps it pointing at the element, so this works:

```ts
element('input', {
  type: 'file',
  on: {
    async change(event) {
      const file = event.currentTarget.files?.[0]
      if (!file) return
      await importCards(await file.text())
      event.currentTarget.value = ''
    },
  },
})
```

Everything else comes from the real event and still changes when dispatch ends: `preventDefault()` after an `await` is too late to stop anything. When an API needs the real `Event` object, like `dispatchEvent`, use `event.getDomEvent()`.

### Page events with cleanup

```ts
import { createEventBuilder } from '@rooted/events'

const controller = new AbortController()
const on = createEventBuilder(document.body, controller.signal)

on('window', 'resize', event => {
  console.log(event.currentTarget.innerWidth) // currentTarget: Window
})

on('global', 'unhandled-error', event => {
  reportToTelemetry(event.error)
})

// later: removes all three listeners
controller.abort()
```

### What `'unhandled-error'` filters out

- Cross-origin script errors (`'Script error.'` with no line or column). The browser strips the details, so there's nothing to report.
- Errors whose first stack frame is a browser extension (`chrome-extension://`, `moz-extension://`, `safari-extension://`).
- Errors from `about:srcdoc` frames, unless the page has a same-origin srcdoc iframe of its own.
- Errors whose first stack frame is a script on another origin, like a CDN library or an analytics snippet.

A rejection with no stack to look at, like `Promise.reject('timeout')`, is kept. It came from code on the page, and that's usually yours. If you want every error unfiltered, listen to `'window'`, `'error'` and `'unhandledrejection'` directly.

## Documentation

- [Events](https://rooted-org.github.io/rooted/advanced/events) on the docs site
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/events)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
