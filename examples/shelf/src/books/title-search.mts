import { component } from '@rooted/components'

import { coverUrl, searchBooks, type BookMatch } from '../_shared/open-library.mts'

import styles from './title-search.css'

type TitleSearchOptions = {
	/** What the title input starts with, a saved draft for instance. */
	value?: string | null
	/** Called when someone picks one of the matches. */
	onPick: (match: BookMatch) => void
	/** Called when someone types in the title, after a pick or not. */
	onEdit: () => void
}

// Long enough that a search doesn't go out on every key press, short enough that it still feels live
const typingPause = 400
const shortestQuery = 3

/**
 * The add dialog's title field. While you type it looks the title up on Open Library and lists the matches.
 * Picking one fills in the title here, the rest is up to `onPick`. Typing a title by hand still works,
 * and so does everything else when Open Library can't be reached.
 */
export const TitleSearch = component<TitleSearchOptions>({
	name: 'title-search',
	styles,
	onMount({ append, element, options, signal }) {
		let pending: AbortController | undefined
		let timer: ReturnType<typeof setTimeout> | undefined

		const status = element('p', {
			classes: styles.status,
			role: 'status',
		})
		const matches = element('ul', {
			classes: styles.matches,
			aria: {
				label: 'Matches from Open Library',
			},
		})

		const input = element('input', {
			name: 'title',
			type: 'text',
			required: true,
			autocomplete: 'off',
			value: options.value,
			on: {
				input(event) {
					options.onEdit()
					scheduleSearch(event.currentTarget.value)
				},
			},
		})

		function details(match: BookMatch) {
			return [match.author, match.pages && `${match.pages} pages`]
				.filter(Boolean)
				.join(', ')
		}

		function thumbnail(coverId: number | undefined) {
			if (!coverId) return element('span', {
				classes: styles.noCover,
			})
			return element('img', {
				classes: styles.thumbnail,
				src: coverUrl(coverId, 'S'),
				alt: '',
			})
		}

		function matchButton(match: BookMatch) {
			return element('li', {
				children: [
					element('button', {
						type: 'button',
						classes: styles.match,
						on: {
							click: () => pick(match),
						},
						children: [
							thumbnail(match.coverId),
							element('span', {
								classes: styles.matchTitle,
								textContent: match.title,
							}),
							element('span', {
								classes: styles.matchDetails,
								textContent: details(match),
							}),
						],
					}),
				],
			})
		}

		function show(found: BookMatch[], message: string) {
			matches.replaceChildren(...found.map(matchButton))
			status.textContent = message
		}

		function pick(match: BookMatch) {
			input.value = match.title
			show([], 'Filled in from Open Library.')
			options.onPick(match)
		}

		async function search(title: string) {
			pending?.abort()
			pending = new AbortController()
			try {
				const found = await searchBooks(title, AbortSignal.any([signal, pending.signal]))
				show(found, found.length ? '' : 'No matches on Open Library. You can still fill it in yourself.')
			}
			catch (error) {
				if (error instanceof DOMException && error.name === 'AbortError') return
				show([], 'Couldn\'t reach Open Library. You can still fill it in yourself.')
			}
		}

		function scheduleSearch(title: string) {
			clearTimeout(timer)
			pending?.abort()
			if (title.trim().length < shortestQuery) return show([], '')
			timer = setTimeout(() => void search(title.trim()), typingPause)
		}

		signal.addEventListener('abort', () => clearTimeout(timer))

		append(element('div', {
			classes: styles.search,
			children: [
				element('label', {
					classes: styles.field,
					children: [
						'Title',
						input,
						element('span', {
							classes: styles.hint,
							textContent: 'Start typing to look it up on Open Library.',
						}),
					],
				}),
				status,
				matches,
			],
		}))
	},
})
