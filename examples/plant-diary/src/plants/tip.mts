import { component } from '@rooted/components'
import { href } from '@rooted/router'

import { localization, type Locale } from '../_shared/i18n/localization.mts'

import styles from './tip.css'

type TipOptions = { locale: Locale }

/** The middleware is mounted under the app's base path, so the URL is built like any other path in the app. */
function tipUrl(locale: Locale) {
	const url = href.path('/api/tip')
	url.query.set('locale', locale)
	return url
}

/**
 * A tip from the Express middleware in `src/server-middleware/`, written in the margin like a note to yourself.
 * It runs in `vite dev` and `vite preview` too. Without a server behind the page there's no tip, and no note.
 */
export const Tip = component<TipOptions>({
	name: 'tip',
	styles,
	onMount({ append, element, options, signal }) {
		async function show() {
			try {
				const response = await fetch(tipUrl(options.locale).href, { signal })
				if (!response.ok) return
				const { tip } = await response.json() as { tip: string }
				append(element('p', {
					classes: styles.note,
					textContent: localization.text`Tip: ${tip}`,
				}))
			}
			catch {
				// No server behind a static preview, or the page moved on. The tip is optional.
			}
		}

		void show()
	},
})
