import { localStorage } from '@rooted/storage/web'
import { createStore } from '@rooted/store'

import { colours, type DiaryEntry, type Plant, type Room } from './plant.mts'
import { starterPlants } from './starter-plants.mts'

import type { ReadonlyState } from '@rooted/store'

// localStorage holds JSON, so the dates come back as strings
type StoredEntry = Omit<DiaryEntry, 'date'> & { date: string }
type StoredPlant = Omit<Plant, 'diary'> & { diary: StoredEntry[] }

// Prefixed, because every demo on the same host shares one localStorage
const storageKey = 'plant-diary:plants'

export const plants = createStore.from<Plant[]>(() => {
	const stored = localStorage.get<StoredPlant[]>(storageKey)
	if (!stored) return starterPlants()

	return stored.map(fromStoredPlant)
})

plants.on('change', ({ detail }) => {
	localStorage.set(storageKey, detail.state.map(toStoredPlant))
})

function fromStoredPlant(plant: StoredPlant): Plant {
	return {
		...plant,
		diary: plant.diary.map(entry => ({
			...entry,
			date: new Date(entry.date),
		})),
	}
}

function toStoredPlant(plant: ReadonlyState<Plant>): StoredPlant {
	return {
		...plant,
		diary: plant.diary.map(entry => ({
			...entry,
			date: entry.date.toISOString(),
		})),
	}
}

/** The plants in one room, or all of them without a room. */
export function plantsIn(room: Room | undefined) {
	return plants.value.filter(plant => !room || plant.room === room)
}

export function findPlant(id: number) {
	return plants.value.find(plant => plant.id === id)
}

/** Adds an entry at the top of a plant's diary. Watering is `{ kind: 'water' }`. */
export function writeEntry(id: number, entry: Omit<DiaryEntry, 'date'>) {
	plants.update(list => {
		const plant = list.find(candidate => candidate.id === id)
		plant?.diary.unshift({
			...entry,
			date: new Date(),
		})
	})
}

export type NewPlant = Omit<Plant, 'id' | 'colour' | 'diary'>

/** Colours go round in order, so plants next to each other don't look alike. Returns the new plant's id. */
export function addPlant(plant: NewPlant) {
	const id = Math.max(0, ...plants.value.map(existing => existing.id)) + 1
	// Returning a new array replaces the state, it doesn't merge into it
	plants.update(list => [
		...list,
		{
			...plant,
			id,
			colour: colourFor(id),
			diary: [],
		},
	])
	return id
}

export function resetPlants() {
	plants.update(() => starterPlants())
}

function colourFor(id: number) {
	return colours[(id - 1) % colours.length]
}
