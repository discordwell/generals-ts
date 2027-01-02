// Models, pictures, sounds, maps and the texts of other languages: out of the files of a mod into those of a pack, as far as they are the mod's own.

import { clearBuffers, getCSFInfo, getStringCount, parseCSF, parseStringFile, type Readable, StringInfo } from '../../src/formats/csf.ts'
import { readOwnModel } from '../../src/formats/ownmodel.ts'
import { soundSeconds } from '../../src/formats/soundlength.ts'
import { decodeWav, encodeWav, isOurs, parseWav, WAVE_FORMAT_PCM } from '../../src/formats/wav.ts'
import { SECONDS, SORTS } from '../../src/packs/assets.ts'
import { LARGEST } from '../../src/packs/pack.ts'
import { tidy } from '../../src/packs/words.ts'
import type { OneFile, Theirs } from './files.ts'
import { type Block, type Line, linesOf, valueIn } from './ini.ts'
import { glbOf, type Old, readW3d } from './model.ts'
import { partOf, pngOf, type Sheet, sheetOf } from './pictures.ts'
import type { Reading } from './read.ts'
import type { Entry, Missing } from './rules.ts'

type Bytes = Uint8Array<ArrayBuffer>
export interface Looks { files: Map<string, Bytes>; models: number; pictures: number; sounds: number; maps: number }

/** Room for the rules, and for what the author adds */
const MOST = { files: LARGEST.files - 20, bytes: LARGEST.pack - (4 << 20), sounds: 4 }
const SOUNDS = { made: 'VoiceCreated', select: 'VoiceSelect', move: 'VoiceMove', attack: 'VoiceAttack' } as const
const LANGUAGES: Record<string, string> = { german: 'de', french: 'fr', italian: 'it', spanish: 'es', polish: 'pl', korean: 'ko', chinese: 'zh', brazilian: 'pt', portuguese: 'pt', russian: 'ru', japanese: 'ja' }

const lower = (text: string): string => text.toLowerCase()
/** Letters that a path of a pack has */
const pathOf = (name: string): string => lower(name).replace(/[^a-z0-9._-]+/g, '-').replace(/^[._-]+|[._-]+$/g, '') || 'file'

