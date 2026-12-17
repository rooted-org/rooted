# Storage

`@rooted/storage` wraps the three browser storage APIs (`localStorage`, `sessionStorage`, and cookies) in something type-safe. It does not encrypt or sync. It is just a small layer that handles serialisation and gives you typed reads.

```sh
pnpm add @rooted/storage@beta
```

Import from `@rooted/storage/web`:

```ts
import { localStorage, sessionStorage, cookieStorage } from '@rooted/storage/web'
```

All three are SSR-safe. When the underlying browser API isn't there (for example during a server render), reads return `undefined` and writes are no-ops. Nothing throws at import time.

## `localStorage`

Persistent across tabs and reloads. Cleared by the user.

```ts
import { localStorage } from '@rooted/storage/web'

localStorage.set('theme', 'dark')

const theme = localStorage.get<'dark' | 'light'>('theme')
// 'dark' | 'light' | undefined

localStorage.removeItem('theme')
```

`get<T>` returns `undefined` if the key is missing. The type parameter tells TypeScript what to expect, it doesn't check anything at runtime. Everything but a string is JSON-encoded. A string is stored as-is, unless it would read back as JSON (`'0042'`, `'true'`, `'null'`), then it's stored quoted. A stored value that isn't JSON at all, like one written with `setItem`, comes back as the raw string.

### Only what JSON can hold

Storage is JSON, so only strings, numbers, booleans, `null`, and arrays and plain objects of those come back the way they went in. `Set` and `Map` come back too: JSON has neither, so storage writes them with a wrapper and turns that back on the way out.

```ts
localStorage.set('tags', new Set(['sf', 'classics']))
// stored as {"$set":["sf","classics"]}

localStorage.set('ratings', new Map([[1, 5], [2, 3]]))
// stored as {"$map":[[1,5],[2,3]]}

localStorage.get<Set<string>>('tags') // Set { 'sf', 'classics' }
```

A `Map` is stored as entries, not as an object, because its keys don't have to be strings. Other code reading the raw value (a server reading a cookie, say) sees that wrapper, not a `Set` or `Map`. An object of your own with a single `$set` or `$map` key holding an array is read back as a `Set` or `Map` too, so don't store one.

Anything else changes on the way:

| You `set` | `get` gives back |
| --- | --- |
| a `Date` | an ISO string |
| `undefined` in an array, `Set` or `Map` | `null` |
| `undefined` on its own | the string `'undefined'` |
| `NaN`, `Infinity` or `-Infinity` | `null` |
| `-0` | `0` |
| a hole in a sparse array (`[1, , 3]`) | `null` |
| a `bigint` | nothing, `set` throws |
| a function in an object | nothing, it's dropped |
| a function on its own | the string `'undefined'` |
| a key named `constructor` or `prototype` (at any depth) | nothing, it's dropped |

So `get` and `set` only take types that make the round trip. Each of the values in the table is a type error, and so is `get<Date>`. The odd numbers and sparse arrays are the exception: their type is just `number` and `number[]`, so they get through, and `get<number>` can give you `null`. So are the `constructor` and `prototype` keys: reads drop them, together with `__proto__`, to keep stored data off `Object.prototype`, and the types don't know about that. The error points at the property that's wrong:

```ts
type Card = { front: string, due: Date }

localStorage.set('cards', cards)
// Type 'Card' is not assignable to type '{ front: string; due: never; }'.
//   Types of property 'due' are incompatible.
//     Type 'Date' is not assignable to type 'never'.
```

An optional property is fine. JSON leaves it out, and reading it back gives `undefined` all the same.

