import { existsSync, statSync } from 'node:fs'
import { posix, resolve } from 'node:path'

import type { MarkdownRenderer } from 'vitepress'

const repositoryUrl = 'https://github.com/rooted-org/rooted/blob/main/'
const repositoryRoot = resolve(import.meta.dirname, '../..')

/**
 * Points relative links to files outside the docs site at GitHub instead.
 *
 * The docs link to source files and repo-root markdown with paths like `../../packages/seo/plugins`. Those work when you read
 * the markdown on GitHub, but the site doesn't serve the repository, so on the site they'd 404. This rewrites each one to the
 * same file on `main` on GitHub. Links into `excluded` folders (pages that aren't built) and to non-markdown files inside
 * `docs/` get the same treatment.
 *
 * A link to a folder inside the site is GitHub's way of saying "its readme". The site has no index pages, so those become
 * links to the folder's `readme`, and a folder without one goes to GitHub. GitHub redirects a `blob/` URL for a folder to
 * its `tree/` view, so that works too.
 */
export function sourceLinks(excluded: string[]) {
	return (md: MarkdownRenderer) => {
		const renderLinkOpen = md.renderer.rules.link_open
			?? ((tokens, index, options, _env, self) => self.renderToken(tokens, index, options))

		md.renderer.rules.link_open = (tokens, index, options, env: { relativePath?: string }, self) => {
			const token = tokens[index]
			const href = token.attrGet('href')
			if (href && env.relativePath) {
				const target = toRepositoryUrl(href, env.relativePath, excluded)
				if (target) token.attrSet('href', target)
			}
			return renderLinkOpen(tokens, index, options, env, self)
		}
	}
}

function toRepositoryUrl(href: string, relativePath: string, excluded: string[]): string | undefined {
	// Absolute URLs, site-root links and in-page anchors are the site's own business
	if (/^[a-z][a-z\d+.-]*:/i.test(href) || href.startsWith('/') || href.startsWith('#')) return undefined

	const [path, hash] = href.split('#', 2)
	const fromRoot = posix.normalize(posix.join('docs', posix.dirname(relativePath), path))
	const fragment = hash ? `#${hash}` : ''
	const onGitHub = `${repositoryUrl}${fromRoot}${fragment}`

	const insideSite = fromRoot.startsWith('docs/')
		&& !excluded.some(folder => `${fromRoot}/`.startsWith(`docs/${folder}/`))
	if (!insideSite) return onGitHub

	const onDisk = resolve(repositoryRoot, fromRoot)
	if (isFolder(onDisk)) {
		if (!existsSync(resolve(onDisk, 'readme.md'))) return onGitHub
		return `${path.replace(/\/?$/, '/readme')}${fragment}`
	}

	// A page, or a link VitePress resolves itself (`./faq` without the extension)
	if (!existsSync(onDisk) || onDisk.endsWith('.md')) return undefined
	return onGitHub
}

function isFolder(path: string): boolean {
	return existsSync(path) && statSync(path).isDirectory()
}
