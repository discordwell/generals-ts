// The pixel formats of Direct3D 8: sizes, and the way from and to the four bytes r, g, b, a.

import {
  D3DFMT_A1R5G5B5, D3DFMT_A4L4, D3DFMT_A4R4G4B4, D3DFMT_A8, D3DFMT_A8L8, D3DFMT_A8P8, D3DFMT_A8R3G3B2, D3DFMT_A8R8G8B8, D3DFMT_D15S1, D3DFMT_D16, D3DFMT_D16_LOCKABLE,
  D3DFMT_D24S8, D3DFMT_D24X4S4, D3DFMT_D24X8, D3DFMT_D32, D3DFMT_DXT1, D3DFMT_DXT2, D3DFMT_DXT3, D3DFMT_DXT4, D3DFMT_DXT5, D3DFMT_L6V5U5, D3DFMT_L8, D3DFMT_P8,
  D3DFMT_Q8W8V8U8, D3DFMT_R3G3B2, D3DFMT_R5G6B5, D3DFMT_R8G8B8, D3DFMT_V16U16, D3DFMT_V8U8, D3DFMT_W11V11U10, D3DFMT_X1R5G5B5, D3DFMT_X4R4G4B4, D3DFMT_X8L8V8U8,
  D3DFMT_X8R8G8B8, type D3DFORMAT,
} from './d3d8types.ts'

export interface FormatInfo {
  /** Bytes of a pixel, or of a block of 4 x 4 pixels */
  readonly bytes: number
  readonly block: boolean
  /** Shift and number of bits of red, green, blue and alpha; 0 bits: a colour is 0 and alpha is 1. null: no colours in bits */
  readonly channels: readonly [r: Channel, g: Channel, b: Channel, a: Channel] | null
}
type Channel = readonly [shift: number, bits: number]

const none: Channel = [0, 0]
const packed = (bytes: number, r: Channel, g: Channel, b: Channel, a: Channel = none): FormatInfo => ({ bytes, block: false, channels: [r, g, b, a] })
const plain = (bytes: number): FormatInfo => ({ bytes, block: false, channels: null })
const block = (bytes: number): FormatInfo => ({ bytes, block: true, channels: null })

const formats = new Map<D3DFORMAT, FormatInfo>([
  [D3DFMT_A8R8G8B8, packed(4, [16, 8], [8, 8], [0, 8], [24, 8])],
  [D3DFMT_X8R8G8B8, packed(4, [16, 8], [8, 8], [0, 8])],
  [D3DFMT_R8G8B8, packed(3, [16, 8], [8, 8], [0, 8])],
  [D3DFMT_R5G6B5, packed(2, [11, 5], [5, 6], [0, 5])],
  [D3DFMT_X1R5G5B5, packed(2, [10, 5], [5, 5], [0, 5])],
  [D3DFMT_A1R5G5B5, packed(2, [10, 5], [5, 5], [0, 5], [15, 1])],
  [D3DFMT_A4R4G4B4, packed(2, [8, 4], [4, 4], [0, 4], [12, 4])],
  [D3DFMT_X4R4G4B4, packed(2, [8, 4], [4, 4], [0, 4])],
  [D3DFMT_A8R3G3B2, packed(2, [5, 3], [2, 3], [0, 2], [8, 8])],
  [D3DFMT_R3G3B2, packed(1, [5, 3], [2, 3], [0, 2])],
  [D3DFMT_A8, packed(1, none, none, none, [0, 8])],
  [D3DFMT_L8, packed(1, [0, 8], [0, 8], [0, 8])],
  [D3DFMT_A8L8, packed(2, [0, 8], [0, 8], [0, 8], [8, 8])],
  [D3DFMT_A4L4, packed(1, [0, 4], [0, 4], [0, 4], [4, 4])],
  [D3DFMT_P8, plain(1)], [D3DFMT_A8P8, plain(2)],
  [D3DFMT_V8U8, plain(2)], [D3DFMT_L6V5U5, plain(2)], [D3DFMT_X8L8V8U8, plain(4)], [D3DFMT_Q8W8V8U8, plain(4)], [D3DFMT_V16U16, plain(4)], [D3DFMT_W11V11U10, plain(4)],
  [D3DFMT_D16_LOCKABLE, plain(2)], [D3DFMT_D16, plain(2)], [D3DFMT_D15S1, plain(2)], [D3DFMT_D32, plain(4)], [D3DFMT_D24S8, plain(4)], [D3DFMT_D24X8, plain(4)],
  [D3DFMT_D24X4S4, plain(4)],
  [D3DFMT_DXT1, block(8)], [D3DFMT_DXT2, block(16)], [D3DFMT_DXT3, block(16)], [D3DFMT_DXT4, block(16)], [D3DFMT_DXT5, block(16)],
])

