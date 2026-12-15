import { isDevelopment } from '@rooted/util/dev'

import { isRoute } from './route.metadata.mts'

function logRouteErrors(errors: Error[]) {
	for (const error of errors) {
		console.warn(`[@rooted/router] ${error.message}`)
	}
}

function validateDuplicateRoutes(config: Record<string, unknown>) {
	const seen = new Set<object>()
	for (const [key, value] of Object.entries(config)) {
		if (!isRoute(value)) continue
		if (seen.has(value))
			console.warn(`[@rooted/router] Duplicate route at key "${key}". Ignored (first-wins).`)
		seen.add(value)
	}
}

function warnEmptySegments(tokenKeys: string[], path: string) {
	const names = tokenKeys.map(key => `"${key}"`).join(', ')
	console.warn(`[@rooted/router] href.for got an empty string for ${names}, so it built "${path}". No route matches an empty segment, so that link leads to notFound.`)
}

export const devHelper = {
	logRouteErrors: isDevelopment() ? logRouteErrors.bind(void 0) : void 0,
	validateDuplicateRoutes: isDevelopment() ? validateDuplicateRoutes.bind(void 0) : void 0,
	warnEmptySegments: isDevelopment() ? warnEmptySegments.bind(void 0) : void 0,
}
