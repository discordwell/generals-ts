// The prints (src/editor/alike.ts) of the maps in an archive of the game, and what is said of a pack with one of them, or with one of its sounds. In the page's worker (alikeworker.ts) and for authors at the command line (tools/pack.ts).

import { type Print, printOf } from '../../../editor/alike.ts'
import { readMap } from '../../../formats/map.ts'
import type { Files, Said } from '../../../packs/pack.ts'
import { sortOf } from '../../../packs/assets.ts'
import { type Game, type GameFile, NAMES } from '../folders.ts'
import { isOwn, tableOf } from '../mods.ts'

/** A map of the game by its folder */
export interface TheirMap { readonly game: Game; readonly folder: string }
export type Printed = TheirMap & { readonly print: Print }
/** One out of which somebody has made his. `isTurned`: his is turned or mirrored, and then there are no changes to send: all of it has changed. */
export type Behind = TheirMap & { readonly isTurned: boolean }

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

/** What is said in the game lies in archives with the name of its language. */
const SPOKEN = /^(zh_generals\/)?(audio|speech)?(english|german2?|french|italian|spanish|polish|korean|chinese|brazilian|russian|japanese)(zh)?\.big$/i
/** The sounds and voices among these files that are the game's own, to the byte, each with a sentence. Pictures and models of the game have another form than those of a pack. */
export async function theirSounds(files: Files, games: readonly (readonly GameFile[] | null)[]): Promise<Said[]> {
  const bySize = new Map<number, [path: string, bytes: Uint8Array][]>(), said: Said[] = []
  for (const [path, bytes] of files) if (sortOf(path) === 'sound') (bySize.get(bytes.length) ?? bySize.set(bytes.length, []).get(bytes.length)!).push([path, bytes])
  if (bySize.size > 0) for (const archive of games.flatMap(all => all ?? []).filter(one => isOwn(one) || SPOKEN.test(one.path))) {
    for (const { offset, size } of await tableOf(archive) ?? []) for (const [path, bytes] of bySize.get(size) ?? []) {
      if (said.some(({ file }) => file === path)) continue
      const theirs = await pieceOf(archive, offset, size)
      if (bytes.every((byte, n) => byte === theirs[n])) said.push({ file: path, line: 1, text: 'it is a sound out of the game, which is Electronic Arts\'. It cannot go out to others' })
    }
  }
  return said
}

/** The maps of a pack that nobody may give to others, each with a sentence. `behind` says out of which of the game's a map was made. */
export async function theirsIn(maps: Files, behind: (map: Uint8Array) => Promise<readonly TheirMap[]>): Promise<Said[]> {
  const said: Said[] = []
  for (const [path, bytes] of maps) if (/\.map$/i.test(path)) {
    const found = await behind(bytes).catch((error: Error) => error), [nearest] = found instanceof Error ? [] : found
    if (found instanceof Error) said.push({ file: `maps/${path}`, line: 1, text: `nobody can say whether it is one of the game's, so it cannot go out to others: ${found.message}` })
    if (nearest) said.push({ file: `maps/${path}`, line: 1, text: `it has too much of "${nearest.folder}" from ${NAMES[nearest.game]} in it, which is Electronic Arts'. It cannot go out to others. Make the mission in the editor out of the map in your game, and only your changes go out` })
  }
  return said
}
