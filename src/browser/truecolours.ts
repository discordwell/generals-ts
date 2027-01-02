// A picture with the colours that its file has, also where its alpha is small. Our models keep in the alpha of a picture where the army's colour goes (docs/own-models.md), and that is 1 of 255 nearly everywhere. Safari multiplies
// each colour by its alpha and divides it again, also when createImageBitmap is told not to, and of a colour at 1 of 255 nothing but 0 or 255 is left. Firefox does well with a whole picture, but of one that it makes smaller each alpha
// becomes as large as the brightest part of the colour. There the colours are read out of the file without its alpha, and the alpha by itself.

import { giveBack } from '../engine/giveback.ts'
import { through } from '../formats/zip.ts'

/** Four bytes for each point, as the card takes them */
interface Points { width: number; height: number; points: Uint8ClampedArray<ArrayBuffer>; close(): void }
export type Unpacked = ImageBitmap | Points
export type Smaller = Pick<ImageBitmapOptions, 'resizeWidth' | 'resizeHeight' | 'resizeQuality'>

const AS_IT_IS = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } as const

interface Piece { name: string; /** Of all of it, with its name */ from: number; to: number; /** Of what is in it */ at: number; end: number }
const isPng = (bytes: Uint8Array): boolean => bytes[0] === 0x89
/** What a PNG or a WebP is made of. Of another file nothing. */
function piecesOf(bytes: Uint8Array): Piece[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), png = isPng(bytes), pieces: Piece[] = []
  if (!png && (bytes.length < 12 || view.getUint32(0) !== 0x52494646)) return pieces // RIFF
  for (let from = png ? 8 : 12; from + 8 <= bytes.length;) {
    const size = view.getUint32(png ? from : from + 4, !png), named = png ? from + 4 : from, at = from + 8, to = at + size + (png ? 4 : size & 1)
    pieces.push({ name: String.fromCharCode(...bytes.subarray(named, named + 4)), from, to, at, end: at + size })
    from = to
  }
  return pieces
}

/** Whether it has an alpha that can be taken from its colours. In a WebP without loss the two are packed together, so that one stays as the browser reads it. */
export function hasAlpha(bytes: Uint8Array): boolean {
  const pieces = piecesOf(bytes)
  if (isPng(bytes)) return (bytes[25]! & 4) !== 0 || pieces.some(({ name }) => name === 'tRNS')
  return pieces.some(({ name }) => name === 'ALPH')
}

/** The same picture with nothing to see through. Null for one that nobody takes apart here: a PNG that comes in seven rounds, a WebP that moves. */
async function withoutAlpha(bytes: Uint8Array<ArrayBuffer>): Promise<Blob | null> {
  const pieces = piecesOf(bytes)
  if (!isPng(bytes)) {
    const colours = pieces.find(({ name }) => name === 'VP8 ')
    if (!colours) return null
    const file = new Uint8Array(12 + colours.to - colours.from)
    file.set(bytes.subarray(0, 12))
    file.set(bytes.subarray(colours.from, colours.to), 12)
    new DataView(file.buffer).setUint32(4, file.length - 8, true)
    return new Blob([file], { type: 'image/webp' })
  }
  if ((bytes[25]! & 4) === 0) return new Blob([bytes.subarray(0, 8), ...pieces.filter(({ name }) => name !== 'tRNS').map(({ from, to }) => bytes.subarray(from, to))], { type: 'image/png' })
  return bytes[28] === 0 ? asBMP(bytes, pieces.filter(({ name }) => name === 'IDAT')) : null
}
/** Of a PNG whose points have their alpha beside them, by the PNG specification, 9. It becomes a BMP, blue before green before red and the lowest row first: a file goes through Safari also where points do not, on a Mac without a graphics card. */
async function asBMP(bytes: Uint8Array<ArrayBuffer>, pieces: readonly Piece[]): Promise<Blob> {
  const view = new DataView(bytes.buffer, bytes.byteOffset), width = view.getUint32(16), height = view.getUint32(20), each = bytes[24]! / 8, colours = bytes[25] === 6 ? 3 : 1, step = (colours + 1) * each, row = width * step + 1
  const packed = new Uint8Array(await new Blob(pieces.map(({ at, end }) => bytes.subarray(at, end))).arrayBuffer()), rows = await through(packed, new DecompressionStream('deflate'), row * height)
  const wide = 3 * width + 3 & ~3, file = new Uint8Array(54 + wide * height), head = new DataView(file.buffer)
  file.set([0x42, 0x4d])
  for (const [at, value] of [[2, file.length], [10, 54], [14, 40], [18, width], [22, height], [26, 24 << 16 | 1]] as const) head.setUint32(at, value, true)
  for (let y = 0; y < height; y++) {
    const start = y * row + 1, filter = rows[start - 1]!
    for (let at = start, end = start + row - 1; filter > 0 && at < end; at++) {
      const left = at - step < start ? 0 : rows[at - step]!, up = y === 0 ? 0 : rows[at - row]!
      if (filter === 1) rows[at]! += left
      else if (filter === 2) rows[at]! += up
      else if (filter === 3) rows[at]! += left + up >> 1
      else {
        const corner = y === 0 || at - step < start ? 0 : rows[at - row - step]!, toLeft = Math.abs(up - corner), toUp = Math.abs(left - corner), toCorner = Math.abs(left + up - 2 * corner)
        rows[at]! += toLeft <= toUp && toLeft <= toCorner ? left : toUp <= toCorner ? up : corner
      }
    }
    for (let x = 0, at = start, to = 54 + (height - 1 - y) * wide; x < width; x++, at += step, to += 3) for (let c = 0; c < 3; c++) file[to + 2 - c] = rows[at + (colours === 3 ? c * each : 0)]!
  }
  return new Blob([file], { type: 'image/bmp' })
}

