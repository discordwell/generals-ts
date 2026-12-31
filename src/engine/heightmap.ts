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

// Translated to TypeScript and changed: HeightMap.cpp and HeightMap.h, as far as a run without a screen comes. What fills the vertices of the ground and draws them is not translated yet.

import { DX8IndexBufferClass, DX8VertexBufferClass, Vector3, VertexFormatXYZDUV2, W3DDynamicLight } from './all.ts'
import {
  BaseHeightMapRenderObjClass, G, WorldHeightMap, WorldHeightMap_NORMAL_DRAW_HEIGHT, WorldHeightMap_NORMAL_DRAW_WIDTH, ref, untranslated,
  CameraClass, type IRegion2D, type LightClass_StandIn, type RenderInfoClass,
} from './all.ts'

const toInt = Math.trunc

// of initHeightData
const U = new Float32Array(4)
const V = new Float32Array(4)
const alpha = new Uint8Array(4)
const flipState = ref(false)
const cliffState = ref(false)

/** Custom render object that draws the heightmap and handles intersection tests. */
export class HeightMapRenderObjClass extends BaseHeightMapRenderObjClass {
  /** x,y tile positions of all extra blend tiles. (used for 3 textures per tile). */
  m_extraBlendTilePositions: number[] = []
  /** number rendered last frame. */
  m_numVisibleExtraBlendTiles = 0
  /** Origin point in the grid.  Slides around. */
  m_originX = 0
  m_originY = 0

  constructor() {
    super()
    G.TheHeightMap = this
  }
  override destroy(): void {
    HeightMapRenderObjClass.prototype.freeMapResources.call(this)
    this.m_extraBlendTilePositions = []
    if (G.TheHeightMap === this) G.TheHeightMap = null
    super.destroy()
  }

  override getNumExtraBlendTiles(visible: boolean): number { return visible ? this.m_numVisibleExtraBlendTiles : this.m_extraBlendTilePositions.length }

  /** Sets the terrain oversize amount. */
  override oversizeTerrain(tilesToOversize: number): void {
    const m_map = this.m_map
    if (m_map === null) return // a repair of the reference
    let width: number = WorldHeightMap_NORMAL_DRAW_WIDTH
    let height: number = WorldHeightMap_NORMAL_DRAW_HEIGHT
    if (tilesToOversize > 0 && tilesToOversize < 5) {
      width += 32 * tilesToOversize
      height += 32 * tilesToOversize
      if (width > m_map.getXExtent()) width = m_map.getXExtent()
      if (height > m_map.getYExtent()) height = m_map.getYExtent()
    }
    let dx = width - m_map.getDrawWidth()
    let dy = height - m_map.getDrawHeight()
    m_map.setDrawWidth(width)
    m_map.setDrawHeight(height)
    dx = toInt(dx / 2)
    dy = toInt(dy / 2)
    let newOrgX = m_map.getDrawOrgX() - dx
    let newOrgy = m_map.getDrawOrgY() - dy
    if (newOrgX < 0) newOrgX = 0
    if (newOrgy < 0) newOrgy = 0
    m_map.setDrawOrg(newOrgX, newOrgy)
    this.m_originX = 0
    this.m_originY = 0
    if (this.m_shroud) this.m_shroud.reset()
    this.initHeightData(m_map.getDrawWidth(), m_map.getDrawHeight(), m_map, null, false)
    this.m_needFullUpdate = true
  }

  override initHeightData(x: number, y: number, pMap: WorldHeightMap | null, pLights: readonly LightClass_StandIn[] | null, updateExtraPassTiles = true): number {
    super.initHeightData(x, y, pMap, pLights, updateExtraPassTiles)

    if (updateExtraPassTiles) {
      this.m_extraBlendTilePositions = []
      // Do some preprocessing on map to extract useful data
      if (pMap) {
        const m_mapDX = pMap.getXExtent()
        const m_mapDY = pMap.getYExtent()

        // Find list of all extra blend tiles used on map.  These are tiles with 3 materials/textures
        // over the same tile and require an extra render pass.
        for (let j = 0; j < m_mapDY - 1; j++) {
          for (let i = 0; i < m_mapDX - 1; i++) {
            // Pack x and y position into single integer since maps are limited in size
            if (pMap.getExtraAlphaUVData(i, j, U, V, alpha, flipState, cliffState)) this.m_extraBlendTilePositions.push(i | (j << 16))
          }
        }
      }
    }

    this.m_originX = 0
    this.m_originY = 0
    this.m_needFullUpdate = true

    this.updateBlock(0, 0, x - 1, y - 1, pMap, pLights)

    return 0
  }

