/**
 * The commit types ranked by how much they matter to a release, least first.
 *
 * The order follows `.releaserc.json`: `feat` is a minor, `fix` and `perf` are a patch.
 * `docs` doesn't release anything, but it does get its own section in the release notes,
 * so it outranks `chore`, `test`, `ci` and `revert`, which show up nowhere and all count as `none`.
 */
export const typeLevels = ['none', 'docs', 'fix', 'feat'] as const
export type TypeLevel = typeof typeLevels[number]

/**
 * What a commit means for a release. Breaking is its own flag rather than a level above `feat`,
 * because `fix!:` is a real thing: a breaking fix still belongs under "Bug Fixes" in the notes.
 */
export type ChangeLevel = {
	type: TypeLevel
	breaking: boolean
}

const headerPattern = /^(?<type>[a-z]+)(?:\([^)]*\))?(?<bang>!)?: ./
const breakingFooterPattern = /^BREAKING[ -]CHANGE: /m

function typeLevel(type: string): TypeLevel {
	if (type === 'feat') return 'feat'
	if (type === 'fix' || type === 'perf') return 'fix'
	if (type === 'docs') return 'docs'
	return 'none'
}

/**
 * Works out the change level of a commit message, header and body.
 *
 * Breaking is either a `!` before the colon or a `BREAKING CHANGE:` footer, the same two things semantic-release looks for.
 * A message that doesn't parse (a merge commit, `fixup!`) is `none` and not breaking; commitlint is the one that complains about those.
 *
 * @example
 * changeLevel('feat(router)!: drop hash routing') // { type: 'feat', breaking: true }
 * changeLevel('docs: typo') // { type: 'docs', breaking: false }
 */
export function changeLevel(message: string): ChangeLevel {
	const [header = '', ...body] = message.trim().split('\n')
	const groups = headerPattern.exec(header)?.groups
	if (!groups) return { type: 'none', breaking: false }

	return {
		type: typeLevel(groups.type!),
		breaking: groups.bang === '!' || breakingFooterPattern.test(body.join('\n')),
	}
}

export function rank(type: TypeLevel): number {
	return typeLevels.indexOf(type)
}
