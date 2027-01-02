/** An element with a text, and never with HTML: what stands in it may come from a stranger. */
export function made<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', kind = ''): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)
  if (text !== '') element.textContent = text
  if (kind !== '') element.className = kind
  return element
}
