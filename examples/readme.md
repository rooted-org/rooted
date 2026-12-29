# Examples

Real apps built with rooted, kept in the monorepo.

- [`recipe-book/`](./recipe-book) is the canonical example app. It is the user-facing reference for the vertical-slice layout described in [`docs/guide/application-model.md`](../docs/guide/application-model.md), and it is also the regression surface where every shipped framework feature is exercised end-to-end. When something breaks here, releases halt.
- [`plant-diary/`](./plant-diary) is a smaller app in English and Dutch. It covers what the recipe-book doesn't: localized routes, per-locale markdown, storage and the Express adapter with middleware.
- [`shelf/`](./shelf) is a reading log on a drag and drop board. It came out of a fresh-eyes run and covers a `Map` store saved to `localStorage`, a dialog driven by history state, `Date` and wildcard routes, a child route with a gate, the Cloudflare Pages adapter, and an outside API (Open Library). It's live at [rooted-shelf.pages.dev](https://rooted-shelf.pages.dev/).

One real app lives outside the monorepo:

- [`five-dice.md`](./five-dice.md) points to [five dice](https://github.com/Marvin-Brouwer/five-dice), a dice game score sheet that installs rooted from npm like any other project would.

All four are live. The [demos page](../docs/demos.md) has a screenshot and a link for each.

If you're new to rooted, read [`docs/guide/getting-started.md`](../docs/guide/getting-started.md) first, then open the recipe-book to see the same ideas at scale.
