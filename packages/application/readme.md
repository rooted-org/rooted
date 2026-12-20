# [`@rooted/application`](https://www.npmjs.com/package/@rooted/application)

Build-time configuration for the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework. The `rootedManifest` Vite config wrapper, the PWA preset, and the import cycle detector.

It wires up the SEO plugins from [`@rooted/seo`](https://www.npmjs.com/package/@rooted/seo), so most apps configure SEO through here rather than importing it. Your `@rooted-adapters/*` adapter isn't picked up on its own: add it to `plugins`.

Route SEO is the exception. This package knows nothing about routing, so if you use the router you add `routeSeoPlugin()` from `@rooted/seo/router` to your own `plugins`.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add -D @rooted/application@beta vite typescript
```

## Usage

```ts
// vite.config.mts
import { rootedManifest } from '@rooted/application'
import { generateRouteManifest } from '@rooted/router/manifest'

import { seo } from './src/seo.mts'

export default rootedManifest({
  webManifest: {
    id: 'my-app',
    url: 'https://example.com/',
    name: 'My App',
  },
  seo,
  plugins: [
    generateRouteManifest({
      glob: './src/**/_routes.mts',
      routeManifestPath: './src/_routes.g.mts',
    }),
  ],
})
```

A production build also emits a service worker and a web manifest. A new version never takes over a page that's already running: it lands once the app is closed, or when someone asks for it. The [PWA guide](https://rooted-org.github.io/rooted/guide/pwa) covers how, the components in [`@rooted/pwa`](https://www.npmjs.com/package/@rooted/pwa) for showing there's an update, and `workerScripts` for adding your own worker code.

Point TypeScript at the preset that ships with it:

```json
// tsconfig.json
{
  "extends": "@rooted/application/tsconfig",
  "include": ["src"]
}
```

The preset is bundler module resolution, `noEmit`, strict mode and `allowImportingTsExtensions`. Vite doesn't type check, so run `tsc` yourself or in CI. `@rooted/application/tsconfig-plugin` is the same for code that runs in Node, like Vite plugins of your own.

## Options

| Option | What it does |
|--------|--------------|
| `webManifest` | The web app manifest. `id` and `name` are required, the build stops without a name. `url` is the deployment address: its path becomes Vite's `base`, and the SEO output is built from it. |
| `plugins`, `resolve` | Passed to Vite, after rooted's own plugins. |
| `seo` | `titleSuffix`, `defaultOgImage`, `robots` and `llmsTxt`. See [`@rooted/seo`](https://www.npmjs.com/package/@rooted/seo). |
| `icon`, `maskableIcon` | SVGs to generate the app icons from. Default to `public/icon.svg` and `public/maskable-icon.svg`. |
| `prerender` | `quietPeriod` and `timeout`: how long pre-rendering waits for a page to stop changing. 30ms and 2 seconds by default. |
| `runtimeCaching` | Workbox runtime caching rules, for anything outside the precache. |
| `precache` | `include` and `exclude` globs on top of rooted's own precache list. `exclude` wins. |
| `workerScripts` | Classic scripts to load at the top of the generated service worker, for your own worker code. |
| `codeSplitting` | Rolldown code-splitting groups, after rooted's `vendor/@rooted` group and before the `_shared/` folder groups. |
| `treeshaking` | Rolldown tree-shaking options, if rooted's defaults don't suit. |
| `detectors` | `importCycle: { when, mode }`, the check for top-level `await` deadlocks caused by code-splitting. Runs on development builds and warns by default. |

## Build flags

They go after `--`, so Vite doesn't read them as its own:

| Flag | What it does |
|------|--------------|
| `--minify` | Minifies the CSS. JavaScript is minified either way. Without it CSS stays readable, which is handy for reading the output and not what you want to ship. |
| `--no-pwa` | Skips generating the service worker, the slowest part of a build. |
| `--no-mangle` | Names output files by what they are instead of by hash. |
| `--report-bundle` | Writes a bundle report, see below. |

```sh
vite build -- --minify
```

## Bundle size

Every build prints the size of each file it writes, raw and gzipped, the way Vite always does.

For a treemap of what's actually in the bundle, add `bundleReport()` to your plugins and build with `--report-bundle`. It writes `dist/bundle.html` with [Sonda](https://sonda.dev), and the same data as `dist/bundle.json` if you want to script something with it. Nothing opens by itself: look at it with `vite preview`, and outside CI the build prints the URL to go to. Without the flag the plugin does nothing, so it's fine to leave it in. `vite dev` never makes a report, it doesn't bundle anything.

The treemap names files the way the build does. rooted's default production build names them by hash, so add `--no-mangle` if you want to see which chunk is which, e.g. `vendor/@rooted`.

Production builds don't write sourcemaps for your app (a build without `--minify` does write them for the service worker). The report needs them, so a `--report-bundle` build writes them for Sonda and deletes them again once `bundle.html` is done. Development-mode builds keep their maps either way.

```ts
// vite.config.mts
import { bundleReport, rootedManifest } from '@rooted/application'

export default rootedManifest({
  // ...
  plugins: [bundleReport()],
})
```

```sh
vite build -- --report-bundle
vite preview
```

`--report-bundle` doesn't skip the service worker. Add `--no-pwa` if you want the build to be quicker.

## Documentation

- [Getting started](https://rooted-org.github.io/rooted/guide/getting-started)
- [PWA guide](https://rooted-org.github.io/rooted/guide/pwa) and [SEO guide](https://rooted-org.github.io/rooted/guide/seo)
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/application)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
