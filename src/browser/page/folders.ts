// What the player has given: folders with everything in them, wherever the two games lie inside. Only the lists are read here.

/** A file with its path from the folder that was chosen, with / between the names. */
export interface GameFile {
  readonly path: string
  readonly size: number
  readonly time: number
  /** Where its bytes are: on the player's disk, or at an address of the program on the same machine that has found it (hosted.ts). */
  readonly source: File | string
}

export type Game = 'zeroHour' | 'generals'
export type Games = Record<Game, GameFile[] | null>

/** Archives without which the game has no rules, models, maps or windows, and the last two, without which it ends at once as the original does (GameEngine::init). It plays without those that only sound or speak. */
const ZERO_HOUR = ['INIZH.big', 'WindowZH.big', 'W3DZH.big', 'TexturesZH.big', 'TerrainZH.big', 'MapsZH.big', 'GensecZH.big', 'MusicZH.big']
const GENERALS = ['INI.big', 'Window.big', 'W3D.big', 'Textures.big', 'Terrain.big', 'Maps.big', 'Gensec.big', 'Music.big']

const leafOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1)
const folderOf = (path: string): string => path.slice(0, path.length - leafOf(path).length)

/** All folders in which `mark` lies, the least deep one first. */
function foldersWith(files: readonly GameFile[], mark: string): string[] {
  return files.filter(({ path }) => leafOf(path).toLowerCase() === mark).map(({ path }) => folderOf(path)).sort((a, b) => a.split('/').length - b.split('/').length)
}

const under = (files: readonly GameFile[], folder: string): GameFile[] =>
  files.filter(({ path }) => path.startsWith(folder)).map(file => ({ ...file, path: file.path.slice(folder.length) }))

const namesIn = (files: readonly GameFile[]): Set<string> => new Set(files.filter(({ path }) => !path.includes('/')).map(({ path }) => path.toLowerCase()))

/** Steam's console puts each part of a game into a folder of its own, all beside each other: app_1/depot_2, app_1/depot_3. */
const joined = (file: GameFile): GameFile => (/(^|\/)depot_\d+\//i.test(file.path) ? { ...file, path: file.path.replace(/(^|\/)depot_\d+\//gi, '$1') } : file)

/** Finds both games among the files. Zero Hour has archives whose names end in ZH, and one edition has a second INIZH.big in Data\INI, which is no game. */
export function findGames(files: readonly GameFile[]): Games {
  // macOS writes a file of its own beside each one on a foreign disk.
  const real = files.filter(({ path }) => !leafOf(path).startsWith('._')).map(joined)
  const best = (mark: string, wanted: readonly string[]): string | undefined => {
    const count = (folder: string): number => {
      const names = namesIn(under(real, folder))
      return wanted.filter(name => names.has(name.toLowerCase())).length
    }
    return foldersWith(real, mark).map(folder => [folder, count(folder)] as const).reduce<readonly [string, number] | undefined>((a, b) => (a && a[1] >= b[1] ? a : b), undefined)?.[0]
  }
  const zeroHour = best('inizh.big', ZERO_HOUR)
  const generals = best('ini.big', GENERALS)
  const own = zeroHour === undefined ? null : under(real, zeroHour)
  return {
    // A folder of Generals inside of Zero Hour's is mounted by itself, or its archives would be opened twice.
    zeroHour: own && generals !== undefined && generals !== zeroHour && generals.startsWith(zeroHour!) ? own.filter(({ path }) => !path.startsWith(generals.slice(zeroHour!.length))) : own,
    generals: generals === undefined ? null : under(real, generals),
  }
}

/** The archives that a game lacks. */
export function missingArchives(game: Game, files: readonly GameFile[]): string[] {
  const names = namesIn(files)
  return (game === 'zeroHour' ? ZERO_HOUR : GENERALS).filter(name => !names.has(name.toLowerCase()))
}

/** Those in which the game was sold. Others are known by the archives that they bring too. */
export const LANGUAGES: ReadonlySet<string> = new Set(['english', 'german', 'french', 'spanish', 'italian', 'korean', 'chinese', 'brazilian', 'polish'])

/** The language in which the player's copy is: the archive with its texts is named after it, NAME.big, and those with its speech and sounds too, SpeechNAME.big and AudioNAME.big. Null: nothing has the texts. */
export function languageOf(files: readonly GameFile[], end: '.big' | 'zh.big'): string | null {
  const names = new Set(files.map(({ path }) => path.toLowerCase()))
  const languages = [...names].filter(name => name.endsWith(end) && (LANGUAGES.has(name.slice(0, -end.length)) || names.has(`speech${name}`) || names.has(`audio${name}`))).map(name => name.slice(0, -end.length))
  return languages.find(language => language !== '' && language !== 'english') ?? (names.has(`english${end}`) ? 'english' : null) // Whoever has another one beside it has chosen that.
}

/** What can be played. Zero Hour reads the archives of Generals too. */
export function playable({ zeroHour, generals }: Games): Game[] {
  if (generals === null || missingArchives('generals', generals).length > 0) return []
  return zeroHour === null || missingArchives('zeroHour', zeroHour).length > 0 ? ['generals'] : ['zeroHour', 'generals']
}

const lack = (game: Game, files: GameFile[] | null): number => (files === null ? Infinity : missingArchives(game, files).length)
export const GAMES: readonly Game[] = ['zeroHour', 'generals']
export const NAMES: Record<Game, string> = { zeroHour: 'Zero Hour', generals: 'Generals' }

/** A game takes the place of the one that was chosen before, unless it lacks more. */
export function replaceGames(games: Games, found: Games): void {
  for (const game of GAMES) if (lack(game, found[game]) <= lack(game, games[game])) games[game] = found[game]
}

/** Of two copies on one disk the one that was found first stays, unless it lacks more. */
export function addGames(games: Games, found: Games): void {
  for (const game of GAMES) if (lack(game, found[game]) < lack(game, games[game])) games[game] = found[game]
}

/** 2027-01-01: asked for: what one can play with the first game alone, and that multiplayer wants Zero Hour. */
export const ONLY_GENERALS = 'Only Generals is here. You can play its missions and skirmishes. Multiplayer needs Zero Hour.'

/** One line that names what is not there and says what to do, or nothing. */
export function missingLine(games: Games): string {
  if (games.zeroHour === null) {
    if (playable(games).length > 0) return ONLY_GENERALS
  } else if (games.generals === null) return 'Zero Hour needs Generals too. Install it, or choose the folder in which both lie.'
  const names = GAMES.flatMap(game => (games[game] ? missingArchives(game, games[game]) : []))
  return names.length === 0 ? '' : `Missing: ${inShort(names)}. Install the game again, or let Steam check its files.`
}

/** The first of them, and how many more there are. */
export const inShort = (names: readonly string[]): string => names.slice(0, 3).join(', ') + (names.length > 3 ? ` and ${names.length - 3} more` : '')
