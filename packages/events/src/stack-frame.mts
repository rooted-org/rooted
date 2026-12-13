/** Where a stack frame points: the script's URL and the position in it. */
export type StackFrame = { filename: string, lineno: number, colno: number }

// V8 (Chrome, Edge, Node): `at name (url:1:2)`, `at async name (url:1:2)`, `at url:1:2`
const v8Frame = /^\s*at\s+(?:.*\()?(.+?):(\d+):(\d+)\)?$/
// SpiderMonkey and JavaScriptCore (Firefox, Safari): `name@url:1:2`, `@url:1:2`.
// The first @ separates the name, because a URL can have one too (vite's /@fs/ paths).
const geckoFrame = /^[^@\s]*@(.+):(\d+):(\d+)$/

/**
 * @internal
 * Reads the first frame of an `Error.stack` that points at a script, in the formats V8, SpiderMonkey and JavaScriptCore write.
 * Lines that aren't frames, like V8's leading `Error: message` line or `at <anonymous>`, are skipped.
 */
export function parseFirstStackFrame(stack: string | undefined): StackFrame | undefined {
	if (!stack) return undefined
	for (const line of stack.split('\n')) {
		const match = v8Frame.exec(line) ?? geckoFrame.exec(line.trim())
		if (match) return { filename: match[1], lineno: Number(match[2]), colno: Number(match[3]) }
	}
	return undefined
}
