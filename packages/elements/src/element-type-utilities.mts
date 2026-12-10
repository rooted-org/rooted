export type IfEquals<X, Y, A = X, B = never> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? A : B
export type NonWritableKeys<T> = {
	[P in keyof T]-?: IfEquals<{ [Q in P]: T[P] }, { -readonly [Q in P]: T[P] }, never, P>
}[keyof T]
export type FunctionKeys<T> = {
	[P in keyof T]: NonNullable<T[P]> extends (...arguments_: never[]) => unknown ? P : never
}[keyof T]
/**
 * Drops index signatures and keeps the named members.
 * `HTMLFormElement` has `[name: string]: any` for its named controls, and `Omit` over a type like that loses every named property.
 */
export type KnownKeys<T> = { [K in keyof T as string extends K ? never : number extends K ? never : K]: T[K] }
export type OnHandlerKeys<T> = { [P in keyof T]: P extends `on${string}` ? P : never }[keyof T]

/**
 * A subset of CSSStyleDeclaration containing only the individual CSS style properties.
 *
 * Only string keys: the declaration's numeric index would otherwise let a plain string through, which throws on assignment (#549).
 */
export type InlineStyle = {
	[K in keyof CSSStyleDeclaration as K extends string
		? CSSStyleDeclaration[K] extends string ? K extends 'cssText' ? never : K : never
		: never]?: string
}
