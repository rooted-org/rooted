import { createMiddleware } from '@rooted-adapters/express/middleware'

const tips: Record<string, string[]> = {
	'en-GB': [
		'Check the soil before watering.',
		'Most plants would rather be too dry than too wet.',
		'Water in the morning, so leaves dry before night.',
	],
	'nl-NL': [
		'Voel eerst of de grond droog is.',
		'De meeste planten hebben liever te weinig water dan te veel.',
		'Geef \'s ochtends water, dan zijn de bladeren voor de nacht droog.',
	],
}

// Runs in the generated server, and in vite dev and preview
export default createMiddleware((app) => {
	app.get('/api/tip', (request, response) => {
		const locale = typeof request.query.locale === 'string' ? request.query.locale : 'en-GB'
		const options = tips[locale] ?? tips['en-GB']
		response.json({
			tip: options[Math.floor(Math.random() * options.length)],
		})
	})
})
