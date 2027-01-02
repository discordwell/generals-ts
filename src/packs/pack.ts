// A pack as its author has it: a folder, or one file with all of it (docs/packs.md). Here it is opened and looked at, and becomes one text in the form of a balance set, with pictures, models, sounds and maps beside it. So the list that the engines
// understand, rooms, recordings and saved games know nothing new. It may come from a stranger: paths, sizes and depths have ends, and nothing in it runs. This file needs neither the engine nor a browser.

import { sha256 } from '../formats/sha256.ts'
import { linesFor, readTraitsTable, type TraitLine, type TraitsTable } from '../formats/traitstable.ts'
import { readZip, storeZip } from '../formats/zip.ts'
import { sortOf, SORTS } from './assets.ts'
import { type Campaign, readCampaign, unreached } from './campaign.ts'
import { distance, type Entry, Mistake, type Node, readJson5 } from './json5.ts'
import { isLikeTheirs, tidy } from './words.ts'

type Bytes = Uint8Array<ArrayBuffer>
/** By the path in the folder, with / between the names */
export type Files = ReadonlyMap<string, Bytes>

/** What its author should know, with the file and the line, from 1 on */
export interface Said { file: string; line: number; text: string }

/** How it wants to be played. What is not there is as in any other game. */
export interface Play {
  map?: string
  /** So many people, at least and at most */
  players?: readonly [number, number]
  /** All in one team */
  allied?: boolean
  /** Whether computers may play */
  computers?: boolean
  money?: number
}
export interface Pack {
  name: string
  author: string
  version: string
  /** One sentence */
  says: string
  /** 'Zero Hour', 'Generals' or 'both' */
  for: string
  /** '' for the game itself, or the pack on which it builds, as 'author/pack' */
  on: string
  play: Play
  /** All that stands in pack.json5, also what this file does not read: `brand` and `at` */
  head: readonly Entry[]
  /** rules/ and events/ as one text in the form of a balance set: each file is a group in it, under its path. compile() reads it. */
  set: string
  /** models, pictures and sounds: everything in assets/, by its path without that word */
  assets: Files
  /** Everything in maps/, in the same way: 'My Hill/My Hill.map' */
  maps: Files
  /** What its author means by the names of his language, by the inner names of the game, which are the same in every one */
  names: ReadonlyMap<string, readonly string[]>
  /** What the texts of the pack are in other languages: by 'de', and then as they stand in the rules and events */
  texts: ReadonlyMap<string, ReadonlyMap<string, string>>
  /** What traits.json5 says of each of its models: who of a kind wears what. For the picture alone, and nothing else reads it. */
  traits: ReadonlyMap<string, readonly TraitLine[]>
  /** campaign.json5: its missions, when it has some */
  campaign: Campaign | null
}
export interface Opened { pack: Pack | null; mistakes: Said[]; notes: Said[] }

const KB = 1 << 10, MB = 1 << 20
/** What a pack may be at most. Everything is counted while it is read, and nothing believed. */
export const LARGEST = { pack: 64 * MB, files: 500, path: 120, text: 64 * KB, map: 16 * MB } as const

/** In this folder lies the pack on which it builds, and in that its own, so many deep at most. */
const ON = 'on/', DEEPEST = 4
const HEAD = 'pack.json5'
export const CAMPAIGN = 'campaign.json5'
export const TRAITS = 'traits.json5'
/** tools/pack.ts writes it. Nobody has to. */
export const NAMES = 'names.json5'
export const namesFile = (names: ReadonlyMap<string, readonly string[]>): Bytes =>
  new TextEncoder().encode(`// What the names in rules and events mean, in every language of the game: tools/pack.ts has written it.\n{\n${[...names].sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, all]) => `  ${JSON.stringify(name)}: ${JSON.stringify(all)},\n`).join('')}}\n`)
/** changes.json has what somebody has changed on a map of the game, and nothing else of it (src/editor/changes.ts). */
const OF_MAP = /^[^/]+\/(?:[^/]+\.(map|tga|ini|str|txt|wak)|changes\.json)$/i, TEXT = /\.json5?$/i
/** What may lie beside the folders and is for people */
const PAPERS = /^(readme|licen[cs]e|credits|notices?|changelog)(\.(md|txt))?$/i
/** What systems and programs leave in folders. It is no part of a pack. */
const isLeftBehind = (path: string): boolean => path.split('/').some(name => name.startsWith('.') || /^(__MACOSX|thumbs\.db|desktop\.ini)$/i.test(name))

