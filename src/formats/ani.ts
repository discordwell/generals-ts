// The pointers of Windows: .cur, one picture or the same one in several sizes, and .ani, a RIFF file with a .cur for each picture of an animation.

export interface CursorImage {
  width: number
  height: number
  /** The pixel that points. */
  hotSpotX: number
  hotSpotY: number
  /** Four bytes for each pixel, the upper row first. */
  rgba: Uint8Array<ArrayBuffer>
}

export interface Cursor {
  images: CursorImage[]
  /** Which picture stands how long, in sixtieths of a second. After the last comes the first again. */
  steps: { image: number; jiffies: number }[]
}

const tag = (view: DataView, at: number): string => String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3))
const part = (view: DataView, at: number, size?: number): DataView => new DataView(view.buffer, view.byteOffset + at, size)

/** The chunks from `at` on. One with an odd size has a byte behind it that does not count. */
function* chunks(view: DataView, at: number): Generator<[name: string, data: DataView]> {
  while (at + 8 <= view.byteLength) {
    const size = view.getUint32(at + 4, true)
    yield [tag(view, at), part(view, at + 8, Math.min(size, view.byteLength - at - 8))]
    at += 8 + size + (size & 1)
  }
}

/** Bytes of a row, whose length is a multiple of 4. */
const rowOf = (width: number, bits: number): number => ((width * bits + 31) >> 5) * 4

/** A picture without a header of its own: the colours, the lowest row first, and behind them a mask with a bit for each pixel that lets the screen through. */
function readImage(view: DataView): CursorImage {
  const width = view.getInt32(4, true)
  const height = view.getInt32(8, true) >> 1
  const bits = view.getUint16(14, true)
  const isPacked = view.getUint32(16, true) !== 0
  if (width <= 0 || height <= 0 || width > 256 || height > 256 || isPacked || ![1, 4, 8, 24, 32].includes(bits)) throw new Error('a picture of a pointer in an unknown format')

  const colours = bits <= 8 ? view.getUint32(32, true) || 1 << bits : 0
  const palette = view.getUint32(0, true)
  const pixels = palette + 4 * colours
  const row = rowOf(width, bits)
  const mask = pixels + row * height
  const maskRow = rowOf(width, 1)

  const rgba = new Uint8Array(width * height * 4)
  let hasAlpha = false
  for (let y = 0; y < height; y++) {
    const line = pixels + row * (height - 1 - y)
    for (let x = 0; x < width; x++) {
      const at = bits > 8 ? line + (x * bits) / 8 : palette + 4 * ((view.getUint8(line + ((x * bits) >> 3)) >> (8 - bits - ((x * bits) & 7))) & ((1 << bits) - 1))
      const to = (y * width + x) * 4
      rgba[to] = view.getUint8(at + 2)
      rgba[to + 1] = view.getUint8(at + 1)
      rgba[to + 2] = view.getUint8(at)
      if (bits === 32) hasAlpha = (rgba[to + 3] = view.getUint8(at + 3)) !== 0 || hasAlpha
    }
  }
  if (!hasAlpha) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const to = (y * width + x) * 4
        const isClear = (view.getUint8(mask + maskRow * (height - 1 - y) + (x >> 3)) >> (7 - (x & 7))) & 1
        // A clear pixel with a colour turns the screen's colours round. No browser does that, so it is drawn.
        rgba[to + 3] = isClear && !(rgba[to]! | rgba[to + 1]! | rgba[to + 2]!) ? 0 : 255
      }
    }
  }
  // An icon points with its middle.
  return { width, height, hotSpotX: width >> 1, hotSpotY: height >> 1, rgba }
}

/** The size of a pointer on every screen that Windows did not call a large one. */
const SM_CXCURSOR = 32

/** What newer programs put into large pictures: a whole PNG. The smaller ones beside it have their points as ever. */
const isPng = (view: DataView, at: number): boolean => view.getUint32(at) === 0x89504e47

/** Of several pictures Windows takes the one whose size is nearest, and of those the one with the most colours. */
function readCur(view: DataView): CursorImage {
  const count = view.getUint16(4, true)
  let best = -1
  let least = Infinity
  for (let i = 0; i < count; i++) {
    const entry = 6 + 16 * i
    const at = view.getUint32(entry + 12, true)
    if (count > 1 && isPng(view, at)) continue
    const bits = view.getUint16(at + 14, true)
    const distance = Math.abs((view.getUint8(entry) || 256) - SM_CXCURSOR) * 64 - bits
    if (distance < least) {
      least = distance
      best = entry
    }
  }
  if (best < 0) throw new Error('a pointer without a picture')
  const image = readImage(part(view, view.getUint32(best + 12, true)))
  if (view.getUint16(2, true) === 2) {
    image.hotSpotX = view.getUint16(best + 4, true)
    image.hotSpotY = view.getUint16(best + 6, true)
  }
  return image
}

export function readCursor(bytes: Uint8Array): Cursor {
  const file = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (file.byteLength < 12 || tag(file, 0) !== 'RIFF') return { images: [readCur(file)], steps: [{ image: 0, jiffies: 0 }] }
  if (tag(file, 8) !== 'ACON') throw new Error('a RIFF file that is no pointer')

  const images: CursorImage[] = []
  let count = 0
  let rate = 0
  let rates: DataView | null = null
  let sequence: DataView | null = null
  for (const [name, data] of chunks(file, 12)) {
    if (name === 'anih') {
      count = data.getUint32(8, true)
      rate = data.getUint32(28, true)
    } else if (name === 'rate') rates = data
    else if (name === 'seq ') sequence = data
    else if (name === 'LIST' && tag(data, 0) === 'fram') {
      for (const [kind, image] of chunks(data, 4)) if (kind === 'icon') images.push(readCur(image))
    }
  }
  if (images.length === 0) throw new Error('a pointer without a picture')
  const at = (list: DataView | null, i: number): number | undefined => (list && i * 4 + 4 <= list.byteLength ? list.getUint32(i * 4, true) : undefined)
  const steps = Array.from({ length: Math.min(count || images.length, 1024) }, (_, i) => ({ image: (at(sequence, i) ?? i) % images.length, jiffies: Math.max(1, at(rates, i) ?? rate) }))
  return { images, steps }
}
