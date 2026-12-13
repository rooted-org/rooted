/**
 * The first child of `parent` that's a text node holding exactly `text`.
 *
 * Throws a `NotFoundError`, the same error `removeChild` throws for a node that isn't a child, when there's no such text node.
 */
export function textChild(parent: Node, text: string): Text {
	for (const child of parent.childNodes) {
		if (child.nodeType === Node.TEXT_NODE && child.nodeValue === text) return child as Text
	}

	throw new DOMException(`There is no text node '${text}' to remove.`, 'NotFoundError')
}
