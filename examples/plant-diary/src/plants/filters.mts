import { href, navigate } from '@rooted/router'

import { careStatus, careStatuses, daysUntilWatering, type CareStatus } from './care.mts'
import { lights, type Light, type Plant } from './plant.mts'

import type { ReadonlyState } from '@rooted/store'

export const sortOrders = ['thirsty', 'name'] as const
export type SortOrder = typeof sortOrders[number]

export type Filters = {
	care?: CareStatus
	light?: Light
	sort: SortOrder
}

/** A query value is only used when it's one we know, so a hand-edited `?care=soggy` shows everything. */
function oneOf<T extends string>(allowed: readonly T[], value: string | null) {
	return allowed.find(candidate => candidate === value)
}

/**
 * The filters live in the query string (`?care=late&light=bright&sort=name`), so a filtered list can be bookmarked,
 * and Back undoes a filter. Changing one doesn't run the route's `resolve` again: listen for `popstate` and read them here.
 */
export function readFilters(): Filters {
	const query = href.current().query
	return {
		care: oneOf(careStatuses, query.get('care')),
		light: oneOf(lights, query.get('light')),
		sort: oneOf(sortOrders, query.get('sort')) ?? 'thirsty',
	}
}

/** Sets one filter on the current page, or clears it with `undefined`. */
export function setFilter(key: keyof Filters, value: string | undefined) {
	const target = href.current()
	if (value === undefined) target.query.delete(key)
	else target.query.set(key, value)
	navigate(target)
}

function byName(a: ReadonlyState<Plant>, b: ReadonlyState<Plant>) {
	return a.name.localeCompare(b.name)
}

/** Latest first, then the ones due soonest. Plants due on the same day go A to Z. */
function byThirst(a: ReadonlyState<Plant>, b: ReadonlyState<Plant>) {
	return daysUntilWatering(a) - daysUntilWatering(b) || byName(a, b)
}

function matches(plant: ReadonlyState<Plant>, filters: Filters) {
	if (filters.care && careStatus(plant) !== filters.care) return false
	if (filters.light && plant.light !== filters.light) return false
	return true
}

export function applyFilters(list: readonly ReadonlyState<Plant>[], filters: Filters) {
	return list
		.filter(plant => matches(plant, filters))
		.toSorted(filters.sort === 'name' ? byName : byThirst)
}
