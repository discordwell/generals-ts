// The thread that looks for the game's files, hands them to the browser on this machine and opens that. The one with the rooms, which everybody reaches, knows nothing of them but the address.

import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parentPort } from 'node:worker_threads'
import { GAMES, type Games, playable } from '../../src/browser/page/folders.ts'
import { shareFiles } from './files.ts'
import { openPage } from './machine.ts'
import { findOnMachine, foldersOf, thisMachine } from './search.ts'

export type FromGames =
  /** It takes longer, and this part is done, from 0 to 1. */
  | { kind: 'looks'; part: number }
  /** `address` is where the files are, '' when nothing was found. */
  | { kind: 'ready'; address: string }
export type ToGames =
  /** It has looked long enough. */
  | { kind: 'enough' }
  /** In the browser of whoever sits here. `path` is that of a room, with #generals for one of the first game. */
  | { kind: 'open'; path: string }

/** Milliseconds between two looks at how far it has come. */
const LOOK = 100
/** After so many the window says that it looks, and a key ends it: a disk of the network that is gone may keep it waiting. */
const SOON = 1500

/** `page` is the origin of the page. */
export async function handOutGames(folder: string, page: string): Promise<void> {
  const say = (message: FromGames): void => parentPort!.postMessage(message)
  const enough = new AbortController()
  let open = (path: string): void => void waiting.push(path)
  const waiting: string[] = []
  parentPort!.on('message', (message: ToGames) => {
    if (message.kind === 'enough') enough.abort()
    else open(message.path)
  })

  const kept = join(folder, 'games.json')
  let last: string[] = []
  try {
    last = JSON.parse(readFileSync(kept, 'utf8')) as string[]
  } catch {} // The first time.
  let said = performance.now()
  const soon = setTimeout(say, SOON, { kind: 'looks', part: 0 } satisfies FromGames)
  const games: Games = await findOnMachine(thisMachine, last, part => {
    if (performance.now() - said < LOOK) return
    said = performance.now()
    say({ kind: 'looks', part })
  }, enough.signal)
  clearTimeout(soon)
  try {
    writeFileSync(kept, JSON.stringify(foldersOf(games)))
  } catch {} // Then it looks anew the next time.

  // Of a game that is not whole the page only says what is missing.
  if (!playable(games).includes('zeroHour')) for (const game of GAMES) if (!playable(games).includes(game)) games[game] = games[game]?.filter(({ path }) => /^[^/]+\.big$/i.test(path)) ?? null
  const share = GAMES.some(game => games[game]) ? await shareFiles(games, page) : null
  open = path => {
    const address = `${page}/${path}`
    openPage(share ? `${address}${address.includes('#') ? '' : '#'}${share.ticket()}` : address)
  }
  // A fault with one file must not end the game that is on.
  process.on('uncaughtException', console.error)
  say({ kind: 'ready', address: share?.address ?? '' })
  waiting.forEach(open)
}
