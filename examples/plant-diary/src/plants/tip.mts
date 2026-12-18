import { component } from '@rooted/components'

import { localization } from '../_shared/i18n/localization.mts'

import styles from './tip.css'

function tips() {
	return [
		localization.text`Check the soil before watering.`,
		localization.text`Most plants would rather be too dry than too wet.`,
		localization.text`Water in the morning, so leaves dry before night.`,
	]
}

function randomTip() {
	const all = tips()
	return all[Math.floor(Math.random() * all.length)]
}

/** A watering tip, written in the margin like a note to yourself. A different one each time the page is drawn. */
export const Tip = component({
	name: 'tip',
	styles,
	onMount({ append, element }) {
		append(element('p', {
			classes: styles.note,
			textContent: localization.text`Tip: ${randomTip()}`,
		}))
	},
})