export function looksOf(mod: ReadonlyMap<string, OneFile>, theirs: Theirs, before: Reading, after: Reading, entries: readonly Entry[], missing: Missing): Looks {
  const out: Looks = { files: new Map(), models: 0, pictures: 0, sounds: 0, maps: 0 }
  let size = 0
  const read = new Map<string, Bytes>()
  const contentOf = (file: OneFile): Bytes => { const key = lower(file.path); if (!read.has(key)) read.set(key, file.read()); return read.get(key)! }
  const put = (path: string, bytes: Bytes): boolean => {
    if (out.files.has(path)) return true
    if (out.files.size >= MOST.files || size + bytes.length > MOST.bytes) return false
    out.files.set(path, bytes)
    size += bytes.length
    return true
  }
  const blocks = (reading: Reading, kind: string): Map<string, Line[]> => new Map(reading.blocks.filter((block: Block) => lower(block.kind) === lower(kind)).map(block => [lower(block.name), linesOf(block)]))
  const objects = blocks(after, 'Object'), old = blocks(before, 'Object'), buttons = blocks(after, 'CommandButton'), images = blocks(after, 'MappedImage'), events = new Map([...blocks(after, 'AudioEvent'), ...blocks(after, 'DialogEvent')])
  /** In both games what shows somebody is the button that makes him. */
  const buttonOf = (name: string, all: ReadonlyMap<string, Line[]>): Line[] => [...all.values()].find(lines => lower(valueIn(lines, 'Object')) === lower(name) && /BUILD|CONSTRUCT/i.test(valueIn(lines, 'Command'))) ?? []
  const owners = new Map<string, string>(), oldButtons = blocks(before, 'CommandButton')
  for (const { name, builders } of before.things) if (builders.length > 0) for (const lines of [old.get(lower(name)) ?? [], buttonOf(name, oldButtons)]) {
    const image = lower(valueIn(lines, 'ButtonImage'))
    if (image !== '' && !owners.has(image)) owners.set(image, name)
  }

  // ---- pictures

  const sheets = new Map<string, Sheet | string>()
  /** One of the mod's own, or why there is none */
  const sheet = (name: string): Sheet | string => {
    const plain = lower(name).replace(/\.\w+$/, '')
    let found = sheets.get(plain)
    if (found === undefined) {
      const file = ['dds', 'tga'].map(ending => mod.get(`art/textures/${plain}.${ending}`)).find(file => file !== undefined)
      if (!file) found = ['dds', 'tga'].some(ending => theirs.files.has(`art/textures/${plain}.${ending}`)) ? 'wears a picture out of the game’s own files' : `wants the picture ${name}, which is not there`
      else if (theirs.has(contentOf(file))) found = 'wears a picture out of the game’s own files'
      else found = sheetOf(file.path, contentOf(file)) ?? `has the picture ${name}, which nobody can read`
      sheets.set(plain, found)
    }
    return found
  }
  const pictureOf = (entry: Entry, word: 'picture' | 'portrait', image: string): void => {
    const lines = images.get(lower(image)), numbers = /Left: ?(\d+) Top: ?(\d+) Right: ?(\d+) Bottom: ?(\d+)/i.exec(valueIn(lines ?? [], 'Coords')), who = entry.key
    if (!lines || !numbers) return missing.add('a picture on a button that the files do not say', who)
    const from = sheet(valueIn(lines, 'Texture'))
    if (typeof from === 'string') {
      const owner = owners.get(lower(image))
      // The one that it is like has it already.
      if (word === 'picture' && owner !== undefined && owner !== entry.like) entry.words.push(['picture', JSON.stringify(owner)])
      else if (owner === undefined) missing.add(`its ${word} ${from}`, who)
      return
    }
    const scale = from.width / Number(valueIn(lines, 'TextureWidth') || from.width), [left, top, right, bottom] = numbers.slice(1).map(value => Math.round(Number(value) * scale)) as [number, number, number, number], part = partOf(from, [left, top, right, bottom]), path = `pictures/${pathOf(image)}.png`
    if (!part || /ROTATED/i.test(valueIn(lines, 'Status'))) return missing.add('a picture that lies on its side', who)
    if (!put(`assets/${path}`, pngOf(part, true))) return missing.add(`room for its ${word}`, who)
    out.pictures++
    entry.words.push([word, JSON.stringify(path)])
  }

  // ---- models

  const w3ds = new Map<string, Old | null>()
  const modelAt = (name: string): Old | null => {
    const key = lower(name)
    if (!w3ds.has(key)) {
      const file = mod.get(`art/w3d/${key}.w3d`) ?? theirs.files.get(`art/w3d/${key}.w3d`)
      let old: Old | null = null
      try { old = file ? readW3d(contentOf(file)) : null } catch { /* It is no model, or only the beginning of one. */ }
      w3ds.set(key, old)
    }
    return w3ds.get(key)!
  }
  const modelOf = (lines: readonly Line[]): string => lines.find(({ path, value }) => lower(path) === 'conditionstate.model' && !/^none$/i.test(value))?.value ?? ''

  for (const entry of entries) {
    const lines = objects.get(lower(entry.name)), who = entry.key
    if (!lines || entry.like === null && !old.has(lower(entry.name))) continue
    const like = old.get(lower(entry.like ?? entry.name)) ?? [], isNew = entry.like !== null
    const button = buttonOf(entry.name, buttons), image = valueIn(button, 'ButtonImage') || valueIn(lines, 'ButtonImage'), portrait = valueIn(lines, 'SelectPortrait')
    const was = valueIn(buttonOf(entry.like ?? entry.name, oldButtons), 'ButtonImage') || valueIn(like, 'ButtonImage')
    if (image !== '' && (lower(image) !== lower(was) || typeof sheet(valueIn(images.get(lower(image)) ?? [], 'Texture')) !== 'string')) pictureOf(entry, 'picture', image)
    if (portrait !== '' && lower(portrait) !== lower(valueIn(like, 'SelectPortrait'))) pictureOf(entry, 'portrait', portrait)

    const model = modelOf(lines), file = mod.get(`art/w3d/${lower(model)}.w3d`)
    if (model !== '' && file && !theirs.has(contentOf(file))) {
      if (after.things.find(({ name }) => name === entry.name)!.isMan) missing.add('a body of its own: a pack wants one on our skeleton (docs/men.md)', who)
      else try {
        const { bytes, still } = glbOf(model, modelAt, sheet, modelOf(like)), path = `models/${pathOf(model)}.glb`
        readOwnModel(bytes, path)
        if (bytes.length > SORTS.model.most || !put(`assets/${path}`, bytes)) missing.add('room for its model', who)
        else {
          out.models++
          entry.words.push(['model', JSON.stringify(path)])
          if (still.length > 0) missing.add('a turret that turns: the one of the game that it is like has none at this place', who)
          if (new Set(lines.filter(({ path }) => lower(path) === 'conditionstate.model').map(({ value }) => lower(value))).size > 1) missing.add('more than one model: whole, damaged, a ruin, by night, in the snow', who)
        }
      } catch (error) {
        missing.add(`a model that ${(error as Error).message}`, who)
      }
    } else if (isNew && model !== '' && lower(model) !== lower(modelOf(like))) missing.add('another model of the game than the one that it is like has', who)

    for (const [word, field] of Object.entries(SOUNDS)) {
      const event = valueIn(lines, field)
      if (event === '' || lower(event) === 'nosound') continue
      const names = valueIn(events.get(lower(event)) ?? [], 'Sounds').split(' ').map(name => name.replace(/\[.*\]|\.\w+$/g, '')).filter(name => name !== ''), all: string[] = []
      for (const name of names.slice(0, MOST.sounds)) {
        const file = ['', 'english/', ...Object.keys(LANGUAGES).map(language => `${language}/`)].flatMap(folder => ['wav', 'mp3'].map(ending => mod.get(`data/audio/sounds/${folder}${lower(name)}.${ending}`))).find(file => file !== undefined)
        const bytes = file && !theirs.has(contentOf(file)) ? soundFor(file.path, contentOf(file)) : null, path = `sounds/${pathOf(name)}.${/\.mp3$/i.test(file?.path ?? '') ? 'mp3' : 'wav'}`
        if (!bytes) continue
        if (!put(`assets/${path}`, bytes)) missing.add('room for its voice', who)
        else all.push(path)
      }
      if (all.length > 0) {
        out.sounds += all.length
        entry.words.push([`sounds.${word}`, JSON.stringify(all)])
      } else if (lower(event) !== lower(valueIn(like, field))) missing.add('the voice of somebody else of the game', who)
    }
  }

  // ---- maps, and what a mod says in other languages

  const folders = new Set([...mod.keys()].flatMap(path => /^maps\/([^/]+)\/\1\.map$/.exec(path)?.[1] ?? []))
  for (const folder of folders) {
    const its = [...mod].filter(([path]) => path.startsWith(`maps/${folder}/`)), name = its.find(([path]) => path === `maps/${folder}/${folder}.map`)![1].path.split('/')[1]!
    if (theirs.files.has(`maps/${folder}/${folder}.map`) || its.some(([path, file]) => path.endsWith('.map') && theirs.has(contentOf(file)))) {
      missing.add('a map in the place of one of the game’s', name)
      continue
    }
    const good = name.replace(/[^A-Za-z0-9 ._-]+/g, '').replace(/^[ ._]+|[ ._]+$/g, '') || 'Map'
    for (const [path, file] of its) {
      const [, own = ''] = /^maps\/[^/]+\/([^/]+\.(?:map|tga|ini|str|txt|wak))$/.exec(path) ?? []
      if (own === '' || theirs.has(contentOf(file))) continue
      const as = own === `${folder}.map` ? `${good}.map` : own === `${folder}.tga` ? `${good}.tga` : pathOf(own)
      if (!put(`maps/${good}/${as}`, contentOf(file))) missing.add('room for a map', name)
    }
    out.maps++
  }
  for (const [language, code] of Object.entries(LANGUAGES)) {
    const file = mod.get(`data/${language}/generals.csf`) ?? mod.get(`data/${language}/generals.str`)
    if (!file) continue
    const texts = textsIn(file.path, contentOf(file)), own = new Map(after.texts.map(([label, text]) => [text, label])), all = entries.filter(({ like }) => like !== null).flatMap(({ key, name, title }) => {
      const label = valueIn(objects.get(lower(name)) ?? [], 'DisplayName') || own.get(title) || '', text = tidy(texts.get(lower(label)) ?? '')
      return text !== '' && text !== key ? [[key, text] as const] : []
    })
    if (all.length > 0) put(`text/${code}.json5`, new TextEncoder().encode(`{\n${all.map(([key, text]) => `  ${JSON.stringify(key)}: ${JSON.stringify(text)},`).join('\n')}\n}\n`))
  }
  return out
}

