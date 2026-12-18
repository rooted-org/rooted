import { existsSync } from 'node:fs'
import path from 'node:path'

/** Where rooted looks for the SVG to generate the PWA icons from, relative to the Vite root. */
export const DEFAULT_ICON_PATH = 'public/icon.svg'

/** Where rooted looks for a full-bleed SVG for the maskable and Apple icons, relative to the Vite root. */
export const DEFAULT_MASKABLE_ICON_PATH = 'public/maskable-icon.svg'

/** The icon the `og:image` fallback points at. */
export const APP_ICON_FILE = 'pwa-512x512.png'

/** Absolute path to `public/icon.svg` under `root`, or `undefined` when it isn't there. */
export function findDefaultIcon(root: string): string | undefined {
	return findSource(root, undefined, DEFAULT_ICON_PATH)
}

/**
 * Absolute path to the SVG the icons get generated from: `icon` from the rooted manifest when it's set, otherwise `public/icon.svg`.
 * `undefined` when that file isn't there.
 */
export function findIconSource(root: string, icon: string | undefined): string | undefined {
	return findSource(root, icon, DEFAULT_ICON_PATH)
}

/**
 * Absolute path to the SVG the maskable and Apple icons get generated from:
 * `maskableIcon` from the rooted manifest when it's set, otherwise `public/maskable-icon.svg`.
 * `undefined` when that file isn't there, and those icons come from the regular icon instead.
 */
export function findMaskableIconSource(root: string, maskableIcon: string | undefined): string | undefined {
	return findSource(root, maskableIcon, DEFAULT_MASKABLE_ICON_PATH)
}

function findSource(root: string, configured: string | undefined, fallback: string): string | undefined {
	const sourcePath = path.resolve(root, configured ?? fallback)
	return existsSync(sourcePath) ? sourcePath : undefined
}

export type AppIconSources = {
	/** `icon` from the rooted manifest. */
	icon: string | undefined
	/** Whether the build runs with `--no-pwa`, which generates no icons. */
	skipPwaGenerator: boolean
}

/**
 * Whether the build ends up with a `pwa-512x512.png`, so there's something for the `og:image` fallback to point at.
 *
 * That's when one gets generated (from `icon`, or from `public/icon.svg`), or when one is already sitting in `public/`.
 */
export function hasAppIcon(root: string, { icon, skipPwaGenerator }: AppIconSources): boolean {
	if (existsSync(path.resolve(root, 'public', APP_ICON_FILE))) return true
	if (skipPwaGenerator) return false
	return findIconSource(root, icon) !== undefined
}
