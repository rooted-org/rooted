import type { Shape } from './plant.mts'

/** One drawing, in a 110 by 120 box: stems are lines, leaves are filled cream with an ink edge, dots are solid ink. */
export type Drawing = {
	stems: string[]
	leaves: string[]
	dots?: string[]
}

/** An ellipse as path data, so every part of a drawing is a path. */
function ellipse(centreX: number, centreY: number, radiusX: number, radiusY = radiusX) {
	return `M${centreX - radiusX} ${centreY}a${radiusX} ${radiusY} 0 1 0 ${radiusX * 2} 0a${radiusX} ${radiusY} 0 1 0 ${-radiusX * 2} 0Z`
}

/** Two small leaflets either side of a fern's stem, at one point. */
function leaflets(x: number, y: number) {
	return [
		`M${x} ${y}q-12 -2 -16 -10q10 0 16 10Z`,
		`M${x + 2} ${y}q4 -12 14 -14q-2 10 -14 14Z`,
	]
}

/** One tall pointed leaf, rising from the bottom of the box at `x` to its tip at `top`. */
function blade(x: number, top: number) {
	return `M${x} 115C${x - 8} 80 ${x - 4} ${top + 20} ${x + 2} ${top}C${x + 8} ${top + 30} ${x + 10} 80 ${x + 10} 115Z`
}

const fernPoints: [number, number][] = [[50, 90], [46, 70], [40, 50], [60, 88], [66, 66], [76, 44]]

const pearlPoints: [number, number][] = [
	[26, 24], [34, 46], [33, 70], [40, 94],
	[57, 26], [61, 50], [66, 74], [64, 98],
	[86, 28], [84, 52], [88, 76], [84, 100],
]

export const drawings: Record<Shape, Drawing> = {
	monstera: {
		stems: ['M55 115V70', 'M55 72L45 20'],
		leaves: ['M55 72C20 72 8 45 18 25C30 5 70 2 88 18C104 34 98 66 55 72Z'],
		dots: [ellipse(40, 38, 5), ellipse(62, 30, 5), ellipse(72, 50, 5)],
	},
	blades: {
		stems: [],
		leaves: [blade(22, 40), blade(42, 8), blade(62, 20), blade(80, 45)],
	},
	round: {
		stems: ['M55 115V60M55 85L30 70M55 80L82 62'],
		leaves: [ellipse(55, 38, 26, 30), ellipse(24, 58, 16, 18), ellipse(86, 52, 16, 18)],
	},
	sprig: {
		stems: ['M55 115V30'],
		leaves: [
			'M55 95C28 92 16 72 18 52C40 54 54 72 55 95Z',
			'M55 72C84 70 98 50 96 28C74 30 58 48 55 72Z',
			'M55 42C45 30 47 14 55 4C63 14 65 30 55 42Z',
		],
	},
	fern: {
		stems: ['M55 115C55 80 50 40 30 10M55 115C58 80 70 45 92 18'],
		leaves: fernPoints.flatMap(([x, y]) => leaflets(x, y)),
	},
	pearls: {
		stems: ['M20 10C40 40 30 80 45 115M55 8C60 50 70 80 62 115M90 12C80 50 90 80 82 112'],
		leaves: pearlPoints.map(([x, y]) => ellipse(x, y, 7)),
	},
}
