# [`@rooted/prerender`](https://www.npmjs.com/package/@rooted/prerender)

Build-time pre-rendering for the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework. Not part of the public API.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

Boots the built app in [happy-dom](https://github.com/capricorn86/happy-dom) for each static route, in a worker thread of its own, and hands back the rendered document.
`@rooted/adapter` uses it to fill the static HTML files it writes. The DOM globals come from `@rooted/dom-globals` and only ever exist inside the worker.

Node only, and it needs Node 22.15 or later. App code shouldn't depend on this package directly. It's in your lockfile because `@rooted/adapter` depends on it, and through that every `@rooted-adapters/*` package.

If you want to change how your pages are pre-rendered, that goes through `rootedManifest({ prerender: { quietPeriod, timeout } })` in `@rooted/application`, not through this package. See [what runs during the pre-render](https://rooted-org.github.io/rooted/guide/adapters#what-runs-during-the-pre-render) in the adapters guide.

## Usage

```ts
import { renderer } from '@rooted/prerender'

await renderer({
  html: indexHtml,
  outputDirectory,
  base: config.base,
  logger: config.logger,
}, render => Promise.all(staticPaths.map(async staticPath => {
  const html = await render(staticPath)
  if (html) await writePage(staticPath, html)
})))
```

## API

| Export | What it does |
|--------|--------------|
| `renderer(options, use)` | Hands `use` a `render` function that pre-renders one path at a time, each in a freshly booted app. Returns what `use` returned, or `undefined` without calling it when the shell has no module script to boot. |
| `Render` | `(staticPath) => Promise<string \| undefined>`. Gives the whole document, doctype included, or `undefined` after a warning when the page couldn't be rendered. |
| `RendererOptions` | `html` (the shell, usually the built `index.html`), `outputDirectory`, `base`, `logger` and `settle`. `base` and `logger` line up with Vite's resolved config. |
| `SettleOptions` | `quietPeriod`: how long the document has to go without changing, 30ms by default. `timeout`: the most to wait per page, 2 seconds by default. |

## What a page sees

- Every page gets its own worker thread, so its own module graph. Nothing carries over from one route to the next: not stylesheets, component state or stores.
- The app boots inside the shell at the page's own URL, like a browser opening that page. Only the bundle runs, not the shell's other scripts.
- `render` is safe to call for many paths at once. It runs as many workers side by side as the machine has cores and queues the rest. A full boot per page is slower than rendering every page in one app would be, and that's the trade-off for pages not leaking into each other.
- Browser storage is empty, so a page built from `localStorage` is written as a first-time visitor would see it.
- `IntersectionObserver`, `ResizeObserver` and `matchMedia` are there but never report anything.

## How the app is loaded

The bundle isn't imported as a file. Module hooks serve the build output from `http://localhost/<base>/`, a made-up origin nothing listens on, so `import.meta.url` looks like it would in a browser. That matters for Vite's preload helper, which resolves a lazy chunk's dependencies against it: imported as a file, every pre-rendered page got a set of `file:///` links ([#409](https://github.com/rooted-org/rooted/issues/409)).
Before a page is written, URLs on that origin are made root-relative, so the page works on whatever host serves it. That covers `href`, `src`, `action`, `formaction`, `poster` and `data`, a `<meta>` tag's `content`, and every URL inside `srcset`, `imagesrcset` and inline `style`. Text the app writes, like `location.href` in a sentence, isn't touched.
The hooks use `module.registerHooks`, which is why this package needs Node 22.15.

There's no network while a page renders. A `fetch` for a file in the build output is answered from disk; any other request never answers, and the build warns about each page that was still waiting. A stylesheet or script the app adds counts as loaded, and its `load` event fires after `appendChild` returns, like in a browser.
happy-dom fires that event synchronously, so code that listens after appending (Vite's preload helper does) never hears it. The worker defers it, until happy-dom does that itself.

## Documentation

- [Adapters guide](https://rooted-org.github.io/rooted/guide/adapters) on the docs site
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/prerender)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
