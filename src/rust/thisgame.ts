// What the page keeps of the things of the game in Rust by their numbers, or of their twins. In the next game others have these numbers, and particle systems are counted from 1 again.

const all: { clear(): void }[] = []

/** A map or a set that is empty at the beginning of each game and behind its end. */
export function ofThisGame<T extends { clear(): void }>(kept: T): T {
  all.push(kept)
  return kept
}
export const forgetGame = (): void => all.forEach(kept => kept.clear())
