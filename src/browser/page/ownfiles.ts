// The player's own files: saved games, recordings, maps, medals and options. They lie in the browser's storage where the game looks for them (stored.ts), and from here they come to the disk and back.

import { readZip, writeZip } from '../../formats/zip.ts'
import { linkTo } from '../link.ts'
import { decodePath, encodePath, openNews, openStorage } from '../storage.ts'
import { type GameFile, inShort } from './folders.ts'
import { isOfMap } from './ownmap.ts'

/** The name of the worker's script. */
declare const WORKER: string

const DOCUMENTS = 'C:\\Documents\\'
/** As in the original below the player's documents, so the files of the archive that writeAll() makes are where the original looks for them too. */
const ZERO_HOUR = 'Command and Conquer Generals Zero Hour Data'
const GENERALS = 'Command and Conquer Generals Data'

export type Kind = 'Save' | 'Replays' | 'Maps' | 'Record'

/** The files that a game has once: medals with wins, finished campaigns and the stars of the maps, the setup of the last skirmish, and options. */
const RECORD = ['SkirmishStats.ini', 'Skirmish.ini', 'Options.ini']
const recordName = (name: string): string | undefined => RECORD.find(own => own.toLowerCase() === name.toLowerCase())
export const gameName = (isGenerals: boolean): string => (isGenerals ? 'Generals' : 'Zero Hour')

/** A saved game, a recording, a map with all that lies in its folder, or the medals and options of a game. */
export interface OwnFile {
  kind: Kind
  isGenerals: boolean
  /** Its own name on the disk. */
  name: string
  /** What the player knows it by. */
  title: string
  time: Date
  size: number
  parts: { path: string; file: File }[]
}

const leafOf = (path: string): string => path.slice(path.lastIndexOf('\\') + 1)
const endingOf = (name: string): string => /\.[^.]*$/.exec(name)?.[0].toLowerCase() ?? ''

/** Reads the numbers and texts at the beginning of a file as Xfer and the recorder have written them. */
class Head {
  readonly #view: DataView
  #at = 0
  constructor(buffer: ArrayBuffer) {
    this.#view = new DataView(buffer)
  }
  skip(count: number): this {
    this.#at += count
    return this
  }
  number(size: 1 | 2 | 4): number {
    this.#at += size
    return size === 1 ? this.#view.getUint8(this.#at - 1) : size === 2 ? this.#view.getUint16(this.#at - 2, true) : this.#view.getUint32(this.#at - 4, true)
  }
  /** Of so many characters, or up to a 0. */
  text(size: 1 | 2, length = Infinity): string {
    let text = ''
    for (let i = 0; i < length; i++) {
      const code = this.number(size)
      if (code === 0 && length === Infinity) break
      text += String.fromCharCode(code)
    }
    return text
  }
  /** SYSTEMTIME, and SaveDate too: they differ in the places of the days. */
  time(isRecording: boolean): Date {
    const [year, month, a, b, hour, minute, second] = Array.from({ length: 8 }, () => this.number(2)) as [number, number, number, number, number, number, number]
    return new Date(year, month - 1, isRecording ? b : a, hour, minute, second)
  }
}

interface About {
  isGenerals: boolean
  title: string
  time: Date
}

/** Null for a file that is none. */
async function describe(file: Blob, ending: string): Promise<About | null> {
  try {
    const head = new Head(await file.slice(0, 1 << 14).arrayBuffer())
    if (ending === '.rep') {
      if (head.text(1, 6) !== 'GENREP') return null
      const frames = head.skip(8).number(4)
      head.skip(10).text(2)
      const time = head.time(true)
      head.text(2)
      head.text(2)
      const version = head.number(4)
      const map = /(?:^|;)M=..([^;]*)/.exec(head.skip(8).text(1))?.[1] ?? ''
      const minutes = Math.round(frames / 30 / 60)
      // The newest version of Zero Hour is 1.4, and that of Generals 1.8.
      return { isGenerals: (version & 0xffff) > 6, title: `${map.slice(map.lastIndexOf('/') + 1)}${minutes > 0 ? `, ${minutes} min` : ''}`, time }
    }
    if (head.text(1, head.number(1)) !== 'CHUNK_GameState') return null
    const size = head.number(4)
    const block = new Head(await file.slice(20, 20 + size).arrayBuffer())
    const mission = block.number(1) >= 2 ? block.skip(4).text(1, block.number(1)) : ''
    const time = block.time(false)
    const description = block.text(2, block.number(1))
    const next = new Head(await file.slice(20 + size, 20 + size + 64).arrayBuffer())
    next.text(1, next.number(1)) // CHUNK_Campaign, which Zero Hour has given a version of its own.
    return { isGenerals: next.skip(4).number(1) < 4, title: description || leafOf(mission).replace(/\.map$/i, ''), time }
  } catch {
    return null // It ends too early.
  }
}

