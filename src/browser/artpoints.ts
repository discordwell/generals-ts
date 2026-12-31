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
