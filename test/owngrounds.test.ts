// Which grounds keep the player's own picture, and how it may lie: src/browser/owngrounds.ts. The tiles here are made up.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { KINDS, LAID, ownGrounds } from '../src/browser/owngrounds.ts'
import { G, TXTextureClass, TileData, type WorldHeightMap } from '../src/engine/all.ts'

type Colour = readonly [red: number, green: number, blue: number]
/** What the crate is told of a ground of this name whose tile looks like that: its kind, how much of its picture stays, and its rows */
function told(name: string, colourAt: (column: number, row: number) => Colour): { kind: number; kept: number; rows: number } {
  G.TheTerrainTypes = { findTerrain: () => null } as unknown as typeof G.TheTerrainTypes
  const tile = new TileData(), ground = new TXTextureClass()
  for (let at = 0; at < 64 * 64; at++) {
    const [red, green, blue] = colourAt(at % 64, Math.floor(at / 64))
    tile.getDataPtr().set([blue, green, red, 255], 4 * at)
  }
  tile.updateMips()
  Object.assign(ground, { name, firstTile: 0, numTiles: 1, width: 1 })
  ground.positionInTexture.x = ground.positionInTexture.y = 4
  const word = ownGrounds({ m_textureClasses: [ground], m_numTextureClasses: 1, getSourceTile: () => tile } as unknown as WorldHeightMap)[3]!
  return { kind: word & 255, kept: (word >> 8 & 255) / 255, rows: word >>> 16 }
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