/** What the browser does not keep, by its path. It is there as long as this page, for each game that begins on it. */
const unkept = new Map<string, File>()
export const hold = (path: string, content: Blob | null): void => void (content === null ? unkept.delete(path) : unkept.set(path, new File([content], leafOf(path))))
export const unkeptFiles = (): { path: string; source: Blob }[] => [...unkept].map(([path, source]) => ({ path, source }))

/** All that is there, the newest first. */
export async function ownFiles(): Promise<OwnFile[]> {
  const files = new Map<string, File>()
  for await (const [name, handle] of (await openStorage())?.files.entries() ?? []) files.set(decodePath(name), await (handle as FileSystemFileHandle).getFile())
  for (const [path, file] of unkept) files.set(path, file)
  const all = new Map<string, OwnFile>()
  for (const [path, file] of files) {
    const [data, folder, ...rest] = path.slice(DOCUMENTS.length).split('\\')
    const isRecord = rest.length === 0 && recordName(folder!) !== undefined
    const isThing = isRecord || (folder === 'Maps' ? rest.length === 2 : rest.length === 1 && endingOf(rest[0]!) === { Save: '.sav', Replays: '.rep' }[folder!])
    if (!isThing) continue
    const kind = isRecord ? 'Record' : (folder as Kind)
    const key = [data, kind, rest[0]].join('\\')
    const written = new Date(file.lastModified)
    const thing = all.get(key)
    if (thing) {
      thing.parts.push({ path, file })
      thing.size += file.size
      if (written > thing.time) thing.time = written
      continue
    }
    const about = kind === 'Save' || kind === 'Replays' ? await describe(file, endingOf(path)) : null
    all.set(key, { kind, isGenerals: data === GENERALS, name: rest[0] ?? '', title: about?.title ?? '', time: about?.time ?? written, size: file.size, parts: [{ path, file }] })
  }
  return [...all.values()].filter(({ kind, parts }) => kind !== 'Maps' || parts.some(({ path }) => endingOf(path) === '.map')).sort((a, b) => b.time.getTime() - a.time.getTime())
}

export async function removeOwn({ parts }: OwnFile): Promise<void> {
  const storage = await openStorage()
  const news = openNews()
  for (const { path } of parts) {
    unkept.delete(path)
    await storage?.files.removeEntry(encodePath(path)).catch(() => {}) // Another tab was faster.
    news.postMessage(path)
  }
  news.close()
}

/** As one archive, which takeIn() reads, and which can be unpacked into the player's documents for the original. */
export const writeAll = async (files: readonly OwnFile[]): Promise<Blob> =>
  writeZip(await Promise.all(files.flatMap(({ parts, time }) => parts.map(async ({ path, file }) => ({ name: path.slice(DOCUMENTS.length).replaceAll('\\', '/'), content: new Uint8Array(await file.arrayBuffer()), time })))))

const isSame = async (a: Blob, b: Blob): Promise<boolean> => {
  if (a.size !== b.size) return false
  const [ours, theirs] = await Promise.all([a, b].map(async blob => new Uint8Array(await blob.arrayBuffer())))
  return ours!.every((byte, at) => byte === theirs![at])
}

/** Whoever has won everywhere has some tens of kilobytes, and the game reads all of it at each start. */
const LARGEST_RECORD = 1 << 20
/** Lines of a name and a value, as UserPreferences writes them. */
const isRecordFile = async (file: Blob): Promise<boolean> => file.size <= LARGEST_RECORD && /^[^=\0]+=[^\0]*$/.test(await file.slice(0, 1 << 14).text())

