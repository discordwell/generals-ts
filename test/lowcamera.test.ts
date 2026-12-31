// The ground before a low camera, which sees more of the map than is drawn: Electronic Arts' code draws the middle of what it sees and leaves the near part out. And before one that looks up, in a picture
// so wide that its lower edge looks over the horizon too: there Electronic Arts' code draws the middle of the map.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BaseHeightMapRenderObjClass, CameraClass, G, HeightMapRenderObjClass, MAP_XY_FACTOR, Matrix3D, Vector3, WorldHeightMap, type View } from '../src/engine/all.ts'

/** Looks from the middle of a map in all directions. `distance` is where something is in the middle of the lower part of the picture, and has to be drawn. */
function lookAround(height: number, down: number, fieldOfView: number, distance: number, heightAt: (x: number, y: number) => number): void {
  const size = 400
  const data = Uint8Array.from({ length: size * size }, (_, i) => heightAt((i % size) - size / 2, Math.floor(i / size) - size / 2))
  const map: WorldHeightMap = Object.assign(Object.create(WorldHeightMap.prototype), {
    m_width: size, m_height: size, m_borderSize: 0, m_dataSize: size * size, m_data: data, m_drawOriginX: 0, m_drawOriginY: 0, m_drawWidthX: 129, m_drawHeightY: 129,
  })
  const ground: HeightMapRenderObjClass = Object.assign(Object.create(HeightMapRenderObjClass.prototype), {
    m_map: map, m_x: 129, m_y: 129, m_originX: 0, m_originY: 0, m_vertexBufferTiles: [], m_updating: false, m_doXNextTime: false, m_needFullUpdate: false, updateBlock: () => 0,
  })
  G.TheTacticalView = { getFieldOfView: () => 1 } as View
  const { updateCenter } = BaseHeightMapRenderObjClass.prototype
  BaseHeightMapRenderObjClass.prototype.updateCenter = () => {} // bridges and trees
  try {
    const camera = new CameraClass()
    camera.Set_View_Plane_float_float(0.87, fieldOfView)
    camera.Set_Clip_Planes(10, 12000)
    const from = new Vector3((size / 2) * MAP_XY_FACTOR, (size / 2) * MAP_XY_FACTOR, height)
    for (let angle = 0; angle < 360; angle += 15) {
      const x = Math.cos((angle * Math.PI) / 180)
      const y = Math.sin((angle * Math.PI) / 180)
      const transform = new Matrix3D(true)
      transform.Look_At(from, new Vector3(from.X + x * 640, from.Y + y * 640, height - 640 * Math.tan((down * Math.PI) / 180)), 0)
      camera.Set_Transform(transform)
      // It takes a second picture where only the rows have moved in the first.
      for (let i = 0; i < 3; i++) ground.updateCenter(camera, null)
      const cellX = (from.X + x * distance) / MAP_XY_FACTOR - map.getDrawOrgX()
      const cellY = (from.Y + y * distance) / MAP_XY_FACTOR - map.getDrawOrgY()
      assert.ok(cellX >= 0 && cellX <= 128 && cellY >= 0 && cellY <= 128, `looking to ${angle} degrees, the cell ${cellX.toFixed(1)} ${cellY.toFixed(1)} of what is drawn`)
    }
  } finally {
    BaseHeightMapRenderObjClass.prototype.updateCenter = updateCenter
    G.TheTacticalView = null
  }
}

test('what a low camera sees first is drawn, whichever way it looks', () => {
  lookAround(300, 25, 0.67, 300 / Math.tan((44 * Math.PI) / 180), () => 0) // where the lower edge of the picture meets the ground
})

test('the hills before a camera that looks up are drawn', () => {
  lookAround(40, -20, 0.5, 900, (x, y) => (Math.hypot(x, y) > 85 ? 255 : 0))
})
