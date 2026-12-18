import { localization } from '../_shared/i18n/localization.mts'

import type { CareStatus } from './care.mts'
import type { DiaryEntry, Light, Room, Shape } from './plant.mts'
import type { ReadonlyState } from '@rooted/store'

// Each label is its own `localization.text` call, so the dictionary check can see every string that needs a translation.

export function roomLabel(room: Room) {
	switch (room) {
		case 'living-room': return localization.text`Living room`
		case 'bedroom': return localization.text`Bedroom`
		case 'bathroom': return localization.text`Bathroom`
		case 'kitchen': return localization.text`Kitchen`
		case 'hallway': return localization.text`Hallway`
	}
}

export function lightLabel(light: Light) {
	switch (light) {
		case 'bright': return localization.text`Bright`
		case 'medium': return localization.text`Half shade`
		case 'low': return localization.text`Shade`
	}
}

export function careLabel(status: CareStatus) {
	switch (status) {
		case 'late': return localization.text`Needs you`
		case 'today': return localization.text`Today`
		case 'soon': return localization.text`Coming up`
		case 'fine': return localization.text`Doing fine`
	}
}

export function shapeLabel(shape: Shape) {
	switch (shape) {
		case 'monstera': return localization.text`Big split leaves`
		case 'blades': return localization.text`Upright blades`
		case 'round': return localization.text`Round leaves`
		case 'sprig': return localization.text`Trailing`
		case 'fern': return localization.text`Fern`
		case 'pearls': return localization.text`Strings of pearls`
	}
}

/** What a diary line says. A note is its own text. */
export function entryLabel(entry: ReadonlyState<DiaryEntry>) {
	switch (entry.kind) {
		case 'water': return localization.text`Watered`
		case 'feed': return localization.text`Fed`
		case 'repot': return localization.text`Repotted`
		case 'note': return entry.text ?? ''
	}
}

/** "Water, 3 days late", "Water today", "Water tomorrow", "Water in 5 days". */
export function wateringLabel(days: number) {
	const late = -days
	if (late > 1) return localization.text`Water, ${late} days late`
	if (days === -1) return localization.text`Water, a day late`
	if (days === 0) return localization.text`Water today`
	if (days === 1) return localization.text`Water tomorrow`
	return localization.text`Water in ${days} days`
}
