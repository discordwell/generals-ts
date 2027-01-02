// A picture with an alpha as it comes in somebody's pack and not with our own models, for colours.ts and test/browser/truecolours.test.ts.

import { deflateSync } from 'node:zlib'
import { crc32 } from '../../src/formats/zip.ts'

/** As Blender writes it: an alpha of 1 nearly everywhere, as in ours, and rows that lean on the one above them in each of the five ways */
export function png(): Uint8Array {
  const side = 64, step = 4, points = Uint8Array.from({ length: side * side * step }, (_, i) => { const x = i >> 2 & 63, y = i >> 8; return [3 * x + 20, 2 * y + 60, x * y & 255, x > 40 && y > 40 ? 4 * x : 1][i & 3]! }), rows = new Uint8Array(side * (side * step + 1))
  const at = (x: number, y: number): number => (x < 0 || y < 0 ? 0 : points[y * side * step + x]!)
  for (let y = 0; y < side; y++) for (let x = -1, filter = y % 5; x < side * step; x++) {
    const left = at(x - step, y), up = at(x, y - 1), corner = x < step ? 0 : at(x - step, y - 1), near = [left, up, corner].map(part => Math.abs(left + up - corner - part)), paeth = [left, up, corner][near.indexOf(Math.min(...near))]!
    rows[y * (side * step + 1) + x + 1] = x < 0 ? filter : at(x, y) - [0, left, up, left + up >> 1, paeth][filter]!
  }
  const piece = (name: string, content: Uint8Array): Buffer => {
    const named = Buffer.concat([Buffer.from(name), content]), ends = Buffer.alloc(8)
    ends.writeUInt32BE(content.length)
    ends.writeUInt32BE(crc32(named), 4)
    return Buffer.concat([ends.subarray(0, 4), named, ends.subarray(4)])
  }
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), piece('IHDR', Uint8Array.of(0, 0, 0, side, 0, 0, 0, side, 8, 6, 0, 0, 0)), piece('IDAT', deflateSync(rows)), piece('IEND', new Uint8Array())])
}
