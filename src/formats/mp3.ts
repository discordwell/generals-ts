// How long an MP3 file plays. The browser plays it.

/** Kilobits a second of layer III, for MPEG 1 and for MPEG 2 and 2.5 */
const RATES = [
  [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
]
const FREQUENCIES = [44100, 48000, 32000]

/** `read` gives the bytes of the file from a place on, fewer at its end. Without a frame of an MP3 the answer is 0. */
export function mp3Milliseconds(read: (offset: number, count: number) => Uint8Array, size: number): number {
  let start = 0
  const tag = read(0, 10)
  if (tag.length === 10 && tag[0] === 0x49 && tag[1] === 0x44 && tag[2] === 0x33) start = 10 + ((tag[6]! << 21) | (tag[7]! << 14) | (tag[8]! << 7) | tag[9]!)

  const bytes = read(start, 8192)
  for (let i = 0; i + 40 < bytes.length; i++) {
    const [a, b, c, d] = [bytes[i]!, bytes[i + 1]!, bytes[i + 2]!, bytes[i + 3]!]
    if (a !== 0xff || (b & 0xe6) !== 0xe2) continue // Eleven bits, and layer III
    const version = (b >> 3) & 3 // 3 is MPEG 1, 2 MPEG 2, 0 MPEG 2.5
    const kilobits = RATES[version === 3 ? 0 : 1]![c >> 4]
    const frequency = FREQUENCIES[(c >> 2) & 3]
    if (version === 1 || !kilobits || !frequency) continue

    // With a changing rate the first frame has no sound, but the number of frames.
    const mono = d >> 6 === 3
    const info = i + 4 + (version === 3 ? (mono ? 17 : 32) : mono ? 9 : 17)
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const name = info + 12 <= bytes.length ? String.fromCharCode(...bytes.subarray(info, info + 4)) : ''
    if ((name === 'Xing' || name === 'Info') && view.getUint32(info + 4) & 1) {
      const samples = view.getUint32(info + 8) * (version === 3 ? 1152 : 576)
      return Math.floor((samples * 1000) / (frequency >> (version === 3 ? 0 : version === 2 ? 1 : 2)))
    }
    const end = String.fromCharCode(...read(size - 128, 3)) === 'TAG' ? size - 128 : size
    return Math.floor(((end - start - i) * 8) / kilobits)
  }
  return 0
}
