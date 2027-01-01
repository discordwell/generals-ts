// Which programs this card has got since the page is there. The first picture with a new one takes it long, and the browser remembers those that it had once, also when a game behind it builds them anew.

const known = new Set<number>()

/** How many different ones there were. */
export const programsSoFar = (): number => known.size
/** Whoever builds one says so. */
export function hearOfProgram(...sources: readonly string[]): void {
  let hash = 0x811c9dc5
  for (const source of sources) for (let i = 0; i < source.length; i++) hash = Math.imul(hash ^ source.charCodeAt(i), 0x01000193)
  known.add(hash >>> 0)
}
