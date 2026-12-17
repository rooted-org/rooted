import { stringEnd } from './literal.mts'

/**
 * Returns the index of the closing `}` that matches the opening `{` at `start - 1`.
 * Skips comments and strings to avoid false positives.
 */
export function findBlockEnd(css: string, start: number): number {
	let depth = 1
	let index = start
	while (index < css.length && depth > 0) {
		const ch = css[index]
		if (ch === '/' && css[index + 1] === '*') {
			const end = css.indexOf('*/', index + 2)
			index = end === -1 ? css.length : end + 2
			continue
		}
		switch (ch) {
			case '"':
			case '\'': {
				index = stringEnd(css, index) - 1
				break
			}
			case '{': {
				depth++
				break
			}
			case '}': {
				depth--
				break
			}
		}
		if (depth > 0) index++
	}
	return index
}