/** Why a file cannot be called so, or null. The same path has to be the same file on each machine. */
function whyNoPath(path: string): string | null {
  if (path.length > LARGEST.path) return `its path has more than ${LARGEST.path} letters`
  return path.split('/').every(name => /^[A-Za-z0-9_-](?:[A-Za-z0-9 ._-]*[A-Za-z0-9_-])?$/.test(name)) ? null : 'paths have letters from a to z, digits, spaces, - _ and . in them, and no name begins or ends with a point or a space'
}
/** ./rules and /rules are rules. */
const FROM_TOP = /^\.?\//
/** Without what does not belong to it, and out of the folder around it, if it was packed with that. on/ is no such folder: whose own pack.json5 is missing would play the one on which he builds, without a word. */
function ownFiles(files: Files): Map<string, Bytes> {
  const all = [...files].filter(([path]) => !isLeftBehind(path)).map(([path, bytes]) => [path.replace(FROM_TOP, ''), bytes] as const)
  const head = all.map(([path]) => path).filter(path => path === HEAD || (path !== ON + HEAD && /^[^/]+\/pack\.json5$/.test(path))).sort((a, b) => a.length - b.length)[0]
  const before = head?.slice(0, -HEAD.length) ?? ''
  return new Map(all.filter(([path]) => path.startsWith(before)).map(([path, bytes]) => [path.slice(before.length), bytes] as const).sort(([a], [b]) => (a < b ? -1 : 1)))
}

/** One file for a pack: a ZIP archive that any computer opens. The same files give the same bytes, whoever packs them. */
export const packFile = (files: Files): Bytes => storeZip([...ownFiles(files)].map(([name, content]) => ({ name, content })))
/** The files of one that packFile or any other program has made. Throws with a word for people when it is none, or too large. */
export async function unpackFile(bytes: Bytes): Promise<Map<string, Bytes>> {
  if (bytes.length > LARGEST.pack) throw new RangeError(`a pack has ${LARGEST.pack / MB} MB at most`)
  const files = new Map<string, Bytes>()
  for (const { name: path, content } of await readZip(new Blob([bytes]), LARGEST.pack, LARGEST.files * 4)) {
    const name = path.replace(FROM_TOP, '')
    if (files.has(name)) throw new Error(`${name} is in it twice`)
    files.set(name, content)
  }
  return files
}
/** By this a pack is known: SHA-256 of its one file, 64 letters. An archive that another program has made has the same sum when its files are the same. */
export const sumOf = (files: Files): string => sha256(packFile(files))

// ---- pack.json5

type Reader = (node: Node, pack: Pack) => void
const wrong = (node: Node, text: string): never => { throw new Mistake(node.line, text) }
const shortText = (node: Node, most: number, what: string): string => {
  const word = node.is === 'text' ? node.text : node.is === 'number' ? String(node.number) : wrong(node, `${what} is a short text`)
  const clean = tidy(word)
  return clean.length >= 1 && clean.length <= most ? clean : wrong(node, `${what} has 1 to ${most} letters`)
}
const whole = (node: Node, least: number, most: number, what: string): number =>
  (node.is === 'number' && Number.isInteger(node.number) && node.number >= least && node.number <= most ? node.number : wrong(node, `${what} is a number from ${least} to ${most}`))
const yes = (node: Node, what: string): boolean => (node.is === 'yes' ? node.yes : wrong(node, `${what} is true or false`))
const GAMES = ['Zero Hour', 'Generals', 'both']
const WORDS: Record<string, Reader> = {
  name: (node, pack) => {
    pack.name = shortText(node, 60, 'name')
    if (isLikeTheirs(pack.name)) wrong(node, 'no pack goes by the name of Electronic Arts')
  },
  author: (node, pack) => {
    pack.author = shortText(node, 60, 'author')
    if (isLikeTheirs(pack.author)) wrong(node, 'nobody can be the author by the name of Electronic Arts')
  },
  version: (node, pack) => void (pack.version = shortText(node, 20, 'version')),
  says: (node, pack) => void (pack.says = shortText(node, 200, 'says')),
  for: (node, pack) => void (pack.for = GAMES.find(game => game.toLowerCase() === shortText(node, 20, 'for').toLowerCase()) ?? wrong(node, `a pack is for ${GAMES.slice(0, 2).map(game => `"${game}"`).join(', ')} or "${GAMES[2]}"`)),
  on: (node, pack) => {
    const on = shortText(node, 120, 'on')
    pack.on = GAMES.some(game => game.toLowerCase() === on.toLowerCase()) ? '' : /^[\w.-]+\/[\w.-]+$/.test(on) ? on : wrong(node, 'it builds on "Zero Hour", "Generals", or on another pack, as "author/pack"')
  },
  map: (node, pack) => void (pack.play.map = shortText(node, 100, 'map')),
  players: (node, pack) => {
    const [least, most = least] = node.is === 'list' ? node.all.map(one => whole(one, 1, 64, 'players')) : [whole(node, 1, 64, 'players')]
    if (least === undefined || least > most! || (node.is === 'list' && node.all.length > 2)) wrong(node, 'players is how many people play, as 2, or the least and the most, as [2, 8]')
    pack.play.players = [least!, most!]
  },
  allied: (node, pack) => void (pack.play.allied = yes(node, 'allied')),
  computers: (node, pack) => void (pack.play.computers = yes(node, 'computers')),
  money: (node, pack) => void (pack.play.money = whole(node, 0, 1000000, 'money')),
  // Others read these: what it looks like, and where it lies.
  brand: () => {},
  at: () => {},
}

