import type { ElementFactory } from '@rooted/components/elements'

const paths = {
	want: 'M6 3h12v18l-6-4-6 4z',
	reading: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
	done: 'M5 12l5 5L20 7',
	board: 'M4 5h16M4 12h16M4 19h16',
	add: 'M12 5v14M5 12h14',
	back: 'M15 6l-6 6 6 6',
	shelf: 'M5 4h4v16H5zM10 4h4v16h-4zM15.5 5l3.5-1 3 15-3.5 1z',
}

export type IconName = keyof typeof paths

/**
 * A small line icon, drawn in the text colour. It's decoration, so it's hidden from screen readers:
 * put the words next to it, or an `aria.label` on the button around it.
 */
export function icon(element: ElementFactory, name: IconName, size = 16) {
	return element('svg', {
		viewBox: '0 0 24 24',
		width: String(size),
		height: String(size),
		fill: 'none',
		stroke: 'currentColor',
		'stroke-width': '2',
		'stroke-linecap': 'round',
		'stroke-linejoin': 'round',
		aria: {
			hidden: 'true',
		},
		children: element('svg:path', {
			d: paths[name],
		}),
	})
}
