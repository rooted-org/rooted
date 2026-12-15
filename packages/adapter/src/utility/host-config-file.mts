import { readFile, writeFile } from 'node:fs/promises'

/** A parsed JSON object, like the contents of a `firebase.json` or `vercel.json`. */
export type HostConfig = Record<string, unknown>

/**
 * Writes a host's JSON config file without dropping what's already in it.
 *
 * `update` gets the file's current contents (an empty object when there's no file yet) and returns what to write.
 * Set the keys your adapter owns and spread the rest back in, so settings people add themselves,
 * like headers, redirects or a Firebase `site`, survive the next build.
 * A file that isn't a JSON object fails the build with the file name, rather than being replaced.
 *
 * It doesn't keep the file's formatting: it's written back with two-space indents.
 *
 * @example
 * ```ts
 * await writeHostConfigFile(path.join(config.root, 'vercel.json'), existing => ({
 *   ...existing,
 *   rewrites: dynamicRewrites,
 * }))
 * ```
 */
export async function writeHostConfigFile(filePath: string, update: (existing: HostConfig) => HostConfig): Promise<void> {
	const existing = await readHostConfigFile(filePath)
	await writeFile(filePath, `${JSON.stringify(update(existing), undefined, 2)}\n`, 'utf8')
}

async function readHostConfigFile(filePath: string): Promise<HostConfig> {
	let contents: string
	try {
		contents = await readFile(filePath, 'utf8')
	}
	catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}
		throw error
	}

	let parsed: unknown
	try {
		parsed = JSON.parse(contents)
	}
	catch (error) {
		throw new Error(`${filePath} isn't valid JSON, so it can't be updated: ${(error as Error).message}`, { cause: error })
	}
	if (!isHostConfig(parsed)) {
		throw new Error(`${filePath} has to hold a JSON object to be updated.`)
	}
	return parsed
}

/** A plain JSON object, not an array or `null`. */
export function isHostConfig(value: unknown): value is HostConfig {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}
