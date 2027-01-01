// Behind each film of a mission a script gives the map its border back, and the radar begins anew. With the fine ground it was black there for some forty pictures: rows of it came with each, and nothing stood there until the last.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Comfort, G, NameKeyGenerator, Region3D, type TerrainLogic, W3DRadar, WaterTransparencySetting } from '../src/engine/all.ts'
import { WW3DFormat } from '../src/formats/dds.ts'

const SIZE = 512
/** A picture of the radar, of which only the points count */
const picture = (): { u8: Uint8Array; Get_Surface_Level(): object } => {
  const u8 = new Uint8Array(4 * SIZE * SIZE)
  return { u8, Get_Surface_Level: () => ({ u8, Lock: () => ({ u8, offset: 0, Pitch: 4 * SIZE }), Unlock() {}, Release_Ref() {}, Clear: () => u8.fill(0) }) }
}

test('the fine radar has a ground from the first picture on when a script moves the border of the map', () => {
  const ground = picture()
  let looked = 0
  Comfort.m_fineRadar = true
  G.TheNameKeyGenerator = new NameKeyGenerator()
  Object.assign(G, {
    TheWindowManager: { winGetWindowFromId: () => null }, TheGameLogic: { isLoadingMap: () => false, getFrame: () => 900, findObjectByID: () => null }, TheWaterTransparency: new WaterTransparencySetting(), TheTerrainLogic: { findBridgeAt: () => null },
    TheTerrainVisual: { getTerrainColorAt: (_x: number, _y: number, color: { red: number; green: number; blue: number }) => { looked++; color.red = 0.5; color.green = 0.4; color.blue = 0.3 } },
  })
  const radar: W3DRadar = Object.assign(Object.create(W3DRadar.prototype), {
    m_textureWidth: 128, m_textureHeight: 128, m_terrainTextureFormat: WW3DFormat.WW3D_FORMAT_A8R8G8B8, m_terrainTexture: ground, m_mapExtent: new Region3D(), isFine: true, nextRow: Infinity, groundColors: { all: new Float32Array(0) },
    reset() { ground.u8.fill(0) },
  })
  radar.newMap({
    getExtent: (all: Region3D) => { all.hi.x = all.hi.y = 1280; all.hi.z = 50 }, isUnderwater: (_x: number, _y: number, _water: unknown, height?: { value: number }) => { if (height) height.value = 10; return false },
  } as unknown as TerrainLogic)
  const dark = ground.u8.filter((value, at) => at % 4 !== 3 && value === 0).length
  assert.equal(dark, 0)
  assert.ok(looked <= 128 * 128, `and it has not looked at every fine point for that: ${looked}`)
})
