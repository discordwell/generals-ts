import assert from 'node:assert/strict'
import { test } from 'node:test'
import { alike, onGrey } from '../tools/models/whose.ts'

// 2 January 2027: a coil of barbed wire with holes was refused as a wall of the game's, for the ramp behind the holes that nobody sees.
test('what lies behind the holes of a picture says nothing of whose it is', () => {
  const SIDE = 24, fields = Array.from({ length: SIDE * SIDE }, (_, i) => [i % SIDE, Math.floor(i / SIDE)] as const), isWire = (i: number): boolean => (fields[i]![0] + fields[i]![1]) % 5 === 0
  const wall = fields.map(([x, y]) => 220 - 6 * y + 9 * (x % 2)), picture = (alpha: (i: number) => number): number[] => fields.flatMap((_, i) => [wall[i]!, wall[i]!, wall[i]!, alpha(i)])
  const light = (points: ArrayLike<number>): number[] => fields.map((_, i) => points[4 * i]!)
  const wire = picture(i => (isWire(i) ? 255 : 0))
  assert.ok(alike(light(wire), wall) > 0.96, 'by the colour behind its holes the wire is the wall')
  assert.ok(alike(light(onGrey(wire)), light(onGrey(picture(() => 255)))) < 0.6, 'as one sees it, it is not')
  assert.ok(alike(light(onGrey(wire)), light(onGrey(wire))) > 0.999)
})
