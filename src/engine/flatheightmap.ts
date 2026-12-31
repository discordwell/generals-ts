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

// Translated to TypeScript and changed: FlatHeightMap.cpp and FlatHeightMap.h.

import {
  BaseHeightMapRenderObjClass, D3DTS_WORLD, DX8Wrapper, G, IRegion2D, ShaderClass, TimeOfDay, W3DShaderManager, W3DShaderManager_ShaderTypes, W3DTerrainBackground,
  type CameraClass, type LightClass, type RTS3DScene, type RenderInfoClass, type WorldHeightMap,
} from './all.ts'

const CELLS_PER_TILE = 16 // In order to be efficient in texture, needs to be a power of 2. [3/24/2003]

const STATE_IDLE = 0 // sleeping
const STATE_MOVING = 1 // camera moving, updating visibility.
const STATE_MOVING2 = 2 // second moving state

/** The ground at a lower level of detail. */
export class FlatHeightMapRenderObjClass extends BaseHeightMapRenderObjClass {
  m_tiles: W3DTerrainBackground[] = []
  m_tilesWidth = 0
  m_tilesHeight = 0
  m_updateState: number = STATE_IDLE

  constructor() {
    super()
    G.TheFlatHeightMap = this
  }
  /** Destructor. Releases w3d assets. */
  override destroy(): void {
    this.releaseTiles()
    if (G.TheFlatHeightMap === this) G.TheFlatHeightMap = null
    super.destroy()
  }

  private makeTiles(pMap: WorldHeightMap): void {
    this.releaseTiles()
    this.m_tilesWidth = tilesOf(pMap.getXExtent())
    this.m_tilesHeight = tilesOf(pMap.getYExtent())
    for (let j = 0; j < this.m_tilesHeight; j++) {
      for (let i = 0; i < this.m_tilesWidth; i++) {
        const tile = new W3DTerrainBackground()
        tile.allocateTerrainBuffers(pMap, i * CELLS_PER_TILE, j * CELLS_PER_TILE, CELLS_PER_TILE)
        tile.setFlip(pMap)
        this.m_tiles.push(tile)
      }
    }
  }
  private updateTiles(pMap: WorldHeightMap, hiX: number, hiY: number): void {
    const range = new IRegion2D()
    range.lo.x = 0
    range.lo.y = 0
    range.hi.x = hiX
    range.hi.y = hiY
    for (const tile of this.m_tiles) tile.doPartialUpdate(range, pMap, true)
  }

  /** Reallocates all W3D assets after a reset.. */
  override ReAcquireResources(): void {
    const m_map = this.m_map
    if (m_map) {
      this.makeTiles(m_map)
      this.updateTiles(m_map, m_map.getXExtent(), m_map.getYExtent())
    }
    super.ReAcquireResources()
  }

  override doPartialUpdate(partialRange: IRegion2D, htMap: WorldHeightMap, pLights: readonly LightClass[] | null): void {
    if (htMap) this.setMap(htMap)
    for (const tile of this.m_tiles) tile.doPartialUpdate(partialRange, htMap, true)
  }
  override updateBlock(x0: number, y0: number, x1: number, y1: number, pMap: WorldHeightMap | null, pLights: readonly LightClass[] | null): number { return 0 }

  releaseTiles(): void {
    for (const tile of this.m_tiles) tile.destroy()
    this.m_tiles = []
    this.m_tilesWidth = 0
    this.m_tilesHeight = 0
  }

  override initHeightData(x: number, y: number, pMap: WorldHeightMap | null, pLights: readonly LightClass[] | null, updateExtraPassTiles = true): number {
    super.initHeightData(x, y, pMap, pLights)
    pMap!.clearFlipStates()
    if (this.m_tiles.length && this.m_tilesWidth === tilesOf(pMap!.getXExtent()) && this.m_tilesHeight === tilesOf(pMap!.getYExtent())) {
      // current allocation matches. Just redo vertex & index buffers. [3/21/2003]
      for (const tile of this.m_tiles) tile.setFlip(pMap)
    } else {
      this.makeTiles(pMap!)
    }
    this.updateTiles(pMap!, pMap!.getXExtent(), pMap!.getYExtent())

    return 0
  }

  /** When the camera has come to rest the tiles get the textures that fit its distance. */
  override On_Frame_Update(): void {
    super.On_Frame_Update()

    switch (this.m_updateState) {
      case STATE_IDLE:
        return
      case STATE_MOVING:
        this.m_updateState = STATE_MOVING2
        return
      case STATE_MOVING2:
        for (const tile of this.m_tiles) tile.updateTexture()
        this.m_updateState = STATE_IDLE
    }
  }

  /** Notification that all lighting needs to be recalculated. */
  override staticLightingChanged(): void {
    super.staticLightingChanged()
    if (this.m_map === null) {
      return
    }
    this.updateTiles(this.m_map, this.m_tilesWidth * CELLS_PER_TILE, this.m_tilesHeight * CELLS_PER_TILE)
  }

  override updateCenter(camera: CameraClass, pLights: readonly LightClass[] | null): void {
    super.updateCenter(camera, pLights)
    this.m_needFullUpdate = false
    for (const tile of this.m_tiles) tile.updateCenter(camera)
    this.m_updateState = STATE_MOVING
  }

  /** Renders (draws) the terrain. */
  override Render(rinfo: RenderInfoClass): void {
    const TheGlobalData = G.TheWritableGlobalData!
    const { m_stageTwoTexture, m_stageThreeTexture, m_disableTextures } = this
    const doCloud = TheGlobalData.m_useCloudMap && TheGlobalData.m_timeOfDay !== TimeOfDay.TIME_OF_DAY_NIGHT

    // If there are trees, tell them to draw at the transparent time to draw.
    this.m_treeBuffer?.setIsTerrain()

    DX8Wrapper.Set_Light_Environment(rinfo.light_environment)
    // Force shaders to update.
    m_stageTwoTexture!.restore()
    DX8Wrapper.Set_Texture(0, null)
    DX8Wrapper.Set_Texture(1, null)
    ShaderClass.Invalidate()

    DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, this.Transform)

