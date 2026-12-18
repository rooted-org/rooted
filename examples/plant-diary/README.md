# Plant diary

A small example app in English and Dutch: a ring-bound notebook on a leaf wallpaper, with a tab per room, a tile per plant that says when it wants water, and a diary page for each plant. It started as a fresh-eyes run, someone building an app from the docs alone, and it covers the parts the [recipe-book](../recipe-book) doesn't:

- Localized routes with `@rooted/localization`: the locale in the URL, a Dutch overlay dictionary, `localized` for the menu and the room tabs, and prerendered pages with hreflang alternates for both languages.
- A room route with only constant tokens (`/nl-NL/plants/kitchen/`), so every locale and room gets its own prerendered page.
- Filters kept in the query string (`?care=late&sort=name`), read again on `popstate` because a query change doesn't run the route's `resolve`.
- A history-state dialog for adding a plant (`navigate({ modal: 'add-plant' })`), so Back closes it.
- A language landing page at `/` that sends returning visitors to the language they picked, remembered in a cookie.
- One markdown file per language for the about page, picked with `localization.branch` and rendered by `@rooted/markdown`.
- A store kept in `localStorage`, with dates in it that have to be revived on load.
- A route that mixes the locale with a typed token (`/nl-NL/plants/3/`), so it isn't prerendered but the server still only answers it for configured locales.
- `resizeObserver` from `@rooted/observers`, drawing as many rings down the notebook's binding as its height fits.
- The Express adapter with a middleware folder, which also runs under `vite dev` and `vite preview`.

The live demo runs on Vercel as a static site, built with `pnpm build:vercel` (the `vercel-static` adapter instead of Express) and uploaded by the `publish-vercel-plant-diary.yml` workflow. There's no server there, so the tip doesn't show. Every other build uses the Express adapter, and its `webManifest.url` is a placeholder so the canonical links and sitemap have something to point at.

## Running it

From the repository root, build the packages once with `pnpm build:dev`. Then, in this folder:

```sh
pnpm dev                       # dev server, the /api/tip middleware included
pnpm build && pnpm start       # production build, served by the generated Express server
PLANT_DIARY_URL=https://rooted-plant-diary.vercel.app/ pnpm build:vercel   # the static build for Vercel
```

## Things to know

- It uses system fonts only, so it makes no requests to a font service. The handwriting font falls back to whatever cursive font the system has.
- The plants, and everything written in their diaries, stay in the browser. "Reset demo data" in the footer puts the starter plants back.
- The language link in the menu goes to the other language's plant list, not to the same page in the other language. The menu only re-renders when the locale changes, so a link built from the current page would go stale.
- It's type checked on its own (`tsc -p examples/plant-diary/tsconfig.json`, part of `pnpm typecheck`), because `@rooted/markdown/types` and the recipe-book declare `*.md` modules differently.
