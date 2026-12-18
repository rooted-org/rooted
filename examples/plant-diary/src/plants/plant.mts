export const rooms = ['living-room', 'bedroom', 'bathroom', 'kitchen', 'hallway'] as const
export type Room = typeof rooms[number]

export const lights = ['bright', 'medium', 'low'] as const
export type Light = typeof lights[number]

/** Which drawing a plant gets on its tile. Six shapes, not a species list. */
export const shapes = ['monstera', 'blades', 'round', 'sprig', 'fern', 'pearls'] as const
export type Shape = typeof shapes[number]

/** The colour behind a plant's drawing, named after the `--color-plant-*` tokens. */
export const colours = ['terracotta', 'mustard', 'rose', 'teal', 'plum', 'cobalt'] as const
export type Colour = typeof colours[number]

/** Something that happened to a plant. A `note` has your own words in `text`, the others speak for themselves. */
export type DiaryEntry = {
	date: Date
	kind: 'water' | 'feed' | 'repot' | 'note'
	text?: string
}

export type Plant = {
	id: number
	name: string
	latinName?: string
	room: Room
	light: Light
	shape: Shape
	colour: Colour
	intervalDays: number
	/** Newest first. Watering is a diary entry too, so the last watering is the newest `water` entry. */
	diary: DiaryEntry[]
}
