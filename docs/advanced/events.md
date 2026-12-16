# Events

Rooted has two event surfaces:

1. **Element events.** The `on:` prop on `element(...)`. Listeners are typed against the element they're attached to and are removed when the component unmounts.
2. **Page events.** The mount context's `on(target, key, handler)`. Used for `window`, `document`, and `'global'` events. Removed on unmount the same way.

Both surfaces use the same `AbortSignal` under the hood. You don't have to track listeners.

## Element events

```ts
import { component } from '@rooted/components'

export const Counter = component({
  name: 'counter',
  onMount({ append, element }) {
    let count = 0

    const label = append(element('span', { textContent: '0' }))
    append(
      element('button', {
        textContent: 'Increment',
        on: {
          click() {
            count += 1
            label.textContent = String(count)
          },
        },
      })
    )
  },
})
```

The `on:` prop is an object keyed by event name. Each handler is typed against the element's event map: `currentTarget` is narrowed to the exact element type, so you don't have to cast.

```ts
element('input', {
  on: {
    input(event) {
      // event.currentTarget is HTMLInputElement
      console.log(event.currentTarget.value)
    },
  },
})
```

Handlers can be `async`. The listener doesn't wait for the promise, and nothing catches it: if it rejects, that's an unhandled rejection, which the `'global'` channel below does see.

`currentTarget` stays the element after an `await`. In plain DOM code it turns `null` once dispatch is over, so this would throw on the last line:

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

Rooted hands your handler a thin wrapper around the event that keeps `currentTarget` pointing at the element. Everything else comes from the real event, and still changes when dispatch ends the way it does in any DOM code: `eventPhase` goes back to `0`, `composedPath()` comes back empty, and `preventDefault()` after an `await` is too late to stop anything.

The wrapper isn't the `Event` object itself. When an API needs the real one, like `dispatchEvent` or a check against an event you got elsewhere, use `event.getDomEvent()`.

## Page events

For listeners on `window`, `document`, or rooted's "global" surface, use the mount context's `on`:

```ts
onMount({ on }) {
  on('window',   'popstate',          () => { /* ... */ })
  on('document', 'visibilitychange',  () => { /* ... */ })
  on('global',   'unhandled-error',   (event) => { /* ... */ })
}
```

All three forms are auto-removed on unmount, and the page-level signal makes sure they're also removed if the page itself is torn down.

## Targeting `window` and `document`

`window` and `document` events are typed against `WindowEventMap` and `DocumentEventMap`. The handler's `currentTarget` is narrowed to `Window` or `Document` respectively.

```ts
on('window', 'resize', (event) => {
  // event.currentTarget: Window
  console.log(event.currentTarget.innerWidth)
})
```

## The `'global'` target

`'global'` is a small abstraction over the two ways the browser reports unhandled errors: `window.error` (sync exceptions and resource errors) and `window.unhandledrejection` (async rejections). Rooted folds both into a single `'unhandled-error'` event of type `UnhandledErrorEvent`.

```ts
on('global', 'unhandled-error', (event) => {
  // event is UnhandledErrorEvent. Has innerEvent for the original ErrorEvent or PromiseRejectionEvent.
  reportToTelemetry(event.error)
})
```

### What gets filtered

Rooted does not surface every unhandled error. The `'unhandled-error'` listener filters out noise:

- **Cross-origin script errors.** `'Script error.'` with `lineno === 0` and `colno === 0` is the browser's signal for an opaque cross-origin failure. There's nothing useful to log.
- **Browser extension errors.** Errors whose first stack frame is in `chrome-extension://`, `moz-extension://` or `safari-extension://` are extensions running in the page, not your app.
- **Srcdoc frames that aren't yours.** An error whose first stack frame is `about:srcdoc` is kept when the page has a same-origin `<iframe srcdoc>`, and dropped otherwise, because extensions inject srcdoc frames too.
- **Other origins.** Errors whose first stack frame is a script on another origin, like a library from a CDN or an analytics snippet.

The stack is read in the formats Chrome, Firefox and Safari write. A rejection with nothing to check, like `Promise.reject('timeout')` or a rejected plain object, is kept: it came from code on the page, and that's usually yours.

If you need the unfiltered events, listen on `window` directly:

```ts
on('window', 'error', () => { /* every error, including extensions */ })
on('window', 'unhandledrejection', () => { /* every rejection */ })
```

## Typing handlers in component options

When you accept event handlers as part of a component's options, type them with `EventHandler<Tag, EventKey>`:

```ts
import type { EventHandler } from '@rooted/events'

type ButtonOptions = {
  label: string
  on?: { click?: EventHandler<'button', 'click'> }
}
```

`EventHandler<'button', 'click'>` is a function that takes a `TargetedEvent<MouseEvent, HTMLButtonElement>` and returns `void` or `Promise<void>`. The handler can also take no arguments.

`TargetedEvent` is the same type the `on:` props hand you: the standard DOM event type with `currentTarget` narrowed to the element it's attached to, plus `getDomEvent()`.

## Handler cleanup, in one sentence

If you used `on:` on an element factory, `on(...)` on the mount context, or `addEventListener(..., { signal })`, you're already covered. You don't need to call `removeEventListener`.

If you wrote `addEventListener` without a signal, you have to clean up yourself. Don't.
