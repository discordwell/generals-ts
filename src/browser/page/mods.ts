// Which of the player's files the game opens, and in which language they are. What lies in an archive tells it, and not its name: people rename them.
//
// A mod that only looks, reads or sounds otherwise is opened as the original opens it. One with other rules or other models is left out unless the player wants it, since only those with the same rules can play with each other.

import { type BigEntry, readBigEntries } from '../../formats/big.ts'
import type { GameFile } from './folders.ts'

/** What the game opens of a folder. */
export interface Opened {
  files: GameFile[]
  /** As it stands in the paths of the archives: Data\German. Null: nothing has the texts. */
  language: string | null
  /** Archives and files with other rules than the game's own, whether they are among `files` or not. */
  mods: string[]
}

/** The game's own, which are the same in each language. The second INIZH.big of some editions is never opened. */
const OWN = /^(zh_generals\/)?(audio|gensec|ini|maps|music|patch|patchdata|patchini|patchwindow|shaders|speech|terrain|textures|w3d|window)(zh)?\.big$|^data\/ini\/inizh\.big$/i
export const isOwn = ({ path }: GameFile): boolean => OWN.test(path)
/** Names as the shops give them. Mods begin with a sign or a number, to stand before all others. */
const PLAIN_NAME = /^(zh_generals\/)?(w3d)?[a-z]+\.big$/i
/** INI files that say how something looks, reads or sounds. All others have rules, and a room compares them. */
const LOOKS = /^data\/ini\/(mappedimages\/.*|(default\/)?(animation2d|audiosettings|commandmap(debug|demo)?|controlbarresizer|controlbarscheme|credits|drawgroupinfo|eva|gamelod|gamelodpresets|headertemplate|ingameui|language|miscaudio|mouse|music|shellmenuscheme|soundeffects|speech|video|voice|webpages|windowtransitions))\.ini$/
const hasRules = (path: string): boolean => (/^data\/ini\/.*\.ini$/.test(path) && !LOOKS.test(path)) || /^art\/w3d\/.*\.w3d$/.test(path) || /^data\/scripts\/(skirmish|multiplayer)scripts\.scb$/.test(path)
/** Another game on the same engine: its pictures and texts are nothing without its units. */
const hasUnits = (path: string): boolean => /^data\/ini\/object(\/.*)?\.ini$/.test(path)

/** The game itself lays these open in Data, where they go before all archives: so a mod whose scripts lie in its archive has computers that do nothing with its armies. Its launcher moves the game's own away, and here they count behind it. */
const LAID_OPEN = /^data\/(scripts|cursors|waterplane)\//

const plain = (path: string): string => path.toLowerCase().replaceAll('\\', '/')

/** Each archive is searched for each of them. */
const MOST_LANGUAGES = 100

/** Bytes that are read at first. The largest table of the game has 200 KB. */
const HEAD = 1 << 18
async function headOf(source: GameFile['source'], length: number): Promise<Uint8Array> {
  if (typeof source !== 'string') return new Uint8Array(await source.slice(0, length).arrayBuffer())
  const answer = await fetch(`${source}?0-${length}`)
  return new Uint8Array(answer.ok ? await answer.arrayBuffer() : new ArrayBuffer(0))
}
export async function tableOf({ source, size }: GameFile): Promise<BigEntry[] | null> {
  for (let length = Math.min(HEAD, size); length > 0; length = Math.min(4 * length, size)) {
    const bytes = await headOf(source, length)
    let isLonger = false
    const entries = readBigEntries((offset, count) => {
      isLonger ||= offset + count > bytes.length && bytes.length < size
      return bytes.subarray(offset, offset + count)
    })
    if (entries !== null || !isLonger || bytes.length < length || length === size) return entries
  }
  return null
}

/** How the line on the start page calls it: an archive, with its folder since an old one has the name of the game's own, or the folder of files that lie open. */
export const nameOfMod = (path: string): string => (/\.big$/i.test(path) ? path : path.slice(0, path.lastIndexOf('/')))

/** `withMods` opens all that the original would open. A file that cannot be read counts as none here: whoever needs it says so (whole.ts). */
export async function opened(files: readonly GameFile[], withMods: boolean): Promise<Opened> {
  /** What lies in each that is not the game's own. */
  const inArchives = new Map<GameFile, string[]>()
  await Promise.all(files.filter(({ path }) => /\.big$/i.test(path) && !OWN.test(path)).map(async file => {
    const table = await tableOf(file).catch(() => null)
    inArchives.set(file, table?.map(({ name }) => plain(name)) ?? [])
  }))

  const all = [...files.map(({ path }) => plain(path)), ...[...inArchives.values()].flat()]
  const languagesWith = (name: string): string[] => [...new Set(all.flatMap(path => (path.startsWith('data/') && path.endsWith(`/${name}`) && path.split('/').length === 3 ? [path.split('/')[1]!] : [])))].sort().slice(0, MOST_LANGUAGES)
  // Whoever has another one beside the English has chosen that, and a mod may bring texts alone for a language that is not there.
  const texts = languagesWith('generals.csf'), settings = languagesWith('language.ini'), whole = texts.filter(language => settings.includes(language))
  const language = [whole, texts].flatMap(some => some.find(language => language !== 'english') ?? some).at(0) ?? null

  // The German edition has other soldiers, and plays with all others. Most archives have the language in their name, EnglishZH.big, SpeechGermanZH.big, and those with its texts are known by them.
  const isOfLanguage = ({ path }: GameFile, inside: string[]): boolean =>
    PLAIN_NAME.test(path) && whole.some(language => path.toLowerCase().includes(language) || inside.includes(`data/${language}/language.ini`))
  for (const [file, inside] of inArchives) if (isOfLanguage(file, inside)) inArchives.delete(file)

  const withRules = files.filter(file => inArchives.get(file)?.some(hasRules) ?? (hasRules(plain(file.path)) && !/\.scb$/i.test(file.path)))
  const isAnotherGame = withRules.some(file => hasUnits(plain(file.path)) || inArchives.get(file)?.some(hasUnits))
  const leftOut = new Set(withMods ? [] : isAnotherGame ? [...withRules, ...inArchives.keys()] : withRules)
  const brought = new Set([...inArchives].flatMap(([file, inside]) => (leftOut.has(file) ? [] : inside.filter(path => LAID_OPEN.test(path)))))
  return { files: files.filter(file => !leftOut.has(file) && !brought.has(plain(file.path))), language, mods: withRules.map(({ path }) => path) }
}
