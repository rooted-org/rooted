# [`@rooted/markdown`](https://www.npmjs.com/package/@rooted/markdown)

Markdown content for the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework. A Vite plugin renders `.md` files to HTML at build time, and a component puts that HTML in the DOM. No markdown parser reaches the browser bundle.

It's a small package. If you need markdown parsed in the browser (content typed by a user, or fetched from an API at runtime), this isn't it: bring your own parser and hand the resulting HTML to the component.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add @rooted/markdown@beta
```

## Usage

Register the plugin:

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { rootedMarkdown } from '@rooted/markdown/vite'

export default rootedManifest({
  webManifest: {
    id: 'my-app',
    name: 'My App',
  },
  plugins: [
    rootedMarkdown(),
  ],
})
```

Add the ambient types to your env declarations so `.md` imports type-check:

```ts
// src/vite-env.d.ts
/// <reference types="@rooted/markdown/types" />
```

Then import a file and render it:

```ts
import { Markdown } from '@rooted/markdown'

import * as about from './about.md'

append(create(Markdown, {
  source: about,
  tag: 'article',
  classes: styles.prose,
}))
```

## What a `.md` import gives you

```md
---
title: About us
tags: [company, team]
---

# About us

We make **things**.
```

```ts
import { frontmatter, html } from './about.md'

frontmatter // { title: 'About us', tags: ['company', 'team'] }
html        // '<h1>About us</h1><p>We make <strong>things</strong>.'
```

- `frontmatter` is typed `Record<string, unknown>`, because the plugin can't know what you put there. Cast or validate it where you use it.
- Values come through as JSON, so a YAML date arrives as an ISO string, not a `Date`.
- The block has to be YAML (`---` or `---yaml`) or JSON (`---json`). A `---js` block would run as code during the build, so it fails the build instead.
- `./about.md?raw` and `./about.md?url` are left to Vite, so `?raw` still gives you the source.

## API

| Export | What it is |
|--------|------------|
| `Markdown` (from `@rooted/markdown`) | The component. Options: `source`, and `tag` and `classes` for the wrapper, a `div` by default. |
| `MarkdownSource`, `MarkdownModule`, `MarkdownOptions` | Types for what `source` takes and what a `.md` import is. |
| `rootedMarkdown(options?)` (from `@rooted/markdown/vite`) | The Vite plugin. `minify` is on for builds and off for the dev server by default. |
| `@rooted/markdown/types` | Ambient types for `.md` imports. |

`source` takes the module namespace, an `{ html }` object, or a plain string. A bare string is HTML, not markdown: `source: '# Hello'` renders a literal `# Hello`.

## One file per language

With [`@rooted/localization`](https://www.npmjs.com/package/@rooted/localization), write one file per locale and let `branch` pick. Only the current locale's file is fetched:

```ts
const source = await localization.branch({
  'en-GB': () => import('./about.en-GB.md'),
  'nl-NL': () => import('./about.nl-NL.md'),
})

append(create(Markdown, {
  source,
}))
```

## Things to know

- **No sanitising.** The component assigns the HTML as it is. That's fine for files in your repository, which go through review like the rest of your code. If markdown can come from users or a CMS, sanitise it before it reaches the component.
- **Links are plain `<a>` elements.** The router doesn't see clicks on them, so they load the whole page again, and an absolute `href` ignores the app's base path. Relative links stay inside the base. The guide shows how to catch the clicks and hand them to `navigate`.
- **No syntax highlighting.** Code blocks come out as `<pre><code class="language-ts">`, so a CSS-only highlighter works, but none ships with the package.
- **The renderer isn't configurable.** You can't add `marked` extensions or override how a token renders.

## Documentation

- [Markdown guide](https://rooted-org.github.io/rooted/guide/markdown) on the docs site
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/markdown)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
