// The net that makes pictures larger took 0.7 GB of the graphics card for one of 1024 by 1024, seven tables of all of it. In pieces it takes a seventh, and nobody may see where they meet.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inPieces } from '../src/browser/page/net.ts'

const SCALE = 2, REACH = 3
/** Stands for the net: each point hangs on those up to REACH around it, across the edge where the picture goes on. */
const blur = (largest: number[]) => async (points: Uint8Array, width: number, height: number, goes: number): Promise<Uint8Array> => {
  largest.push(width * height)
  const made = new Uint8Array(4 * width * height * SCALE * SCALE), beside = (at: number, size: number, goes: boolean): number => (goes ? (at + size) % size : Math.min(size - 1, Math.max(0, at)))
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) for (let part = 0; part < 4; part++) {
    let sum = 0
    for (let dy = -REACH; dy <= REACH; dy++) for (let dx = -REACH; dx <= REACH; dx++) sum += points[4 * (beside(y + dy, height, (goes & 2) !== 0) * width + beside(x + dx, width, (goes & 1) !== 0)) + part]! * (1 + dx * 3 + dy * 11)
    for (let inside = 0; inside < SCALE * SCALE; inside++) made[4 * ((y * SCALE + (inside >> 1)) * width * SCALE + x * SCALE + (inside & 1)) + part] = sum + inside
  }
  return made
}

test('a picture that is made larger in pieces is the same, to the last point, as one that was made at once', async () => {
  for (const [width, height] of [[40, 40], [70, 33], [16, 90], [64, 64]] as const) for (let goes = 0; goes < 4; goes++) {
    const points = Uint8Array.from({ length: 4 * width * height }, (_, i) => (i * 7919 + (i >> 5) * 31) & 255), largest: number[] = []
    const whole = await blur([])(points, width, height, goes), pieces = await inPieces(points, width, height, goes, SCALE, REACH, 16, blur(largest))
    assert.ok(Buffer.from(whole).equals(Buffer.from(pieces)), `${width} by ${height}, ${goes}`)
    assert.ok(Math.max(...largest) <= (16 + 2 * REACH) ** 2)
  }
})
