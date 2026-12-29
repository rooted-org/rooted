import TwoslashFloatingVue from '@shikijs/vitepress-twoslash/client'
import DefaultTheme from 'vitepress/theme'
import { h } from 'vue'

import type { EnhanceAppContext } from 'vitepress'

import HeroBar from './hero-bar.vue'
import NavLogo from './nav-logo.vue'

import '@fontsource/jetbrains-mono/400.css'
import '@shikijs/vitepress-twoslash/style.css'
import './brand.css'
import './demos.css'
import './twoslash.css'

/** The default VitePress theme with the brand from `docs/branding/style-guide.md` applied. */
export default {
	extends: DefaultTheme,
	enhanceApp({ app }: EnhanceAppContext) {
		app.use(TwoslashFloatingVue)
	},
	Layout: () => h(DefaultTheme.Layout, null, {
		'nav-bar-title-before': () => h(NavLogo),
		'home-hero-before': () => h(HeroBar),
	}),
}
