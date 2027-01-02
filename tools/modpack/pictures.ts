// The pictures of the old program, .dds and .tga, as PNG, whole or a part of one.

import { deflateSync } from 'node:zlib'
import { DDSFileClass, decodeDXT } from '../../src/formats/dds.ts'
import { Targa, TGAF_IMAGE, TGAIDF_YORIGIN } from '../../src/formats/tga.ts'
import { crc32 } from '../../src/formats/zip.ts'

export interface Sheet { width: number; height: number; /** Red, green, blue, alpha, from the left upper corner */ points: Uint8Array }

/** Null: nobody can read it. */
export function sheetOf(name: string, file: Uint8Array): Sheet | null {
  if (/\.dds$/i.test(name)) {
    const packed = new DDSFileClass(file, 0)
    if (!packed.Is_Available() || !packed.Load()) return null
    const width = packed.Get_Width(0), height = packed.Get_Height(0), points = decodeDXT(packed.Get_Memory_Pointer(0), width, height, packed.Get_Format())
    return points.length === 0 ? null : { width, height, points }
  }
  const targa = new Targa()
  if (targa.Open(file)) return null
  targa.Header.ImageDescriptor ^= TGAIDF_YORIGIN // Else it comes from below.
  const { Width: width, Height: height, PixelDepth } = targa.Header, size = PixelDepth >> 3
  if (size < 3 || targa.Load(file, TGAF_IMAGE, false)) return null
  const from = targa.GetImage()!, points = new Uint8Array(4 * width * height)
  for (let i = 0; i < width * height; i++) points.set([from[i * size + 2]!, from[i * size + 1]!, from[i * size]!, size === 4 ? from[i * size + 3]! : 255], 4 * i)
  return { width, height, points }
}
export function partOf({ width, height, points }: Sheet, [left, top, right, bottom]: readonly [number, number, number, number]): Sheet | null {
  const [x, y, w, h] = [Math.max(0, left), Math.max(0, top), Math.min(width, right) - Math.max(0, left), Math.min(height, bottom) - Math.max(0, top)]
  if (w < 1 || h < 1) return null
  const part = new Uint8Array(4 * w * h)
  for (let row = 0; row < h; row++) part.set(points.subarray(4 * ((y + row) * width + x), 4 * ((y + row) * width + x + w)), 4 * row * w)
  return { width: w, height: h, points: part }
}
/** Half as wide and high, each point the middle of four */
export function halved({ width, height, points }: Sheet): Sheet {
  const w = Math.max(1, width >> 1), h = Math.max(1, height >> 1), small = new Uint8Array(4 * w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) {
    const at = (dx: number, dy: number): number => points[4 * (Math.min(height - 1, 2 * y + dy) * width + Math.min(width - 1, 2 * x + dx)) + k]!
    small[4 * (y * w + x) + k] = (at(0, 0) + at(1, 0) + at(0, 1) + at(1, 1) + 2) >> 2
  }
  return { width: w, height: h, points: small }
}
/** `isOpaque`: nobody looks through it, whatever its alpha says. */
export function pngOf({ width, height, points }: Sheet, isOpaque = false): Uint8Array<ArrayBuffer> {
  const step = isOpaque ? 3 : 4, rows = new Uint8Array(height * (width * step + 1))
  for (let y = 0; y < height; y++) {
    const at = y * (width * step + 1)
    rows[at] = y === 0 ? 0 : 2 // Each byte less the one above it: that packs better.
    for (let x = 0; x < width; x++) for (let k = 0; k < step; k++) rows[at + 1 + x * step + k] = points[4 * (y * width + x) + k]! - (y === 0 ? 0 : points[4 * ((y - 1) * width + x) + k]!)
  }
  const piece = (name: string, content: Uint8Array): Buffer => {
    const named = Buffer.concat([Buffer.from(name), content]), ends = Buffer.alloc(8)
    ends.writeUInt32BE(content.length)
    ends.writeUInt32BE(crc32(named), 4)
    return Buffer.concat([ends.subarray(0, 4), named, ends.subarray(4)])
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(width)
  head.writeUInt32BE(height, 4)
  head.set([8, isOpaque ? 2 : 6, 0, 0, 0], 8)
  return new Uint8Array(Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), piece('IHDR', head), piece('IDAT', deflateSync(rows, { level: 9 })), piece('IEND', new Uint8Array())]))
}
