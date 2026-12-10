/**
 * Shape of the `dataSet` prop on `element(...)`: the element's `data-*` attributes, keyed the way the DOM's `dataset` names them.
 * That `dataset` can't be replaced, so the keys are copied onto it one by one.
 * A camelCase key becomes a dashed attribute, so `paidBy` is written as `data-paid-by`.
 * Values are turned into strings, the same as `dataset` does. `null` and `undefined` leave the attribute off.
 *
 * @example
 * ```ts
 * element('li', {
 *   dataSet: {
 *     id: expense.id,
 *     paidBy: expense.paidBy,
 *   },
 * })
 * // <li data-id="7" data-paid-by="Ann">
 * ```
 */
export type DataAttributes = Record<string, string | number | boolean | null | undefined>

export function buildDataSet(dataSet: DataAttributes | undefined, element: HTMLElement | SVGElement): void {
	if (!dataSet) return
	for (const [key, value] of Object.entries(dataSet)) {
		if (value === null || value === undefined) continue
		element.dataset[key] = String(value)
	}
}
