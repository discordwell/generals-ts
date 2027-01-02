// Models lie in the store with their numbers as differences (tools/models/differences.ts). What the page adds up again is the file to the last byte, and a head that came to harm ends in an error, at once.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addedUp, HEAD, ROW } from '../src/formats/differences.ts'
import { type Gltf, GlbWriter } from '../src/formats/glb.ts'
import { asDifferences } from '../tools/models/differences.ts'

/** Places with a hole behind each corner, normals, and triangles that count on, of numbers with two, one and two bytes, and then the same of four. `less`: so many bytes the last corner lacks. */
function model(corners: number, less = 0): Uint8Array<ArrayBuffer> {
  const json: Gltf = { asset: { version: '2.0' }, meshes: [] }, glb = new GlbWriter(json), by = [5122, 5120, 5123], types = ['VEC3', 'VEC3', 'SCALAR']
  const rows = [
    Int16Array.from({ length: 4 * corners }, (_, i) => (i % 4 === 3 ? 0 : 30_000 * Math.sin(Math.floor(i / 4) / 90 + i % 4))), Int8Array.from({ length: 4 * corners }, (_, i) => [90, -90, 0, 0][(i + Math.floor(i / 70)) % 4]!),
    Uint16Array.from({ length: 3 * corners }, (_, i) => Math.min(corners - 1, (i % 3) + Math.floor(i / 3))),
  ]
  rows.forEach((numbers, i) => {
    const view = glb.bytes(new Uint8Array(numbers.buffer, 0, numbers.byteLength - (i === 0 ? less : 0)))
    if (i < 2) json.bufferViews![view]!.byteStride = 4 * numbers.BYTES_PER_ELEMENT
    json.accessors!.push({ bufferView: view, componentType: by[i]!, count: i < 2 ? corners : 3 * corners, type: types[i]! })
  })
  json.meshes!.push({ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2 }, { attributes: { POSITION: glb.numbers(Float32Array.from({ length: 3 * corners }, (_, i) => Math.sin(i) * i), 'VEC3') }, indices: glb.numbers(Uint32Array.from({ length: 3 * corners }, (_, i) => 70_000 + i), 'SCALAR') }] })
  // The same row once more, and one that begins within another: they lie on each other, and each byte is written once.
  json.accessors!.push({ ...json.accessors![0]! }, { ...json.accessors![2]!, byteOffset: 6, count: 9 })
  return new Uint8Array(glb.end())
}
const rowsOf = (written: Uint8Array): number => new DataView(written.buffer).getUint32(4, true)

test('a file whose rows of numbers were written as differences is the same again, to the last byte', () => {
  for (const [corners, less] of [[300, 0], [300, 2], [4, 0], [1, 2]] as const) {
    const file = model(corners, less), written = new Uint8Array(asDifferences(file))
    assert.deepEqual(addedUp(written), file, `${corners} corners, ${less} bytes less`)
    if (corners > 99) assert.ok(rowsOf(written) >= 3, `${rowsOf(written)} rows`)
    // It may begin anywhere in what has come.
    const behind = new Uint8Array(written.length + 3)
    behind.set(written, 3)
    assert.deepEqual(addedUp(behind.subarray(3)), file)
  }
  const plain = model(3)
  assert.equal(addedUp(plain), plain, 'what has no head is what it always was')
})

test('a head that makes no sense is an error, and nobody works on it for long', () => {
  const written = new Uint8Array(asDifferences(model(300))), rows = rowsOf(written), spoilt = (change: (head: DataView, bytes: Uint8Array) => void, length = written.length) => {
    const bytes = written.slice(0, length)
    change(new DataView(bytes.buffer), bytes)
    return () => addedUp(bytes)
  }
  for (const [what, wrong] of Object.entries({
    'more rows than there are bytes': spoilt(head => head.setUint32(4, 0xffffffff, true)), 'one row more': spoilt(head => head.setUint32(4, rows + 1, true)), 'cut off in the head': spoilt(() => {}, HEAD + ROW + 3), 'cut off in a row': spoilt(() => {}, written.length >> 1),
    'behind the end': spoilt(head => head.setUint32(HEAD + 4, 0xffffffff, true)), 'within a number': spoilt(head => head.setUint32(HEAD, head.getUint32(HEAD, true) + 1, true)), 'numbers of three bytes': spoilt(head => head.setUint8(HEAD + 8, 3)),
    'from the one none before it': spoilt(head => head.setUint8(HEAD + 9, 0)), 'on the row before it': spoilt((_, bytes) => bytes.copyWithin(HEAD + ROW, HEAD, HEAD + ROW)),
  })) assert.throws(wrong, Error, what)
  // All rows are the whole file: it would take an hour if each were worked on.
  const many = new Uint8Array(HEAD + ROW * 300_000 + 4_000_000), head = new DataView(many.buffer)
  many.set(written.subarray(0, 4))
  head.setUint32(4, 300_000, true)
  for (let row = HEAD; row < HEAD + ROW * 300_000; row += ROW) {
    head.setUint32(row + 4, 4_000_000, true)
    many.set([1, 1, 0], row + 8)
  }
  const began = performance.now()
  assert.throws(() => addedUp(many))
  assert.ok(performance.now() - began < 2000)
})
