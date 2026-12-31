/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: W3DWater.cpp and W3DWater.h, as far as the ground needs them. The water itself only draws, except for its grid, and is an interface.

import { type CameraClass, ICoord3D, PolygonTrigger, REAL_TO_INT_FLOOR, type Matrix3D, type Ref, type RenderObjClass, type SceneClass, type Snapshot, type TimeOfDay, type WaterHandle } from './all.ts'

const fround = Math.fround

/** water height guaranteed to be below all terrain. */
export const INVALID_WATER_HEIGHT = 0

/** The plane of the water, or a grid of points that move up and down. Without a screen there is none: G.TheWaterRenderObj is null. */
export interface WaterRenderObjClass extends RenderObjClass, Snapshot {
  init(waterLevel: number, dx: number, dy: number, parentScene: SceneClass, type: number): void
  reset(): void
  load(): void
  update(): void
  enableWaterGrid(state: boolean): void
  updateMapOverrides(): void
  toggleCloudLayer(state: boolean): void
  setTimeOfDay(tod: TimeOfDay): void
  /** renders into any required textures. */
  updateRenderTargetTextures(cam: CameraClass): void
  ReleaseResources(): void
  ReAcquireResources(): void
  setGridHeightClamps(minz: number, maxz: number): void
  addVelocity(worldX: number, worldY: number, zVelocity: number, preferredHeight: number): void
  changeGridHeight(x: number, y: number, delta: number): void
  setGridChangeAttenuationFactors(a: number, b: number, c: number, range: number): void
  setGridTransform(angle: number, x: number, y: number, z: number): void
  setGridTransform_Matrix3D(transform: Matrix3D | null): void
  getGridTransform(transform: Matrix3D | null): void
  setGridResolution(gridCellsX: number, gridCellsY: number, cellSize: number): void
  getGridResolution(gridCellsX: Ref<number> | null, gridCellsY: Ref<number> | null, cellSize: Ref<number> | null): void
  getGridVertexHeight(x: number, y: number, value: Ref<number> | null): void
  /** False if the point is not on the grid. */
  worldToGridSpace(worldX: number, worldY: number, gridX: Ref<number>, gridY: Ref<number>): boolean
  replaceSkyboxTexture(oldTexName: string, newTextName: string): void
}

const iLoc = new ICoord3D()

/** The C++ calls it through TheWaterRenderObj, also when that is NULL: it uses nothing of the object. */
export function WaterRenderObjClass_getWaterHeight(x: number, y: number): number {
  let waterHandle: WaterHandle | null = null
  let waterZ = 0

  iLoc.x = REAL_TO_INT_FLOOR(fround(x + 0.5))
  iLoc.y = REAL_TO_INT_FLOOR(fround(y + 0.5))
  iLoc.z = 0

  for (let pTrig = PolygonTrigger.getFirstPolygonTrigger(); pTrig; pTrig = pTrig.getNext()) {
    if (!pTrig.isWaterArea()) continue

    // See if point is in a water area
    if (pTrig.pointInTrigger(iLoc)) {
      if (fround(pTrig.getPoint(0)!.z) >= waterZ) {
        waterZ = fround(pTrig.getPoint(0)!.z)
        waterHandle = pTrig.getWaterHandle()
      }
    }
  }

  if (waterHandle) return fround(waterHandle.m_polygon!.getPoint(0)!.z)
  return INVALID_WATER_HEIGHT // point not underwater
}