/** One point of this colour, at 1 of 255 */
const POINT = [201, 100, 50, 1] as const, POINT_FILE = 'UklGRloAAABXRUJQVlA4WAoAAAAQAAAAAAAAAAAAQUxQSAIAAAAAAVZQOCAyAAAA0AEAnQEqAQABAADAEiWgAnS6AfgAA7AA/tom/+7zftPXtPX9TP/4yp8gP+Mqf8XMAAA='
/** Asked of the browser itself, on the way that all pictures go, once for whole ones and once for smaller ones. Only one that has shown that it keeps the colours goes the short way. */
const loses: [whole?: Promise<boolean>, smaller?: Promise<boolean>] = []
async function tryPoint(gl: WebGL2RenderingContext, how: ImageBitmapOptions): Promise<boolean> {
  const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(POINT_FILE), letter => letter.charCodeAt(0))], { type: 'image/webp' }), how), point = Uint8Array.from(POINT)
  const before = [gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture | null, gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null] as const, texture = gl.createTexture(), frame = gl.createFramebuffer()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture)
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, frame)
  gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, point)
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, before[1])
  gl.bindTexture(gl.TEXTURE_2D, before[0])
  gl.deleteFramebuffer(frame)
  gl.deleteTexture(texture)
  picture.close()
  if (point[3] === 0 || gl.isContextLost() || gl.getError() !== 0) throw new Error('the card says nothing')
  return POINT.some((part, i) => Math.abs(part - point[i]!) > 16)
}

let pen: OffscreenCanvasRenderingContext2D | null = null
/** A canvas multiplies by the alpha too, so of a picture that has one only that comes out right. */
function pointsOf(picture: ImageBitmap): Uint8ClampedArray<ArrayBuffer> {
  const { width, height } = picture
  pen ??= new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })!
  if (pen.canvas.width < width || pen.canvas.height < height) Object.assign(pen.canvas, { width: Math.max(pen.canvas.width, width), height: Math.max(pen.canvas.height, height) })
  pen.globalCompositeOperation = 'copy'
  pen.drawImage(picture, 0, 0)
  picture.close()
  return pen.getImageData(0, 0, width, height).data
}

/** `mayLose`: its file has an alpha. */
export async function unpack(gl: WebGL2RenderingContext, source: Blob, mayLose: boolean, smaller: Smaller = {}): Promise<Unpacked> {
  const how = { ...AS_IT_IS, ...smaller }, way = 'resizeWidth' in smaller ? 1 : 0
  const solid = mayLose && await (loses[way] ??= tryPoint(gl, { ...how, ...(way && { resizeWidth: 2, resizeHeight: 2 }) }).catch(() => {
    loses[way] = undefined // The next picture asks once more, and this one goes the way that is right in each browser.
    return true
  })) ? await withoutAlpha(new Uint8Array(await source.arrayBuffer())) : null
  if (!solid) return createImageBitmap(source, how)
  const colours = await createImageBitmap(solid, how), { width, height } = colours, points = pointsOf(colours), alpha = pointsOf(await createImageBitmap(source, { ...how, premultiplyAlpha: 'premultiply' }))
  for (let i = 3; i < points.length; i += 4) points[i] = alpha[i]!
  giveBack(alpha.buffer)
  return { width, height, points, close: () => giveBack(points.buffer) }
}
/** Into the largest level of the texture that is bound. */
export function toCard(gl: WebGL2RenderingContext, picture: Unpacked): void {
  if ('points' in picture) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, picture.width, picture.height, gl.RGBA, gl.UNSIGNED_BYTE, picture.points)
  else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, picture)
}
