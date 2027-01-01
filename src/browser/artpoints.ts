// The points of a picture that came over the line (artform.ts): the browser unpacks it.

import type { ArtPicture } from './artform.ts'

let canvas: OffscreenCanvas | null = null
/** Red, green, blue and 255 for each point. The canvas is asked for nothing that anybody can see through, or it would lose colours. */
async function unpack(bytes: Uint8Array<ArrayBuffer>, width: number, height: number): Promise<Uint8ClampedArray<ArrayBuffer>> {
  const picture = await createImageBitmap(new Blob([bytes], { type: 'image/avif' }), { colorSpaceConversion: 'none' })
  try {
    if (picture.width !== width || picture.height !== height) throw new Error(`${picture.width} by ${picture.height} and not ${width} by ${height}`)
    canvas ??= new OffscreenCanvas(width, height)
    if (canvas.width < width || canvas.height < height) Object.assign(canvas, { width: Math.max(canvas.width, width), height: Math.max(canvas.height, height) })
    const context = canvas.getContext('2d', { willReadFrequently: true })!
    context.drawImage(picture, 0, 0)
    return context.getImageData(0, 0, width, height).data
  } finally {
    picture.close()
  }
}

/** Stand where else the colour of a player stands: COLOUR_MOST and COLOUR_LEAST of src/engine/w3dassetmanager.ts, for a picture into which the card puts the colour. */
const MOST = 1 << 24, LEAST = 2 << 24
export const isLayer = (colour: number): boolean => colour === MOST || colour === LEAST

/** Puts the colour of a player in where one can see through, as W3DAssetManager.Remap_Palette does: the hue is his, less strong where the picture was less strong. Afterwards nobody can see through. */
export function withColour(points: Uint8ClampedArray, colour: number): void {
  if (isLayer(colour)) {
    for (let i = 0; i < points.length; i += 4) {
      const parts = [points[i]!, points[i + 1]!, points[i + 2]!], share = 1 - points[i + 3]! / 255, same = colour === MOST ? Math.max(...parts) : Math.min(...parts)
      for (let c = 0; c < 3; c++) points[i + c] = parts[c]! + share * (same - parts[c]!)
      points[i + 3] = colour === MOST ? 255 * share : 0
    }
    return
  }
  const parts = [colour >> 16 & 255, colour >> 8 & 255, colour & 255] as const, brightest = Math.max(...parts, 1), less = parts.map(part => 1 - part / brightest)
  for (let i = 0; i < points.length; i += 4) {
    const share = 1 - points[i + 3]! / 255, most = Math.max(points[i]!, points[i + 1]!, points[i + 2]!), strength = most - Math.min(points[i]!, points[i + 1]!, points[i + 2]!)
    if (share > 0) for (let c = 0; c < 3; c++) points[i + c] = points[i + c]! + share * (most - strength * less[c]! - points[i + c]!)
    points[i + 3] = 255
  }
}

/** What stands in the fourth part of each point, by itself. Afterwards nobody can see through. */
export function takeMark(points: Uint8Array): Uint8Array {
  const mark = new Uint8Array(points.length / 4)
  for (let i = 0; i < mark.length; i++) {
    mark[i] = points[4 * i + 3]!
    points[4 * i + 3] = 255
  }
  return mark
}
/** Puts it back into the picture that has become `scale` times as large. */
export function putMark(points: Uint8Array, mark: Uint8Array, width: number, height: number, scale: number): void {
  const at = (x: number, y: number): number => mark[Math.max(0, Math.min(height - 1, y)) * width + Math.max(0, Math.min(width - 1, x))]!
  for (let y = 0, i = 3; y < height * scale; y++) for (let x = 0; x < width * scale; x++, i += 4) {
    const u = (x + 0.5) / scale - 0.5, v = (y + 0.5) / scale - 0.5, left = Math.floor(u), top = Math.floor(v), right = u - left, low = v - top
    points[i] = Math.round((at(left, top) * (1 - right) + at(left + 1, top) * right) * (1 - low) + (at(left, top + 1) * (1 - right) + at(left + 1, top + 1) * right) * low)
  }
}

/** Four bytes for each point. Throws when the browser cannot read it. */
export async function pointsOf({ width, height, colour, cover }: ArtPicture): Promise<Uint8ClampedArray<ArrayBuffer>> {
  const points = await unpack(colour, width, height)
  if (cover) {
    const grey = await unpack(cover, width, height)
    // What is nearly clear is meant to be clear, and what is nearly solid solid: so much the packing on the line changes.
    for (let i = 0; i < points.length; i += 4) points[i + 3] = Math.max(0, Math.min(255, Math.round((grey[i]! - 128) * 1.04 + 128)))
  }
  return points
}
