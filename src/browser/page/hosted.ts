// The games that the program on this machine has found (tools/host/search.ts). Its address has a ticket at the end, and for that this page alone gets the files, from a port of their own (tools/host/files.ts).

import type { Notes } from '../disk.ts'
import { type Games, NO_GAME } from './folders.ts'
import { ofBrowser, ofTab } from './kept.ts'

/** Of this tab, which gets the files again when it is loaded again. */
export const KEPT = 'files'

const [mark, port, ticket] = /~(\d+)\.([0-9a-f]{64})$/.exec(location.hash) ?? (location.hash.endsWith(NO_GAME) ? [NO_GAME] : [])
/** The program has looked for them, and there are none. */
export const hasFoundNone = mark === NO_GAME
// Before anything else reads the address. It is good for one page, so what a browser's history has kept of it opens nothing.
if (mark) history.replaceState(history.state, '', location.href.slice(0, -mark.length).replace(/#$/, ''))

/** Null when nobody has looked for them, or found nothing. */
export async function gamesOfHost(): Promise<Games | null> {
  const from = ticket ? { port, word: ticket } : ofTab.read<{ port: string; word: string }>(KEPT)
  if (from === null) return null
  const answer = await fetch(`http://127.0.0.1:${from.port}/${from.word}`).catch(() => null)
  // The program has ended, or was started again.
  if (!answer?.ok) {
    ofTab.set(KEPT, null)
    return null
  }
  const { key, games } = (await answer.json()) as { key: string; games: Games }
  ofTab.set(KEPT, JSON.stringify({ port: from.port, word: key }))
  return games
}

/** Whoever has several copies of the game, for mods, may want another one than the program has found. It stays with that where the browser gives the folder again. */
const OWN = 'own folder'
export const hasOwnFolder = (): boolean => ofBrowser.get(OWN) !== null
export const keepOwnFolder = (): void => ofBrowser.set(OWN, 'true')

/** Which parts of its files a game reads until it is ready: the next start has them at once (disk.ts). */
const readIn = (isGenerals = false): string => `read ${isGenerals ? 'generals' : 'zeroHour'}`
export const readLast = (isGenerals?: boolean): string[] => ofBrowser.read<string[]>(readIn(isGenerals)) ?? []
export function rememberRead(read: string[], isGenerals?: boolean): void {
  if (read.length > 0) ofBrowser.set(readIn(isGenerals), JSON.stringify(read))
}

/** The same for each of the last maps, by the folder of the game. Whoever plays one of them again has its files at once. */
const MAPS = 'read maps'
export const mapsRead = (): Record<string, Notes> => ofBrowser.read<Record<string, Notes>>(MAPS) ?? {}
export const rememberMaps = (game: string, notes: Notes): void => ofBrowser.set(MAPS, JSON.stringify({ ...mapsRead(), [game]: notes }))
/** As in a browser in which nobody has played yet. */
export const forgetRead = (): void => { for (const key of [readIn(), readIn(true), MAPS]) ofBrowser.set(key, null) }
