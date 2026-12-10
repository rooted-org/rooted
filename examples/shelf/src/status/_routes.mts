import { route, token } from '@rooted/router/routes'

/** One shelf at a time. The three values are known, so each gets a prerendered page and a sitemap entry. */
export const StatusRoute = route`/status/${token('status', ['want', 'reading', 'done'])}/`({
	async resolve({ create, tokens }) {
		const { StatusPage } = await import('./status-page.mts')
		return create(StatusPage, { status: tokens.status })
	},
	seo: ({ tokens }) => ({
		title: `Books: ${tokens.status}`,
		description: `Everything on the ${tokens.status} shelf.`,
	}),
})
