// How long a sound is, and how much can come out of it, whatever it says of itself: packs bring them from strangers.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mostSamples, soundSeconds } from '../src/formats/soundlength.ts'
import { decodeWav, encodeWav, isOurs, parseWav } from '../src/formats/wav.ts'

const SECOND = 48000
/** One page: its packets, and the time that it says is at its end */
function page(packets: readonly Uint8Array[], time: number, flags = 0): Uint8Array {
  const sizes = packets.flatMap(({ length }) => [...Array.from({ length: Math.floor(length / 255) }, () => 255), length % 255])
  const head = new Uint8Array(27 + sizes.length), view = new DataView(head.buffer)
  head.set(new TextEncoder().encode('OggS'))
  head[5] = flags
  view.setUint32(6, time, true)
  head[26] = sizes.length
  head.set(sizes, 27)
  return Buffer.concat([head, ...packets])
}
const bytes = (text: string, ...more: number[]): Uint8Array => Uint8Array.of(...new TextEncoder().encode(text), ...more)
const OPUS = bytes('OpusHead', 1, 2, 0, 0, 0x80, 0xbb, 0, 0, 0, 0, 0)
/** Two channels at 48,000, blocks of 256 and 2,048 */
const VORBIS = bytes('\x01vorbis', 0, 0, 0, 0, 2, 0x80, 0xbb, 0, 0, ...new Uint8Array(12), 0xb8, 1)
/** `count` packets of one kind in pages of 200, which say that it lasts `says` seconds */
const ogg = (head: Uint8Array, packet: Uint8Array, count: number, says: number): Uint8Array =>
  Buffer.concat([page([head], 0, 2), page([bytes('x')], 0), ...Array.from({ length: count / 200 }, () => page(Array.from({ length: 200 }, () => packet), says * SECOND))])

test('a sound that says one second and has an hour in it is known by its packets', () => {
  // 60 milliseconds in each: 0x18 is a frame of 60, and 200 packets are 12 seconds
  const short = ogg(OPUS, Uint8Array.of(0x18, 1), 200, 12), long = ogg(OPUS, Uint8Array.of(0x18, 1), 60_000, 1)
  assert.deepEqual([soundSeconds(short), soundSeconds(long)], [12, 1])
  assert.deepEqual([Math.round(mostSamples(short) / 2 / SECOND), Math.round(mostSamples(long) / 2 / SECOND)], [12, 3600])
  // 48 frames of 2.5 milliseconds in one packet
  assert.equal(Math.round(mostSamples(ogg(OPUS, Uint8Array.of(0x83, 48, 0), 200, 1)) / 2 / SECOND), 24)
  const vorbis = ogg(VORBIS, Uint8Array.of(0), 20_000, 1)
  assert.deepEqual([soundSeconds(vorbis), Math.round(mostSamples(vorbis) / 2 / SECOND)], [1, 427])
  assert.equal(mostSamples(Buffer.concat([short, short])), Infinity, 'one behind the other')
})

test('the table at the head of an MP3 is not believed', () => {
  // MPEG 1, layer III, 128 kilobits, 44,100: 417 bytes and 1,152 samples in each
  const frame = (): Uint8Array => { const all = new Uint8Array(417); all.set([0xff, 0xfb, 0x90, 0]); return all }, first = frame()
  first.set(bytes('Xing', 0, 0, 0, 1, 0, 0, 0, 2), 36)
  const file = Buffer.concat([first, ...Array.from({ length: 5000 }, frame)])
  assert.equal(soundSeconds(file) < 0.1, true)
  assert.equal(mostSamples(file), 5001 * 2 * 1152)
})

test('a WAV of a kind that the game does not know is silent, and stops nothing', () => {
  const file = (format: number, bits: number, align: number): Uint8Array => {
    const wav = encodeWav(1, 8000, new Int16Array(500)), view = new DataView(wav.buffer)
    for (const [at, value] of [[20, format], [34, bits], [32, align]] as const) view.setUint16(at, value, true)
    return wav
  }
  for (const [what, format, bits, align] of [['µ-law', 7, 8, 1], ['A-law', 6, 8, 1], ['MP3 in the head of a WAV, with blocks of nothing', 0x55, 16, 0], ['floating point', 3, 16, 2], ['24 bits', 1, 24, 3], ['ADPCM without blocks', 0x11, 4, 0]] as const) {
    const wav = file(format, bits, align), head = parseWav((at, count) => wav.subarray(at, at + count), wav.length)
    if (!head) continue
    assert.equal(isOurs(head), false, what)
    assert.equal(decodeWav(head, wav.subarray(head.offset)).length, 0, what)
  }
  const usual = file(1, 16, 2), head = parseWav((at, count) => usual.subarray(at, at + count), usual.length)!
  assert.deepEqual([isOurs(head), decodeWav(head, usual.subarray(head.offset)).length], [true, 500])
})
