// WAV files, as the game has them: 8 or 16 bits, or IMA ADPCM with 4 bits.

export const WAVE_FORMAT_PCM = 1
export const WAVE_FORMAT_IMA_ADPCM = 0x11

export interface Wav {
  format: number
  channels: number
  rate: number
  bits: number
  /** The bytes of a block of ADPCM */
  blockAlign: number
  /** Where the data begins, and how many bytes it has */
  offset: number
  length: number
  /** The samples of one channel */
  samples: number
  /** As the head says it */
  bytesPerSecond: number
}

/** `read` gives the bytes of the file from a place on, fewer at its end. */
export function parseWav(read: (offset: number, count: number) => Uint8Array, size: number): Wav | null {
  const tag = (bytes: Uint8Array, at: number): string => String.fromCharCode(...bytes.subarray(at, at + 4))
  const head = read(0, 12)
  if (head.length < 12 || tag(head, 0) !== 'RIFF' || tag(head, 8) !== 'WAVE') return null

  const wav: Wav = { format: 0, channels: 0, rate: 0, bits: 0, blockAlign: 0, offset: 0, length: 0, samples: 0, bytesPerSecond: 0 }
  let fact = Infinity
  for (let at = 12; at + 8 <= size; ) {
    const chunk = new Uint8Array(8 + 16)
    chunk.set(read(at, chunk.length)) // The last one may be shorter.
    const view = new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength)
    const name = tag(chunk, 0)
    const length = view.getUint32(4, true)
    if (name === 'fmt ') {
      wav.format = view.getUint16(8, true)
      wav.channels = view.getUint16(10, true)
      wav.rate = view.getUint32(12, true)
      wav.bytesPerSecond = view.getUint32(16, true)
      wav.blockAlign = view.getUint16(20, true)
      wav.bits = view.getUint16(22, true)
    } else if (name === 'fact') {
      fact = view.getUint32(8, true)
    } else if (name === 'data') {
      wav.offset = at + 8
      wav.length = Math.min(length, size - wav.offset)
      break
    }
    at += 8 + length + (length & 1)
  }
  if (wav.channels === 0 || wav.offset === 0 || wav.rate === 0) return null
  const least = wav.format === WAVE_FORMAT_IMA_ADPCM ? 4 * wav.channels : (wav.channels * wav.bits) >> 3
  if (least === 0 || (wav.format === WAVE_FORMAT_IMA_ADPCM && wav.blockAlign < least)) return null // Damaged: nothing of it can be heard.

  if (wav.format === WAVE_FORMAT_IMA_ADPCM) {
    const whole = Math.floor(wav.length / wav.blockAlign)
    const rest = wav.length % wav.blockAlign
    wav.samples = Math.min(fact, whole * samplesOf(wav.blockAlign, wav.channels) + samplesOf(rest, wav.channels))
  } else {
    wav.samples = Math.floor(wav.length / least)
  }
  return wav
}

/** The samples of one channel in a block of so many bytes. The first one stands in the head of the block. */
const samplesOf = (bytes: number, channels: number): number => (bytes < 4 * channels ? 0 : Math.floor((bytes - 4 * channels) / (4 * channels)) * 8 + 1)

const INDEX = [-1, -1, -1, -1, 2, 4, 6, 8]
const STEP = [
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658,
  724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818,
  18500, 20350, 22385, 24623, 27086, 29794, 32767,
]

/** Whether decodeWav can read it. A file of a mod or a pack may be anything else, as µ-law, floating point, or an MP3 in the head of a WAV. */
export const isOurs = ({ format, bits, blockAlign, channels }: Wav): boolean => (format === WAVE_FORMAT_PCM && (bits === 8 || bits === 16)) || (format === WAVE_FORMAT_IMA_ADPCM && samplesOf(blockAlign, channels) > 0)

/** The samples with 16 bits, those of the channels in turn. None of one that is not `isOurs`. */
export function decodeWav(wav: Wav, data: Uint8Array): Int16Array<ArrayBuffer> {
  if (!isOurs(wav)) return new Int16Array(0)
  const { channels, samples, blockAlign } = wav
  const out = new Int16Array(samples * channels)
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  if (wav.format === WAVE_FORMAT_PCM) {
    if (wav.bits === 8) for (let i = 0; i < out.length; i++) out[i] = (data[i]! - 128) << 8
    else for (let i = 0; i < out.length; i++) out[i] = view.getInt16(i * 2, true)
    return out
  }

  const inBlock = samplesOf(blockAlign, channels)
  for (let block = 0, first = 0; first < samples; block += blockAlign, first += inBlock) {
    const last = Math.min(first + inBlock, samples)
    for (let channel = 0; channel < channels; channel++) {
      let at = block + channel * 4
      let value = view.getInt16(at, true)
      let index = Math.min(data[at + 2]!, 88)
      out[first * channels + channel] = value
      at += channels * 4
      // Four bytes, that is eight samples, of each channel in turn
      for (let i = first + 1, half = 0; i < last; i++, half++) {
        const byte = data[at + (half >> 3) * channels * 4 + ((half & 7) >> 1)]!
        const code = half & 1 ? byte >> 4 : byte & 15
        const step = STEP[index]!
        let change = step >> 3
        if (code & 4) change += step
        if (code & 2) change += step >> 1
        if (code & 1) change += step >> 2
        value = Math.max(-32768, Math.min(32767, code & 8 ? value - change : value + change))
        index = Math.max(0, Math.min(88, index + INDEX[code & 7]!))
        out[i * channels + channel] = value
      }
    }
  }
  return out
}

/** A WAV file of 16 bits. */
export function encodeWav(channels: number, rate: number, samples: Int16Array): Uint8Array<ArrayBuffer> {
  const file = new Uint8Array(44 + samples.byteLength)
  const view = new DataView(file.buffer)
  const tag = (at: number, name: string): void => { for (let i = 0; i < 4; i++) file[at + i] = name.charCodeAt(i) }
  tag(0, 'RIFF')
  view.setUint32(4, 36 + samples.byteLength, true)
  tag(8, 'WAVE')
  tag(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, WAVE_FORMAT_PCM, true)
  view.setUint16(22, channels, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * channels * 2, true)
  view.setUint16(32, channels * 2, true)
  view.setUint16(34, 16, true)
  tag(36, 'data')
  view.setUint32(40, samples.byteLength, true)
  for (let i = 0; i < samples.length; i++) view.setInt16(44 + i * 2, samples[i]!, true)
  return file
}
