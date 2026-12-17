const dayInMilliseconds = 24 * 60 * 60 * 1000

/** Midnight at the start of the day, in the visitor's time zone. */
export function startOfDay(date: Date) {
	const day = new Date(date)
	day.setHours(0, 0, 0, 0)
	return day
}

/** Whole calendar days from `from` to `to`. Negative when `to` is earlier. Watering at 23:00 and checking at 08:00 is one day. */
export function daysBetween(from: Date, to: Date) {
	return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / dayInMilliseconds)
}

export function addDays(date: Date, days: number) {
	const day = new Date(date)
	day.setDate(day.getDate() + days)
	return day
}

export function daysAgo(days: number) {
	return addDays(new Date(), -days)
}

/** "thursday 17 december", the way you'd write it at the top of a notebook page. */
export function notebookDate(date: Date, locale: string) {
	return date.toLocaleDateString(locale, {
		weekday: 'long',
		day: 'numeric',
		month: 'long',
	}).toLocaleLowerCase(locale)
}

/** "7 December" */
export function dayAndMonth(date: Date, locale: string) {
	return date.toLocaleDateString(locale, {
		day: 'numeric',
		month: 'long',
	})
}

/** The two lines of a date stamp: "17" and "dec". */
export function stampDate(date: Date, locale: string) {
	return {
		day: String(date.getDate()),
		month: date.toLocaleDateString(locale, {
			month: 'short',
		}).replace('.', ''),
	}
}
