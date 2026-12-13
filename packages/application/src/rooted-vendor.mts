import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

const installedRooted = /[\\/]node_modules[\\/]@rooted[\\/]/

/**
 * @internal
 * Builds the `test` for the `vendor/@rooted` chunk group: whether a module belongs to one of the `@rooted/*` packages.
 * Installed from npm that's anything under `node_modules/@rooted/`. In this repo's examples the packages are linked from the workspace,
 * so their modules resolve to `packages/<name>/dist/…`, and the name comes from the nearest `package.json` instead.
 * Modules under `appRoot` are never vendor, apart from `node_modules`: the examples are `@rooted/example-*` packages themselves.
 */
export function isRootedModule(appRoot: string): (id: string) => boolean {
	const packageNames = new Map<string, string | undefined>()
	const root = path.resolve(appRoot) + path.sep

	function packageName(directory: string): string | undefined {
		if (packageNames.has(directory)) return packageNames.get(directory)
		const manifestPath = path.join(directory, 'package.json')
		const parent = path.dirname(directory)
		const name = existsSync(manifestPath)
			? (JSON.parse(readFileSync(manifestPath, 'utf8')) as { name?: string }).name
			: parent === directory ? undefined : packageName(parent)
		packageNames.set(directory, name)
		return name
	}

	return (id) => {
		if (installedRooted.test(id)) return true
		// Virtual modules (\0-prefixed) and anything that isn't a file path
		if (!path.isAbsolute(id) || id.startsWith(root)) return false
		return packageName(path.dirname(id))?.startsWith('@rooted/') ?? false
	}
}
