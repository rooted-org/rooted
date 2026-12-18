import { daysAgo } from '../_shared/dates.mts'

import type { Plant } from './plant.mts'

/**
 * What the diary starts with, so the demo has something on every tab.
 * The dates are relative to today, so there's always one plant late, one due today and one coming up.
 * The names are the ones you'd see on the label in a Dutch or an English garden centre, so they work in both languages.
 */
export function starterPlants(): Plant[] {
	return [
		{
			id: 1,
			name: 'Monstera',
			latinName: 'Monstera deliciosa',
			room: 'living-room',
			light: 'medium',
			shape: 'monstera',
			colour: 'terracotta',
			intervalDays: 7,
			diary: [
				{
					date: daysAgo(10),
					kind: 'water',
				},
				{
					date: daysAgo(17),
					kind: 'water',
				},
				{
					date: daysAgo(30),
					kind: 'repot',
				},
			],
		},
		{
			id: 2,
			name: 'Sansevieria',
			latinName: 'Dracaena trifasciata',
			room: 'bedroom',
			light: 'low',
			shape: 'blades',
			colour: 'mustard',
			intervalDays: 14,
			diary: [
				{
					date: daysAgo(14),
					kind: 'water',
				},
			],
		},
		{
			id: 3,
			name: 'Calathea',
			latinName: 'Goeppertia orbifolia',
			room: 'bathroom',
			light: 'medium',
			shape: 'round',
			colour: 'rose',
			intervalDays: 4,
			diary: [
				{
					date: daysAgo(3),
					kind: 'water',
				},
				{
					date: daysAgo(7),
					kind: 'water',
				},
				{
					date: daysAgo(7),
					kind: 'feed',
				},
			],
		},
		{
			id: 4,
			name: 'Pothos',
			latinName: 'Epipremnum aureum',
			room: 'kitchen',
			light: 'bright',
			shape: 'sprig',
			colour: 'teal',
			intervalDays: 7,
			diary: [
				{
					date: daysAgo(2),
					kind: 'water',
				},
			],
		},
		{
			id: 5,
			name: 'Asplenium',
			latinName: 'Asplenium nidus',
			room: 'bathroom',
			light: 'low',
			shape: 'fern',
			colour: 'plum',
			intervalDays: 5,
			diary: [
				{
					date: daysAgo(4),
					kind: 'water',
				},
			],
		},
		{
			id: 6,
			name: 'Senecio',
			latinName: 'Curio rowleyanus',
			room: 'hallway',
			light: 'bright',
			shape: 'pearls',
			colour: 'cobalt',
			intervalDays: 14,
			diary: [
				{
					date: daysAgo(5),
					kind: 'water',
				},
			],
		},
	]
}
