import { component } from '@rooted/components'
import { href, Link, navigate, type LinkOptions } from '@rooted/router'

import { books, booksWithStatus, statuses, statusLabels, type Status } from '../_shared/books.mts'
import { icon, type IconName } from '../_shared/icons.mts'
import { StatusRoute } from '../status/_routes.mts'
import { TagRoute } from '../tags/_routes.mts'

import styles from './sidebar.css'

/** Every tag on the shelf, sorted. */
function allTags() {
	const tags = new Set([...books.value.values()].flatMap(book => [...book.tags]))
	return [...tags].sort()
}

/** The app name, the add button, the shelves with their counts, and the tags. On a phone it's a bar across the top. */
export const Sidebar = component({
	name: 'sidebar',
	styles,
	onMount({ append, element, create, signal }) {
		const counts = new Map<Status | 'all', HTMLElement>()
		const tagList = element('div', {
			classes: styles.tags,
		})

		function navLink(target: LinkOptions['href'], iconName: IconName, label: string, key: Status | 'all') {
			const count = element('span', {
				classes: styles.count,
			})
			counts.set(key, count)

			return create(Link, {
				href: target,
				classes: styles.link,
				children: [
					icon(element, iconName),
					element('span', {
						textContent: label,
					}),
					count,
				],
			})
		}

		function render() {
			counts.get('all')?.replaceChildren(String(books.value.size))
			for (const status of statuses) {
				counts.get(status)?.replaceChildren(String(booksWithStatus(status).length))
			}
			tagList.replaceChildren(...allTags().map(tag => create(Link, {
				href: href.for(TagRoute, { rest: tag }),
				classes: styles.link,
				children: `# ${tag}`,
			})))
		}

		append(element('nav', {
			classes: styles.sidebar,
			aria: {
				label: 'Library',
			},
			children: [
				element('div', {
					classes: styles.top,
					children: [
						create(Link, {
							href: href.path('/'),
							classes: styles.brand,
							children: [
								icon(element, 'shelf', 20),
								'Shelf',
							],
						}),
						element('button', {
							type: 'button',
							classes: styles.add,
							// History state instead of a URL, so Back closes the dialog
							on: {
								click: () => navigate({ modal: 'add-book' }),
							},
							children: [
								icon(element, 'add', 15),
								element('span', {
									textContent: 'Add a book',
								}),
							],
						}),
					],
				}),
				element('div', {
					classes: styles.section,
					children: [
						element('span', {
							classes: styles.label,
							textContent: 'Library',
						}),
						element('div', {
							classes: styles.shelves,
							children: [
								navLink(href.path('/'), 'board', 'Board', 'all'),
								...statuses.map(status => navLink(
									href.for(StatusRoute, { status }),
									status,
									statusLabels[status],
									status,
								)),
							],
						}),
					],
				}),
				element('div', {
					classes: [styles.section, styles.tagSection],
					children: [
						element('span', {
							classes: styles.label,
							textContent: 'Tags',
						}),
						tagList,
					],
				}),
			],
		}))

		render()
		books.on('change', signal, render)
	},
})
