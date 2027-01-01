// How long a sound is, read from its file and before anybody unpacks it: a file of a few megabytes can have hours of silence.

import { mp3Milliseconds } from './mp3.ts'
import { parseWav } from './wav.ts'

const starts = (bytes: Uint8Array, at: number, letters: string): boolean => [...letters].every((letter, i) => bytes[at + i] === letter.charCodeAt(0))

/** The pages of an Ogg file, each with its first byte, the byte behind it and the time at its end in samples, or null where none of its packets ends */
export function* oggPages(bytes: Uint8Array): Generator<{ from: number; to: number; time: number | null }> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length)
  for (let at = 0; at + 27 <= bytes.length && starts(bytes, at, 'OggS');) {
    const count = bytes[at + 26]!, low = view.getUint32(at + 6, true), high = view.getUint32(at + 10, true)
    let to = at + 27 + count
    for (let i = 0; i < count; i++) to += bytes[at + 27 + i] ?? 0
    if (to > bytes.length) return
    yield { from: at, to, time: high === 0xffffffff && low === 0xffffffff ? null : high * 0x100000000 + low }
    at = to
  }
}
/** Samples a second of an Ogg file with Vorbis or Opus in it, or 0 */
export function oggRate(bytes: Uint8Array): number {
  const [first] = oggPages(bytes)
  const at = first ? first.from + 27 + bytes[first.from + 26]! : 0
  if (!first) return 0
  return starts(bytes, at, '\x01vorbis') ? new DataView(bytes.buffer, bytes.byteOffset).getUint32(at + 12, true) : starts(bytes, at, 'OpusHead') ? 48000 : 0
}

/** Seconds of an OGG, an MP3 or a WAV. NaN when it is none of them. */
export function soundSeconds(bytes: Uint8Array): number {
  const read = (from: number, count: number): Uint8Array => bytes.subarray(from, from + count)
  if (starts(bytes, 0, 'OggS')) {
    let last = 0
    for (const { time } of oggPages(bytes)) last = Math.max(last, time ?? 0)
    return last / oggRate(bytes)
  }
  if (starts(bytes, 0, 'RIFF')) {
    const wav = parseWav(read, bytes.length)
    return wav ? wav.samples / wav.rate : NaN
  }
  return mp3Milliseconds(read, bytes.length) / 1000 || NaN
}
