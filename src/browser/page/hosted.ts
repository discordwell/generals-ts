// The games that the program on this machine has found (tools/host/search.ts). Its address has a ticket at the end, and for that this page alone gets the files, from a port of their own (tools/host/files.ts).

import type { Games } from './folders.ts'

/** Of this tab, which gets the files again when it is loaded again. */
const KEPT = 'files'

const [mark, port, ticket] = /~(\d+)\.([0-9a-f]{64})$/.exec(location.hash) ?? []
// Before anything else reads the address. It is good for one page, so what a browser's history has kept of it opens nothing.
if (mark) history.replaceState(history.state, '', location.href.slice(0, -mark.length).replace(/#$/, ''))

/** Null when nobody has looked for them, or found nothing. */
export async function gamesOfHost(): Promise<Games | null> {
  const from = mark ? { port, word: ticket } : (JSON.parse(sessionStorage.getItem(KEPT) ?? 'null') as { port: string; word: string } | null)
  if (from === null) return null
  const answer = await fetch(`http://127.0.0.1:${from.port}/${from.word}`).catch(() => null)
  // The program has ended, or was started again.
  if (!answer?.ok) {
    sessionStorage.removeItem(KEPT)
    return null
  }
  const { key, games } = (await answer.json()) as { key: string; games: Games }
  sessionStorage.setItem(KEPT, JSON.stringify({ port: from.port, word: key }))
  return games
}

/** Whoever has several copies of the game, for mods, may want another one than the program has found. It stays with that where the browser gives the folder again. */
const OWN = 'own folder'
export const hasOwnFolder = (): boolean => localStorage.getItem(OWN) !== null
export const keepOwnFolder = (): void => localStorage.setItem(OWN, 'true')

/** Which parts of its files a game reads until it is ready: the next start has them at once (disk.ts). */
const readIn = (isGenerals = false): string => `read ${isGenerals ? 'generals' : 'zeroHour'}`
export const readLast = (isGenerals?: boolean): string[] => JSON.parse(localStorage.getItem(readIn(isGenerals)) ?? '[]') as string[]
export function rememberRead(read: string[], isGenerals?: boolean): void {
  if (read.length > 0) localStorage.setItem(readIn(isGenerals), JSON.stringify(read))
}
