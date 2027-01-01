import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Recorder } from '../src/browser/d3d8record.ts'
import { CrateGround } from '../src/browser/ground.ts'
import { DX8Wrapper, G, GroundPart, W3DDisplay } from '../src/engine/all.ts'

test('water and roads come to the crate with the pictures, also when nobody changes the ground', t => {
  const map = { getXExtent: () => 4, getYExtent: () => 4, getBorderSizeInline: () => 0 }, told: number[] = []
  const was = [G.TheTerrainLogic, G.TheTerrainRenderObject, W3DDisplay.m_3DScene] as const
  t.after(() => [G.TheTerrainLogic, G.TheTerrainRenderObject, W3DDisplay.m_3DScene] = was)
  Object.assign(G, { TheTerrainLogic: { areCornersUnderwater: () => new Uint8Array(16) }, TheTerrainRenderObject: { m_roadBuffer: null } })
  Object.assign(W3DDisplay, { m_3DScene: { getDynamicLights: () => [] } })
  t.mock.method(DX8Wrapper, 'Apply_Render_State_Changes', () => {})
  t.mock.method(DX8Wrapper, '_Get_D3D_Device8', () => ({ drawGround: () => {} }) as never)
  const ground = new CrateGround({ tellCrate: (_kind: number, _number: number, block: Uint32Array) => told.push(block[0]!) } as unknown as Recorder)
  Object.assign((ground as unknown as { teller: object }).teller, { map, untilMade: 3 }) // as `tell` leaves it, which comes once for a map
  for (let picture = 0; picture < 10; picture++) ground.draw(GroundPart.CELLS, 0)
  const WET = 6
  assert.deepEqual(told, [WET])
})
