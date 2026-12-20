# [`@rooted/storage`](https://www.npmjs.com/package/@rooted/storage)

Type-safe wrappers around `localStorage`, `sessionStorage`, and cookies. It handles serialisation and gives you typed reads. It doesn't encrypt or sync anything.

Part of the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework, usable on its own.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add @rooted/storage@beta
```

## Usage

```ts
import { localStorage, cookieStorage } from '@rooted/storage/web'

localStorage.set('theme', 'dark')
const theme = localStorage.get<'dark' | 'light'>('theme')
// 'dark' | 'light' | undefined

cookieStorage.set({
  name: 'session',
  value: { id: 7 },
  sameSite: 'lax',
})
```

All three are safe to import during a server render or pre-render. When the browser API isn't there, reads return `undefined` and writes do nothing.

## API

Everything is exported from `@rooted/storage/web`.

| Export | What it is |
|--------|------------|
| `localStorage` | Typed `get` and `set`, plus `getItem`, `setItem`, `removeItem`, `keys()`, `key(index)`, `length` and `clear()`. |
| `sessionStorage` | The same shape, scoped to the tab. |
| `cookieStorage` | `get`, `set(name, value)`, `set(init)`, `getItem`, `setItem`, `removeItem(name, { domain, path })`, `names()` and `all()`. |
| `JsonSafe<T>` | The type that rejects values JSON can't round-trip, like `Date` or `bigint`. |
| `CookieInit`, `CookieSameSite` | The cookie init object `set(init)` takes. |
| `LocalStorage`, `SessionStorage`, `CookieStorage` | The types of the three objects above. |

### What survives the round trip

Storage is JSON, so strings, numbers, booleans, `null`, and arrays and plain objects of those come back the way they went in. `Set` and `Map` come back too: storage writes them with a small wrapper and turns that back on the way out.

```ts
localStorage.set('tags', new Set(['sf', 'classics']))
// stored as {"$set":["sf","classics"]}

localStorage.get<Set<string>>('tags') // Set { 'sf', 'classics' }
```

A `Date`, a `bigint` or a function doesn't make it back, so `get` and `set` turn them into a type error that points at the property that's wrong:

```ts
type Card = { front: string, due: Date }

localStorage.set('cards', cards)
// Type 'Card' is not assignable to type '{ front: string; due: never; }'.
```

The type parameter on `get<T>` tells TypeScript what to expect. It doesn't check anything at runtime, so validate data you didn't just write yourself.

### Cookies

```ts
import { cookieStorage } from '@rooted/storage/web'

// plain set: name and value, the path is filled in for you
cookieStorage.set('locale', 'en-GB')

// full init: attributes go through to the browser
cookieStorage.set({
  name: 'session',
  value: { id: 7 },
  path: '/account',
  sameSite: 'lax',
})

cookieStorage.removeItem('session', { path: '/account' })
```

- Every cookie is `Secure`. Chrome and Firefox treat `http://localhost` as secure, Safari doesn't, so test cookie code over HTTPS there.
- The `Path` defaults to the app root, taken from Vite's `base`, so a cookie is readable everywhere in the app rather than only under the page that set it.
- A `path` you pass is read relative to the app. You can't write a cookie outside the app base with this API.
- A plain string is written without quotes, so a server reading the cookie gets `nl-NL` and not `"nl-NL"`.

### With a store

Storage isn't reactive. Put a [`@rooted/store`](https://www.npmjs.com/package/@rooted/store) in front of it if the rest of the app should react to changes:

```ts
import { createStore } from '@rooted/store'
import { localStorage } from '@rooted/storage/web'

type Theme = 'dark' | 'light'

export const theme = createStore<Theme>(localStorage.get<Theme>('theme') ?? 'light')

theme.on('change', ({ detail }) => {
  localStorage.set('theme', detail.state)
})
```

## Trade-offs

- `localStorage` reads are synchronous and block the main thread. Keep them off hot paths.
- No encryption. Don't store secrets.
- No quota handling. When storage is full, `set` throws. Wrap it in `try`/`catch` for user-generated content.
- Reads drop `__proto__`, `constructor` and `prototype` keys to keep stored data off `Object.prototype`. That doesn't make stored data trustworthy.

## Documentation

- [Storage guide](https://rooted-org.github.io/rooted/guide/storage) on the docs site, including the full table of what changes on the way through
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/storage)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
