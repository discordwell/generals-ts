// The pack of a game in the engine's worker: its file is opened, its rules are compiled with the numbers of the player's own copy, and of its files those that somebody has in the game are made into what the engine reads (src/packs/looks.ts).
// A file that is broken or too large is left out with a word for the author, and everybody plays with the game's own in its place.

import { type Changes, G, GetRegistryLanguage, MapUtilFile, mountFolder, type PackMark, readChanges, toLower } from '../../engine/all.ts'
import { readOwnModel } from '../../formats/ownmodel.ts'
import { type PictureSize, pictureSize } from '../../formats/picturesize.ts'
import { mostSamples, soundSeconds } from '../../formats/soundlength.ts'
import { withTable } from '../../formats/traitstable.ts'
import { CHANGES } from '../../editor/changes.ts'
import { encodeWav, isOurs, parseWav } from '../../formats/wav.ts'
import type { OwnAddress } from '../cratemodels.ts'
import { movements } from './pagemodels.ts'
import { LOOKS, type Look, PICTURE, SECONDS } from '../../packs/assets.ts'
import { type Brand, brandIn } from '../../packs/brand.ts'
import { compile, type Compiled } from '../../packs/compile.ts'
import type { AtHand } from '../../packs/looks.ts'
import { openPack, type Pack, type Said, sumOf, TRAITS, unpackFile, whereIs } from '../../packs/pack.ts'
import { tidy } from '../../packs/words.ts'

type Bytes = Uint8Array<ArrayBuffer>
/** What the page makes of a sound, since no worker can (main.ts): whole numbers, the channels side by side */
export interface Heard { channels: number; rate: number; samples: Int16Array<ArrayBuffer> }
export type Hear = (sound: Bytes) => Promise<Heard | null>

export interface PackHere {
  mark: PackMark
  pack: Pack
  brand: Brand
  /** For its author: what is left out, and why */
  said: Said[]
}

/** What somebody has said of a pack before it was here: its author's page, or the list of a room */
export interface SaidBefore { name: string; version: string; author?: string; sum?: string }
/** Throws with a word for people when it cannot be played. `address`: from where it has come, or '' */
export async function openHere(bytes: Bytes, address: string, before?: SaidBefore): Promise<PackHere> {
  const files = await unpackFile(bytes), { pack, mistakes, notes } = openPack(files)
  const told = (all: readonly Said[]): string => all.slice(0, 3).map(({ file, line, text }) => `${file}, line ${line}: ${text}`).join('. ')
  if (!pack) throw new Error(told(mistakes))
  const mark: PackMark = { address, version: pack.version, sum: sumOf(files) }
  if (before && (before.name !== pack.name || before.version !== pack.version || (before.author ?? pack.author) !== pack.author || (before.sum ?? mark.sum) !== mark.sum)) throw new Error(`what came is another pack: ${pack.name} ${pack.version} by ${pack.author}`)
  const said = [...notes], brand = brandIn(pack.head, ({ line, message }) => void said.push({ file: 'pack.json5', line, text: message }))
  return { mark, pack, brand, said }
}
/** With the rules of the player's own copy. Throws like openHere. */
export function rulesOf({ mark, pack }: PackHere): Pick<Compiled, 'list' | 'pro'> {
  const { list, pro, mistakes } = compile(pack.set, { mark, files: new Set(pack.assets.keys()), names: pack.names })
  if (mistakes.length > 0) {
    throw new Error(mistakes.slice(0, 3).map(({ line, text }) => {
      const at = whereIs(pack.set, line)
      return `${at.file}, line ${at.line}: ${text}`
    }).join('. '))
  }
  return { list, pro }
}

/** The files that the lines of a list name */
const named = ({ all }: Changes, sort: string): Set<string> => new Set(all.flatMap(change => (change.does === '^' && LOOKS[change.what as Look]?.sort === sort ? [change.file] : [])))