/**
 * Which game's a data folder is, whose name is another one in each language: by the lines that Zero Hour alone writes into these files, by the saved games and recordings in it, and else by lines that both games write.
 * Null when nothing there says it. `sorted`: all files, by their paths.
 */
async function isOfGenerals(folder: string, sorted: readonly { path: string; source: Blob }[]): Promise<boolean | null> {
  // An archive can have tens of thousands of folders, and nobody goes through all its files for each.
  let from = 0
  for (let to = sorted.length; from < to;) {
    const middle = (from + to) >> 1
    if (sorted[middle]!.path < folder) from = middle + 1
    else to = middle
  }
  const inside: { path: string; source: Blob }[] = []
  for (; sorted[from]?.path.startsWith(folder); from++) inside.push({ path: sorted[from]!.path.slice(folder.length), source: sorted[from]!.source })
  const texts = (await Promise.all(inside.filter(({ path }) => recordName(path)).map(({ source }) => source.text()))).join('\n')
  if (/^(StartingCash|Retaliation|(USA|CHINA|GLA)Campaign_\d|ChallengeCampaign\d+_\d) *=/m.test(texts)) return false
  for (const { path, source } of inside) {
    const about = /^(Save|Replays)\/[^/]+\.(sav|rep)$/i.test(path) && (await describe(source, endingOf(path)))
    if (about) return about.isGenerals
  }
  return /^(SlotList|UseAlternateMouse) *=/m.test(texts) || null
}

/**
 * Takes in what the player has chosen: saved games, recordings, maps, medals and options, folders with them and ZIP archives. Returns what came of it in words, also of what could not be taken, and nothing when there was none
 * of them. A game has its medals and options only once, so `mayReplace` asks the player before others take their place.
 */
