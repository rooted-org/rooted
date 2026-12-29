---
# Wide layout and no outline, so the cards get room for a grid (see theme/demos.css)
aside: false
pageClass: demos-page
# Not in the sidebar, so VitePress would otherwise pick a random neighbour
prev: false
next: false
---

# Demos

Four apps built with rooted that you can open and click around in. Three live in the monorepo under [`examples/`](../examples/readme.md) and are built and tested with every change. The fourth lives in its own repository and installs rooted from npm.

Each one is hosted with a different adapter, so they double as a check that those adapters work on a real host. None of them has a backend: whatever you add stays in your own browser.

<div class="demos">

<div class="demo">

[![The recipe book's home page: a photo banner with a search box, and recipe cards below it](/screenshots/recipe-book.webp)](https://lively-sky-0adfd8510.7.azurestaticapps.net/)

## Recipe book

The main example app. Browse recipes by category, open one, or search by keyword. It's the reference for the [application model](./guide/application-model.md), and it exercises nearly every feature the framework ships: typed and wildcard routes, lazy route components, view transitions, per-route SEO, sitemap and llms.txt. It's also the bigger one, so start with a smaller one if you just want to see what a rooted app looks like.

Hosted on Azure Static Web Apps.

[Open the demo](https://lively-sky-0adfd8510.7.azurestaticapps.net/) · [Source](../examples/recipe-book)

</div>

<div class="demo">

[![The plant diary: a ring-bound notebook on a leaf wallpaper, with a coloured tile per plant that says when it wants water](/screenshots/plant-diary.webp)](https://rooted-plant-diary.vercel.app/)

## Plant diary

A notebook for house plants, in English and Dutch. Each plant gets a tile that says when it wants water and a diary page of its own. It shows localized routes with prerendered pages per language, filters kept in the query string, a dialog you close with Back, and per-locale markdown.

Hosted on Vercel.

[Open the demo](https://rooted-plant-diary.vercel.app/) · [Source](../examples/plant-diary)

</div>

<div class="demo">

[![Shelf: a reading log with a sidebar and three columns of books, to read, reading and read](/screenshots/shelf.webp)](https://rooted-shelf.pages.dev/)

## Shelf

A reading log on a drag and drop board, with a page log, notes, ratings and tags per book. It shows a `Map` store saved to `localStorage`, `Date` and wildcard route tokens, a child route with a gate, and calls to an outside API (covers and title search come from Open Library).

Hosted on Cloudflare Pages.

[Open the demo](https://rooted-shelf.pages.dev/) · [Source](../examples/shelf)

</div>

<div class="demo">

[![Five dice: a printed-looking dice game score card with rows for aces to sixes and the combinations](/screenshots/five-dice.webp)](https://marvin-brouwer.github.io/five-dice/)

## Five dice

A score card for a dice game, to keep next to the table while you play. It lives in [its own repository](https://github.com/Marvin-Brouwer/five-dice) and installs rooted from npm like any other project would, so it's the closest thing here to what your own app will look like. Because it isn't built with the monorepo, it can lag behind the latest beta.

Hosted on GitHub Pages.

[Open the demo](https://marvin-brouwer.github.io/five-dice/) · [Source](https://github.com/Marvin-Brouwer/five-dice)

</div>

</div>
