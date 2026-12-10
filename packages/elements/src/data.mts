/**
 * Shape of the `data` prop on `element(...)`: the element's `data-*` attributes, keyed the way `dataset` names them.
 * A camelCase key becomes a dashed attribute, so `paidBy` is written as `data-paid-by`.
 * Values are turned into strings, the same as `dataset` does. `null` and `undefined` leave the attribute off.
 *
 * @example
 * ```ts
 * element('li', {
 *   data: {
 *     id: expense.id,
 *     paidBy: expense.paidBy,
 *   },
 * })
 * // <li data-id="7" data-paid-by="Ann">
 * ```
 */
export type DataAttributes = Record<string, string | number | boolean | null | undefined>

export function buildDataAttributes(data: DataAttributes | undefined, element: HTMLElement | SVGElement): void {
	if (!data) return
	for (const [key, value] of Object.entries(data)) {
		if (value === null || value === undefined) continue
		element.dataset[key] = String(value)
	}
}