export function formatInfo(format: D3DFORMAT): FormatInfo {
  const info = formats.get(format)
  if (!info) throw new Error(`Direct3D: format ${format}`)
  return info
}
export const knownFormat = (format: D3DFORMAT): boolean => formats.has(format)

/** Bytes from one row, or row of blocks, to the next: a multiple of four */
export const formatPitch = (info: FormatInfo, width: number): number => ((info.block ? (width + 3) >> 2 : width) * info.bytes + 3) & ~3
export const formatRows = (info: FormatInfo, height: number): number => (info.block ? (height + 3) >> 2 : height)

const read = (from: Uint8Array, o: number, bytes: number): number =>
  bytes === 4 ? (from[o]! | (from[o + 1]! << 8) | (from[o + 2]! << 16) | (from[o + 3]! << 24)) >>> 0 : bytes === 2 ? from[o]! | (from[o + 1]! << 8) : bytes === 1 ? from[o]! : from[o]! | (from[o + 1]! << 8) | (from[o + 2]! << 16)

/** The value of n bits as one of eight, rounded, for all n up to 8 */
const wider = Array.from({ length: 9 }, (_, bits) => Uint8Array.from({ length: 1 << bits }, (_, v) => (bits ? Math.round((v * 255) / ((1 << bits) - 1)) : 0)))
const narrower = Array.from({ length: 9 }, (_, bits) => Uint8Array.from({ length: 256 }, (_, v) => Math.round((v * ((1 << bits) - 1)) / 255)))

/** A row of pixels as r, g, b, a. Not for the block formats and those with signs. `palette` holds D3DCOLOR. */
export function unpackRow(format: D3DFORMAT, from: Uint8Array, o: number, count: number, to: Uint8Array, t: number, palette: Uint32Array | null = null): void {
  const info = formatInfo(format)
  const { bytes, channels } = info
  if (format === D3DFMT_A8R8G8B8 || format === D3DFMT_X8R8G8B8) {
    const opaque = format === D3DFMT_X8R8G8B8
    for (let i = 0; i < count; i++, o += 4, t += 4) {
      to[t] = from[o + 2]!
      to[t + 1] = from[o + 1]!
      to[t + 2] = from[o]!
      to[t + 3] = opaque ? 255 : from[o + 3]!
    }
    return
  }
  if (format === D3DFMT_P8 || format === D3DFMT_A8P8) {
    for (let i = 0; i < count; i++, o += bytes, t += 4) {
      const color = palette ? palette[from[o]!]! : 0xffffffff
      to[t] = color >>> 16
      to[t + 1] = color >>> 8
      to[t + 2] = color
      to[t + 3] = bytes === 2 ? from[o + 1]! : color >>> 24
    }
    return
  }
  if (!channels) throw new Error(`Direct3D: no colours in format ${format}`)
  const [[rs, rb], [gs, gb], [bs, bb], [as, ab]] = channels
  const rw = wider[rb]!, gw = wider[gb]!, bw = wider[bb]!, aw = wider[ab]!
  const rm = rw.length - 1, gm = gw.length - 1, bm = bw.length - 1, am = aw.length - 1
  for (let i = 0; i < count; i++, o += bytes, t += 4) {
    const v = read(from, o, bytes)
    to[t] = rw[(v >>> rs) & rm]!
    to[t + 1] = gw[(v >>> gs) & gm]!
    to[t + 2] = bw[(v >>> bs) & bm]!
    to[t + 3] = ab ? aw[(v >>> as) & am]! : 255
  }
}