/** As much as a picture has, and no more than the card needs for a button or a portrait, or for the whole screen */
const sizeFor = (points: number, most: number): number => Math.min(most, 2 ** Math.ceil(Math.log2(Math.max(1, points))))
/** Throws for one that nobody unpacks here. */
function sizeOf(bytes: Uint8Array): PictureSize {
  const size = pictureSize(bytes)
  if (!size) throw new Error('it is no PNG, JPEG or WebP')
  const { width, height } = size
  if (width === 0 || height === 0 || width > PICTURE.side || height > PICTURE.side || width * height > PICTURE.points) throw new Error(`it has ${width} by ${height} points, and ${PICTURE.side} are the most on a side, ${PICTURE.points >> 20} million in all`)
  return size
}
/** `shade`: how much of it goes, where words stand before it. `room`: so many bytes are free for it */
async function textureOf(bytes: Bytes, widest: number, highest: number, shade: number, room: number): Promise<{ width: number; height: number; tga: Bytes }> {
  const { width, height, type } = sizeOf(bytes)
  // Before it is unpacked: five hundred of them would take a minute, and then be thrown away.
  if (4 * sizeFor(width, widest) * sizeFor(height, highest) > room) throw new Error('all pictures together are too large')
  const picture = await createImageBitmap(new Blob([bytes], { type }), { colorSpaceConversion: 'none' }).catch(() => { throw new Error('it is broken') })
  const canvas = new OffscreenCanvas(sizeFor(width, widest), sizeFor(height, highest)), pen = canvas.getContext('2d', { willReadFrequently: true })!
  pen.imageSmoothingQuality = 'high'
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height)
  picture.close()
  pen.fillStyle = `rgb(0 0 0 / ${shade})`
  if (shade > 0) pen.fillRect(0, 0, canvas.width, canvas.height)
  return { width, height, tga: tgaOf(canvas.width, canvas.height, pen.getImageData(0, 0, canvas.width, canvas.height).data) }
}
/** Blue, green, red, alpha, from below */
export function tgaOf(width: number, height: number, points: Uint8ClampedArray | Uint8Array): Bytes {
  const tga = new Uint8Array(18 + 4 * width * height)
  tga.set([0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, width & 255, width >> 8, height & 255, height >> 8, 32, 8])
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const from = 4 * ((height - 1 - y) * width + x), to = 18 + 4 * (y * width + x)
    tga[to] = points[from + 2]!
    tga[to + 1] = points[from + 1]!
    tga[to + 2] = points[from]!
    tga[to + 3] = points[from + 3]!
  }
  return tga
}
const tooLong = (seconds: number, most: number): Error => new Error(`it lasts ${Math.round(seconds)} seconds, and ${most} are the most`)
/** Throws for a sound that lasts longer, or that could although it says another time. A sound of short blocks cannot be counted more closely than eight times what it has. */
function isNoLonger(bytes: Bytes, most: number): void {
  const seconds = soundSeconds(bytes)
  if (!(seconds > 0)) throw new Error('it is no OGG, MP3 or WAV')
  if (seconds > most) throw tooLong(seconds, most)
  if (mostSamples(bytes) > 8 * 2 * 48000 * most) throw new Error('it is longer than it says, or has several streams')
}
async function waveOf(bytes: Bytes, hear: Hear): Promise<Bytes> {
  isNoLonger(bytes, SECONDS.sound)
  const wav = parseWav((at, count) => bytes.subarray(at, at + count), bytes.length)
  if (wav && isOurs(wav) && wav.channels <= 2 && wav.rate >= 8000 && wav.rate <= 96000) return bytes
  const heard = await hear(bytes)
  if (!heard) throw new Error('this browser cannot play it') // Safari from before 2025 knows no OGG.
  const seconds = heard.samples.length / heard.channels / heard.rate
  if (seconds > SECONDS.sound + 1) throw tooLong(seconds, SECONDS.sound)
  return encodeWav(heard.channels, heard.rate, heard.samples)
}

/** The languages that the game was sold in, by what it calls them, as text/ has them */
const LANGUAGES: Record<string, string> = { german: 'de', french: 'fr', italian: 'it', spanish: 'es', polish: 'pl', korean: 'ko', chinese: 'zh', brazilian: 'pt', russian: 'ru', japanese: 'ja' }
/** So much room may all pictures take that lie ready in memory, and all sounds, and on the card the points of all pictures of models: 48 million are 250 MB, and a file of some kilobytes has four. */
const ROOM = { pictures: 64 << 20, sounds: 128 << 20, points: 48 << 20 }

