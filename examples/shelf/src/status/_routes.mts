import { route, token } from '@rooted/router/routes'

import { statusLabels } from '../_shared/books.mts'

/** One shelf at a time. The three values are known, so each gets a prerendered page and a sitemap entry. */
export const StatusRoute = route`/status/${token('status', ['want', 'reading', 'done'])}/`({
	async resolve({ create, tokens }) {
		const { StatusPage } = await import('./status-page.mts')
		return create(StatusPage, { status: tokens.status })
	},
	seo: ({ tokens }) => ({
		title: statusLabels[tokens.status],
		description: `Everything on the ${statusLabels[tokens.status].toLowerCase()} shelf.`,
	}),
})
