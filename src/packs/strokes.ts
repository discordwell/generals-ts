// What a form does to the text of a balance set, once the worker has said where the text speaks of a thing (form.ts). The text stays the one file: nothing here is kept beside it.

import { isEmpty, last, list, nodeAt, type Path, put, take, unlist } from './pen.ts'

/** Where the text speaks of a thing, by the paths of its entries */
export interface Spoken {
  /** The entry for exactly this, there already or not */
  into: Path
  /** Others that speak of a part of it, and of nobody else */
  same: readonly Path[]
  /** Those that speak of others too. `isBehind`: what they say counts more than what stands in `into`. */
  wider: readonly { path: Path; isBehind: boolean }[]
  /** What a ban or a limit calls it */
  name: string
  bans: readonly { path: Path; name: string; /** Whom else this word means: they stay banned. */ rest: readonly string[] }[]
  limits: readonly Path[]
}
/** Where one of its numbers stands below such an entry */
export interface Place {
  path: Path
  /** Other words for just the same: of somebody with one weapon `primary: { damage }` and `damage` */
  alike: readonly Path[]
  /** Words that mean it among others, as `damage` for all of his weapons */
  over: readonly Path[]
}

/** `written`: as it stands in a file. `isOwn`: it is the game's own number, of which nothing has to be said unless somebody else's entry says another one. */
export function write(text: string, { into, same, wider }: Spoken, { path, alike, over }: Place, written: string, isOwn: boolean): string {
  const ways = [path, ...alike], says = (entry: Path, all: readonly Path[]): boolean => !isEmpty(text) && all.some(way => nodeAt(text, [...entry, ...way]) !== null)
  for (const entry of same) for (const way of ways) text = take(text, [...entry, ...way])
  const others = wider.filter(({ path }) => says(path, [...ways, ...over]))
  if (isOwn && others.length === 0 && !says(into, over)) {
    for (const way of ways) text = take(text, [...into, ...way])
    return text
  }
  const way = ways.find(way => says(into, [way])) ?? path
  text = put(text, [...into, ...way], written)
  // What stands later counts.
  if (path.length > 1 && says(into, over)) text = last(text, [...into, path[0]!])
  return others.some(({ isBehind }) => isBehind) ? last(text, into) : text
}

export function ban(text: string, { into, name, bans }: Spoken, is: boolean): string {
  const beside = (word: string): Path => [...into.slice(0, -1), word]
  if (is) return list(text, beside('ban'), name)
  for (const { path, name, rest } of bans) {
    text = unlist(text, path, name)
    for (const one of rest) text = list(text, path, one)
  }
  return text
}
/** So many at once, or null for any number */
export function limit(text: string, { into, name, limits }: Spoken, most: number | null): string {
  const path = [...into.slice(0, -1), 'limit', name]
  for (const other of limits) if (most === null || other.join('\n') !== path.join('\n')) text = take(text, other)
  return most === null ? text : put(text, path, String(most))
}