// ---- All of it

/** Opens the files of a pack. All mistakes are told at once; with one of them it cannot be played. What is wrong in the rules and events themselves compile() says, and `whereIs` in which file. `on`: the pack that it builds on, when somebody has opened that one already. */
export function openPack(given: Files, on?: Pack, depth = 0): Opened {
  const mistakes: Said[] = [], notes: Said[] = [], files = ownFiles(given)
  const tell = (file: string, text: string, line = 1): void => void mistakes.push({ file, line, text })
  const reads = (file: string): Node | null => {
    try {
      const node = readJson5(textOf(files.get(file)!))
      return node.is === 'group' ? node : wrong(node, 'it stands in { }')
    } catch (error) {
      if (!(error instanceof Mistake)) throw error
      tell(file, error.message, error.line)
      return null
    }
  }
  const pack: Pack = { name: '', author: '', version: '1', says: '', for: on?.for ?? 'Zero Hour', on: '', play: { ...on?.play }, head: [], set: '', assets: new Map(), maps: new Map(), names: new Map(), texts: new Map(), traits: new Map(), campaign: on?.campaign ?? null }
  // The pack on which it builds lies in it as a whole, so nobody has to get a second one, and no new version of that changes this one.
  const below = new Map([...files].filter(([path]) => path.startsWith(ON)).map(([path, bytes]) => [path.slice(ON.length), bytes]))
  if (below.size > 0 && !on) {
    for (const path of below.keys()) files.delete(ON + path)
    const other = depth < DEEPEST ? openPack(below, undefined, depth + 1) : { pack: null, mistakes: [{ file: HEAD, line: 1, text: `packs build on each other ${DEEPEST} deep at most` }], notes: [] }
    mistakes.push(...other.mistakes.map(said => ({ ...said, file: ON + said.file })))
    notes.push(...other.notes.map(said => ({ ...said, file: ON + said.file })))
    if (!other.pack) return { pack: null, mistakes, notes }
    const opened = openPack(files, other.pack, depth)
    if (opened.pack?.on === '') opened.mistakes.push({ file: HEAD, line: 1, text: 'there is another pack in on/, and it does not say which: on: "author/pack"' })
    return { pack: opened.mistakes.length === 0 ? opened.pack : null, mistakes: opened.mistakes, notes: [...notes, ...opened.notes] }
  }
  if (!files.has(HEAD)) return { pack: null, mistakes: [{ file: HEAD, line: 1, text: 'there is no pack.json5 in it, which says what the pack is called' }], notes }

  let size = 0, table: TraitsTable = { kinds: new Map(), traits: [] }
  const seen = new Map<string, string>()
  if (files.size > LARGEST.files) tell(HEAD, `a pack has ${LARGEST.files} files at most, and not ${files.size}`)
  const assets = new Map(on?.assets), maps = new Map(on?.maps), texts = new Map(on?.texts), names = new Map(on?.names), sets: string[] = []
  for (const [path, bytes] of files) {
    size += bytes.length
    const not = whyNoPath(path), twin = seen.get(path.toLowerCase())
    if (not !== null) { tell(path, not); continue }
    if (twin !== undefined) { tell(path, `${twin} is the same for many a computer, which does not tell small letters from capital ones`); continue }
    seen.set(path.toLowerCase(), path)
    const folder = path.slice(0, path.indexOf('/') + 1), name = path.slice(folder.length)
    const isSmaller = (most: number): boolean => {
      if (bytes.length > most) tell(path, `it has ${Math.ceil(bytes.length / KB)} KB, and ${most / KB} is the most`)
      return bytes.length <= most
    }
    if (path === HEAD || path === CAMPAIGN) isSmaller(LARGEST.text)
    else if (path === TRAITS) {
      if (!isSmaller(LARGEST.text)) continue
      const read = readTraitsTable(textOf(bytes))
      table = read.table
      for (const { line, text } of read.mistakes) tell(path, text, line)
    }
    else if (path === NAMES) {
      const node = isSmaller(4 * LARGEST.text) ? reads(path) : null
      if (node?.is === 'group') for (const { name, line, value } of node.all) {
        const all = value.is === 'list' ? value.all.flatMap(one => (one.is === 'text' && /^[\w.-]{1,120}$/.test(one.text) ? [one.text] : [])) : []
        all.length > 0 && all.length <= 500 ? names.set(name, all) : tell(path, 'behind each name stands a list of inner names of the game', line)
      }
    }
    else if (folder === 'rules/' || folder === 'events/') TEXT.test(name) ? isSmaller(LARGEST.text) && reads(path) && sets.push(path) : tell(path, `in ${folder} lie files that end in .json5`)
    else if (folder === 'assets/') {
      const sort = sortOf(name)
      if (sort === null) tell(path, `in assets/ lie files that end in ${Object.values(SORTS).flatMap(({ endings }) => endings).join(', ')}`)
      else if (isSmaller(SORTS[sort].most)) assets.set(name, bytes)
    }
    else if (folder === 'maps/') OF_MAP.test(name) ? isSmaller(LARGEST.map) && maps.set(name, bytes) : tell(path, 'in maps/ each map has a folder of its own, with what the game has beside a map: maps/My Hill/My Hill.map')
    else if (folder === 'text/') {
      const [, language] = /^([a-z]{2})\.json5?$/.exec(name) ?? []
      if (!language) tell(path, 'in text/ lie files with the two letters of a language, as de.json5')
      else if (isSmaller(LARGEST.text)) {
        const node = reads(path), all = new Map(texts.get(language))
        if (node?.is === 'group') for (const { name, line, value } of node.all) value.is === 'text' && value.text.length <= 1000 ? all.set(name, value.text) : tell(path, 'behind each text stands what it is in this language, in quotes', line)
        texts.set(language, all)
      }
    } else if (folder !== '' || !PAPERS.test(name)) tell(path, 'this belongs to none of pack.json5, campaign.json5, traits.json5, rules/, events/, assets/, maps/, text/ and on/')
  }
  if (size > LARGEST.pack) tell(HEAD, `a pack has ${LARGEST.pack / MB} MB at most, and not ${Math.ceil(size / MB)}`)

  const head = files.get(HEAD)!.length <= LARGEST.text ? reads(HEAD) : null
  if (head?.is === 'group') {
    pack.head = head.all
    for (const { name, line, value } of head.all) {
      const read = Object.hasOwn(WORDS, name) ? WORDS[name]! : null, near = Object.keys(WORDS).find(word => distance(word, name.toLowerCase(), 3) < 3)
      try {
        read ? read(value, pack) : tell(HEAD, `a pack does not say "${name}"${near ? `: ${near}?` : `. It says ${Object.keys(WORDS).join(', ')}`}`, line)
      } catch (error) {
        if (!(error instanceof Mistake)) throw error
        tell(HEAD, error.message, error.line)
      }
    }
    for (const word of ['name', 'author'] as const) if (pack[word] === '' && !head.all.some(({ name }) => name === word)) tell(HEAD, `it says no ${word} yet, as ${word}: "${word === 'name' ? 'Wizard Wars' : 'somebody'}"`)
  }
  const models = new Set([...assets.keys()].map(name => name.toLowerCase())), hasModel = (name: string): boolean => models.has(`${name}.glb`)
  if (pack.on !== '' && !on) tell(HEAD, `it builds on ${pack.on}, and that is not here: put the folder of that pack into this one, as on/`)
  for (const [word, { files, line }] of table.kinds) for (const file of files) if (!hasModel(file)) tell(TRAITS, `${word}: there is no model ${file}.glb in assets/`, line)
  for (const { of, line } of table.traits) if (!table.kinds.has(of) && !hasModel(of)) tell(TRAITS, `${of} is no word of kinds, and there is no model ${of}.glb in assets/`, line)
  // Of a model of the pack below that table counts on behind this one, and of one that stands here in its place it does not.
  const traits = new Map([...assets.keys()].filter(name => sortOf(name) === 'model').map(name => [name, [...linesFor(table, name), ...(files.has(`assets/${name}`) ? [] : on?.traits.get(name) ?? [])]]))
  const story = (files.get(CAMPAIGN)?.length ?? Infinity) <= LARGEST.text ? reads(CAMPAIGN) : null
  if (story) {
    const folders = new Set([...maps.keys()].map(path => path.slice(0, path.indexOf('/') + 1)))
    pack.campaign = readCampaign(story, (text, line) => tell(CAMPAIGN, text, line), path => path.startsWith('maps/') ? folders.has(path.slice('maps/'.length)) : assets.has(path.slice('assets/'.length)))
    for (const key of pack.campaign ? unreached(pack.campaign) : []) notes.push({ file: CAMPAIGN, line: 1, text: `nobody ever comes to the mission "${key}"` })
  }
  Object.assign(pack, { assets, maps, names, texts, traits, set: joined(pack, sets.map(path => [path, textOf(files.get(path)!)]), on) } satisfies Partial<Pack>)
  const length = new TextEncoder().encode(pack.set).length
  if (length > LARGEST.text) tell(HEAD, `its rules and events have ${Math.ceil(length / KB)} KB together, and ${LARGEST.text / KB} is the most`)
  mistakes.sort((a, b) => (a.file === b.file ? a.line - b.line : a.file < b.file ? -1 : 1))
  return { pack: mistakes.length === 0 ? pack : null, mistakes, notes }
}
const textOf = (bytes: Bytes): string => new TextDecoder().decode(bytes)

