# [`@rooted/dom-globals`](https://www.npmjs.com/package/@rooted/dom-globals)

Build-time plumbing for the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework. Not part of the public API.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

Puts a [happy-dom](https://github.com/capricorn86/happy-dom) window onto `globalThis` in plain Node, runs one function, and takes the window off again. `@rooted/router` uses it to evaluate route files while generating the route manifest, and `@rooted/prerender` uses it to boot the built app for pre-rendering.

Node only. App code shouldn't depend on this package directly. It's in your lockfile because `@rooted/router` and `@rooted/prerender` depend on it.

## Why it exists

Framework code touches the DOM at module scope: it registers custom elements, builds adopted stylesheets, and declares classes that extend `HTMLElement` or `ErrorEvent`. Plain Node has none of that, so importing a route file during the build would throw. This package hands Node a DOM for exactly as long as that import takes.

## Usage

```ts
import { withDomGlobals } from '@rooted/dom-globals'

const routeModule = await withDomGlobals(() => jiti.import(routeFile))
```

## API

| Export | What it does |
|--------|--------------|
| `withDomGlobals(evaluate, options?)` | Runs `evaluate` with a DOM on `globalThis`, then puts the environment back the way it was. Returns what `evaluate` returned. |
| `WithDomGlobalsOptions` | `window`: a window of your own to install instead of a fresh one. `fetch`: also install the window's `fetch`, `Request`, `Response`, `Headers`, `FormData`, `Blob` and `File`. |

Besides `window` and the DOM classes, every name the window has and Node doesn't is installed, so a bare `matchMedia`, `localStorage` or `innerWidth` works the way it does in a browser. Names Node already has, like `URL`, `fetch` and the timers, stay Node's unless you ask for `fetch: true`.

A window you pass in is yours: it isn't closed afterwards, so tear it down inside `evaluate`. Leave it out and you get a fresh happy-dom `Window` on `http://localhost/`, closed when `evaluate` is done.

## Things to know

- Globals are captured and restored as property descriptors, not values, so anything that existed before keeps its original shape.
- The previous environment is restored even when `evaluate` throws.
- Calls are serialized. Don't call `withDomGlobals` from inside `evaluate`: the inner call waits for the outer one, which waits for it, and the build hangs.
- Vite runs `buildStart` hooks in parallel, so another plugin's async `buildStart` can run while these globals exist and see a DOM it didn't expect.
- Don't install a DOM for a whole build instead. Libraries decide whether they're in Node by checking for `document`. Rollup's `import.meta.url` shim in CommonJS output is one of them, and with a DOM around it resolves to `http://localhost/` instead of a file URL.

## Documentation

- [rooted docs](https://rooted-org.github.io/rooted/)
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/dom-globals)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
