import { route, token } from '@rooted/router/routes'

/** Everything read on one day. href.for writes the day as `2026-12-09`. */
export const DayRoute = route`/log/${token('day', Date)}/`({
	async resolve({ create, tokens }) {
		const { DayPage } = await import('./day-page.mts')
		return create(DayPage, { day: tokens.day })
	},
	seo: ({ tokens }) => ({
		title: `Reading on ${tokens.day.toDateString()}`,
	}),
})
