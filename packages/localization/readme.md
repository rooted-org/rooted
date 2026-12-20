# [`@rooted/localization`](https://www.npmjs.com/package/@rooted/localization)

URL-based localization for the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework. The locale lives in the URL, translations live in overlay dictionaries, and the default language lives inline in your code.

The locale segment is the only part of the path that changes per language, so `/en-GB/about/` and `/nl-NL/about/` share a slug. That's the right shape for most multilingual apps. If you're competing for organic search per market you probably want translated slugs too, which the guide covers under [translated URLs and international SEO](https://rooted-org.github.io/rooted/guide/localization#translated-urls-and-international-seo).

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add @rooted/localization@beta
```

It builds on [`@rooted/router`](https://www.npmjs.com/package/@rooted/router) and [`@rooted/components`](https://www.npmjs.com/package/@rooted/components).

## Usage

Configure it once, in your `_shared` folder:

```ts
// src/_shared/i18n/localization.mts
import { configureLocalization } from '@rooted/localization'

export const localization = configureLocalization({
  default: 'en-GB',
  dictionaries: {
    'nl-NL': () => import('./dictionaries/nl-NL.mts'),
  },
})
```

Each other locale gets a dictionary file. The default language needs none, its text is the key:

```ts
// src/_shared/i18n/dictionaries/nl-NL.mts
import { dictionary, translation } from '@rooted/localization'

export default dictionary(
  translation('hello {lastName}, {firstName}', 'hallo {firstName} {lastName}'),
)
```

Put the locale in your routes, and load the dictionary before the first paint:

```ts
import { route } from '@rooted/router/routes'

import { localization } from '../_shared/i18n/localization.mts'

export const AboutRoute = route`/${localization.parameter}/about/`({
  async resolve({ create, tokens }) {
    await localization.load()
    const { About } = await import('./about.mts')
    return create(About, {
      locale: tokens.locale,
    })
  },
})
```

And translate text where you write it:

```ts
localization.text`hello ${lastName}, ${firstName}`
// en-GB: 'hello Jansen, Sanne'
// nl-NL: 'hallo Sanne Jansen'
```

Only configured locales match, so `/de-DE/about/` is a plain 404. Every locale gets its own pre-rendered page and sitemap entry. Each dictionary is its own chunk, so a visitor only downloads the language they're reading.

## API

### `@rooted/localization`

| Export | What it does |
|--------|--------------|
| `configureLocalization({ default, dictionaries })` | Makes the localization instance. The locale set is the default plus the dictionary keys. |
| `dictionary(...translations)`, `translation(key, value)` | Build a dictionary file. Placeholders are named, so a translation can reorder them. |
| `localization.parameter` | The route token for the locale segment. Gives your resolver a typed `tokens.locale`. |
| `localization.text` | Tagged template that translates. Missing entries fall back to the default text, marked `[i18n missing nl-NL]` in development. |
| `localization.load()` | Loads the current locale's dictionary. Resolves to `[locale, changed]`. |
| `localization.currentLocale` | The locale in the URL, or the default when it's missing or unknown. |
| `localization.route` | What the URL actually carried: `rawValue`, `valid` and `invalid`. |
| `localization.localized(render)` | A component that renders again when the locale changes, for parts that outlive a route like an app shell or a menu. |
| `localization.branch({ ... })` | Picks one loader per locale and runs only that one, for whole pages of prose, images or data. A missing locale is a compile error. |
| `localization.observeDocument()` | Keeps `lang`, the hreflang alternates and `og:locale` current across navigations. |
| `typeof localization.Locale` | The locale union, for typing props and arguments. |

### `@rooted/localization/vite`

| Export | What it does |
|--------|--------------|
| `localizationDictionaryCheck({ strict? })` | Checks every dictionary against every `text` call site, on `vite dev` start, after each save and at the end of `vite build`. Warns about missing and unused entries, `strict` fails the build on missing ones. |
| `localizationSeo()` | Writes `lang`, hreflang alternates and `og:locale` into pre-rendered pages, and the alternates into `sitemap.xml`. |

```ts
// vite.config.mts
import { localizationDictionaryCheck, localizationSeo } from '@rooted/localization/vite'

plugins: [
  generateRouteManifest({
    glob: './src/**/_routes.mts',
    routeManifestPath: './src/_routes.g.mts',
  }),
  localizationSeo(),
  localizationDictionaryCheck(),
  myAdapter(),
]
```

## Limitations

- Slugs aren't translated. Path segments other than the locale are shared across locales.
- Routes that mix the locale with a typed token or a wildcard work at runtime, but aren't pre-rendered or listed in the sitemap.
- `llms.txt` lists every locale variant, so the same page appears once per language.
- `localized` renders its whole subtree again on a locale change. Keep the callback cheap, or wrap a smaller part of the tree.
- The dictionary check only follows `text` through imports, re-exports and destructuring. Passing `text` around as a value hides those call sites from it.

## Documentation

- [Localization guide](https://rooted-org.github.io/rooted/guide/localization) on the docs site
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/localization)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
