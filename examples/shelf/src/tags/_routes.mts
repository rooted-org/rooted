import { route, wildcard } from '@rooted/router/routes'

/** `/tags/sf/` or `/tags/sf/classics/`: the books that have every one of those tags. */
export const TagRoute = route`/tags/${wildcard()}/`({
	async resolve({ create, tokens }) {
		const { TagPage } = await import('./tag-page.mts')
		return create(TagPage, { tags: tokens.rest.split('/').filter(Boolean) })
	},
	seo: ({ tokens }) => ({
		title: `Tagged ${tokens.rest.split('/').join(' + ')}`,
	}),
})
