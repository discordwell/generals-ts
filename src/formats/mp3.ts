// What an MP3 file is made of: how long it plays, and where its frames begin. The browser decodes it.

/** Kilobits a second of layer III, for MPEG 1 and for MPEG 2 and 2.5 */
const RATES = [
  [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
]
const FREQUENCIES = [44100, 48000, 32000]

export interface Mp3Frame {
  /** Bytes, with the four of its head */
  length: number
  samples: number
  /** Samples a second */
  rate: number
  kilobits: number
  /** From its beginning to the place where a table of the whole file can stand */
  table: number
}

/** The frame that begins at `at`, or null. It may end behind the bytes. */
export function mp3Frame(bytes: Uint8Array, at: number): Mp3Frame | null {
  if (at + 4 > bytes.length) return null
  const [a, b, c, d] = [bytes[at]!, bytes[at + 1]!, bytes[at + 2]!, bytes[at + 3]!]
  if (a !== 0xff || (b & 0xe6) !== 0xe2) return null // Eleven bits, and layer III
  const version = (b >> 3) & 3 // 3 is MPEG 1, 2 MPEG 2, 0 MPEG 2.5
  const kilobits = RATES[version === 3 ? 0 : 1]![c >> 4]
  const frequency = FREQUENCIES[(c >> 2) & 3]
  if (version === 1 || !kilobits || !frequency) return null
  const mono = d >> 6 === 3
  const samples = version === 3 ? 1152 : 576
  const rate = frequency >> (version === 3 ? 0 : version === 2 ? 1 : 2)
  return { length: Math.floor((samples * 125 * kilobits) / rate) + ((c >> 1) & 1), samples, rate, kilobits, table: 4 + (version === 3 ? (mono ? 17 : 32) : mono ? 9 : 17) }
}

/** The place behind the texts at the head of a file, from its first 10 bytes. */
export function mp3Start(head: Uint8Array): number {
  const hasTag = head.length >= 10 && head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33
  return hasTag ? 10 + ((head[6]! << 21) | (head[7]! << 14) | (head[8]! << 7) | head[9]!) : 0
}

/** With a changing rate the first frame has no sound, but a table of the file. The answer is the number of frames, 0 when it does not say it, and null when this is a frame like the others. */
export function mp3Table(bytes: Uint8Array, at: number, { table }: Mp3Frame): number | null {
  const info = at + table
  if (info + 12 > bytes.length) return null
  const name = String.fromCharCode(...bytes.subarray(info, info + 4))
  if (name !== 'Xing' && name !== 'Info') return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return view.getUint32(info + 4) & 1 ? view.getUint32(info + 8) : 0
}

/** `read` gives the bytes of the file from a place on, fewer at its end. Without a frame of an MP3 the answer is 0. */
export function mp3Milliseconds(read: (offset: number, count: number) => Uint8Array, size: number): number {
  const start = mp3Start(read(0, 10))
  const bytes = read(start, 8192)
  for (let i = 0; i + 40 < bytes.length; i++) {
    const frame = mp3Frame(bytes, i)
    if (!frame) continue
    const count = mp3Table(bytes, i, frame)
    if (count) return Math.floor((count * frame.samples * 1000) / frame.rate)
    const end = String.fromCharCode(...read(size - 128, 3)) === 'TAG' ? size - 128 : size
    return Math.floor(((end - start - i) * 8) / frame.kilobits)
  }
  return 0
}

/** So many samples its frames have, in two channels each, whatever a table at its head says */
export function mp3Samples(bytes: Uint8Array): number {
  let all = 0
  for (let at = mp3Start(bytes); at + 4 <= bytes.length;) {
    const frame = mp3Frame(bytes, at)
    all += frame ? 2 * frame.samples : 0
    at += frame ? frame.length : 1
  }
  return all
}

/** What Miles says of a file: its whole size by the rate of its first frame, tags and all. */
export function mp3Reckoned(read: (offset: number, count: number) => Uint8Array, size: number): number {
  const bytes = read(mp3Start(read(0, 10)), 8192)
  for (let i = 0; i + 40 < bytes.length; i++) {
    const frame = mp3Frame(bytes, i)
    if (frame) return Math.round(size * 8 / frame.kilobits)
  }
  return 0
}
