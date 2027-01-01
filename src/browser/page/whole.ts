// Whether the player's archives are whole, as far as their heads say, and in one sentence what is lacking and what to do. Nothing of it holds up a game: whoever presses Play gets one, if it starts.

import { type GameFile, GAMES, type Games, inShort, LANGUAGES, languageOf } from './folders.ts'

/** An archive begins with BIGF and its own length. */
const HEAD = 8
const isArchive = ({ path }: GameFile): boolean => /^[a-z][^/]*\.big$/i.test(path) // Mods begin with other signs, and some of their archives are made by tools that say nothing true there.

type State = 'whole' | 'damaged' | 'unreadable'
async function stateOf({ source, size }: GameFile): Promise<State> {
  if (size < 2 * HEAD) return 'damaged'
  try {
    const bytes = typeof source === 'string' ? await fetch(`${source}?0-${HEAD}`).then(answer => (answer.ok ? answer.arrayBuffer() : Promise.reject(new Error(`status ${answer.status}`)))) : await source.slice(0, HEAD).arrayBuffer()
    const isOne = String.fromCharCode(...new Uint8Array(bytes, 0, 4)) === 'BIGF'
    return isOne && new DataView(bytes).getUint32(4, true) <= size ? 'whole' : 'damaged'
  } catch {
    return 'unreadable'
  }
}

const AGAIN = 'Install the game again, or let Steam check its files.'
/** What there is to say about files that are there, but not as the shop has delivered them, or ''. */
export async function damageLine(games: Games): Promise<string> {
  const files = GAMES.flatMap(game => games[game] ?? []).filter(isArchive)
  const states = await Promise.all(files.map(stateOf))
  const those = (state: State): string => inShort([...new Set(files.filter((_, i) => states[i] === state).map(({ path }) => path))].sort())
  if (states.includes('unreadable')) return `Cannot read ${those('unreadable')}. If the folder is in OneDrive or iCloud, set it to stay on this computer.`
  if (states.includes('damaged')) return `Damaged: ${those('damaged')}. ${AGAIN}`
  const played = games.zeroHour ?? games.generals ?? []
  // Without them the computer's armies stand still, and no room takes the player.
  if (games.zeroHour && !played.some(({ path }) => /^data\/scripts\/.*\.scb$/i.test(path))) return 'Missing: the folder Data. Copy the whole folder of the game, not its archives alone.'
  if (languageOf(played, games.zeroHour ? 'zh.big' : '.big') === null) return `Missing: the texts, as in ${games.zeroHour ? 'EnglishZH' : 'English'}.big. ${AGAIN}`
  return ''
}

/** Whether the player has chosen the discs, or what was copied from them. */
export const isDisc = (files: readonly GameFile[]): boolean => files.some(({ path }) => /\.(cab|iso|mdf|nrg)$/i.test(path))

/** What lies in the folder of Zero Hour that the shop has not put there: the archives and rules of mods. Who plays with others needs the same rules as they have. */
export function foreignIn({ zeroHour }: Games): string[] {
  const languages = [...LANGUAGES, languageOf(zeroHour ?? [], 'zh.big') ?? ''].join('|')
  const own = new RegExp(`^(ini|window|w3d|textures|terrain|maps|gensec|music|audio|speech|shaders|patch(data|ini|window)?)?(${languages})?(zh)?\\.big$`, 'i')
  return (zeroHour ?? []).map(({ path }) => path).filter(path => (/^[^/]+\.big$/i.test(path) && !own.test(path)) || /^data\/ini\/.*\.ini$/i.test(path))
}