/** Makes ready what the things of this list have of the pack. */
export async function makeReady({ mark, pack, brand, said }: PackHere, list: string, hear: Hear): Promise<AtHand> {
  const pictures = new Map<string, { width: number; height: number; tga: Bytes }>(), sounds = new Map<string, Bytes>(), changes = readChanges(list)!
  const room = { ...ROOM }
  const attempt = async (file: string, act: (bytes: Bytes) => Promise<void>): Promise<void> => {
    try {
      const bytes = pack.assets.get(file)
      if (!bytes) throw new Error('it is not there')
      await act(bytes)
    } catch (error) {
      said.push({ file: `assets/${file}`, line: 1, text: (error as Error).message })
    }
  }
  const picture = (file: string, widest: number, highest: number, shade = 0): Promise<void> => attempt(file, async bytes => {
    const made = await textureOf(bytes, widest, highest, shade, room.pictures)
    room.pictures -= made.tga.length
    pictures.set(file, made)
  })
  for (const file of named(changes, 'picture')) await picture(file, 512, 512)
  if (brand.title !== '') await picture(brand.title, 2048, 1024, 0.5)
  for (const file of named(changes, 'sound')) await attempt(file, async bytes => {
    if (room.sounds <= 0) throw new Error('all sounds together are too long')
    const wave = await waveOf(bytes, hear)
    room.sounds -= wave.length
    sounds.set(file, wave)
  })
  const models = new Map<string, OwnAddress>()
  for (const file of named(changes, 'model')) await attempt(file, async bytes => {
    const { carries, treads, pictures: skins, traits } = readOwnModel(bytes, file), lines = pack.traits.get(file) ?? []
    const points = skins.map(skin => {
      if ('beside' in skin) throw new Error(`its picture ${skin.beside} lies beside it: in a pack it has to lie in the file of the model`)
      return sizeOf(skin.bytes)
    }).reduce((sum, { width, height }) => sum + width * height, 0)
    if (points > room.points) throw new Error('the pictures of all models together are too large')
    room.points -= points
    if (carries !== '' && movements === null) throw new Error('this page has no movements for him')
    models.set(file, { address: URL.createObjectURL(new Blob([bytes])), men: carries === '' ? null : movements!.split(' ').map(address => new URL(address, import.meta.url).href).join(' '), treads, isAlways: true, traits: lines })
    try {
      withTable(traits, lines)
    } catch (error) {
      said.push({ file: TRAITS, line: lines[0]!.line, text: `${file}: ${(error as Error).message}` })
    }
  })
  let theme: Bytes | null = null
  const music: Bytes[] = [], tune = (file: string, act: (bytes: Bytes) => void): Promise<void> => attempt(file, async bytes => {
    isNoLonger(bytes, SECONDS.music)
    act(bytes)
  })
  if (brand.theme !== '') await tune(brand.theme, bytes => void (theme = bytes))
  for (const file of brand.music) await tune(file, bytes => void music.push(bytes))
  const words = new Map([...pack.texts.get(LANGUAGES[GetRegistryLanguage().toLowerCase().replace(/\d+$/, '')] ?? 'en') ?? []].map(([text, ours]) => [text, tidy(ours)]))
  return { sum: mark.sum, pictures, sounds, theme, music, words, models }
}

/** Those of a pack that are there now */
const mounted = new Set<string>()
/** The maps of the pack beside those of the game and of the page, or with null none any more. What a map has for starts and supplies is read out of it here, and not out of a file beside it: that could hold any rules. Behind the start of the engine. */
export function mountMaps(here: PackHere | null): void {
  const cache = G.TheMapCache!, pathOf = (name: string): string => toLower(`${cache.getMapDir()}\\${name}\\${name}.${cache.getMapExtension()}`)
  for (const name of mounted) {
    cache.delete(pathOf(name))
    mountFolder(`Maps\\${name}`, { list: () => [], read: () => 0 })
  }
  mounted.clear()
  const maps = here?.pack.maps ?? new Map<string, Bytes>()
  for (const name of new Set([...maps.keys()].map(path => path.slice(0, path.indexOf('/'))))) {
    const path = pathOf(name), all = new Map([...maps].filter(([path]) => path.startsWith(`${name}/`)).map(([path, bytes]) => [path.slice(name.length + 1), bytes])), leave = (text: string): void => void here!.said.push({ file: `maps/${name}`, line: 1, text })
    if (cache.findMap(path)) {
      leave('the game has a map of this name already, and that one stays')
      continue
    }
    mountFolder(`Maps\\${name}`, {
      list: () => [...all].filter(([name]) => !/^mapcache\.ini$/i.test(name)).map(([name, { length }]) => ({ name, isDirectory: false, size: length, time: 0 })),
      read(path, offset, buffer) {
        const part = all.get(path)!.subarray(offset, offset + buffer.length)
        buffer.set(part)
        return part.length
      },
    })
    mounted.add(name)
    if (all.has(CHANGES) && ![...all.keys()].some(file => /\.map$/i.test(file))) continue // A mission of a campaign. It is no map before the player's own copy has made it whole.
    const size = all.get([...all.keys()].find(file => file.toLowerCase() === `${name}.map`.toLowerCase()) ?? '')?.length
    if (size === undefined) leave(`there is no ${name}.map in it`)
    else if (!cache.addMap(cache.getMapDir(), path, { sizeHigh: 0, sizeLow: size, timestampHigh: 0, timestampLow: 0 }, true)) leave('this is no map that can be read')
    const md = cache.findMap(path)
    if (md) md.m_displayName = `${name}${md.m_numPlayers >= 2 ? ` (${md.m_numStarts})` : ''}`
  }
  MapUtilFile.m_mapsOfPack = [...mounted]
}