/** As a browser plays it: a WAV of 2003 is packed in a way that none of them knows. Null: nobody can read it, or it is too long. */
function soundFor(path: string, bytes: Bytes): Bytes | null {
  if (!(soundSeconds(bytes) <= SECONDS.sound) || bytes.length > SORTS.sound.most) return null
  if (/\.mp3$/i.test(path)) return bytes
  const wav = parseWav((from, count) => bytes.subarray(from, from + count), bytes.length)
  if (!wav || !isOurs(wav)) return null
  return wav.format === WAVE_FORMAT_PCM ? bytes : encodeWav(wav.channels, wav.rate, decodeWav(wav, bytes.subarray(wav.offset, wav.offset + wav.length)))
}
function textsIn(path: string, bytes: Bytes): Map<string, string> {
  const open = (): Readable => {
    let at = 0
    return { read: (buffer, count) => { const part = bytes.subarray(at, at + count); buffer.set(part); at += part.length; return part.length } }
  }
  const isPacked = /\.csf$/i.test(path), count = isPacked ? getCSFInfo(open()) ?? 0 : getStringCount(open())
  const all = Array.from({ length: count }, () => new StringInfo())
  clearBuffers()
  ;(isPacked ? parseCSF : parseStringFile)(open(), all)
  return new Map(all.map(({ label, text }) => [lower(label), text]))
}
