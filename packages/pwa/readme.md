# [`@rooted/pwa`](https://www.npmjs.com/package/@rooted/pwa)

Service worker registration for the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework, plus two components for putting a new version in front of the user.

[`@rooted/application`](https://www.npmjs.com/package/@rooted/application) generates the service worker and the registration for you, so you only install this package directly when you want the components or the functions behind them.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add @rooted/pwa@beta
```

## Usage

```ts
import { component } from '@rooted/components'
import { ApplyUpdateButton, UpdateNotification } from '@rooted/pwa/components'

import styles from './update-banner.css'

export const UpdateBanner = component({
  name: 'update-banner',
  styles,
  onMount({ append, create, element }) {
    append(
      create(UpdateNotification, {
        children: element('div', {
          classes: styles.banner,
          role: 'status',
          children: [
            element('span', {
              textContent: 'A new version is ready.',
            }),
            create(ApplyUpdateButton, {
              label: 'Reload',
              classes: styles.reload,
            }),
          ],
        }),
      }),
    )
  },
})
```

`UpdateNotification` renders nothing until a new version is waiting, so you can leave it mounted in a layout. It adds no element of its own. `ApplyUpdateButton` is a `<button>` that's disabled until there's something to apply. It ships without styles, so pass `classes`.

## How an update reaches the page

rooted never swaps the bundle underneath a page that's already running. The router resolves route chunks with `await import()` against the precache the page started on, so a swap in the middle of a session would break the next navigation. A new version lands in one of two ways:

- **When the app is closed.** Once no tab uses the old version, the browser switches by itself and the next launch is on the new one.
- **When someone asks for it.** `ApplyUpdateButton`, or `applyUpdate()`, hands over to the new version and reloads onto it.

Reloading a tab isn't closing it. The tab is still open while it reloads, so the page comes back on the old build. Someone who keeps the app in a pinned tab stays on the old version until they close it or press the button, which is why the components are worth having.

Taking an update in one tab moves every open tab of the app at once, and those other tabs reload too. Anything they held in memory is lost.

## API

### `@rooted/pwa`

| Export | What it does |
|--------|--------------|
| `onUpdateReady(signal?, handler)` | Calls `handler` once a new version is waiting, straight away if one already is. Fires at most once. |
| `applyUpdate()` | Hands over to the waiting version and reloads. Resolves to `false` when nothing was waiting. |
| `registerWorker(options?)` | Registers the worker and checks for a new one on an interval, when the tab becomes visible and when the network comes back. `rootedManifest` emits a script that calls this, so you normally don't. |
| `RegisterWorkerOptions` | `workerUrl` (defaults to `worker.js` next to the calling script), `checkInterval` (an hour by default, `false` to stop polling) and `signal`. |

### `@rooted/pwa/components`

| Export | Options |
|--------|---------|
| `UpdateNotification` | `children`: what to show once an update is waiting. |
| `ApplyUpdateButton` | `label`, and optionally `classes` and `aria`. |

### Doing it yourself

```ts
import { applyUpdate, onUpdateReady } from '@rooted/pwa'

onUpdateReady(signal, () => {
  banner.hidden = false
})

reloadButton.addEventListener('click', () => void applyUpdate())
```

`applyUpdate` only reloads once the new version is actually in control. If the handover doesn't take, the promise never settles and the page stays as it is. The update then lands when the app is closed.

## Things to know

- The worker is called `worker.js`. vite-plugin-pwa defaults to `sw.js`, so if you move an existing PWA onto rooted, ship a `public/sw.js` tombstone that unregisters the old worker. The guide has one.
- Only production builds get a service worker. `vite build -- --no-pwa` skips it, which makes the build quicker.
- Caching rules, precache globs and your own worker code are configured on `rootedManifest` in `@rooted/application`, not here.

## Documentation

- [PWA guide](https://rooted-org.github.io/rooted/guide/pwa) on the docs site
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/pwa)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
