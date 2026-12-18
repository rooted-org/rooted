import { readFile } from 'node:fs/promises'
import path from 'node:path'

import type { ImageAssetsInstructions } from '@vite-pwa/assets-generator/api'
import type { Preset } from '@vite-pwa/assets-generator/config'

export type IconFile = ImageAssetsInstructions['transparent'][string]

export type IconSources = {
	/** The SVG for the transparent icons, and for the maskable and Apple ones when there's no `maskableIcon`. */
	icon: string
	/** A full-bleed SVG for the maskable and Apple icons. Used as it is, without padding. */
	maskableIcon: string | undefined
	/** What the padding around `icon` is filled with on the maskable and Apple icons. Normally the manifest's `background_color`. */
	background: string | undefined
}

/**
 * Reads the `minimal-2023` icon set, without `favicon.ico`. Shared with the dev server, which serves the same files.
 *
 * The preset pads the maskable and Apple icons onto white. That's swapped for `background` here,
 * or skipped altogether when there's a `maskableIcon` to use instead.
 */
export async function readIcons({ icon, maskableIcon, background = 'white' }: IconSources, base: string): Promise<IconFile[]> {
	const [
		{ instructions },
		{ minimal2023Preset },
	] = await Promise.all([
		import('@vite-pwa/assets-generator/api/instructions'),
		import('@vite-pwa/assets-generator/presets/minimal-2023'),
	])

	const read = (svgPath: string, preset: Preset) => instructions({
		imageResolver: () => readFile(svgPath),
		imageName: svgPath,
		originalName: path.basename(svgPath),
		preset,
		htmlLinks: { xhtml: false, includeId: false },
		basePath: base,
		resolveSvgName(name) { return path.basename(name) },
	})
	const resizeOptions = { fit: 'contain', background } as const

	// The files are only rendered when something asks for their buffer, so the padded
	// maskable and Apple icons this lists cost nothing when maskableIcon replaces them.
	const fromIcon = await read(icon, {
		transparent: { ...minimal2023Preset.transparent, favicons: [] },
		maskable: { ...minimal2023Preset.maskable, resizeOptions },
		apple: { ...minimal2023Preset.apple, resizeOptions },
	})
	const fromMaskableIcon = maskableIcon === undefined
		? fromIcon
		: await read(maskableIcon, {
			transparent: { sizes: [] },
			maskable: { ...minimal2023Preset.maskable, padding: 0, resizeOptions },
			apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions },
		})

	return [
		...Object.values(fromIcon.transparent),
		...Object.values(fromMaskableIcon.maskable),
		...Object.values(fromMaskableIcon.apple),
	]
}
