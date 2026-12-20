import { execFileSync } from 'node:child_process'

export type WorkspacePackage = {
	name: string
	version: string
	path: string
}

type ListedPackage = WorkspacePackage & { private?: boolean }

/**
 * Lists the publishable workspace packages a pnpm filter selects, like `@rooted/util` or `./packages/*`.
 * Private packages are left out, `pnpm publish` skips them too.
 */
export function listPublishablePackages(filter: string): WorkspacePackage[] {
	const output = execFileSync('pnpm', ['--filter', filter, 'list', '--depth', '-1', '--json'], { encoding: 'utf8' })
	const listed = JSON.parse(output) as ListedPackage[]

	return listed
		.filter(entry => !entry.private)
		.map(({ name, version, path }) => ({ name, version, path }))
}
