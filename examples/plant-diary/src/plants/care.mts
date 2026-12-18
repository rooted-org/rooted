import { addDays, daysBetween } from '../_shared/dates.mts'

import type { Plant } from './plant.mts'
import type { ReadonlyState } from '@rooted/store'

/** Late first, then today, then the next two days, then everything else. The order the filters and the sort use. */
export const careStatuses = ['late', 'today', 'soon', 'fine'] as const
export type CareStatus = typeof careStatuses[number]

/** How many days of "coming up" there are before a plant counts as fine. */
const soonDays = 2

export function lastWatered(plant: ReadonlyState<Plant>) {
	return plant.diary.find(entry => entry.kind === 'water')?.date
}

/** The day it wants water next. A plant that was never watered wants it today. */
export function nextWatering(plant: ReadonlyState<Plant>, now = new Date()) {
	const last = lastWatered(plant)
	if (!last) return now
	return addDays(last, plant.intervalDays)
}

/** Days until the next watering: 0 is today, negative is late. */
export function daysUntilWatering(plant: ReadonlyState<Plant>, now = new Date()) {
	return daysBetween(now, nextWatering(plant, now))
}

export function careStatus(plant: ReadonlyState<Plant>, now = new Date()): CareStatus {
	const days = daysUntilWatering(plant, now)
	if (days < 0) return 'late'
	if (days === 0) return 'today'
	if (days <= soonDays) return 'soon'
	return 'fine'
}
