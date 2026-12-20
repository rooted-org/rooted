import { execFileSync } from 'node:child_process'

/** npm's error code for a package or version that isn't on the registry. */
const notFoundCode = 'E404'

/** Whether `name@version` is on npm. Only "not found" means no, any other failure throws. */
export function isOnNpm(name: string, version: string): boolean {
	try {
		const found = execFileSync('npm', ['view', `${name}@${version}`, 'version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
		return found.trim() === version
	}
	catch (error) {
		if (error instanceof Error && 'stderr' in error && String(error.stderr).includes(notFoundCode)) return false
		throw error
	}
}
