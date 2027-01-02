// The prints (src/editor/alike.ts) of the maps in an archive of the game, and what is said of a pack with one of them. In the page's worker (alikeworker.ts) and for authors at the command line (tools/pack.ts).

import { type Print, printOf } from '../../../editor/alike.ts'
import { readMap } from '../../../formats/map.ts'
import type { Files, Said } from '../../../packs/pack.ts'
import { type Game, type GameFile, NAMES } from '../folders.ts'
import { tableOf } from '../mods.ts'

/** A map of the game by its folder */
export interface TheirMap { readonly game: Game; readonly folder: string }
export type Printed = TheirMap & { readonly print: Print }

async function pieceOf({ path, source }: GameFile, from: number, size: number): Promise<Uint8Array> {
  const to = from + size
  if (typeof source !== 'string') return new Uint8Array(await source.slice(from, to).arrayBuffer())
  const answer = await fetch(`${source}?${from}-${to}`)
  if (!answer.ok) throw new Error(`${path}: status ${answer.status}`)
  return new Uint8Array(await answer.arrayBuffer())
}
export async function printArchive(archive: GameFile, game: Game): Promise<Printed[]> {
  const made: Printed[] = []
  for (const { name, offset, size } of await tableOf(archive) ?? []) {
    if (/\.map$/i.test(name)) made.push({ game, folder: name.split('\\').at(-2) ?? '', print: printOf(readMap(await pieceOf(archive, offset, size))) })
  }
  return made
}

/** The maps of a pack that nobody may give to others, each with a sentence. `behind` says out of which of the game's a map was made. */
export async function theirsIn(maps: Files, behind: (map: Uint8Array) => Promise<readonly TheirMap[]>): Promise<Said[]> {
  const said: Said[] = []
  for (const [path, bytes] of maps) if (/\.map$/i.test(path)) {
    const [nearest] = await behind(bytes)
    if (nearest) said.push({ file: `maps/${path}`, line: 1, text: `it has too much of "${nearest.folder}" from ${NAMES[nearest.game]} in it, which is Electronic Arts'. It cannot go out to others. Make the mission in the editor out of the map in your game, and only your changes go out` })
  }
  return said
}
