import path from 'node:path'

import type { Jiti } from 'jiti'

const explanation = [
	'Route files, and everything they import, are run in Node when the route manifest is built, to read their routes.',
	'That happens in `vite dev` as well as `vite build`, with a stand-in DOM but no page or server behind it.',
	'So keep side effects like a fetch, or anything else that needs the running app, out of module scope: do them in a route\'s `resolve` or a component\'s `onMount`.',
].join('\n')

/**
 * Turns a failed manifest import into an error that says which route file broke, and why route files run in Node at all.
 *
 * The manifest imports every route file at once, so its error only points at whatever threw, often a shared module a route file imports.
 * This imports the route files one at a time to find the ones that fail. It only runs after a failure, so the normal build pays nothing for it.
 * When none of them fail on their own, the original error comes back unchanged.
 */
export async function describeImportFailure(error: unknown, jiti: Jiti, root: string, routeFiles: string[]): Promise<unknown> {
	const failures: { file: string, error: unknown }[] = []

	for (const file of routeFiles) {
		try {
			await jiti.import(path.resolve(root, file))
		}
		catch (fileError) {
			failures.push({ file, error: fileError })
		}
	}

	if (failures.length === 0) return error

	const failed = failures.map(failure => `- ${failure.file}: ${String(failure.error)}`).join('\n')
	return new Error(`Couldn't read the routes from:\n${failed}\n\n${explanation}`, { cause: failures[0]?.error })
}
