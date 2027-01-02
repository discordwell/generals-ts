// Out of which of the game's maps somebody has made his: the prints (src/editor/alike.ts) of all maps of both games, from the player's own archives. Making them takes some seconds, so they stay in the browser, and nothing of them goes anywhere else.

import { type Print, printOf, TheirMaps } from '../../../editor/alike.ts'
import { readMap } from '../../../formats/map.ts'
import type { Game, GameFile, Games } from '../folders.ts'
import { isOwn } from '../mods.ts'
import { type Behind, type Printed, printArchive } from './theirprints.ts'

/** First the player's games, and then maps as their files are. What is on `besides` too does not count. */
export type ToAlike = { games: Games } | { id: number; map: Uint8Array; besides: Uint8Array | null }
export type FromAlike = { id: number; behind: Behind[] } | { id: number; why: string }

/** Another number, and the prints that lie there are made anew. */
const FORM = 2

const done = <T>(request: IDBRequest<T>): Promise<T> => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})
async function store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  const request = indexedDB.open('editor prints', 1)
  request.onupgradeneeded = () => void request.result.createObjectStore('archives')
  return (await done(request)).transaction('archives', mode).objectStore('archives')
}

async function printsOf(archive: GameFile, game: Game): Promise<Printed[]> {
  const key = [FORM, game, archive.path, archive.size, archive.time], kept = await store('readonly').then(all => done(all.get(key) as IDBRequest<Printed[] | undefined>)).catch(() => undefined)
  if (kept) return kept
  const made = await printArchive(archive, game)
  // A private window keeps nothing, and then they are made each time.
  await store('readwrite').then(all => done(all.put(made, key))).catch(console.warn)
  return made
}

let theirs: Promise<TheirMaps<Printed>> | null = null
async function read(games: Games): Promise<TheirMaps<Printed>> {
  const all: Printed[] = []
  for (const game of ['zeroHour', 'generals'] as const) for (const archive of games[game] ?? []) if (isOwn(archive)) all.push(...await printsOf(archive, game))
  return new TheirMaps(all)
}

const tell = (words: FromAlike): void => self.postMessage(words)
self.onmessage = async ({ data }: MessageEvent<ToAlike>) => {
  if ('games' in data) {
    theirs = read(data.games)
    return void theirs.catch(console.warn) // Whoever asks hears it.
  }
  const { id, map, besides } = data, print = (file: Uint8Array): Print => printOf(readMap(file))
  try {
    tell({ id, behind: (await theirs!).behind(print(map), besides ? print(besides) : undefined).map(({ game, folder, isTurned }) => ({ game, folder, isTurned })) })
  } catch (error) { tell({ id, why: (error as Error).message }) }
}