/** The way back: a brightness is that of red. */
export function packRow(format: D3DFORMAT, from: Uint8Array | Uint8ClampedArray, o: number, count: number, to: Uint8Array, t: number): void {
  const { bytes, channels } = formatInfo(format)
  if (!channels) throw new Error(`Direct3D: cannot write format ${format}`)
  const [[rs, rb], [gs, gb], [bs, bb], [as, ab]] = channels
  const rn = narrower[rb]!, gn = narrower[gb]!, bn = narrower[bb]!, an = narrower[ab]!
  const grey = rb > 0 && rs === bs
  for (let i = 0; i < count; i++, o += 4, t += bytes) {
    let v = (rn[from[o]!]! << rs) | (an[from[o + 3]!]! << as)
    if (!grey) v |= (gn[from[o + 1]!]! << gs) | (bn[from[o + 2]!]! << bs)
    to[t] = v
    if (bytes > 1) to[t + 1] = v >>> 8
    if (bytes > 2) to[t + 2] = v >>> 16
    if (bytes > 3) to[t + 3] = v >>> 24
  }
}

const red = new Uint8Array(4), green = new Uint8Array(4), blue = new Uint8Array(4), alpha = new Uint8Array(8)

/** A picture in DXT1 to DXT5 as r, g, b, a. DXT2 and DXT4 are 3 and 5 whose colours are multiplied by alpha already; the bytes are read the same way. */
export function unpackDXT(format: D3DFORMAT, from: Uint8Array, o: number, width: number, height: number, to: Uint8Array, t = 0): void {
  const { bytes } = formatInfo(format)
  const four = format === D3DFMT_DXT2 || format === D3DFMT_DXT3
  for (let y = 0; y < height; y += 4) {
    for (let x = 0; x < width; x += 4, o += bytes) {
      const c = o + bytes - 8
      const a = from[c]! | (from[c + 1]! << 8), b = from[c + 2]! | (from[c + 3]! << 8)
      const w5 = wider[5]!, w6 = wider[6]!
      red[0] = w5[a >> 11]!
      green[0] = w6[(a >> 5) & 63]!
      blue[0] = w5[a & 31]!
      red[1] = w5[b >> 11]!
      green[1] = w6[(b >> 5) & 63]!
      blue[1] = w5[b & 31]!
      const holes = bytes === 8 && a <= b
      for (const channel of [red, green, blue]) {
        const p = channel[0]!, q = channel[1]!
        channel[2] = holes ? (p + q) >> 1 : (2 * p + q + 1) / 3
        channel[3] = holes ? 0 : (p + 2 * q + 1) / 3
      }
      if (bytes === 16 && !four) {
        const p = (alpha[0] = from[o]!), q = (alpha[1] = from[o + 1]!)
        if (p > q) for (let i = 1; i < 7; i++) alpha[i + 1] = ((7 - i) * p + i * q + 3) / 7
        else {
          for (let i = 1; i < 5; i++) alpha[i + 1] = ((5 - i) * p + i * q + 2) / 5
          alpha[6] = 0
          alpha[7] = 255
        }
      }
      for (let j = 0; j < 4 && y + j < height; j++) {
        const row = from[c + 4 + j]!
        for (let i = 0; i < 4 && x + i < width; i++) {
          const n = (row >> (2 * i)) & 3
          const at = t + 4 * ((y + j) * width + x + i)
          to[at] = red[n]!
          to[at + 1] = green[n]!
          to[at + 2] = blue[n]!
          if (bytes === 8) to[at + 3] = holes && n === 3 ? 0 : 255
          else if (four) to[at + 3] = ((from[o + 2 * j + (i >> 1)]! >> (4 * (i & 1))) & 15) * 17
          else {
            const bit = 3 * (4 * j + i)
            const at8 = o + 2 + (bit >> 3)
            const two = from[at8]! | ((at8 + 1 < o + 8 ? from[at8 + 1]! : 0) << 8)
            to[at + 3] = alpha[(two >> (bit & 7)) & 7]!
          }
        }
      }
    }
  }
}
