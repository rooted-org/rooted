/**
 * Returns the index just past the quote that closes the string starting at `start`, skipping `\` escapes.
 * A string that's never closed runs to the end of `css`.
 */
export function stringEnd(css: string, start: number): number {
	const quote = css[start]
	let index = start + 1
	while (index < css.length && css[index] !== quote) {
		if (css[index] === '\\') index++
		index++
	}
	return Math.min(index + 1, css.length)
}

/**
 * When a quoted string or a `\` escape starts at `index`, returns the index just past it. Otherwise `undefined`.
 * Brackets, commas and spaces in there are text, not structure: `[title=")"]`, `.a\,b`, `.w-1\/2`.
 */
export function literalEnd(css: string, index: number): number | undefined {
	const character = css[index]
	if (character === '"' || character === '\'') return stringEnd(css, index)
	if (character === '\\') return Math.min(index + 2, css.length)
	return undefined
}
