// The form in which the enlarged pictures of the game lie on the net, in a repository of their own: packs of pictures that are used together, each under the name of its checksum, and one index that says which pack has which
// picture. tools/art/pack.ts writes them, art.ts reads them. All numbers are words of 32 bits, the lowest byte first.
//
// A picture goes by the checksum of the player's own file, so it fits each edition of the game, and what a mod has changed is not in the set. In a pack it is as small as the browser can unpack by itself (AVIF): the same
// pictures as blocks for a graphics card would be five times as large. How much hides what is behind is a grey picture of its own, since browsers lose the colour of what nobody sees.

/** FNV-1a of 64 bits. */
export type Sum = readonly [low: number, high: number]

export function checksum(bytes: Uint8Array): [number, number] {
  let low = 0x84222325, high = 0xcbf29ce4
  for (let i = 0; i < bytes.length; i++) {
    low = (low ^ bytes[i]!) >>> 0
    const product = low * 0x1b3
    high = (high * 0x1b3 + Math.floor(product / 0x100000000) + low * 0x100) >>> 0
    low = product >>> 0
  }
  return [low, high]
}
const hex = (word: number): string => word.toString(16).padStart(8, '0')
export const nameOf = ([low, high]: Sum): string => hex(high) + hex(low)

/** Where the index lies, below the address of the set. */
export const INDEX = 'index'
/** A folder with thousands of files is slow on GitHub. */
export const pathOf = (pack: string): string => `${pack.slice(0, 2)}/${pack.slice(2)}`

const ART = 0x31545241, PACK = 0x4b434150
const HEAD = 4, PACKED = 3, FOUND = 3
const NONE = 0xffff

/** Larger pictures and half as large ones: Large.FULL is as fine as anybody sees in the game on a large screen, Large.HALF has a quarter of the points. */
export const Large = { FULL: 0, HALF: 1 } as const
export type Large = (typeof Large)[keyof typeof Large]

export interface PackEntry { sum: Sum; bytes: number }
export interface IndexEntry { sum: Sum; /** Number of the pack, for each of Large, or null */ packs: readonly [full: number | null, half: number | null] }

export function writeIndex(packs: readonly PackEntry[], pictures: readonly IndexEntry[]): Uint8Array<ArrayBuffer> {
  if (packs.length >= NONE) throw new Error(`${packs.length} packs are too many.`)
  const words = [ART, packs.length, pictures.length, 0]
  for (const { sum, bytes } of packs) words.push(...sum, bytes)
  for (const { sum, packs: [full, half] } of [...pictures].sort((a, b) => a.sum[1] - b.sum[1] || a.sum[0] - b.sum[0])) words.push(...sum, (full ?? NONE) | (half ?? NONE) << 16)
  return new Uint8Array(new Uint32Array(words).buffer)
}

/** Throws when it is none, or not whole. */
export class ArtIndex {
  private readonly words: Uint32Array
  private readonly from: number
  readonly packs: number
  readonly pictures: number

  constructor(bytes: ArrayBuffer) {
    this.words = new Uint32Array(bytes, 0, bytes.byteLength >> 2)
    const [magic, packs = 0, pictures = 0] = this.words
    this.packs = packs
    this.pictures = pictures
    this.from = HEAD + PACKED * packs
    if (magic !== ART || bytes.byteLength !== 4 * (this.from + FOUND * pictures)) throw new Error('This is no index of pictures.')
  }
  pack(number: number): PackEntry {
    const at = HEAD + PACKED * number
    return { sum: [this.words[at]!, this.words[at + 1]!], bytes: this.words[at + 2]! }
  }
  /** The number of the pack in which this picture is, or null. */
  find([low, high]: Sum, large: Large): number | null {
    const { words, from } = this
    for (let first = 0, last = this.pictures; first < last;) {
      const middle = first + last >> 1, at = from + FOUND * middle
      if (words[at] === low && words[at + 1] === high) {
        const pack = words[at + 2]! >>> 16 * large & NONE
        return pack === NONE ? null : pack
      }
      if (words[at + 1]! < high || (words[at + 1] === high && words[at]! < low)) first = middle + 1
      else last = middle
    }
    return null
  }
}

/** A picture as it comes over the line. */
export interface ArtPicture {
  width: number
  height: number
  colour: Uint8Array<ArrayBuffer>
  /** How much hides what is behind, or null where nobody can see through. */
  cover: Uint8Array<ArrayBuffer> | null
}

export function writePack(pictures: readonly (ArtPicture & { sum: Sum })[]): Uint8Array<ArrayBuffer> {
  const words = [PACK, pictures.length]
  for (const { sum, width, height, colour, cover } of pictures) words.push(...sum, width | height << 16, colour.length, cover?.length ?? 0)
  const parts = [new Uint8Array(new Uint32Array(words).buffer), ...pictures.flatMap(({ colour, cover }) => (cover ? [colour, cover] : [colour]))]
  const all = new Uint8Array(parts.reduce((sum, { length }) => sum + length, 0))
  let at = 0
  for (const part of parts) {
    all.set(part, at)
    at += part.length
  }
  return all
}

/** The picture out of a pack that is whole, or null. */
export function pictureIn(pack: ArrayBuffer, [low, high]: Sum): ArtPicture | null {
  const view = new DataView(pack), count = view.getUint32(4, true), LINE = 20
  for (let i = 0, line = 8, at = 8 + LINE * count; i < count; i++, line += LINE) {
    const colour = view.getUint32(line + 12, true), cover = view.getUint32(line + 16, true)
    if (view.getUint32(line, true) === low && view.getUint32(line + 4, true) === high) {
      return {
        width: view.getUint16(line + 8, true), height: view.getUint16(line + 10, true),
        colour: new Uint8Array(pack.slice(at, at + colour)), cover: cover > 0 ? new Uint8Array(pack.slice(at + colour, at + colour + cover)) : null,
      }
    }
    at += colour + cover
  }
  return null
}
