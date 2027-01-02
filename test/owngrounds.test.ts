// Which grounds keep the player's own picture, and how it may lie: src/browser/owngrounds.ts. The tiles here are made up.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LAID, ownGrounds, WHOLE } from '../src/browser/owngrounds.ts'
import { KINDS } from '../src/browser/ownkinds.ts'
import { G, TXTextureClass, TileData, type WorldHeightMap } from '../src/engine/all.ts'

type Colour = readonly [red: number, green: number, blue: number]
/** What the crate is told of a ground of this name whose tile looks like that: its kind, how much of its picture stays, and its rows */
function told(name: string, colourAt: (column: number, row: number) => Colour): { kind: number; kept: number; rows: number } {
  const word = wordsOf(name, colourAt)[3]!
  return { kind: word & 255, kept: (word >> 8 & 255) / 255, rows: word >>> 16 }
}
function wordsOf(name: string, colourAt: (column: number, row: number) => Colour): Uint32Array {
  G.TheTerrainTypes = { findTerrain: () => null } as unknown as typeof G.TheTerrainTypes
  const tile = new TileData(), ground = new TXTextureClass()
  for (let at = 0; at < 64 * 64; at++) {
    const [red, green, blue] = colourAt(at % 64, Math.floor(at / 64))
    tile.getDataPtr().set([blue, green, red, 255], 4 * at)
  }
  tile.updateMips()
  Object.assign(ground, { name, firstTile: 0, numTiles: 1, width: 1 })
  ground.positionInTexture.x = ground.positionInTexture.y = 4
  return ownGrounds({ m_textureClasses: [ground], m_numTextureClasses: 1, getSourceTile: () => tile } as unknown as WorldHeightMap)
}
/** A colour that is a little lighter here and darker there */
const grainy = ([red, green, blue]: Colour) => (column: number, row: number): Colour => {
  const k = 0.9 + 0.2 * ((column * 37 + row * 91) % 17) / 16
  return [red * k, green * k, blue * k]
}

test('bare earth stays bare earth and a green meadow is ours, whatever the game calls them', () => {
  const grass = KINDS.indexOf('grass'), earth = KINDS.indexOf('earth')
  assert.deepEqual(told('Dirt', grainy([176, 158, 134])), { kind: earth, kept: 1, rows: 0 })
  assert.deepEqual(told('Grass', grainy([100, 118, 50])), { kind: grass, kept: 0, rows: 0 })
  assert.deepEqual(told('Grass', grainy([170, 145, 90])), { kind: grass, kept: 1, rows: 0 })
})

test('what is sown or paved goes on in its rows, and a car park as it is', () => {
  const striped = (_: number, row: number): Colour => (row % 16 < 8 ? [90, 130, 40] : [80, 60, 40])
  assert.equal(told('Crops', striped).rows, 4)
  assert.deepEqual(told('Cobble', striped), { kind: LAID, kept: 0, rows: 4 })
  assert.deepEqual(told('ParkingLot', striped), { kind: LAID, kept: 0, rows: 0 })
})

// Patches of its tile cut up its slabs, and the cracks of three of them lay over each other like the folds of leather.
test('the tile of a cliff lies whole, with snow on it too', () => {
  const snowy = (column: number): Colour => (column % 8 < 4 ? [90, 80, 60] : [225, 230, 240])
  assert.equal(told('Cliff', grainy([150, 140, 120])).rows, WHOLE)
  assert.equal(told('SnowCliff', snowy).rows, WHOLE)
})

test('slabs that the rules call rocks are paving, and a heap of stones is gravel', () => {
  const stones = grainy([150, 140, 120]), slabs = (column: number, row: number): Colour => (column % 21 < 3 || (row + 7 * Math.floor(column / 21)) % 18 < 3 ? [90, 70, 40] : stones(column, row).map(k => 0.9 * 150 + 0.1 * k) as unknown as Colour)
  assert.equal(told('Rocks', slabs).kind, LAID)
  assert.equal(told('Rocks', stones).kind, KINDS.indexOf('gravel'))
})

// Over snow and paving that stay the player's own no light came from below, and aircraft were black there.
test('of each ground the crate knows the middle colour, also where ours does not lie', () => {
  const snowy = (column: number, row: number): Colour => (Math.floor(column / 8) % 3 === Math.floor(row / 8) % 2 ? [90, 80, 60] : [225, 230, 240])
  for (const [name, colourAt] of [['Cobble', grainy([140, 140, 140])], ['SnowPatchy', snowy], ['CliffRock', grainy([150, 140, 120])]] as const) {
    const middle = new Float32Array(wordsOf(name, colourAt).buffer, 16, 3)
    assert.ok(middle.every(k => k > 0.3 && k < 1), `${name}: ${middle.join()}`)
  }
})
