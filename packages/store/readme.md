# [`@rooted/store`](https://www.npmjs.com/package/@rooted/store)

A small synchronous shared-state container. Not reactive: no signals, no proxies, no automatic re-renders. You read the value when you need it and subscribe to events when you want to react to a change. Usable on its own, or with the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add @rooted/store@beta
```

## Usage

```ts
import { createStore } from '@rooted/store'

const counter = createStore({ count: 0 })

counter.update(state => { state.count += 1 })

// inside a component, pass the component's signal so the listener dies with it
counter.on('change', signal, ({ detail }) => {
  console.log(detail.state.count)
})

// at module scope, leave the signal out and it's cleaned up on page unload
counter.on('change', ({ detail }) => {
  console.log(detail.state.count)
})
```

Use a store when two components need to agree on a piece of state and neither one owns the other. State that belongs to one component can just be a local variable.

## API

| Export | What it does |
|--------|--------------|
| `createStore(initial?)` | Makes a store. Without an argument the initial value is `undefined`. |
| `createStore.from(factory)` | Makes a store from what a function returns. An async factory gives you a promise for the store. |
| `store.value` | A deep-frozen snapshot of the current state, typed `ReadonlyState<T>`. |
| `store.update(setter)` | Runs `setter` with the live state. Mutate it, return a partial to merge, or return a new value. |
| `store.on('update' \| 'change', signal?, handler)` | Subscribes. `'update'` fires on every `update` call, `'change'` only when the state actually differs. |
| `Immutable.from(value)` | Wraps a large value that never changes, so the store shares it instead of copying it. |
| `deepClone(value)` | The structural clone the store uses, exported for when you need the same behaviour. |

Stores hold primitives, objects, arrays, `Date`, `Map`, `Set`, `RegExp`, typed arrays, `ArrayBuffer`, `DataView`, class instances and structures that point back at themselves. A bare function or promise is the one thing `createStore` won't take, because both mean something else. That's what `createStore.from` is for.

### Starting from a factory

```ts
export const themeStore = createStore.from<Theme>(() => {
  const stored = cookieStorage.get<string>('theme')
  if (stored === 'light' || stored === 'dark') return stored
  return 'system'
})
```

### Updating

```ts
// object state: mutate in place
counter.update(state => {
  state.count += 1
})

// or return a partial to merge
counter.update(() => ({ count: 0 }))

// primitives, arrays, Date, Map and Set are replaced by what you return
const favourites = createStore<number[]>([])
favourites.update(ids => [...ids, 42])
```

If a setter throws, the state is put back the way it was, no events fire, and the error is rethrown. That's a safety net, not validation: check input before you call `update`.

### Reading

```ts
const { count } = counter.value
```

The snapshot is built on the first read after an `update` and cached until the next one, so two reads in a row return the same object. Updates nobody reads cost no clone.

### A big value that doesn't change

```ts
import { createStore, Immutable } from '@rooted/store'

const quiz = createStore({
  title: 'Kana',
  file: Immutable.from(bytes),
})

new Blob([quiz.value.file.value]) // the same Uint8Array, no copy
```

## Trade-offs

- It's synchronous. There's no async middleware; put effects in the code that calls `update`.
- The first read after each update makes a deep-frozen clone, and each update on object state copies the state first so it can roll back. For very large state trees you can measure that.
- Class instances are cloned structurally. `instanceof` still works, but the constructor isn't re-run and private `#fields` don't come along.
- `Map` and `Set` snapshots throw on `.set`, `.add`, `.delete` and `.clear`, because `Object.freeze` can't reach their contents.
- Change detection hashes typed arrays and buffers byte by byte on every update. Wrap big ones in `Immutable.from`.
- There's no time-travel debugging or plugin ecosystem. If you need those, this isn't the tool.

## Documentation

- [State guide](https://rooted-org.github.io/rooted/guide/state) on the docs site, with the full list of trade-offs
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/store)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
