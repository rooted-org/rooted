# Shelf

A small reading log: books on a board with three shelves (to read, reading, read), a page log per book, notes, ratings and tags. It started as a fresh-eyes run, someone building an app from the docs alone.

Live at [rooted-shelf.pages.dev](https://rooted-shelf.pages.dev/). Your books are kept in your own browser's `localStorage`, nothing is sent anywhere except the Open Library lookups below. "Reset demo data" in the footer puts the starter books back.

It covers:

- A `Map` store saved to `localStorage`, with `Set` and `Date` values that have to be revived on load.
- A dialog driven by history state (`navigate({ modal: 'add-book' })`), so Back closes it.
- `Date` and wildcard route tokens, and a child route with a `gate` (the log and notes tabs on a book).
- The Cloudflare Pages adapter: dynamic routes become `200` rules in `_redirects`, unknown paths get the real `404.html`.
- Talking to an outside API from the browser: covers and the title search come from [Open Library](https://openlibrary.org/developers/api), with a made-up cover as the fallback when there's no cover or no network.

## Running it

From the repository root, build the packages once with `pnpm build:dev`. Then, in this folder:

```sh
pnpm dev                        # dev server
pnpm build && pnpm preview      # production build
```

`vite preview` doesn't read `_redirects`, so a deep link to a book page 404s there. It works on Cloudflare.

## Deploying

Cloudflare Pages builds it from `main` through its Git integration, so there's no workflow or secret for it in this repo. The project settings, for reference:

| Setting | Value |
|---------|-------|
| Build command | `pnpm install && pnpm --filter "@rooted/example-shelf..." build` |
| Build output directory | `examples/shelf/dist` |
| Root directory | (empty, the repository root) |
| Environment variables | `NODE_VERSION=22`, `PNPM_VERSION` matching `packageManager` in the root `package.json` |
| Build watch paths | `examples/shelf/*`, `packages/*` |

Pull requests get a preview deployment too. [`preview-cloudflare-shelf.yml`](../../.github/workflows/preview-cloudflare-shelf.yml) waits for Cloudflare's check run and puts the preview URL on the PR as a `shelf-preview` deployment. Its `paths` have to match the build watch paths, or it waits for a build that never starts. When `packageManager` moves to a new pnpm version, update `PNPM_VERSION` in the Cloudflare project as well.

## Things to know

- Open Library asks clients not to crawl and allows about one request a second without identification. The title search waits for a pause in typing, and covers are loaded by cover id, because lookups by ISBN are capped at 100 per IP every 5 minutes.
- Every visitor's browser loads covers from the Internet Archive, which the footer says.
