import assert from 'node:assert/strict'
import { test } from 'node:test'
import { apart, type Cut, type Sheet, together } from '../src/browser/cuts.ts'

/** What a net would do that changes nothing: each point `scale` times across and down. */
function larger({ width, height, points }: Sheet, scale: number): Sheet {
  const from = new Uint32Array(points.buffer), to = new Uint32Array(scale * scale * from.length)
  for (let i = 0; i < to.length; i++) to[i] = from[Math.floor(i / (width * scale) / scale) * width + Math.floor((i % (width * scale)) / scale)]!
  return { width: width * scale, height: height * scale, points: new Uint8Array(to.buffer) }
}

test('pictures of one file come back to their places, each with an edge of its own around it', () => {
  const width = 32, height = 24, cuts: Cut[] = [[1, 1, 12, 9], [15, 1, 12, 9], [27, 1, 5, 20], [1, 12, 6, 6]], own = new Uint32Array(width * height)
  cuts.forEach(([x, y, w, h], i) => { for (let row = 0; row < h; row++) for (let at = 0; at < w; at++) own[(y + row) * width + x + at] = 1000 * (i + 1) + 20 * row + at })
  const { sheet, places } = apart({ width, height, points: new Uint8Array(own.buffer) }, cuts)
  assert.equal(sheet.points.length, 4 * sheet.width * sheet.height)
  const back = together(larger(sheet, 2), places, cuts, 2, width, height), points = new Uint32Array(back.points.buffer)
  const at = (x: number, y: number): number => points[2 * y * back.width + 2 * x]!
  cuts.forEach(([x, y, w, h], i) => {
    for (let row = 0; row < h; row++) for (let along = 0; along < w; along++) assert.equal(at(x + along, y + row), own[(y + row) * width + x + along])
    assert.equal(at(x - 1, y + 2), i === 2 ? own[3 * width + 26] : own[(y + 2) * width + x], 'beyond an edge it goes on, and not into a picture that lies there')
  })
  assert.equal(at(0, 23), 0, 'where nothing lies there is nothing')
})
