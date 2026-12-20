# [`@rooted/util`](https://www.npmjs.com/package/@rooted/util)

Internal utilities for the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework. Not part of the public API.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

The exports here are consumed by other `@rooted/*` packages. They aren't stable and can change without a release-note entry. App code shouldn't depend on this package directly. You'll find it in your lockfile because `@rooted/components`, `@rooted/store`, `@rooted/events` and others depend on it.

## Using the helpers in an app

A few of these are meant for app code, and `@rooted/components` re-exports them. Import them from there, not from here:

```ts
import { choice, environment, match, optional } from '@rooted/components'

element('div', {
  children: [
    element('span', {
      textContent: 'a',
    }),
    optional(selected,
      element('span', {
        textContent: 'selected',
      })
    ),
  ],
})

element('button', {
  tabIndex: choice(selected,
    0,
    -1
  ),
})

const label = match(status, {
  draft: 'Draft',
  published: 'Published',
})
```

`match` on a record has to cover every member of the key's union, so adding a case breaks the build until you handle it. Both `choice` and `match` evaluate every value you pass them, because that's what passing arguments does. A branch that has to compute something is still a ternary's job.

## What's in it

### `@rooted/util`

| Export | What it does |
|--------|--------------|
| `optional(condition, value)` | `value` when `condition` is `true`, otherwise `undefined`. For arrays that mix fixed and conditional entries. |
| `choice(condition, matched, notMatched)` | The two-sided version of `optional`. |
| `match(key, record)` / `match(index, array)` | Picks a value by key or index, instead of chained ternaries. |
| `environment` | `environment.value` is `'client'`, `'preRenderer'` or `'server'`, and `environment.hasDom` says whether there's a DOM to touch. Both are read on every access. |
| `baseUrl()` | Vite's `import.meta.env.BASE_URL`, always ending in `/`. Falls back to `/` under plain Node. |
| `createGlobalAbortSignal()` | A signal that aborts when the page is unloaded for good. Uses `pagehide`, so it doesn't abort when the page goes into the back-forward cache. |
| `isThenable(value)` | `true` for anything with a callable `then`, which is what `await` treats as a promise. |
| `reportError(error)` | Ponyfill for the global `reportError`: hands an error to the runtime's global error handling. |
| `seededId(name)` | A stable FNV-1a hash as a base-36 string. Used for CSS scope selectors. Not cryptographic. |
| `tupleResult`, `TupleResult<T>` | A small `[success, value, error]` result type with `success`, `error`, `isSuccess`, `isError`, `value` and `unTuple`. |
| `ArrayElement<T>` | The element type of an array type. |

### `@rooted/util/dev`

| Export | What it does |
|--------|--------------|
| `isDevelopment()` | `true` in a Vite dev build (`import.meta.env.DEV`). |
| `formatStackFrame(frame)` | Strips a stack frame down to `file:line:col`. |
| `appendSourceLocation()` | Finds the call site of `component()`, for dev-mode warnings. It gets the wrong frame if `component()` is called through a wrapper of your own. |

The dev helpers are dropped from production builds.

## Documentation

- [rooted docs](https://rooted-org.github.io/rooted/)
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/util)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
