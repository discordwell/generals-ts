// Writes the rows of numbers of a model as differences where that makes it smaller once it is packed, as src/formats/differences.ts adds them up again. Corners that follow each other lie near each other, and the order of the corners counts on by threes.

import { Glb } from '../../src/formats/glb.ts'
import { HEAD, ROW, ROWS, type Row } from '../../src/formats/differences.ts'
import { roughly } from './gzip.ts'

/** Bytes of a number, by glTF's componentType */
const SIZES: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, NUMBERS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }

/** All rows of a file as they lie there, one behind the other, each with the ways in which it may be written. What lies on another one is left as it is. */
function rowsIn(file: Uint8Array): { at: number; count: number; size: number; ways: Pick<Row, 'by' | 'isApart'>[] }[] {
  const glb = new Glb(file), { accessors = [], bufferViews = [], meshes = [] } = glb.json, orders = new Set(meshes.flatMap(({ primitives }) => primitives.map(({ indices }) => indices)))
  let end = 0
  return accessors.flatMap(({ bufferView, byteOffset = 0, componentType, count, type }, number) => {
    if (bufferView === undefined) return []
    const size = SIZES[componentType]!, piece = glb.piece(bufferView), stride = bufferViews[bufferView]!.byteStride ?? size * NUMBERS[type]!, at = piece.byteOffset - file.byteOffset + byteOffset, by = stride / size
    if (at % size !== 0 || stride % size !== 0) return []
    // The last corner may lack the hole behind it.
    return [{ at, count: Math.floor(Math.min(count * stride, piece.length - byteOffset) / size), size, ways: orders.has(number) ? [{ by: 3, isApart: true }, { by: 1, isApart: true }] : [{ by, isApart: false }, { by, isApart: true }] }]
  }).sort((a, b) => a.at - b.at).filter(({ at, count, size }) => at >= end && (end = at + count * size) > 0)
}
function written(file: Uint8Array, { at, count, size, by, isApart }: Row): Uint8Array {
  const numbers = new DataView(file.buffer, file.byteOffset + at, count * size), out = new Uint8Array(count * size), numberAt = (i: number): number => (size === 1 ? numbers.getInt8(i) : size === 2 ? numbers.getInt16(2 * i, true) : numbers.getInt32(4 * i, true)), sign = 32 - 8 * size
  for (let first = 0, next = 0; first < by; first++) {
    for (let i = first, before = 0; i < count; i += by, next++) {
      const number = numberAt(i), less = ((number - before) << sign) >> sign, folded = (less << 1) ^ (less >> 31)
      for (let byte = 0; byte < size; byte++) out[isApart ? next + byte * count : i * size + byte] = folded >> (8 * byte)
      before = number
    }
  }
  return out
}

/** The better form of each row. Without one that is better as differences the file stays as it is. */
export function asDifferences(file: Uint8Array): Uint8Array {
  const rows = rowsIn(file).flatMap(({ ways, ...where }) => {
    let best: { row: Row; bytes: Uint8Array } | null = null, least = roughly(file.subarray(where.at, where.at + where.count * where.size))
    for (const way of ways) {
      const row = { ...where, ...way }, bytes = written(file, row), bits = roughly(bytes)
      if (bits >= least) continue
      best = { row, bytes }
      least = bits
    }
    return best ? [best] : []
  })
  if (rows.length === 0) return file
  const begins = HEAD + ROW * rows.length, all = new Uint8Array(begins + file.length), head = new DataView(all.buffer)
  head.setUint32(0, ROWS, true)
  head.setUint32(4, rows.length, true)
  all.set(file, begins)
  rows.forEach(({ row: { at, count, size, by, isApart }, bytes }, i) => {
    head.setUint32(HEAD + ROW * i, at, true)
    head.setUint32(HEAD + ROW * i + 4, count, true)
    all.set([size, by, Number(isApart)], HEAD + ROW * i + 8)
    all.set(bytes, begins + at)
  })
  return all
}