// ---- One text of many

/** A file in a set: its path, behind the name of the pack when it is one on which another builds */
export const FILE_IN_SET = /^(?:([\w.-]+\/[\w.-]+):)?((?:rules|events)\/[^"]+\.json5?)$/
/** The same lines in the same order, so that a line of the set is one of the file. */
function joined({ name, author, version, says, for: game, on: base }: Pack, files: readonly (readonly [path: string, text: string])[], on?: Pack): string {
  const about = Object.entries({ name, version, by: author, about: says, for: game }).filter(([, text]) => text !== '').map(([word, text]) => `${word}: ${JSON.stringify(text)}`).join(', ')
  const before = on ? on.set.slice(on.set.indexOf('\n') + 1).replace(/^("?)((?:rules|events)\/[^"]+\.json5?":)/gm, (_, quote: string, rest: string) => `${quote}${base}:${rest}`) : ''
  return `${about},\n${before}${files.map(([path, text]) => {
    const lines = text.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n').replaceAll('\r', '\n').trimEnd()
    return hasBrackets(lines) ? `${JSON.stringify(path)}:\n${lines},\n` : `${JSON.stringify(path)}: {\n${lines}\n},\n`
  }).join('')}`
}
/** The other way round: what stands in each file now, as in the folder of its author */
export function filesIn(set: string): Map<string, string> {
  const files = new Map<string, string>(), lines = set.split('\n'), heads = lines.flatMap((line, at) => (it => (it?.[1] !== undefined && FILE_IN_SET.test(it[1]) ? [{ at, path: it[1], isBare: it[2] !== undefined }] : []))(/^"([^"]+)":( \{)?$/.exec(line)))
  for (const [i, { at, path, isBare }] of heads.entries()) {
    const text = lines.slice(at + 1, heads[i + 1]?.at).join('\n').trimEnd().replace(/,$/, '')
    files.set(path, `${isBare ? text.replace(/\n?\}$/, '') : text}\n`)
  }
  return files
}
/** Behind its comments a { stands first. Each letter fits one way only, or a long row of spaces or comments would be tried in all ways there are. */
const hasBrackets = (text: string): boolean => /^(?:\s|\/\/[^\n]*\n|\/\*(?:[^*]|\*(?!\/))*\*\/)*\{/.test(text)
/** In which file of the pack a line of its set stands */
export function whereIs(set: string, line: number): { file: string; line: number } {
  const lines = set.split('\n')
  for (let at = Math.min(line, lines.length) - 1; at > 0; at--) {
    const [, path] = /^"([^"]+)":(?: \{)?$/.exec(lines[at]!) ?? []
    if (path !== undefined && FILE_IN_SET.test(path)) return { file: path, line: Math.max(1, line - at - 1) }
  }
  return { file: HEAD, line: 1 }
}