  /** Without a screen there are no vertex buffers to update. */
  override updateBlock(x0: number, y0: number, x1: number, y1: number, pMap: WorldHeightMap | null, pLights: readonly LightClass_StandIn[] | null): number {
    this.Invalidate_Cached_Bounding_Volumes()
    if (!G.TheWritableGlobalData!.m_headless) untranslated('HeightMapRenderObjClass::updateBlock')
    return 0
  }

  override doPartialUpdate(partialRange: IRegion2D, htMap: WorldHeightMap, pLights: readonly LightClass_StandIn[] | null): void { untranslated('HeightMapRenderObjClass::doPartialUpdate') }
  override On_Frame_Update(): void {
    super.On_Frame_Update()
    if (this.Scene === null) return
    untranslated('HeightMapRenderObjClass::On_Frame_Update')
  }
  override updateCenter(camera: CameraClass, pLights: readonly LightClass_StandIn[] | null): void { untranslated('HeightMapRenderObjClass::updateCenter') }
  override Render(rinfo: RenderInfoClass): void { untranslated('HeightMapRenderObjClass::Render') }

  // Not translated yet.
  m_numExtraBlendTiles: number = 0
  m_extraBlendTilePositionsSize: number = 0
  m_vertexBufferTiles: DX8VertexBufferClass | null = null
  m_vertexBufferBackup: string | null = null
  m_indexBuffer: DX8IndexBufferClass | null = null
  m_numVBTilesX: number = 0
  m_numVBTilesY: number = 0
  m_numVertexBufferTiles: number = 0
  m_numBlockColumnsInLastVB: number = 0
  m_numBlockRowsInLastVB: number = 0
  override ReleaseResources(): void { return untranslated('HeightMapRenderObjClass::ReleaseResources') }
  override ReAcquireResources(): void { return untranslated('HeightMapRenderObjClass::ReAcquireResources') }
  override freeMapResources(): number { return untranslated('HeightMapRenderObjClass::freeMapResources') }
  renderExtraBlendTiles(): void { return untranslated('HeightMapRenderObjClass::renderExtraBlendTiles') }
  override staticLightingChanged(): void { return untranslated('HeightMapRenderObjClass::staticLightingChanged') }
  override adjustTerrainLOD(adj: number): void { return untranslated('HeightMapRenderObjClass::adjustTerrainLOD') }
  override reset(): void { return untranslated('HeightMapRenderObjClass::reset') }
  doTheDynamicLight(vb: VertexFormatXYZDUV2 | null, vbMirror: VertexFormatXYZDUV2 | null, light: Vector3 | null, normal: Vector3 | null, pLights: W3DDynamicLight | null, numLights: number): number { return untranslated('HeightMapRenderObjClass::doTheDynamicLight') }
  getXWithOrigin(x: number): number { return untranslated('HeightMapRenderObjClass::getXWithOrigin') }
  getYWithOrigin(x: number): number { return untranslated('HeightMapRenderObjClass::getYWithOrigin') }
  updateVBForLight(pVB: DX8VertexBufferClass | null, data: string | null, x0: number, y0: number, x1: number, y1: number, originX: number, originY: number, pLights: W3DDynamicLight | null, numLights: number): number { return untranslated('HeightMapRenderObjClass::updateVBForLight') }
  updateVBForLightOptimized(pVB: DX8VertexBufferClass | null, data: string | null, x0: number, y0: number, x1: number, y1: number, originX: number, originY: number, pLights: W3DDynamicLight | null, numLights: number): number { return untranslated('HeightMapRenderObjClass::updateVBForLightOptimized') }
  updateVB(pVB: DX8VertexBufferClass | null, data: string | null, x0: number, y0: number, x1: number, y1: number, originX: number, originY: number, pMap: WorldHeightMap | null, pLightsIterator: unknown): number { return untranslated('HeightMapRenderObjClass::updateVB') }
  override initDestAlphaLUT(): void { return untranslated('HeightMapRenderObjClass::initDestAlphaLUT') }
  renderTerrainPass(pCamera: CameraClass | null): void { return untranslated('HeightMapRenderObjClass::renderTerrainPass') }
  freeIndexVertexBuffers(): void { return untranslated('HeightMapRenderObjClass::freeIndexVertexBuffers') }
}
