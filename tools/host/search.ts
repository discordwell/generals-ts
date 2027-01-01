// Where the two games lie on this machine: where they were last time, where Windows and Steam have written down that they are, where the system finds them by their names, and at last wherever they may be, likely folders first.
// It ends at the first place where both are whole: with archives of the right names that begin as archives do and are as long as they say. Of a file no more than its first eight bytes are read, and no link is followed.

import { spawn } from 'node:child_process'
import { mkdtempSync, realpath as realpathOf } from 'node:fs'
import { open, readdir, readFile, rm, stat } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, join, sep } from 'node:path'
import { promisify } from 'node:util'
import { addGames, findGames, type GameFile, GAMES, type Games, playable } from '../../src/browser/page/folders.ts'
import { canHoldGame, type Entry, search } from '../../src/browser/page/search.ts'

/** Looks for links itself. The one of node:fs/promises asks the system, which knows no way to some disks (of memory, or encrypted ones) and may write a name in other letters than the folder has it. */
export const realpath = promisify(realpathOf)

/** What is asked of the machine. A test invents one in a folder. */
export interface Machine {
  system: NodeJS.Platform
  home: string
  /** Where a path of this system lies. */
  at(path: string): string
  /** What a program says, or '' when it is not there or has nothing to say. */
  ask(program: string, words: string[]): Promise<string>
  /** What Windows' registry knows of the games and of Steam, as `reg export` writes it. */
  registry(): Promise<string>
}

/** Whoever hosts would rather choose the folder than wait longer, in milliseconds. */
const LONGEST = 60_000
/** A program of the system, or a disk of the network that is not there, may not answer. */
const PATIENCE = 4000

const ask = (program: string, words: string[]): Promise<string> => new Promise(resolve => {
  const child = spawn(program, words, { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true, timeout: PATIENCE })
  let said = ''
  child.stdout.setEncoding('utf8').on('data', (piece: string) => (said += piece))
  child.once('error', () => resolve('')).once('close', () => resolve(said))
})

/** Of these all that is below them is read. */
const KEYS = ['Electronic Arts', 'EA Games', 'Origin Games', 'Valve\\Steam', 'Microsoft\\Windows\\CurrentVersion\\Uninstall'].flatMap(key => [`HKLM\\SOFTWARE\\WOW6432Node\\${key}`, `HKLM\\SOFTWARE\\${key}`, `HKCU\\SOFTWARE\\${key}`])
/** Into files, since what reg.exe says in a window has lost all letters that the window does not know. */
async function registry(): Promise<string> {
  const folder = mkdtempSync(join(tmpdir(), 'generals-'))
  const texts = await Promise.all(KEYS.map(async (key, i) => {
    const file = join(folder, `${i}.reg`)
    await ask(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'reg.exe'), ['export', key, file, '/y'])
    return readFile(file, 'utf16le').catch(() => '')
  }))
  await rm(folder, { recursive: true, force: true })
  return texts.join('\n')
}

export const thisMachine: Machine = { system: process.platform, home: homedir(), at: path => path, ask, registry }

const GAME = /generals|zero.?hour|first.?decade|command.*conquer/i
/** Steam's console puts what it fetches into a folder with the number of the game: Generals and Zero Hour. */
const FETCHED = /^app_(2229870|2732960)$/
const MARK = /^ini(zh)?\.big$/i
/** Where all of a game lies, when this is one of the parts into which the console cuts it. */
const wholeOf = (folder: string): string => (/^depot_\d+$/.test(basename(folder)) ? dirname(folder) : folder)

const namesIn = (folder: string): Promise<string[]> => readdir(folder).catch(() => [])
const textOf = (file: string): Promise<string> => readFile(file, 'utf8').catch(() => '')
const isPath = (text: string): boolean => /^([a-z]:[\\/]|\/)/i.test(text)
const unquoted = (text: string): string => text.replace(/\\(.)/g, '$1')

/** Paths that Windows has written down: of the games, and of Steam. */
async function writtenByWindows({ at, registry }: Machine): Promise<{ games: string[]; steams: string[] }> {
  const games: string[] = []
  const steams: string[] = []
  let key = ''
  for (const line of (await registry()).split(/\r?\n/)) {
    if (line.startsWith('[')) key = line
    const [, name = '', value = ''] = /^"((?:[^"\\]|\\.)*)"="((?:[^"\\]|\\.)*)"$/.exec(line) ?? []
    const path = unquoted(value)
    if (!isPath(path)) continue
    if (/\\Valve\\Steam\]$/i.test(key)) {
      if (/^(Steam|Install)Path$/i.test(name)) steams.push(at(path))
    } else if (GAME.test(key) || GAME.test(path)) games.push(at(path))
  }
  return { games, steams }
}

