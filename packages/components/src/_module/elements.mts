/**
 * HTML element helpers. Re-exports `@rooted/elements` and adds `createComponent` (the underlying factory used by the mount context's `create`).
 * Use this when you want to build elements outside of a rooted component.
 *
 * `RootedElement` is only here as a type, so you can name what `createComponent` hands back. It's the base the runtime builds components on,
 * not something to extend: write a `component()` instead.
 *
 *
 * - [Building elements](https://github.com/rooted-org/rooted/blob/main/docs/guide/components.md#building-elements)
 *
 * @module
 */

export * from '@rooted/elements'
export { create as createComponent } from '../component-factory.mts'
export type { RootedElement } from '../rooted-element.mts'
