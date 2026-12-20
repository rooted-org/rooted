# [`@rooted/elements`](https://www.npmjs.com/package/@rooted/elements)

Typed HTML and SVG element factory. Usable on its own, or as the DOM helper layer for the [`@rooted/*`](https://github.com/rooted-org/rooted#rooted) framework.

> [!IMPORTANT]
> This package is in beta. Breaking changes can still happen between beta releases, so pin the exact version and read the release notes before you update.

## Install

```sh
pnpm add @rooted/elements@beta
```

## Usage

The package ships a factory builder rather than a ready-made `element`. You hand it the function that creates nodes and an `AbortSignal`, and you get the typed `element(...)` back. Inside a rooted component that's already done for you, `element` is on the mount context.

```ts
import { createElementFactory, type ElementCreator } from '@rooted/elements'

const controller = new AbortController()
const createElement: ElementCreator = (tag, ns) => ns
  ? document.createElementNS(ns, tag)
  : document.createElement(tag)

const element = createElementFactory(createElement, controller.signal)

const card = element('div', {
  classes: 'card',
  children: [
    element('h2', {
      textContent: 'Title',
    }),
    element('p', {
      textContent: 'Body',
    }),
  ],
})
```

The `ns` branch is what makes `element('svg', ...)` and the `svg:*` tags work, so don't drop it. Aborting the controller removes every listener registered through the `on` prop, which is how components clean up on unmount.

## What a props object takes

The props object is typed against the DOM interface for the tag, so `tabIndex`, `htmlFor` and the rest autocomplete, and a key the element doesn't have is a type error. Only writable properties are props. On top of those:

| Prop | What it does |
|------|--------------|
| `children` | Nodes or strings to append. `undefined` and `null` entries are skipped, `false` is a type error. |
| `classes` | A class name, a list of them, or a CSS module value. Falsy entries are dropped. |
| `aria` | ARIA attributes without the `aria` prefix. The ones that point at other elements take an id or the element itself. |
| `dataSet` | `data-*` attributes, keyed the way the DOM's `dataset` names them. |
| `on` | Event handlers, typed against the element's own event map. Removed when the factory's signal aborts. |

```ts
element('button', {
  classes: [
    styles.button,
    cssClass(isActive, styles.active),
  ],
  aria: {
    label: 'Close',
    controls: dialog, // or 'dialog-id'
  },
  dataSet: {
    paidBy: expense.paidBy, // data-paid-by
  },
  on: {
    click(event) {
      // event.currentTarget is HTMLButtonElement
      close(event.currentTarget)
    },
  },
})
```

An `aria` reference to an element that has an `id` is written as that id, so it ends up in the markup. One without an id goes through the browser's element reference instead, which works once the app runs but isn't in a pre-rendered page.

In forms and media, `value` (on `input` and `textarea`), `checked`, `selected` (on `option`) and `muted` mean what the HTML attribute means: the starting state, which `form.reset()` goes back to and which ends up in pre-rendered HTML. To change the current state later, set it on the element, like `input.checked = true`.

### SVG

```ts
const icon = element('svg', {
  viewBox: '0 0 24 24',
  aria: {
    hidden: 'true',
  },
  children: element('svg:use', {
    href: spriteUrl,
  }),
})
```

The root is `'svg'` and everything inside it is `'svg:<name>'`, so SVG tags don't collide with HTML tags of the same name. They're created in the SVG namespace, which is why the creator needs its `ns` branch. On SVG, a key that isn't a writable DOM property is set with `setAttribute`, so `d` on a path works.

## API

| Export | What it is |
|--------|------------|
| `createElementFactory(createElement, signal)` | Builds the typed `element(tag, props)` function. |
| `ElementCreator` | The `(tag, ns?) => Element` function you hand it. |
| `ElementFactory`, `ElementCreatorFunction` | The type of the `element` function you get back. |
| `cssClass(className)`, `cssClass(condition, className)` | A class name, or only when `condition` is exactly `true`. |
| `cssClasses(...)` | Joins class names into one, from a list, a condition plus a list, or a `{ name: condition }` record. `undefined` when nothing is left. |
| `HtmlElementProperties<Tag>`, `SvgElementProperties<Tag>` | The props type for one tag, for when you wrap `element` in a helper of your own. |
| `ElementChild`, `ElementChildren`, `Aria`, `DataAttributes`, `CssClass`, `CssClasses` | The types of the props above. |
| `@rooted/elements/events` | Re-exports [`@rooted/events`](https://www.npmjs.com/package/@rooted/events). |

One thing to watch with `cssClasses`: a leading `undefined` or `null` is read as the condition, so `cssClasses(undefined, styles.active)` is `undefined` and not the class. A class name that might be `undefined` belongs after the condition, or in `cssClass`.

## Documentation

- [Building elements](https://rooted-org.github.io/rooted/guide/components#building-elements) in the components guide
- [Source and issues](https://github.com/rooted-org/rooted/tree/main/packages/elements)

## License

[MIT](https://github.com/rooted-org/rooted/blob/main/LICENSE)