/** Where Steam keeps itself, beside what the registry says. */
const STEAMS: Partial<Record<NodeJS.Platform, string[]>> = {
  darwin: ['Library/Application Support/Steam'],
  linux: ['.local/share/Steam', '.steam/steam', '.steam/root', '.var/app/com.valvesoftware.Steam/.local/share/Steam', '.var/app/com.valvesoftware.Steam/data/Steam', 'snap/steam/common/.local/share/Steam'],
}
/** Below Steam's own folder: where its console puts what it fetches, when that is not beside its games. */
const CONSOLES = ['Steam.AppBundle/Steam/Contents/MacOS', 'ubuntu12_32']

async function librariesOf(steams: string[], { at }: Machine): Promise<string[]> {
  const libraries = await Promise.all(steams.map(async steam => {
    const list = await textOf(join(steam, 'steamapps/libraryfolders.vdf'))
    return [steam, ...CONSOLES.map(folder => join(steam, folder)), ...[...list.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(([, text]) => unquoted(text!)).filter(isPath).map(at)]
  }))
  return [...new Set(libraries.flat())]
}

/** Where programs that run games of Windows keep the disks that they invent. */
const BOTTLES: Partial<Record<NodeJS.Platform, string[]>> = {
  darwin: ['Library/Application Support/CrossOver/Bottles', 'Library/Containers/com.isaacmarovitz.Whisky/Bottles', '.wine', 'Library/PlayOnMac/wineprefix', 'Games', 'Applications'],
  linux: ['.wine', '.local/share/wineprefixes', '.PlayOnLinux/wineprefix', 'Games', '.local/share/bottles/bottles', '.var/app/com.usebottles.bottles/data/bottles/bottles', '.cxoffice'],
}
/** Of the folders at the top of Linux those in which nobody puts a game. */
const SYSTEM = new Set(['bin', 'boot', 'dev', 'etc', 'home', 'lib', 'lib32', 'lib64', 'libx32', 'lost+found', 'proc', 'root', 'run', 'sbin', 'snap', 'sys', 'tmp', 'usr', 'var'])

/** Windows' disks, those of others that are plugged in, and folders beside the player's own. */
async function disksOf({ system, at }: Machine): Promise<string[]> {
  if (system === 'win32') {
    const letters = [...'CDEFGHIJKLMNOPQRSTUVWXYZ'].map(letter => at(`${letter}:\\`))
    const areThere = await Promise.all(letters.map(disk => Promise.race([stat(disk).then(() => true, () => false), new Promise<false>(resolve => setTimeout(resolve, PATIENCE, false).unref())])))
    return letters.filter((_, i) => areThere[i])
  }
  if (system === 'darwin') return [at('/Volumes'), at('/Applications'), at('/Users/Shared')]
  return [at('/run/media'), ...(await namesIn(at('/'))).filter(name => !SYSTEM.has(name)).map(name => at(`/${name}`))]
}

/** By the system's own list of all names. */
async function named({ system, at, ask }: Machine): Promise<string[]> {
  const said = system === 'darwin' ? await Promise.all(['INIZH.big', 'INI.big'].map(name => ask('mdfind', ['-name', name]))) : system === 'linux' ? [await ask('locate', ['-i', '-b', '\\INIZH.big', '\\INI.big'])] : []
  return [...new Set(said.join('\n').split('\n').filter(path => MARK.test(basename(path)) && !path.includes('/.Trash')).map(path => wholeOf(dirname(path))))].map(at)
}

/** Folders of the disk for the search, each of them once. `say` hears which part of the work is done. */
function reader(say: (part: number) => void): (path: string, share: number) => Promise<Entry | null> {
  const known = new Set<string>()
  let done = 0
  const folderAt = (path: string, name: string, share: number): Entry => ({
    name,
    async *list() {
      const entries = await readdir(path, { withFileTypes: true }).catch(() => []) // Not everything is for everybody.
      const folders = entries.filter(entry => entry.isDirectory() && !known.has(join(path, entry.name)))
      const count = folders.filter(({ name }) => canHoldGame(name)).length
      if (count === 0) say((done += share))
      yield [
        ...entries.filter(entry => entry.isFile()).map(({ name }): Entry => ({
          name,
          async read() {
            const source = join(path, name)
            const { size, mtimeMs } = await stat(source)
            return { size, time: mtimeMs, source }
          },
        })),
        ...folders.map(({ name }) => folderAt(join(path, name), name, share / count)),
      ]
    },
  })
  return async (path, share) => {
    const real = await realpath(path).then(async real => ((await stat(real)).isDirectory() ? real : dirname(real)), () => null)
    if (real === null || known.has(real)) return null
    known.add(real)
    return folderAt(real, basename(real), share)
  }
}

/** The folders in which the files of the games lie. */
export const foldersOf = ({ zeroHour, generals }: Games): string[] => [...new Set([zeroHour, generals].flatMap(files => files ?? []).map(({ path, source }) => wholeOf((source as string).slice(0, -path.length - 1))))]

/** `last` is what foldersOf said the last time. `say` hears from 0 to 1 how far it has come where it takes time. When `signal` is aborted it returns what it has, also when a disk or a program does not answer. */
export async function findOnMachine(machine: Machine, last: string[], say: (part: number) => void, signal: AbortSignal): Promise<Games> {
  const games: Games = { zeroHour: null, generals: null }
  const ended = AbortSignal.any([signal, AbortSignal.timeout(LONGEST)])
  let isOver = false
  // Folders that are being read when it ends go on being read.
  const tell = (part: number): void => void (isOver || say(part))
  if (!ended.aborted) await Promise.race([lookThrough(machine, last, tell, ended, games), new Promise(resolve => ended.addEventListener('abort', resolve))])
  isOver = true
  return { ...games }
}

/** Whether one of the game's own archives is none or was cut off, as src/browser/page/whole.ts says it to a player. What a disk does not give is not broken. */
async function isBroken(files: readonly GameFile[]): Promise<boolean> {
  const own = files.filter(({ path }) => /^[a-z][^/]*\.big$/i.test(path))
  const broken = await Promise.all(own.map(async ({ source, size }) => {
    const file = await open(source as string).catch(() => null)
    if (file === null) return false
    const head = Buffer.alloc(8)
    return file.read(head, 0, 8, 0).then(() => head.toString('latin1', 0, 4) !== 'BIGF' || head.readUInt32LE(4) > size, () => false).finally(() => file.close())
  }))
  return broken.includes(true)
}

/** Puts what it finds into `games`. */
async function lookThrough(machine: Machine, last: string[], say: (part: number) => void, ended: AbortSignal, games: Games): Promise<void> {
  const { system, home } = machine
  const isWhole = (): boolean => playable(games).includes('zeroHour')
  /** Where broken copies lie, and the first of them: it is better than none, and the page says what is wrong with it. */
  const broken: string[] = []
  let first: Games | null = null
  const look = async (places: string[], say: (part: number) => void = () => {}): Promise<void> => {
    while (!ended.aborted) {
      const entryAt = reader(say)
      const entries: Entry[] = []
      for (const place of places) entries.push(...[await entryAt(place, 1 / places.length)].filter(entry => entry !== null))
      const found = new AbortController()
      await search(entries, (files: GameFile[]) => {
        addGames(games, findGames(files.filter(({ source }) => !broken.some(folder => (source as string).startsWith(folder + sep)))))
        if (isWhole()) found.abort()
      }, AbortSignal.any([ended, found.signal]))
      if (!isWhole()) return
      const states = await Promise.all(GAMES.map(game => isBroken(games[game] ?? [])))
      if (!states.includes(true)) return
      first ??= { ...games }
      for (const [i, game] of GAMES.entries()) {
        if (!states[i]) continue
        broken.push(...foldersOf({ zeroHour: null, generals: null, [game]: games[game] }))
        games[game] = null
      }
    }
  }
  ended.addEventListener('abort', () => !isWhole() && first && Object.assign(games, first))
  await lookInTurn()
  if (!isWhole() && first) Object.assign(games, first)

  async function lookInTurn(): Promise<void> {
    await look(last)
    const isKnown = playable(games).length > 0 && first === null
    if (isWhole()) return

    const inHome = (folders: string[] = []): string[] => folders.map(folder => join(home, folder))
    const written = system === 'win32' ? await writtenByWindows(machine) : { games: [], steams: [] }
    const libraries = await librariesOf([...written.steams, ...inHome(STEAMS[system])], machine)
    const bySteam = (await Promise.all(libraries.flatMap(library => ['steamapps/common', 'steamapps/content'].map(async folder => {
      const names = await namesIn(join(library, folder))
      return names.filter(name => GAME.test(name) || FETCHED.test(name)).map(name => join(library, folder, name))
    })))).flat()
    await look([...written.games, ...bySteam])
    if (!isWhole() && !ended.aborted) await look(await named(machine))
    // Whoever has only the first game does not wait each time.
    if (isWhole() || isKnown || ended.aborted) return
    await look([...libraries.map(library => join(library, 'steamapps/compatdata')), ...inHome(BOTTLES[system]), ...(await disksOf(machine)), home], say)
  }
}