To store a `Date`, convert it to something JSON holds on the way in, and back on the way out. See [Combining with a store](#combining-with-a-store) for the usual shape of that.

`get` and `set` are paired with the lower-level `getItem` and `setItem` that work in raw strings, plus `keys()`, `key(index)`, `length`, and `clear()` from the native interface.

## `sessionStorage`

Same shape as `localStorage`, but scoped to the tab and cleared when the tab closes.

```ts
import { sessionStorage } from '@rooted/storage/web'

sessionStorage.set('draft', { title: 'WIP' })
const draft = sessionStorage.get<{ title: string }>('draft')
sessionStorage.removeItem('draft')
```

## `cookieStorage`

Cookies are different from the other two. They have an expiry, a path, and a `SameSite` policy. The API has two `set` overloads: one for plain reads/writes, and one that takes a full cookie init object.

```ts
import { cookieStorage } from '@rooted/storage/web'

// Plain set: name + value. The path is filled in for you.
cookieStorage.set('locale', 'en-GB')

// Full init: pass attributes through to the browser.
cookieStorage.set({
  name: 'session',
  value: { id: 7 },
  path: '/account',
  sameSite: 'lax',
})

const locale = cookieStorage.get<string>('locale')

cookieStorage.removeItem('session', { path: '/account' })
```

A few things to know:

- The init form takes the fields of the standard `CookieInit`: `domain`, `path`, `expires`, `sameSite` and `partitioned`.
- Every cookie is `Secure`, there's no way to turn it off. Chrome and Firefox treat `http://localhost` as secure, so the dev server is fine there. Safari ([WebKit bug 231035](https://bugs.webkit.org/show_bug.cgi?id=231035)), and any other plain `http` address (testing on a phone over your LAN IP, say), drops the cookie. Use `vite --host` with HTTPS for that, or test in Chrome.
- `get<T>` parses JSON, just like `localStorage.get`. Strings come back as strings. Objects come back as their original shape. A plain string is written without quotes, so a server reading the cookie gets `nl-NL` and not `"nl-NL"`.
- Every cookie gets a `Path`, and it defaults to the app root. Leave it off and the cookie is readable everywhere in the app. Without one the browser would scope the cookie to the directory of the page that set it, so a cookie written on `/recipes/pancakes` would be invisible on `/`, which is rarely what anyone means.
- The app root comes from Vite's `base`, so an app served from `/my-repo/` gets `Path=/my-repo`, and a different app on the same host doesn't get its cookies sent along. When that other app writes a cookie with the same name at `Path=/`, the browser sends both to `/my-repo/`, and reads take the app's own one (the browser lists the longest path first). A `Path` isn't a security boundary though: any page on the same origin can read and write these cookies through `document.cookie`. If `base` is a full CDN URL or a relative `./`, there is nothing to derive it from and the path falls back to `/`.
- A `path` you pass yourself is read relative to the app too, the same way `href.path` in `@rooted/router` reads one. In an app served from `/my-repo/`, `path: '/settings'`, `path: 'settings'` and `path: '/my-repo/settings'` all end up as `/my-repo/settings`. There is no way to write a cookie outside the app base through this API: a path pointing outside it (`https://...`, or anything with a `..` segment) throws in development and falls back to the app root in production.
- `removeItem(name, { domain, path })` matches on the whole tuple. The `path` is resolved the same way it is on write, so a cookie you set without one is removed without one too. You do still need to pass `domain` when the cookie was written with it.
- `names()` returns the list of cookie names visible to the page. `all()` returns a `Map<string, string>` of every cookie's string value, URL-decoded. A cookie that isn't valid URL encoding (`discount=50%`, written by a server) is read as written.

## Combining with a store

Storage is not reactive. Put a [store](./state.md) in front of it if you want the rest of the app to react to changes.

```ts
import { createStore } from '@rooted/store'
import { localStorage } from '@rooted/storage/web'

const KEY = 'theme'
type Theme = 'dark' | 'light'

export const theme = createStore<Theme>(localStorage.get<Theme>(KEY) ?? 'light')

theme.on('change', ({ detail }) => {
  localStorage.set(KEY, detail.state)
})
```

This is module scope, so the subscription leaves the signal out and is cleaned up on page unload. See [state](./state.md#subscribing) for when to pass one.

A store can hold a `Date`, and storage can't. When the state has one of those, give storage a shape of its own and convert in both directions:

```ts
import { createStore } from '@rooted/store'
import { localStorage } from '@rooted/storage/web'

type Card = {
  front: string
  due: Date
}

// What storage holds: the date as an ISO string
type StoredCard = Omit<Card, 'due'> & {
  due: string
}

const KEY = 'cards'

function toStoredCard(card: Readonly<Card>): StoredCard {
  return {
    ...card,
    due: card.due.toISOString(),
  }
}

function fromStoredCard(card: StoredCard): Card {
  return {
    ...card,
    due: new Date(card.due),
  }
}

export const cards = createStore((localStorage.get<StoredCard[]>(KEY) ?? []).map(fromStoredCard))

cards.on('change', ({ detail }) => {
  localStorage.set(KEY, detail.state.map(toStoredCard))
})
```

Hand `detail.state` to `set` as it is and the type error tells you which property needs converting.

The recipe-book example does this for the per-recipe servings count. See [`recipe.mts`][recipe-mts] for the full pattern.

[recipe-mts]: ../../examples/recipe-book/src/recipes/recipe.mts

## Trade-offs

- Synchronous reads. `localStorage` blocks the main thread. Don't use it for hot paths.
- No encryption. Don't store secrets.
- No quota handling. If the user's storage is full, `setItem` throws. Wrap it in `try/catch` if you write user-generated content.
- Reads are protected against prototype-pollution by a JSON reviver, but that does not make stored data trustworthy. Validate it before using it.
