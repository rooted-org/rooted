import { baseUrl } from '@rooted/util'

import { buildPathForRoute } from './href.route.mts'

import type { AnyRoute, PathParameterDictionary, RouteParameterDictionary } from './route.mts'

class HrefBase {
	constructor(
		protected url: URL,
	) {}

	public get query() { return this.url.searchParams }
	public get queryString() { return this.url.search }
	public get hash() { return this.url.hash }
	public get href() { return this.url.href }

	public toString() { return this.href }
	public toJSON() { return this.href }
}

/**
 * A path-only URL (pathname, query string, and hash). No host or protocol.
 *
 * Use {@link href.path} to construct one from a string, or {@link href.current} to get the current browser path.
 */
export class Path extends HrefBase {
	private static baseUrl = 'https://rooted-is.awesome'

	static fromUrl(href: URL) {
		return new Path(href)
	}

	static fromLocation(href: Location) {
		return new Path(new URL(href.href))
	}

	static fromString(href: string) {
		// Resolved against a base, `//cdn/x` is a protocol-relative URL and `cdn` becomes the host.
		// Glued on, every string starting with a slash stays a path, doubled slashes and all.
		if (href.startsWith('/')) return new Path(new URL(Path.baseUrl + href))
		return new Path(new URL(href, Path.baseUrl))
	}

	private constructor(href: URL) {
		super(href)
	}

	public get pathOnly() { return this.url.pathname }
	// Built from the parts, not by stripping an origin: a Path made from `location` or a full URL has a real one.
	public get href() { return this.url.pathname + this.url.search + this.url.hash }
}

/**
 * Represents a full URL including protocol, host, pathname, query string, and hash.
 *
 * Use {@link href.url} to construct one from a string.
 */
export class Url extends HrefBase {
	static fromUrl(href: URL) {
		return new Url(href)
	}

	static fromLocation(href: Location) {
		return new Url(new URL(href.href))
	}

	static fromString(href: string) {
		return new Url(new URL(href))
	}

	private constructor(href: URL) {
		super(href)
	}

	public get path() { return Path.fromUrl(this.url) }
	public get host() { return this.url.host }
	public get hostName() { return this.url.hostname }
	public get origin() { return this.url.origin }
	public get protocol() { return this.url.protocol }
	public get port() { return Number(this.url.port) }

	public get user() { return this.url.username.length === 0 ? undefined : this.url.username }
	public get password() { return this.url.password.length === 0 ? undefined : this.url.password }
}

const basePath = Path.fromString(baseUrl())

// The Paths href.current() made, with the app base it stripped off them, so navigate and Link can put it back.
const strippedBases = new WeakMap<Path, string>()

function markStripped(path: Path, appBase: string): Path {
	strippedBases.set(path, appBase)
	return path
}

/**
 * The address to hand the browser for a navigation target.
 * A {@link Path} from {@link current} gets its app base back, anything else is used as written.
 */
export function hostHref(target: string | Url | Path | URL): string {
	if (typeof target === 'string') return target
	const appBase = target instanceof Path ? strippedBases.get(target) : undefined
	return appBase ? appBase.slice(0, -1) + target.href : target.href
}

/** Constructs a {@link Url} from a string. @__PURE__ */
export function url(href: string) {
	return Url.fromString(href)
}

/** Constructs a {@link Path} from a pathname string. @__PURE__ */
export function path(href: string, includeBasePath = true) {
	if (!includeBasePath) return Path.fromString(href)

	return join(basePath, Path.fromString(href))
}

const multiSlashPattern = /\/{2,}/g

/**
 * Joins one or more {@link Path} segments onto a {@link Url} or {@link Path} base,
 * normalising duplicate slashes. Query parameters from every part are kept, in order, and the last hash wins.
 * @__PURE__
 */
export function join(url: Url, ...paths: Path[]): Url
export function join(...paths: Path[]): Path
export function join(urlOrPath: HrefBase, ...paths: Path[]): Url | Path {
	const start = new URL(urlOrPath.href, 'https://rooted-is.awesome')

	for (const path of paths) {
		start.pathname += path.pathOnly
		for (const [key, value] of path.query) start.searchParams.append(key, value)
		if (path.hash) start.hash = path.hash
	}

	start.pathname = start.pathname.replaceAll(multiSlashPattern, '/')

	if (urlOrPath instanceof Url) return Url.fromUrl(start)
	// Joined onto href.current(), the result is just as relative to the app base
	const appBase = strippedBases.get(urlOrPath as Path)
	return appBase ? markStripped(Path.fromUrl(start), appBase) : Path.fromUrl(start)
}

/** @deprecated Use href.url, or href.path to construct paths */
export function forAny(url: URL): Url
/** @deprecated Use href.url, or href.path to construct paths */
export function forAny(location: Location): Url
export function forAny(href: Url): Url
export function forAny(href: Path): Path
/**
 * Generates a {@link Path} from a {@link Route} and its typed parameter values.
 *
 * @param route - The route whose URL pattern should be filled in.
 * @param parameters - A key-value dictionary of the route's typed path parameters
 *   (including any parent route parameters).
 *
 * @example
 * ```ts
 * create(Link, {
 *   href: href.for(CategoryRoute, { slug: category.slug }),
 * })
 * ```
 *
 * @see {@link RouteParameterDictionary}
 */
export function forAny<TRoute extends AnyRoute>(
	...arguments_: keyof RouteParameterDictionary<TRoute> extends never
		? [route: TRoute, parameters?: RouteParameterDictionary<TRoute>]
		: [route: TRoute, parameters: RouteParameterDictionary<TRoute>]
): Path
/** @__PURE__ */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function forAny(target: AnyRoute | URL | Location | Url | Path, dictionary?: NoInfer<PathParameterDictionary<any>>): HrefBase {
	if (target instanceof URL) return Url.fromUrl(target)
	if (target instanceof Url) return target
	if (target instanceof Path) return target
	if (typeof Location !== 'undefined' && target instanceof Location) return Url.fromLocation(target)

	const routePath = buildPathForRoute(target as AnyRoute, dictionary!)
	const appBase = baseUrl()
	return Path.fromString(appBase.length > 1 ? appBase.slice(0, -1) + routePath : routePath)
}

/**
 * Returns a {@link Path} for the current location, with the app base stripped. The query string and hash are kept.
 *
 * Without the base, `pathOnly` compares straight against your route paths.
 * The Path remembers the base it lost, so `navigate` and `Link` put it back, and changing one query parameter needs nothing else:
 * ```ts
 * const target = href.current()
 * target.query.set('muscle', 'legs')
 * navigate.replace(target)
 * ```
 * @__PURE__
 */
export function current() {
	const raw = Path.fromLocation(location)
	const appBase = baseUrl()
	if (appBase.length <= 1) return raw

	const inApp = raw.pathOnly.startsWith(appBase) || raw.pathOnly === appBase.slice(0, -1)
	if (!inApp) return raw
	return markStripped(Path.fromString('/' + raw.pathOnly.slice(appBase.length) + raw.queryString + raw.hash), appBase)
}
