# Plant diary

A small example app in English and Dutch: a list of plants, when you last watered them, and an about page. It started as a fresh-eyes run, someone building an app from the docs alone, and it covers the parts the [recipe-book](../recipe-book) doesn't:

- Localized routes with `@rooted/localization`: the locale in the URL, a Dutch overlay dictionary, `localized` for the menu, and prerendered pages with hreflang alternates for both languages.
- A language landing page at `/` that sends returning visitors to the language they picked, remembered in a cookie.
- One markdown file per language for the about page, picked with `localization.branch` and rendered by `@rooted/markdown`.
- A store kept in `localStorage`, with a `Date` in it that has to be revived on load.
- A route that mixes the locale with a typed token (`/nl-NL/plants/3/`), so it isn't prerendered but the server still only answers it for configured locales.
- `resizeObserver` from `@rooted/observers`.
- The Express adapter with a middleware folder, which also runs under `vite dev` and `vite preview`.

It's not deployed anywhere. `webManifest.url` is a placeholder so the canonical links and sitemap have something to point at.

## Running it

From the repository root, build the packages once with `pnpm build:dev`. Then, in this folder:

```sh
pnpm dev                       # dev server, the /api/tip middleware included
pnpm build && pnpm start       # production build, served by the generated Express server
```

## Things to know

- `localizationSeo()` has to come before `routeSeoPlugin()` in `vite.config.mts`, or the prerendered Dutch titles come out in English. See [#528](https://github.com/rooted-org/rooted/issues/528).
- The language link in the menu goes to the other language's plant list, not to the same page in the other language. The menu only re-renders when the locale changes, so a link built from the current page would go stale.
- It's type checked on its own (`tsc -p examples/plant-diary/tsconfig.json`, part of `pnpm typecheck`), because `@rooted/markdown/types` and the recipe-book declare `*.md` modules differently.
