// The ground before a low camera, which sees more of the map than is drawn: Electronic Arts' code draws the middle of what it sees and leaves the near part out.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BaseHeightMapRenderObjClass, CameraClass, G, HeightMapRenderObjClass, MAP_XY_FACTOR, Matrix3D, Vector3, WorldHeightMap, type View } from '../src/engine/all.ts'

test('what a low camera sees first is drawn, whichever way it looks', () => {
  const size = 400
  const map: WorldHeightMap = Object.assign(Object.create(WorldHeightMap.prototype), {
    m_width: size, m_height: size, m_borderSize: 0, m_dataSize: size * size, m_data: new Uint8Array(size * size), m_drawOriginX: 0, m_drawOriginY: 0, m_drawWidthX: 129, m_drawHeightY: 129,
  })
  const ground: HeightMapRenderObjClass = Object.assign(Object.create(HeightMapRenderObjClass.prototype), {
    m_map: map, m_x: 129, m_y: 129, m_originX: 0, m_originY: 0, m_vertexBufferTiles: [], m_updating: false, m_doXNextTime: false, m_needFullUpdate: false, updateBlock: () => 0,
  })
  G.TheTacticalView = { getFieldOfView: () => 1 } as View
  const { updateCenter } = BaseHeightMapRenderObjClass.prototype
  BaseHeightMapRenderObjClass.prototype.updateCenter = () => {} // bridges and trees
  try {
    const camera = new CameraClass()
    camera.Set_View_Plane_float_float(0.87, 0.67)
    camera.Set_Clip_Planes(10, 12000)
    const from = new Vector3(2000, 2000, 300)
    for (let angle = 0; angle < 360; angle += 15) {
      const x = Math.cos((angle * Math.PI) / 180)
      const y = Math.sin((angle * Math.PI) / 180)
      const transform = new Matrix3D(true)
      transform.Look_At(from, new Vector3(from.X + x * 640, from.Y + y * 640, 0), 0) // 25 degrees down
      camera.Set_Transform(transform)
      // It takes a second picture where only the rows have moved in the first.
      for (let i = 0; i < 3; i++) ground.updateCenter(camera, null)
      const near = 300 / Math.tan((44 * Math.PI) / 180) // where the lower edge of the picture meets the ground
      const cellX = (from.X + x * near) / MAP_XY_FACTOR - map.getDrawOrgX()
      const cellY = (from.Y + y * near) / MAP_XY_FACTOR - map.getDrawOrgY()
      assert.ok(cellX >= 0 && cellX <= 128 && cellY >= 0 && cellY <= 128, `looking to ${angle} degrees, the cell ${cellX.toFixed(1)} ${cellY.toFixed(1)} of what is drawn`)
    }
  } finally {
    BaseHeightMapRenderObjClass.prototype.updateCenter = updateCenter
    G.TheTacticalView = null
  }
})