    DX8Wrapper.Set_Material(this.m_vertexMaterialClass)
    DX8Wrapper.Set_Shader(this.m_shaderClass)

    // set correct shader based on current settings
    let st: W3DShaderManager_ShaderTypes = W3DShaderManager_ShaderTypes.ST_FLAT_TERRAIN_BASE
    if (TheGlobalData.m_useLightMap && doCloud) st = W3DShaderManager_ShaderTypes.ST_FLAT_TERRAIN_BASE_NOISE12
    else if (TheGlobalData.m_useLightMap) st = W3DShaderManager_ShaderTypes.ST_FLAT_TERRAIN_BASE_NOISE2 // lightmap only
    else if (doCloud) st = W3DShaderManager_ShaderTypes.ST_FLAT_TERRAIN_BASE_NOISE1 // cloudmap only

    // Find number of passes required to render current shader
    let devicePasses = W3DShaderManager.getShaderPasses(st)

    if (m_disableTextures) devicePasses = 1 // force to 1 lighting-only pass

    // Specify all textures that this shader may need.
    W3DShaderManager.setTexture(0, this.m_stageZeroTexture)
    if (this.m_shroud && rinfo.Additional_Pass_Count() && !m_disableTextures) {
      W3DShaderManager.setTexture(0, G.TheTerrainRenderObject!.getShroud()!.getShroudTexture())
    }
    W3DShaderManager.setTexture(1, null) // Set by the tile later. [3/31/2003]
    W3DShaderManager.setTexture(2, m_stageTwoTexture) // cloud
    W3DShaderManager.setTexture(3, m_stageThreeTexture) // noise
    this.disableDestinationAlpha()

    const m_map = this.m_map!
    let yCoordMax = 0
    let yCoordMin = m_map.getXExtent()
    let xCoordMax = 0
    let xCoordMin = m_map.getYExtent()
    for (let pass = 0; pass < devicePasses; pass++) {
      if (m_disableTextures) {
        DX8Wrapper.Set_Shader(ShaderClass._PresetOpaque2DShader)
        DX8Wrapper.Set_Texture(0, null)
      } else {
        W3DShaderManager.setShader(st, pass)
      }
      const disableTex = m_disableTextures || pass > 0 // doing cloud/noise
      for (let i = 0; i < this.m_tilesWidth; i++) {
        for (let j = 0; j < this.m_tilesHeight; j++) {
          const tile = this.m_tiles[j * this.m_tilesWidth + i]!
          if (tile.isCulled()) continue
          tile.drawVisiblePolys(rinfo, disableTex)
          xCoordMin = Math.min(xCoordMin, i * CELLS_PER_TILE)
          yCoordMin = Math.min(yCoordMin, j * CELLS_PER_TILE)
          xCoordMax = Math.max(xCoordMax, (i + 1) * CELLS_PER_TILE)
          yCoordMax = Math.max(yCoordMax, (j + 1) * CELLS_PER_TILE)
        }
      }
    }
    if (devicePasses > 0) W3DShaderManager.resetShader(st) // shader was applied at least once?

    // Draw feathered shorelines
    this.renderShoreLines(rinfo.Camera)

    DX8Wrapper.Set_Texture(0, null)
    DX8Wrapper.Set_Texture(1, null)
    m_stageTwoTexture!.restore()

    ShaderClass.Invalidate()
    if (!ShaderClass.Is_Backface_Culling_Inverted()) {
      DX8Wrapper.Set_Material(this.m_vertexMaterialClass)
      if (this.Scene) {
        const border = m_map.getBorderSizeInline()
        this.m_roadBuffer!.drawRoads(rinfo.Camera, doCloud ? m_stageTwoTexture : null, TheGlobalData.m_useLightMap ? m_stageThreeTexture : null, m_disableTextures,
          xCoordMin - border, xCoordMax - border, yCoordMin - border, yCoordMax - border, (this.Scene as RTS3DScene).getDynamicLights())
      }
    }

    DX8Wrapper.Set_Texture(0, null)
    DX8Wrapper.Set_Texture(1, null)
    m_stageTwoTexture!.restore()

    ShaderClass.Invalidate()
    if (!ShaderClass.Is_Backface_Culling_Inverted()) {
      this.drawScorches()
    }

    DX8Wrapper.Set_Texture(0, null)
    DX8Wrapper.Set_Texture(1, null)
    m_stageTwoTexture!.restore()
    ShaderClass.Invalidate()
    DX8Wrapper.Apply_Render_State_Changes()

    this.m_bridgeBuffer!.drawBridges(rinfo.Camera, m_disableTextures, m_stageTwoTexture)

    G.TheTerrainTracksRenderObjClassSystem?.flush()

    ShaderClass.Invalidate()
    DX8Wrapper.Apply_Render_State_Changes()

    this.m_waypointBuffer?.drawWaypoints(rinfo)

    this.m_bibBuffer!.renderBibs()

    // We do some custom blending, so tell the shader class to reset everything.
    DX8Wrapper.Set_Texture(0, null)
    DX8Wrapper.Set_Texture(1, null)
    m_stageTwoTexture!.restore()
    ShaderClass.Invalidate()
    DX8Wrapper.Set_Material(null)
  }
}

const tilesOf = (extent: number): number => Math.trunc((extent + CELLS_PER_TILE - 2) / CELLS_PER_TILE)
