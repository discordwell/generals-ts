// The shapes in which people have the game, made from one whole copy: by links, so that one takes neither time nor room. Names of folders and archives are those that are known openly.
// What is another game's file here (texts in other languages, mods) is made up, or comes from a folder that the caller names. Nothing of it is ever part of this repository.

import { existsSync, linkSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { readBigEntries } from '../../src/formats/big.ts'
import { type Packed, writeBig } from './big.ts'

const leafOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1)
const filesIn = (folder: string): string[] => readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter(path => !leafOf(path).startsWith('.') && statSync(join(folder, path)).isFile())
const PATCH = /^patch.*\.big$/i

/** One copy in the making. Paths have / between the names, and begin in the folder that the player chooses. */
export class Copy {
  readonly folder: string
  private readonly zeroHour: string
  private readonly first: string
  /** `games` holds Zero Hour, with the first game in a folder inside or beside it, as tools/play.ts wants it. */
  constructor(games: string, folder: string) {
    const all = filesIn(realpathSync(games)), rootOf = (mark: RegExp): string => join(realpathSync(games), dirname(all.filter(path => mark.test(path)).sort((a, b) => a.split('/').length - b.split('/').length)[0]!))
    this.zeroHour = rootOf(/(^|\/)inizh\.big$/i)
    this.first = rootOf(/(^|\/)ini\.big$/i)
    this.folder = folder
    rmSync(folder, { recursive: true, force: true })
    mkdirSync(folder, { recursive: true })
  }
  write(path: string, content: string | Uint8Array): void {
    const to = join(this.folder, path)
    mkdirSync(dirname(to), { recursive: true })
    rmSync(to, { force: true }) // It may be a link to the real one.
    writeFileSync(to, content)
  }
  read(path: string): Buffer { return readFileSync(join(this.folder, path)) }
  has(path: string): boolean { return existsSync(join(this.folder, path)) }
  paths(): string[] { return filesIn(this.folder) }
  private place(from: string, to: string, nameOf: (path: string) => string | null, skip?: RegExp): void {
    for (const path of filesIn(from)) {
      const name = skip?.test(path) ? null : nameOf(path)
      if (name === null) continue
      const at = join(this.folder, to, name)
      mkdirSync(dirname(at), { recursive: true })
      linkSync(join(from, path), at)
    }
  }
  /** `nameOf` gives another name, or null for what is not there. Steam brings the first game along inside of Zero Hour. */
  putZeroHour(to: string, nameOf: (path: string) => string | null = path => path, isSteams = false): this {
    this.place(this.zeroHour, to, nameOf, isSteams ? undefined : /^ZH_Generals\//i)
    return this
  }
  putGenerals(to: string, nameOf: (path: string) => string | null = path => path): this {
    this.place(this.first, to, nameOf)
    return this
  }
  /** Changes what is there, file by file: null takes one away. */
  change(act: (path: string) => string | null): this {
    for (const path of this.paths()) {
      const now = act(path)
      if (now === path) continue
      if (now !== null) this.write(now, this.read(path))
      rmSync(join(this.folder, path))
    }
    return this
  }
}

export function unpack(bytes: Uint8Array): Packed[] {
  return readBigEntries((offset, length) => bytes.subarray(offset, offset + length))!.map(({ name, offset, size }) => ({ name, content: bytes.subarray(offset, offset + size) }))
}

/** As the game packs its texts. */
export function writeCSF(texts: ReadonlyMap<string, string>): Buffer {
  const parts: Buffer[] = [], number = (...values: number[]): void => void parts.push(Buffer.from(Uint32Array.from(values).buffer))
  number(0x43534620, 3, texts.size, texts.size, 0, 0)
  for (const [label, text] of texts) {
    number(0x4c424c20, 1, label.length)
    parts.push(Buffer.from(label, 'latin1'))
    number(0x53545220, text.length)
    parts.push(Buffer.from(Uint16Array.from(text, letter => ~letter.charCodeAt(0) & 0xffff).buffer))
  }
  return Buffer.concat(parts)
}
/** The labels and texts of a file that has each text in several languages, a line for each: `DE: "..."`. */
function textsIn(file: string, language: string): Map<string, string> {
  const texts = new Map<string, string>()
  let label = ''
  for (const line of file.split(/\r?\n/)) {
    const [, text] = new RegExp(`^${language}: "(.*)"\\s*$`).exec(line) ?? []
    if (text !== undefined) texts.set(label, text.replaceAll('\\n', '\n').replaceAll('\\"', '"'))
    else if (/^[A-Za-z0-9_-]+:\S+$/.test(line)) label = line
  }
  return texts
}

/** By the word of their folder in the archives, the word of their archives, and that of the file with the texts. */
export const LANGUAGES: Record<string, { archives: string; word: string }> = {
  German: { archives: 'German', word: 'DE' }, French: { archives: 'French', word: 'FR' }, Spanish: { archives: 'Spanish', word: 'ES' }, Italian: { archives: 'Italian', word: 'IT' }, Korean: { archives: 'Korean', word: 'KO' },
  Chinese: { archives: 'Chinese', word: 'ZH' }, Brazilian: { archives: 'Portuguese', word: 'BP' }, Polish: { archives: 'Polish', word: 'PL' }, Russian: { archives: 'Russian', word: 'RU' }, Arabic: { archives: 'Arabic', word: 'AR' },
}
/** `texts` is a folder with generals.str, which has all languages, and NAME.Language.ini, NAME.HeaderTemplate.ini, NAME.CommandMap.ini, as the community's patch has them (github.com/TheSuperHackers/GeneralsGamePatch). Without it the texts stay English. */
function translate(copy: Copy, language: string, texts: string | undefined): void {
  const { archives, word } = LANGUAGES[language]!
  const known = texts ? textsIn(readFileSync(join(texts, 'generals.str'), 'utf8'), word) : new Map<string, string>()
  copy.change(path => {
    // A quarter of a gigabyte to write anew. It plays without them.
    if (/^speechenglish(zh)?\.big$/i.test(leafOf(path))) return null
    return path.replace(/english(?=(zh)?\.big$)/i, archives).replace(/(^|\/)Data\/english\//i, `$1Data/${language}/`)
  })
  for (const path of copy.paths().filter(path => new RegExp(`^(audio|w3d)?${archives}(zh)?\\.big$`, 'i').test(leafOf(path)))) {
    copy.write(path, writeBig(unpack(copy.read(path)).map(({ name, content }) => {
      const to = name.replace(/english/gi, language), own = /\\(Language|HeaderTemplate|CommandMap)\.ini$/i.exec(name)?.[1]
      if (/generals\.csf$/i.test(name) && known.size > 0) return { name: to, content: writeCSF(known) }
      const file = own && texts ? readdirSync(texts).find(file => file.toLowerCase() === `${language}.${own}.ini`.toLowerCase()) : undefined
      return { name: to, content: file ? readFileSync(join(texts!, file)) : content }
    })))
  }
}

/** A half of a file, as after a copy that broke off. */
const cut = (copy: Copy, leaf: string, part: number): void => {
  const path = copy.paths().find(path => leafOf(path).toLowerCase() === leaf.toLowerCase())!, content = copy.read(path)
  copy.write(path, content.subarray(0, Math.floor(content.length * part)))
}
const STEAM = 'steamapps/common', ZH = `${STEAM}/Command & Conquer Generals - Zero Hour`, CCG = `${STEAM}/Command and Conquer Generals`
const steam = (copy: Copy): Copy => copy.putZeroHour(ZH, path => path, true)
const disc = (copy: Copy, zh = 'EA Games/Command and Conquer Generals Zero Hour', ccg = 'EA Games/Command and Conquer Generals'): Copy => copy.putZeroHour(zh, path => (/^Data\/INI\/INIZH/i.test(path) ? null : path)).putGenerals(ccg)

const CAMERA = 'GameData\n  MaxCameraHeight = 500.0\nEnd\n'
const ofZeroHour = (copy: Copy, leaf: string): Packed[] => unpack(copy.read(`${ZH}/${leaf}`))
const one = (files: Packed[], name: RegExp): Packed => files.find(file => name.test(file.name))!
const textOf = ({ content }: Packed): string => Buffer.from(content).toString('latin1')
/** As the patchers of players put them there: hotkeys are texts, and a wider control bar windows and INI files that only look. */
function patch(copy: Copy): void {
  copy.write(`${ZH}/!HotkeysLegionnaireZH.big`, writeBig([one(ofZeroHour(copy, 'EnglishZH.big'), /generals\.csf$/i)]))
  const bar = ofZeroHour(copy, 'INIZH.big').filter(({ name }) => /ControlBar(Scheme|Resizer)\.ini$/i.test(name)), windows = ofZeroHour(copy, 'WindowZH.big').filter(({ name }) => /ControlBar\.wnd$/i.test(name))
  copy.write(`${ZH}/340_ControlBarPro1080ZH.big`, writeBig([...bar, ...windows]))
  copy.write(`${ZH}/GenTool/fullviewport.dat`, '')
  copy.write(`${ZH}/d3d8.dll`, 'x')
}
/** Another game on the same engine: everything in it costs more. */
function convert(copy: Copy): void {
  const objects = ofZeroHour(copy, 'INIZH.big').filter(file => /\\Object\\/i.test(file.name) && /BuildCost/i.test(textOf(file)))
  copy.write(`${ZH}/!Mod_INI.big`, writeBig(objects.map(file => ({ name: file.name, content: textOf(file).replace(/^(\s*BuildCost\s*=\s*)\d+/gim, '$1100') }))))
  copy.write(`${ZH}/!Mod_Lang.big`, writeBig([one(ofZeroHour(copy, 'EnglishZH.big'), /generals\.csf$/i)]))
  copy.write(`${ZH}/!Mod_Art.big`, writeBig([one(ofZeroHour(copy, 'TexturesZH.big'), /\.dds$/i)]))
}

export interface Shape {
  /** What the page says once the folder is chosen. Nothing: it plays and says nothing. */
  says?: RegExp
  /** What to press in the line of the start page before the game. */
  presses?: string
  /** It cannot be played. */
  isStopped?: boolean
  /** A room does not take it beside a plain copy. */
  isOther?: boolean
  make(copy: Copy, texts: string | undefined): void
}

export const SHAPES: Record<string, Shape> = {
  'Steam': { make: copy => void steam(copy).putGenerals(CCG) },
  'Steam, Zero Hour alone': { make: copy => void steam(copy) },
  'Steam by its console, in parts': { make: copy => void copy.putZeroHour('steamapps/content/app_2732960/depot_2732961', path => (/english/i.test(path) ? null : path)).putZeroHour('steamapps/content/app_2732960/depot_2732962', path => (/english/i.test(path) ? path : null)).putGenerals('steamapps/content/app_2229870/depot_2229871') },
  'the EA app': { make: copy => void copy.putZeroHour('EA Games/Command and Conquer Generals Zero Hour/Command and Conquer Generals Zero Hour').putGenerals('EA Games/Command and Conquer Generals Zero Hour/Command and Conquer Generals') },
  'The First Decade': { make: copy => void disc(copy, 'Command & Conquer The First Decade/Command & Conquer(tm) Generals Zero Hour', 'Command & Conquer The First Decade/Command & Conquer(tm) Generals') },
  'from the discs': { make: copy => void disc(copy) },
  'names in capitals': { make: copy => void disc(copy).change(path => path.toUpperCase()) },
  'names in small letters': { make: copy => void disc(copy).change(path => path.toLowerCase()) },
  'on a Mac, from Windows': {
    make(copy) {
      disc(copy, 'Spiele für mich/Zero Hour', 'Spiele für mich/Generals')
      for (const path of copy.paths()) copy.write(`${dirname(path)}/._${leafOf(path)}`, Buffer.from([0, 5, 0x16, 7, 0, 2, 0, 0]))
      copy.write('Spiele für mich/.DS_Store', 'x')
    },
  },
  'a folder with other letters': { make: copy => void disc(copy, '내 게임/Игры & (старые) #1 100%/제로 아워', '내 게임/Игры & (старые) #1 100%/将军') },
  ...Object.fromEntries(Object.keys(LANGUAGES).map(language => [language, { make(copy: Copy, texts: string | undefined) { translate(disc(copy), language, texts) } }])),
  'German beside English': {
    make(copy, texts) {
      disc(copy)
      const english = copy.paths().filter(path => /\/english(zh)?\.big$/i.test(path)).map(path => [path, copy.read(path)] as const)
      translate(copy, 'German', texts)
      for (const [path, content] of english) copy.write(path, content)
    },
  },
  'hotkeys and a control bar': { make: copy => patch(steam(copy)) },
  'a camera mod': { says: /^Without your mod: !CameraZH\.big\./, make(copy) { patch(steam(copy)); copy.write(`${ZH}/!CameraZH.big`, writeBig([{ name: 'Data\\INI\\GameData.ini', content: CAMERA }])) } },
  'a camera mod that lies open': { says: /^Without your mod: Data\/INI\./, make(copy) { steam(copy); copy.write(`${ZH}/Data/INI/GameData.ini`, CAMERA) } },
  'another game on top': { says: /^Without your mod: !Mod_INI\.big\./, make: copy => convert(steam(copy)) },
  'another game, wanted': { says: /^Without your mod: !Mod_INI\.big\./, presses: 'Use it', isOther: true, make: copy => convert(steam(copy)) },
  'old archives kept beside': { says: /^Without your mod: Backup\/INIZH\.big\./, make(copy) { steam(copy); copy.write(`${ZH}/Backup/INIZH.big`, writeBig([{ name: 'Data\\INI\\GameData.ini', content: CAMERA }])) } },
  'without the last patch': { isOther: true, make: copy => void disc(copy).change(path => (PATCH.test(leafOf(path)) ? null : path)) },
  'without the patch of the first game': { make: copy => void disc(copy).change(path => (PATCH.test(leafOf(path)) && !/Zero Hour/.test(path) ? null : path)) },
  'Zero Hour without Generals': { says: /^Zero Hour needs Generals too\./, isStopped: true, make: copy => void copy.putZeroHour('Zero Hour') },
  'only the archives': { says: /^Missing: the folder Data\./, isOther: true, make: copy => void disc(copy).change(path => (path.includes('/Data/') ? null : path)) },
  'half an archive of pictures': { says: /^Damaged: TexturesZH\.big\./, make: copy => cut(disc(copy), 'TexturesZH.big', 0.5) },
  'half an archive of models': { says: /^Damaged: W3DZH\.big\./, make: copy => cut(disc(copy), 'W3DZH.big', 0.5) },
  'empty rules': { says: /^Damaged: INIZH\.big\./, isStopped: true, make: copy => cut(disc(copy), 'INIZH.big', 0) },
  'without texts': { says: /^Missing: the texts, as in EnglishZH\.big\./, isStopped: true, make: copy => void disc(copy).change(path => (/^(w3d)?english(zh)?\.big$/i.test(leafOf(path)) ? null : path)) },
  'without sounds and speech': { make: copy => void disc(copy).change(path => (/^(audio|speech)/i.test(leafOf(path)) ? null : path)) },
}
