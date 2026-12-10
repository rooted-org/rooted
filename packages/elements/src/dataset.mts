/**
 * Shape of the `dataset` prop on `element(...)`: the element's `data-*` attributes, keyed the way `dataset` names them.
 * The DOM's `dataset` can't be replaced, so the keys are copied onto it one by one.
 * A camelCase key becomes a dashed attribute, so `paidBy` is written as `data-paid-by`.
 * Values are turned into strings, the same as `dataset` does. `null` and `undefined` leave the attribute off.
 *
 * @example
 * ```ts
 * element('li', {
 *   dataset: {
 *     id: expense.id,
 *     paidBy: expense.paidBy,
 *   },
 * })
 * // <li data-id="7" data-paid-by="Ann">
 * ```
 */
export type DataAttributes = Record<string, string | number | boolean | null | undefined>

export function buildDataset(dataset: DataAttributes | undefined, element: HTMLElement | SVGElement): void {
	if (!dataset) return
	for (const [key, value] of Object.entries(dataset)) {
		if (value === null || value === undefined) continue
		element.dataset[key] = String(value)
	}
}
