// The thread that looks for the game's files, hands them to the browser on this machine and opens that. The one with the rooms, which everybody reaches, knows nothing of them but the address.

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { parentPort } from 'node:worker_threads'
import { GAMES, type Games, NO_GAME, playable } from '../../src/browser/page/folders.ts'
import { keepFaults } from './faults.ts'
import { type Kept, shareFiles } from './files.ts'
import { addressHere } from './here.ts'
import { openPage } from './machine.ts'
import { findOnMachine, foldersOf, thisMachine } from './search.ts'

export type FromGames =
  /** It takes longer, and this part is done, from 0 to 1. */
  | { kind: 'looks'; part: number }
  /** `address` is where the files are, '' when nothing was found. `folders`: that of Zero Hour and that of Generals, when the first one is whole and each lies in one folder. Else none. */
  | { kind: 'ready'; address: string; folders: string[] }
  /** No browser has opened by itself. */
  | { kind: 'unopened'; path: string }
export type ToGames =
  /** It has looked long enough. */
  | { kind: 'enough' }
  /** In the browser of whoever sits here. `path` is that of a room, with #generals for one of the first game. */
  | { kind: 'open'; path: string }

/** Milliseconds between two looks at how far it has come. */
const LOOK = 100
/** After so many the window says that it looks, and a key ends it: a disk of the network that is gone may keep it waiting. */
const SOON = 1500

export interface GamesOptions {
  /** The origin of the page. */
  page: string
  /** That of Here. */
  word: string
  /** Where the address of the files is kept for the next start, in case that this program does not end by the key Q. A page that is open then reads on. */
  place: string
}

function read<T>(file: string): T | null {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T
  } catch {
    return null // The first time.
  }
}

export async function handOutGames(folder: string, { page, word, place }: GamesOptions): Promise<void> {
  keepFaults(folder)
  const say = (message: FromGames): void => parentPort!.postMessage(message)
  const enough = new AbortController()
  let open = (path: string): void => void waiting.push(path)
  const waiting: string[] = []
  parentPort!.on('message', (message: ToGames) => {
    if (message.kind === 'enough') enough.abort()
    else open(message.path)
  })

  const kept = join(folder, 'games.json')
  const last = read<string[]>(kept) ?? []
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
  const share = GAMES.some(game => games[game]) ? await shareFiles(games, page, read<Kept>(place)) : null
  try {
    rmSync(place, { force: true }) // An old file would keep its rights.
    mkdirSync(dirname(place), { recursive: true })
    if (share) writeFileSync(place, JSON.stringify(share.kept), { mode: 0o600 })
  } catch {} // Then a page that is open at the next crash has to be loaded again.
  open = path => {
    const address = addressHere(page, word, path)
    void openPage(`${address}${address.includes('#') ? '' : '#'}${share?.ticket() ?? NO_GAME}`).then(isOpen => isOpen || say({ kind: 'unopened', path }))
  }
  // A fault with one file must not end the game that is on.
  process.on('uncaughtException', console.error)
  const [zeroHour, generals] = [foldersOf({ ...games, generals: null }), foldersOf({ ...games, zeroHour: null })]
  say({ kind: 'ready', address: share?.address ?? '', folders: playable(games).includes('zeroHour') && zeroHour.length === 1 && generals.length < 2 ? [...zeroHour, ...generals] : [] })
  waiting.forEach(open)
}
