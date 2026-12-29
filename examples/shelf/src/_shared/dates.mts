/** "Monday 14 December", or "Monday 14 December 2026" with the year. */
export function longDate(day: Date, withYear = false) {
	return day.toLocaleDateString('en-GB', {
		weekday: 'long',
		day: 'numeric',
		month: 'long',
		year: withYear ? 'numeric' : undefined,
		// Days are stored as midnight UTC (that's what a date input gives), so read them back in UTC too
		timeZone: 'UTC',
	})
}

/** A date the way a date input writes it, `yyyy-mm-dd`. Two dates on the same day give the same string. */
export function dayOf(date: Date) {
	return date.toISOString().slice(0, 10)
}

/** Today as `yyyy-mm-dd`. */
export function today() {
	return dayOf(new Date())
}