export async function takeIn(chosen: readonly GameFile[], mayReplace: (question: string) => Promise<boolean>): Promise<string> {
  const files: { path: string; source: Blob }[] = []
  const packed: string[] = []
  const refused: string[] = []
  for (const { path, source } of chosen) {
    if (!(source instanceof File)) continue
    const name = path.slice(path.lastIndexOf('/') + 1)
    if (/\.(rar|7z)$/i.test(path)) packed.push(name)
    else if (endingOf(path) !== '.zip') files.push({ path, source })
    else {
      try {
        for (const { name, content } of await readZip(source)) files.push({ path: name, source: new Blob([content]) })
      } catch (error) {
        console.warn(name, error)
        refused.push(name)
      }
    }
  }

  const there = new Map((await ownFiles()).flatMap(({ parts }) => parts).map(({ path, file }) => [path.toLowerCase(), file as Blob]))
  const placed: { path: string; source: Blob }[] = []
  const place = (path: string, source: Blob): void => {
    there.set(path.toLowerCase(), source)
    placed.push({ path, source })
  }
  const counts = { Save: 0, Replays: 0, Maps: 0 }
  const records = new Map<string, { isGenerals: boolean; sureness: number; path: string; source: Blob }>()
  const folderOf = ({ path }: { path: string }): string => path.slice(0, path.lastIndexOf('/') + 1)
  // A pack of maps has thousands of folders.
  const folders = new Map<string, typeof files>()
  for (const file of files) {
    const inside = folders.get(folderOf(file))
    if (inside) inside.push(file)
    else folders.set(folderOf(file), [file])
  }
  const sorted = files.toSorted((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  const found = new Map<string, Promise<boolean | null>>()
  const isOfFirst = (folder: string): Promise<boolean | null> => {
    if (!found.has(folder)) found.set(folder, isOfGenerals(folder, sorted))
    return found.get(folder)!
  }
  for (const [folder, inside] of folders) {
    const isNamed = [GENERALS, ZERO_HOUR].some(name => folder.includes(`${name}/`))
    const is = isNamed ? folder.includes(`${GENERALS}/`) : await isOfFirst(folder.replace(/(^|\/)Maps\/([^/]*\/)?$/i, '$1'))
    const isGenerals = is ?? false
    const names = inside.map(({ path }) => path.slice(folder.length))
    // A map lies in a folder of its own name. Where it does not, what else is there belongs to it, or to several of them by the name.
    const maps = names.filter(name => endingOf(name) === '.map' && isOfMap(name)).map(name => name.slice(0, -4))
    counts.Maps += maps.length
    for (const [i, { source }] of inside.entries()) {
      const name = names[i]!
      const ending = endingOf(name)
      const record = recordName(name)
      if (record) {
        const sureness = isNamed ? 2 : is === null ? 0 : 1
        const path = `${DOCUMENTS}${isGenerals ? GENERALS : ZERO_HOUR}\\${record}`
        if (!(await isRecordFile(source))) refused.push(name)
        else if (sureness > (records.get(path)?.sureness ?? -1)) records.set(path, { isGenerals, sureness, path, source }) // A copy that lies elsewhere does not take the place of the game's own.
      } else if (ending === '.sav' || ending === '.rep') {
        const about = await describe(source, ending)
        if (about === null) {
          refused.push(name)
          continue
        }
        const kind = ending === '.sav' ? 'Save' : 'Replays'
        const pathOf = (leaf: string): string => `${DOCUMENTS}${about.isGenerals ? GENERALS : ZERO_HOUR}\\${kind}\\${leaf}${ending}`
        const pad = (part: number): string => String(part).padStart(2, '0')
        const stem = name.slice(0, -4)
        // The game writes the next recording over the one that has only noughts for its name.
        const wanted = /^0*$/.test(stem) && kind === 'Replays' ? `${about.time.getFullYear()}-${pad(about.time.getMonth() + 1)}-${pad(about.time.getDate())} ${pad(about.time.getHours())}.${pad(about.time.getMinutes())}` : stem
        for (let count = 0, leaf = wanted; ; count++, leaf = kind === 'Save' ? String(count - 1).padStart(8, '0') : `${wanted} ${count + 1}`) {
          const before = there.get(pathOf(leaf).toLowerCase())
          if (before && !(await isSame(before, source))) continue
          if (!before) place(pathOf(leaf), source)
          break
        }
        counts[kind]++
      } else if (isOfMap(name)) {
        for (const map of maps) if (maps.length === 1 || name.toLowerCase().startsWith(map.toLowerCase())) place(`${DOCUMENTS}${isGenerals ? GENERALS : ZERO_HOUR}\\Maps\\${map}\\${name}`, source)
      }
    }
  }
  const others: string[] = []
  for (const { path, source } of records.values()) {
    const before = there.get(path.toLowerCase())
    if (before && !(await isSame(before, source))) others.push(path)
  }
  const mayAll = others.length === 0 || await mayReplace(`Replace ${numberOf(others.length, 'file')}?`)
  const taken = [...records.values()].filter(({ path }) => mayAll || !others.includes(path))
  for (const { path, source } of taken) place(path, source)
  if (await openStorage() === null) for (const { path, source } of placed) hold(path, source)
  else if (placed.length > 0) await write(placed)
  const added = [
    ...([[counts.Save, 'saved game'], [counts.Replays, 'recording'], [counts.Maps, 'map']] as const).filter(([count]) => count > 0).map(([count, what]) => numberOf(count, what)),
    ...[false, true].filter(isGenerals => taken.some(record => record.isGenerals === isGenerals)).map(isGenerals => `${gameName(isGenerals)} medals`),
  ]
  return [added.length > 0 && `Added: ${added.join(', ')}.`, packed.length > 0 && `Unpack first: ${inShort(packed)}.`, refused.length > 0 && `Cannot read: ${inShort(refused)}.`].filter(Boolean).join(' ')
}

const numberOf = (count: number, what: string): string => `${count} ${what}${count === 1 ? '' : 's'}`

/** A worker does it, since only there every browser can write files. */
function write(files: { path: string; source: Blob }[]): Promise<void> {
  const worker = new Worker(new URL(WORKER, document.baseURI), { type: 'module' })
  const link = linkTo(worker)
  return new Promise<void>((resolve, reject) => {
    link.on<string | null>('kept', name => (name === null ? resolve() : reject(new DOMException('', name))))
    worker.addEventListener('error', reject)
    link.send('keep', files)
  }).finally(() => worker.terminate())
}
