// The pointers of Windows, as somebody draws them who has a newer program than the game: several sizes in one file, and the largest of them a PNG.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readCursor } from '../src/formats/ani.ts'

/** A picture of 32 bits and one colour */
function points(size: number, rgba: readonly number[]): Buffer {
  const head = Buffer.alloc(40)
  head.writeUInt32LE(40, 0)
  head.writeInt32LE(size, 4)
  head.writeInt32LE(2 * size, 8)
  head.writeUInt16LE(1, 12)
  head.writeUInt16LE(32, 14)
  const [r, g, b, a] = rgba
  return Buffer.concat([head, Buffer.alloc(size * size * 4, Buffer.from([b!, g!, r!, a!])), Buffer.alloc((size * size) / 8)])
}
function cur(pictures: readonly { size: number; bytes: Buffer }[]): Uint8Array {
  const head = Buffer.from([0, 0, 2, 0, pictures.length, 0]), entries = Buffer.alloc(16 * pictures.length)
  let at = head.length + entries.length
  pictures.forEach(({ size, bytes }, i) => {
    entries[16 * i] = entries[16 * i + 1] = size
    entries.writeUInt16LE(3, 16 * i + 4)
    entries.writeUInt16LE(5, 16 * i + 6)
    entries.writeUInt32LE(bytes.length, 16 * i + 8)
    entries.writeUInt32LE(at, 16 * i + 12)
    at += bytes.length
  })
  return new Uint8Array(Buffer.concat([head, entries, ...pictures.map(({ bytes }) => bytes)]))
}

test('of several sizes the usual one is taken, whatever stands in a PNG beside it', () => {
  const png = Buffer.alloc(200, 0xff)
  png.set([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10])
  const { images: [image] } = readCursor(cur([{ size: 32, bytes: points(32, [10, 20, 30, 255]) }, { size: 48, bytes: points(48, [1, 2, 3, 255]) }, { size: 64, bytes: png }]))
  assert.deepEqual([image!.width, image!.hotSpotX, image!.hotSpotY, ...image!.rgba.subarray(0, 4)], [32, 3, 5, 10, 20, 30, 255])
})
