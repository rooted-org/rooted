import { localStorage } from '@rooted/storage/web'
import { createStore } from '@rooted/store'

export type Plant = {
	id: number
	name: string
	intervalDays: number
	lastWatered?: Date
}

// localStorage holds JSON, so the date comes back as a string
type StoredPlant = Omit<Plant, 'lastWatered'> & { lastWatered?: string }

const storageKey = 'plants'

export const plants = createStore.from<Plant[]>(() => {
	const stored = localStorage.get<StoredPlant[]>(storageKey)
	if (!stored) return [
		{ id: 1, name: 'Monstera', intervalDays: 7 },
		{ id: 2, name: 'Cactus', intervalDays: 21 },
	]

	return stored.map(plant => ({
		...plant,
		lastWatered: plant.lastWatered === undefined ? undefined : new Date(plant.lastWatered),
	}))
})

plants.on('change', ({ detail }) => {
	localStorage.set(storageKey, detail.state.map(toStoredPlant))
})

function toStoredPlant(plant: Readonly<Plant>): StoredPlant {
	return {
		...plant,
		lastWatered: plant.lastWatered?.toISOString(),
	}
}

export function waterPlant(id: number) {
	plants.update(list => {
		const plant = list.find(candidate => candidate.id === id)
		if (plant) plant.lastWatered = new Date()
	})
}

export function addPlant(name: string, intervalDays: number) {
	// Returning a new array replaces the state, it doesn't merge into it
	plants.update(list => [
		...list,
		{ id: Math.max(0, ...list.map(plant => plant.id)) + 1, name, intervalDays },
	])
}
