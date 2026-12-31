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

// Translated to TypeScript and changed: HeightMap.cpp and HeightMap.h.
//
// Not here: HALF_RES_MESH, USE_NORMALS, PRE_TRANSFORM_VERTEX, TEST_CUSTOM_EDGING and updateVBForLightOptimized, which the C++ switches off. Without a screen there are no buffers and no
// textures of the ground, as in the reference.

import {
  BUFFER_TYPE_DYNAMIC_DX8, BaseHeightMapRenderObjClass, CollisionMath, CollisionMath_OverlapType, CustomScenePassModes, D3DPOINTER, D3DRS_TEXTUREFACTOR, D3DTA_TFACTOR, D3DTSS_COLORARG2,
  D3DTS_WORLD, DX8IndexBufferClass, DX8VertexBufferClass, DX8Wrapper, DX8_FVF_XYZDUV2, DX8_FVF_XYZNDUV2, DynamicIBAccessClass, DynamicIBAccessClass_WriteLockClass,
  DynamicVBAccessClass, DynamicVBAccessClass_WriteLockClass, G, IndexBufferClass_WriteLockClass, LightClass_LightType, MAP_HEIGHT_SCALE, MAP_XY_FACTOR, MAX_GLOBAL_LIGHTS, Matrix3D, REAL_TO_INT,
  SceneClass_ExtraPassPolyRenderType, ShaderClass, ShaderClass_DepthMaskType, ShaderClass_PriGradientType, ShaderClass_TexturingType, TimeOfDay, Vector2, Vector3, VertexBufferClass_AppendLockClass,
  VERTEX_FORMAT, VertexMaterialClass, VertexMaterialClass_PresetType, W3DShaderManager, W3DShaderManager_ShaderTypes, WW3D, WorldHeightMap, WorldHeightMap_NORMAL_DRAW_HEIGHT,
  WorldHeightMap_NORMAL_DRAW_WIDTH, WWMath, ref,
  type CameraClass, type FrustumClass, type IRegion2D, type LightClass, type RTS3DScene, type RenderInfoClass, type W3DDynamicLight,
} from './all.ts'

const fround = Math.fround
const toInt = REAL_TO_INT

const VERTEX_BUFFER_TILE_LENGTH = 32 // tiles of side length 32 (grid of 33x33 vertices).
const HEIGHTMAP_VERTEX_NUM = VERTEX_BUFFER_TILE_LENGTH * 2 * VERTEX_BUFFER_TILE_LENGTH * 2
const HEIGHTMAP_POLYGON_NUM = VERTEX_BUFFER_TILE_LENGTH * VERTEX_BUFFER_TILE_LENGTH * 2
const vertsPerRow = VERTEX_BUFFER_TILE_LENGTH * 4 // vertices per row of VB
const MAX_ENABLED_DYNAMIC_LIGHTS = 20

/** Words of 4 bytes in a vertex: x y z diffuse u1 v1 u2 v2 */
const VERTEX = 8
const DIFFUSE = 3

/** The most tiles with a third texture that are rendered in one picture. It grows when they do not fit. */
let maxBlendTiles = 256

// of updateVB and the lights
const U = new Float32Array(4)
const V = new Float32Array(4)
const UA = new Float32Array(4)
const VA = new Float32Array(4)
const alpha = new Uint8Array(4)
const flipState = ref(false)
const cliffState = ref(false)
const lightRay = Array.from({ length: MAX_GLOBAL_LIGHTS }, () => new Vector3())
const normalAtTexel = new Vector3()
const vertex = new VERTEX_FORMAT()
const lightLoc = new Vector3()
const lightColor = new Vector3()
const range = ref(0)
const midRange = ref(0)
const enabledLights: W3DDynamicLight[] = []
/** The enabled lights for doTheDynamicLight, which reads them for each corner of each cell: 1 for a direction, place or direction, both ranges, diffuse and ambient colour. */
const LIGHT_ROW = 12
const lightRows = new Float64Array(MAX_ENABLED_DYNAMIC_LIGHTS * LIGHT_ROW)

/** The corners of a cell: below left, below right, above right, above left. */
const cornerX = [0, 1, 1, 0]
const cornerY = [0, 0, 1, 1]

/** Custom render object that draws the heightmap and handles intersection tests. */
export class HeightMapRenderObjClass extends BaseHeightMapRenderObjClass {
  /** x,y tile positions of all extra blend tiles. (used for 3 textures per tile). */
  m_extraBlendTilePositions: number[] = []
  /** number rendered last frame. */
  m_numVisibleExtraBlendTiles = 0
  /** collection of smaller vertex buffers that make up 1 heightmap */
  m_vertexBufferTiles: DX8VertexBufferClass[] | null = null
  /** In memory copy of the vertex buffer data for quick update of dynamic lighting: HEIGHTMAP_VERTEX_NUM vertices for each of them, one behind the other. */
  m_vertexBufferBackup: D3DPOINTER | null = null
  /** Origin point in the grid.  Slides around. */
  m_originX = 0
  m_originY = 0
  /** indices defining triangles in a VB tile. */
  m_indexBuffer: DX8IndexBufferClass | null = null
  /** dimensions of array containing all the vertex buffers */
  m_numVBTilesX = 0
  m_numVBTilesY = 0
  /** number of vertex buffers needed to store this heightmap */
  m_numVertexBufferTiles = 0
  /** a VB tile may be partially filled, this indicates how many 2x2 vertex blocks are filled. */
  m_numBlockColumnsInLastVB = 0
  m_numBlockRowsInLastVB = 0

  constructor() {
    super()
    G.TheHeightMap = this
  }
  /** Destructor. Releases w3d assets. */
  override destroy(): void {
    HeightMapRenderObjClass.prototype.freeMapResources.call(this)
    this.m_extraBlendTilePositions = []
    if (G.TheHeightMap === this) G.TheHeightMap = null
    super.destroy()
  }

  /** Frees the w3d resources used to draw the terrain. */
  freeIndexVertexBuffers(): void {
    this.m_indexBuffer?.Release_Ref()
    this.m_indexBuffer = null

    if (this.m_vertexBufferTiles) for (const pVB of this.m_vertexBufferTiles) pVB.Release_Ref()
    this.m_vertexBufferTiles = null
    this.m_vertexBufferBackup = null
    this.m_numVertexBufferTiles = 0
  }
  override freeMapResources(): number {
    BaseHeightMapRenderObjClass.prototype.freeMapResources.call(this)
    HeightMapRenderObjClass.prototype.freeIndexVertexBuffers.call(this)

    return 0
  }

  /** Puts the lights that are on into lightRows, and returns the end of their rows. */
  private setLightRows(pLights: readonly W3DDynamicLight[], numLights: number): number {
    let row = 0
    for (let k = 0; k < numLights; k++) {
      const pLight = pLights[k]!
      if (!pLight.isEnabled()) continue // he is turned off.
      const isDirection = pLight.Get_Type() === LightClass_LightType.DIRECTIONAL
      if (isDirection) pLight.Get_Spot_Direction(lightLoc)
      else pLight.Get_Position(lightLoc)
      pLight.Get_Far_Attenuation_Range(midRange, range)
      if (!isDirection && midRange.value < 0.1) continue
      lightRows[row] = isDirection ? 1 : 0
      lightRows[row + 1] = lightLoc.X
      lightRows[row + 2] = lightLoc.Y
      lightRows[row + 3] = lightLoc.Z
      lightRows[row + 4] = midRange.value
      lightRows[row + 5] = range.value
      pLight.Get_Diffuse(lightColor)
      lightRows[row + 6] = lightColor.X
      lightRows[row + 7] = lightColor.Y
      lightRows[row + 8] = lightColor.Z
      pLight.Get_Ambient(lightColor)
      lightRows[row + 9] = lightColor.X
      lightRows[row + 10] = lightColor.Y
      lightRows[row + 11] = lightColor.Z
      row += LIGHT_ROW
    }
    return row
  }

  /**
   * Calculates the diffuse lighting as affected by dynamic lighting: the lights are those of lightRows up to `end`, the slope is normalAtTexel. The vertex begins at the word `mirror` of the copy in
   * memory, f32 and u32, and its colour goes to the word `at` of vb.
   */
  private doTheDynamicLight(vb: Uint32Array, at: number, f32: Float32Array, u32: Uint32Array, mirror: number, end: number): void {
    const diffuse = u32[mirror + DIFFUSE]!
    const { X: normalX, Y: normalY, Z: normalZ } = normalAtTexel
    const vx = f32[mirror]!
    const vy = f32[mirror + 1]!
    const vz = f32[mirror + 2]!

    const oo255 = fround(1 / 255)
    let shadeR = fround(((diffuse >> 16) & 0xff) * oo255)
    let shadeG = fround(((diffuse >> 8) & 0xff) * oo255)
    let shadeB = fround((diffuse & 0xff) * oo255)

    for (let row = 0; row < end; row += LIGHT_ROW) {
      let X = lightRows[row + 1]!
      let Y = lightRows[row + 2]!
      let Z = lightRows[row + 3]!
      let factor = 1
      if (lightRows[row] === 0) {
        X = fround(vx - X)
        Y = fround(vy - Y)
        Z = fround(vz - Z)
        const midRange = lightRows[row + 4]!
        const range = lightRows[row + 5]!
        const dist = fround(Math.sqrt(fround(fround(fround(X * X) + fround(Y * Y)) + fround(Z * Z))))
        if (dist >= range) continue
        factor = fround(1 - (dist - midRange) / (range - midRange))
        if (factor > 1) factor = 1
        if (factor < 0) factor = 0

        // (gth) normalize here since we have the length
        if (dist > fround(0.0001)) {
          const ooDist = fround(1 / dist)
          X = fround(X * ooDist)
          Y = fround(Y * ooDist)
          Z = fround(Z * ooDist)
        } else {
          // a repair of the reference
          X = 0
          Y = 0
          Z = 1
        }
      }

      let shade = fround(fround(fround(-X * normalX) + fround(-Y * normalY)) + fround(-Z * normalZ))
      shade = fround(shade * factor)
      if (shade > 1) shade = 1
      if (shade < 0) shade = 0
      shadeR = fround(fround(shadeR + fround(shade * lightRows[row + 6]!)) + fround(factor * lightRows[row + 9]!))
      shadeG = fround(fround(shadeG + fround(shade * lightRows[row + 7]!)) + fround(factor * lightRows[row + 10]!))
      shadeB = fround(fround(shadeB + fround(shade * lightRows[row + 8]!)) + fround(factor * lightRows[row + 11]!))
    }
    vb[at] = chop(shadeB) | (chop(shadeG) << 8) | (chop(shadeR) << 16) | (diffuse & 0xff000000)
  }

  /**
   * Gets the x index that corresponds to the data.  For example, if the columns
   * are shifted by 3, index 3 is actually the first row of polygons, or 0.  Yes it
   * is confusing, but it makes sliding the map 10x faster.
   */
  getXWithOrigin(x: number): number {
    const xMax = this.m_x - 1
    x -= this.m_originX
    if (x < 0) x += xMax
    if (x >= xMax) x -= xMax
    if (x < 0) x = 0
    if (x >= xMax) x = xMax
    return x
  }
  /** The same for y. */
  getYWithOrigin(y: number): number {
    const yMax = this.m_y - 1
    y -= this.m_originY
    if (y < 0) y += yMax
    if (y >= yMax) y -= yMax
    if (y < 0) y = 0
    if (y >= yMax) y = yMax
    return y
  }

  /**
   * The slope of the ground in a corner of a cell, into normalAtTexel. un0 and vn0 are the column and the row before the cell, up1 and vp1 those behind the next one, all relative to
   * what is drawn.
   */
  private setNormalAtCorner(pMap: WorldHeightMap, corner: number, mapX: number, mapY: number, un0: number, vn0: number, up1: number, vp1: number): void {
    const right = corner === 1 || corner === 2
    const x = right ? mapX + 1 : mapX
    const y = corner >= 2 ? mapY + 1 : mapY
    // the slope from left to right and from near to far, over two cells
    const across = MAP_HEIGHT_SCALE * (right ? pMap.getDisplayHeight(up1, y) - pMap.getDisplayHeight(mapX, y) : pMap.getDisplayHeight(mapX + 1, y) - pMap.getDisplayHeight(un0, y))
    const along = MAP_HEIGHT_SCALE * (corner >= 2 ? pMap.getDisplayHeight(x, vp1) - pMap.getDisplayHeight(x, mapY) : pMap.getDisplayHeight(x, mapY + 1) - pMap.getDisplayHeight(x, vn0))
    // Vector3.Normalized_Cross_Product of (width, 0, across) and (0, width, along)
    const width = 2 * MAP_XY_FACTOR
    const X = -across * width
    const Y = -along * width
    const Z = width * width
    const oolen = WWMath.Inv_Sqrt(fround(fround(fround(X * X) + fround(Y * Y)) + fround(Z * Z)))
    normalAtTexel.X = fround(X * oolen)
    normalAtTexel.Y = fround(Y * oolen)
    normalAtTexel.Z = fround(Z * oolen)
  }

  /**
   * Update a rectangular block of the given Vertex Buffer.
   * data is the vertex of the copy in memory that this VB begins with.
   */
  updateVB(
    pVB: DX8VertexBufferClass, data: number, x0: number, y0: number, x1: number, y1: number, originX: number, originY: number, pMap: WorldHeightMap | null, pLights: readonly LightClass[] | null,
  ): number {
    this.setMap(pMap) // update our heightmap pointer in case it changed since last call.
    if (!this.m_vertexBufferTiles || !pMap) return -1
    if (y0 >= y1) return 0

    const TheGlobalData = G.TheWritableGlobalData!
    for (let lightIndex = 0; lightIndex < TheGlobalData.m_numGlobalLights; lightIndex++) {
      const lightPos = TheGlobalData.m_terrainLightPos[lightIndex]!
      lightRay[lightIndex]!.Set(-lightPos.x, -lightPos.y, -lightPos.z)
    }

    // Only the rows that change. The C++ locks all of it.
    const lockVtxBuffer = new VertexBufferClass_AppendLockClass(pVB, (y0 - originY) * vertsPerRow, (y1 - y0) * vertsPerRow)
    const vbHardware = lockVtxBuffer.Get_Vertex_Array()!
    const hardware = (vbHardware.offset >> 2) - (y0 - originY) * vertsPerRow * VERTEX
    // Note that we are building the vertex buffer data in the memory buffer.
    // At the bottom, we will copy the final vertex data for one cell into the
    // hardware vertex buffer.
    const { f32, u32 } = this.m_vertexBufferBackup!
    const drawOrgX = pMap.getDrawOrgX()
    const drawOrgY = pMap.getDrawOrgY()
    const border = pMap.getBorderSizeInline()

    for (let j = y0; j < y1; j++) {
      const mapY = this.getYWithOrigin(j)
      const vn0 = Math.max(mapY - 1, -drawOrgY)
      const vp1 = Math.min(this.getYWithOrigin(j + 1) + 1, pMap.getYExtent() - drawOrgY - 1)
      const yCoord = mapY + drawOrgY

      for (let i = x0; i < x1; i++) {
        const mapX = this.getXWithOrigin(i)
        const un0 = Math.max(mapX - 1, -drawOrgX)
        const up1 = Math.min(this.getXWithOrigin(i + 1) + 1, pMap.getXExtent() - drawOrgX - 1)
        const xCoord = mapX + drawOrgX

        // update the 4 vertices in this block
        flipState.value = false // True if the blend needs the triangles flipped.
        pMap.getUVData(mapX, mapY, U, V, false)
        pMap.getAlphaUVData(mapX, mapY, UA, VA, alpha, flipState, false)

        const offset = ((j - originY) * vertsPerRow + (i - originX) * 4) * VERTEX
        const pCurVertices = data * VERTEX + offset
        for (let corner = 0; corner < 4; corner++) {
          this.setNormalAtCorner(pMap, corner, mapX, mapY, un0, vn0, up1, vp1)

          vertex.x = (xCoord + cornerX[corner]! - border) * MAP_XY_FACTOR
          vertex.y = (yCoord + cornerY[corner]! - border) * MAP_XY_FACTOR
          vertex.z = pMap.getDisplayHeight(mapX + cornerX[corner]!, mapY + cornerY[corner]!) * MAP_HEIGHT_SCALE
          this.doTheLight(vertex, lightRay, normalAtTexel, pLights, alpha[corner]!)

          // reduces "diamonding" in some cases, not others.  Better cliffs, though.
          const vb = pCurVertices + (flipState.value ? (corner + 3) & 3 : corner) * VERTEX
          f32[vb] = vertex.x
          f32[vb + 1] = vertex.y
          f32[vb + 2] = vertex.z
          u32[vb + DIFFUSE] = vertex.diffuse
          f32[vb + 4] = U[corner]!
          f32[vb + 5] = V[corner]!
          f32[vb + 6] = UA[corner]!
          f32[vb + 7] = VA[corner]!
        }

        if (this.m_showImpassableAreas) this.colorImpassableArea(pMap, pCurVertices, mapX, mapY)

        // Note - We have been building the vertex buffer in the memory location.
        // Now copy the set of vertices into the hardware buffer.
        // We don't copy the whole vertex buffer because we often update only
        // a couple of rows and its a lot faster to just copy the ones that change.
        for (let k = 0; k < 4 * VERTEX; k++) vbHardware.u32[hardware + offset + k] = u32[pCurVertices + k]!
      }
    }
    lockVtxBuffer.destroy()
    return 0 // success.
  }

  /** Color impassable cells "red" */
  private colorImpassableArea(pMap: WorldHeightMap, pCurVertices: number, mapX: number, mapY: number): void {
    const { f32, u32 } = this.m_vertexBufferBackup!
    const borderHiX = (pMap.getXExtent() - 2 * pMap.getBorderSizeInline()) * MAP_XY_FACTOR
    const borderHiY = (pMap.getYExtent() - 2 * pMap.getBorderSizeInline()) * MAP_XY_FACTOR
    const firstX = f32[pCurVertices]!
    const firstY = f32[pCurVertices + 1]!
    const border = firstX === -MAP_XY_FACTOR || firstY === -MAP_XY_FACTOR || firstX === borderHiX || firstY === borderHiY
    const cliffMapped = pMap.isCliffMappedTexture(mapX, mapY)
    const xCoord = mapX + pMap.getDrawOrgX()
    const yCoord = mapY + pMap.getDrawOrgY()
    const isCliff = pMap.getCliffState(xCoord, yCoord) || this.showAsVisibleCliff(xCoord, yCoord)
    if (!isCliff && !border && !cliffMapped) return

    for (let k = 0; k < 4; k++) {
      const vb = pCurVertices + k * VERTEX
      const x = f32[vb]!
      const y = f32[vb + 1]!
      if (border) {
        const doBorder = (y >= 0 && y <= borderHiY && (x === 0 || x === borderHiX)) || (x >= 0 && x <= borderHiX && (y === 0 || y === borderHiY))
        if (doBorder) u32[vb + DIFFUSE]! &= 0xff0000ff // blue with alpha.
      } else if (isCliff) {
        u32[vb + DIFFUSE]! &= 0xffff0000 // red with alpha.
      }
      if (cliffMapped && k === 0) u32[vb + DIFFUSE] = (u32[vb + DIFFUSE]! & 0xff000000) | 0xff00 // Black, and green.
    }
  }

  /**
   * Update the dynamic lighting values only in a rectangular block of the given Vertex Buffer.
   * The vertex locations and texture coords are unchanged.
   */
  updateVBForLight(
    pVB: DX8VertexBufferClass, data: number, x0: number, y0: number, x1: number, y1: number, originX: number, originY: number, pLights: readonly W3DDynamicLight[], numLights: number,
  ): number {
    const m_map = this.m_map
    if (!this.m_vertexBufferTiles || !m_map) return -1

    const { f32, u32 } = this.m_vertexBufferBackup!
    const endOfLights = this.setLightRows(pLights, numLights)
    const drawOrgX = m_map.getDrawOrgX()
    const drawOrgY = m_map.getDrawOrgY()
    const border = m_map.getBorderSizeInline()
    const isLit = (j: number): boolean => {
      const yCoord = this.getYWithOrigin(j) + drawOrgY - border
      for (let k = 0; k < numLights; k++) {
        const pLight = pLights[k]!
        if (pLight.m_minY <= yCoord + 1 && pLight.m_maxY >= yCoord) return true
        if (pLight.m_prevMinY <= yCoord + 1 && pLight.m_prevMaxY >= yCoord) return true
      }
      return false
    }
    // Only the rows from the first to the last that a light reaches. The C++ locks all of it.
    while (y0 < y1 && !isLit(y0)) y0++
    while (y0 < y1 && !isLit(y1 - 1)) y1--
    if (y0 === y1) return 0
    const lockVtxBuffer = new VertexBufferClass_AppendLockClass(pVB, (y0 - originY) * vertsPerRow, (y1 - y0) * vertsPerRow)
    const vb = lockVtxBuffer.Get_Vertex_Array()!
    const hardware = (vb.offset >> 2) - (y0 - originY) * vertsPerRow * VERTEX + DIFFUSE

    for (let j = y0; j < y1; j++) {
      if (!isLit(j)) continue
      const mapY = this.getYWithOrigin(j)
      const yCoord = mapY + drawOrgY - border
      const vn0 = Math.max(mapY - 1, -drawOrgY)
      const vp1 = Math.min(this.getYWithOrigin(j + 1) + 1, m_map.getYExtent() - drawOrgY - 1)

      for (let i = x0; i < x1; i++) {
        const mapX = this.getXWithOrigin(i)
        const xCoord = mapX + drawOrgX - border
        let intersect = false
        for (let k = 0; k < numLights; k++) {
          const pLight = pLights[k]!
          if (pLight.m_minX <= xCoord + 1 && pLight.m_maxX >= xCoord && pLight.m_minY <= yCoord + 1 && pLight.m_maxY >= yCoord) intersect = true
          if (pLight.m_prevMinX <= xCoord + 1 && pLight.m_prevMaxX >= xCoord && pLight.m_prevMinY <= yCoord + 1 && pLight.m_prevMaxY >= yCoord) intersect = true
        }
        if (!intersect) {
          continue
        }
        // We read the original diffuse color and xyz location out of our copy in memory.
        const offset = ((j - originY) * vertsPerRow + 4 * (i - originX)) * VERTEX
        const un0 = Math.max(mapX - 1, -drawOrgX)
        const up1 = Math.min(this.getXWithOrigin(i + 1) + 1, m_map.getXExtent() - drawOrgX - 1)

        for (let corner = 0; corner < 4; corner++) {
          this.setNormalAtCorner(m_map, corner, mapX, mapY, un0, vn0, up1, vp1)
          this.doTheDynamicLight(vb.u32, hardware + offset + corner * VERTEX, f32, u32, data * VERTEX + offset + corner * VERTEX, endOfLights)
        }
      }
    }
    lockVtxBuffer.destroy()
    return 0 // success.
  }

  /**
   * Updates a partial block of vertices from [x0,y0 to x1,y1]
   * The coordinates in partialRange are map cell coordinates, relative to the entire map.
   * The vertex coordinates and texture coordinates, as well as static lighting are updated.
   */
  override doPartialUpdate(partialRange: IRegion2D, htMap: WorldHeightMap, pLights: readonly LightClass[] | null): void {
    // Adjust range into the current drawn map range.
    const { m_x, m_y, m_originX, m_originY } = this
    const { lo, hi } = partialRange
    let minX = lo.x - htMap.getDrawOrgX()
    let maxX = hi.x - htMap.getDrawOrgX()
    let minY = lo.y - htMap.getDrawOrgY()
    let maxY = hi.y - htMap.getDrawOrgY()
    if (minX < 0) minX = 0
    if (minY < 0) minY = 0
    if (maxX > m_x - 1) maxX = m_x - 1
    if (maxY > m_y - 1) maxY = m_y - 1
    if (maxX < minX) return
    if (maxY < minY) return
    if (m_originX === 0 && m_originY === 0) {
      // simple case.
      this.updateBlock(minX, minY, maxX, maxY, htMap, pLights)
    } else {
      minY += m_originY
      maxY += m_originY

      if (minY > m_y - 1) {
        minY -= m_y - 1
        maxY -= m_y - 1
      }
      if (maxY > m_y - 1) {
        maxY -= m_y - 1
        this.updateBlock(0, minY, m_x - 1, m_y - 1, htMap, pLights)
        this.updateBlock(0, 0, m_x - 1, maxY, htMap, pLights)
      } else {
        this.updateBlock(0, minY, m_x - 1, maxY, htMap, pLights)
      }
    }

    // Find list of all extra blend tiles used on map.  These are tiles with 3 materials/textures
    // over the same tile and require an extra render pass.
    // First remove any existing extra blend tiles within this partial region
    this.m_extraBlendTilePositions = this.m_extraBlendTilePositions.filter((position) => {
      const x = position & 0xffff
      const y = position >> 16
      return !(x >= lo.x && x < hi.x && y >= lo.y && y < hi.y)
    })
    this.addExtraBlendTiles(Math.max(lo.x, 0), Math.max(lo.y, 0), hi.x, hi.y, htMap)

    this.updateShorelineTiles(lo.x, lo.y, hi.x, hi.y, htMap)

    this.updateViewImpassableAreas(true, minX, maxX, minY, maxY)
  }
  private addExtraBlendTiles(minX: number, minY: number, maxX: number, maxY: number, pMap: WorldHeightMap): void {
    for (let j = minY; j < maxY; j++) {
      for (let i = minX; i < maxX; i++) {
        // Pack x and y position into single integer since maps are limited in size
        if (pMap.getExtraAlphaUVData(i, j, U, V, alpha, flipState, cliffState)) this.m_extraBlendTilePositions.push(i | (j << 16))
      }
    }
  }

  /**
   * Updates a block of vertices from [x0,y0 to x1,y1]
   * The vertex coordinates and texture coordinates, as well as static lighting are updated.
   */
  override updateBlock(x0: number, y0: number, x1: number, y1: number, pMap: WorldHeightMap | null, pLights: readonly LightClass[] | null): number {
    this.Invalidate_Cached_Bounding_Volumes()
    if (pMap && this.m_treeBuffer) {
      const terrainTexture = pMap.getTerrainTexture()
      terrainTexture.Add_Ref()
      this.m_stageZeroTexture?.Release_Ref()
      this.m_stageZeroTexture = terrainTexture
      const alphaTerrainTexture = pMap.getAlphaTerrainTexture()
      alphaTerrainTexture?.Add_Ref()
      this.m_stageOneTexture?.Release_Ref()
      this.m_stageOneTexture = alphaTerrainTexture
    }

    // step through each vertex buffer that needs updating
    for (let j = 0; j < this.m_numVBTilesY; j++) {
      const originY = j * VERTEX_BUFFER_TILE_LENGTH // location of this VB on the large full-size heightmap
      const yMin = Math.max(originY, y0)
      const yMax = Math.min(originY + VERTEX_BUFFER_TILE_LENGTH, y1)
      if (yMin >= yMax) {
        continue
      }
      for (let i = 0; i < this.m_numVBTilesX; i++) {
        const originX = i * VERTEX_BUFFER_TILE_LENGTH // location of this VB on the large full-size heightmap
        const xMin = Math.max(originX, x0)
        const xMax = Math.min(originX + VERTEX_BUFFER_TILE_LENGTH, x1)
        if (xMin >= xMax) {
          continue
        }
        const tile = j * this.m_numVBTilesX + i // point to correct row/column of vertex buffers
        this.updateVB(this.m_vertexBufferTiles![tile]!, tile * HEIGHTMAP_VERTEX_NUM, xMin, yMin, xMax, yMax, originX, originY, pMap, pLights)
      }
    }

    return 0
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
    dx = Math.trunc(dx / 2)
    dy = Math.trunc(dy / 2)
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

  /**
   * Allocate a heightmap of x by y vertices and fill with initial height values.
   * Also allocates all rendering resources such as vertex buffers, index buffers,
   * shaders, and materials.
   */
  override initHeightData(x: number, y: number, pMap: WorldHeightMap | null, pLights: readonly LightClass[] | null, updateExtraPassTiles = true): number {
    super.initHeightData(x, y, pMap, pLights, updateExtraPassTiles)

    if (updateExtraPassTiles) {
      this.m_extraBlendTilePositions = []
      // Do some preprocessing on map to extract useful data:
      // Find list of all extra blend tiles used on map.  These are tiles with 3 materials/textures
      // over the same tile and require an extra render pass.
      if (pMap) this.addExtraBlendTiles(0, 0, pMap.getXExtent() - 1, pMap.getYExtent() - 1, pMap)
    }

    this.m_originX = 0
    this.m_originY = 0
    this.m_needFullUpdate = true

    // If the size changed, we need to allocate.
    let needToAllocate = x !== this.m_x || y !== this.m_y
    // If the textures aren't allocated (usually because of a hardware reset) need to allocate.
    if (this.m_stageOneTexture === null) {
      needToAllocate = true
    }
    if (pMap?.getDataPtr() && needToAllocate && this.m_treeBuffer) {
      // requested heightmap different from old one.
      this.freeIndexVertexBuffers()
      // Create static index buffers.  These will index the vertex buffers holding the map.
      this.m_indexBuffer = new DX8IndexBufferClass(VERTEX_BUFFER_TILE_LENGTH * VERTEX_BUFFER_TILE_LENGTH * 2 * 3)

      // Fill up the IB
      const lockIdxBuffer = new IndexBufferClass_WriteLockClass(this.m_indexBuffer)
      const { u16, offset } = lockIdxBuffer.Get_Index_Array()!
      let ib = offset >> 1
      // 4 vertices per 2x2 block
      for (let i = 0; i < HEIGHTMAP_VERTEX_NUM; i += 4) {
        u16[ib] = i
        u16[ib + 1] = i + 2
        u16[ib + 2] = i + 3

        u16[ib + 3] = i
        u16[ib + 4] = i + 1
        u16[ib + 5] = i + 2

        ib += 6 // skip the 6 indices we just filled
      }
      lockIdxBuffer.destroy()

      // Get number of vertex buffers needed to hold current map
      // First round dimensions to next multiple of VERTEX_BUFFER_TILE_LENGTH since that's our
      // blocksize
      this.m_numVBTilesX = 1
      for (let i = VERTEX_BUFFER_TILE_LENGTH + 1; i < x; i += VERTEX_BUFFER_TILE_LENGTH) this.m_numVBTilesX++
      this.m_numVBTilesY = 1
      for (let j = VERTEX_BUFFER_TILE_LENGTH + 1; j < y; j += VERTEX_BUFFER_TILE_LENGTH) this.m_numVBTilesY++

      this.m_numBlockColumnsInLastVB = (x - 1) % VERTEX_BUFFER_TILE_LENGTH // right border within last VB
      this.m_numBlockRowsInLastVB = (y - 1) % VERTEX_BUFFER_TILE_LENGTH // bottom border within last VB

      this.m_numVertexBufferTiles = this.m_numVBTilesX * this.m_numVBTilesY
      this.m_x = x
      this.m_y = y
      this.m_vertexBufferTiles = Array.from({ length: this.m_numVertexBufferTiles }, () => new DX8VertexBufferClass(DX8_FVF_XYZDUV2, HEIGHTMAP_VERTEX_NUM))
      this.m_vertexBufferBackup = new D3DPOINTER().alloc(this.m_numVertexBufferTiles * HEIGHTMAP_VERTEX_NUM * VERTEX * 4)
    }

    this.updateBlock(0, 0, x - 1, y - 1, pMap, pLights)

    return 0
  }

  /** Updates the diffuse color values in the vertices as affected by the dynamic lights. */
  override On_Frame_Update(): void {
    super.On_Frame_Update()
    const { Scene, m_map } = this
    if (Scene === null) return
    if (m_map === null) {
      return
    }

    let numDynaLights = 0

    // The C++ leaves the border out here, so that the lights fail at two edges of the picture: a repair of the reference.
    const orgX = m_map.getDrawOrgX() - m_map.getBorderSizeInline()
    const orgY = m_map.getDrawOrgY() - m_map.getBorderSizeInline()
    const xCoordMin = orgX
    const yCoordMin = orgY
    const xCoordMax = orgX + m_map.getDrawWidth()
    const yCoordMax = orgY + m_map.getDrawHeight()

    for (const pLight of (Scene as RTS3DScene).getDynamicLights()) {
      pLight.m_processMe = false
      if (pLight.isEnabled() || pLight.m_priorEnable) {
        const lightRange = pLight.Get_Attenuation_Range()
        if (pLight.m_priorEnable) rememberRange(pLight)
        pLight.Get_Position(lightLoc)
        pLight.m_minX = toInt(fround(fround(lightLoc.X - lightRange) / MAP_XY_FACTOR))
        pLight.m_maxX = toInt(fround(fround(fround(lightLoc.X + lightRange) / MAP_XY_FACTOR) + 1))
        pLight.m_minY = toInt(fround(fround(lightLoc.Y - lightRange) / MAP_XY_FACTOR))
        pLight.m_maxY = toInt(fround(fround(fround(lightLoc.Y + lightRange) / MAP_XY_FACTOR) + 1))
        if (!pLight.m_priorEnable) rememberRange(pLight)

        pLight.m_processMe =
          (pLight.m_minX < xCoordMax && pLight.m_minY < yCoordMax && pLight.m_maxX > xCoordMin && pLight.m_maxY > yCoordMin) ||
          (pLight.m_prevMinX < xCoordMax && pLight.m_prevMinY < yCoordMax && pLight.m_prevMaxX > xCoordMin && pLight.m_prevMaxY > yCoordMin)
        if (pLight.m_processMe) {
          enabledLights[numDynaLights++] = pLight
          if (numDynaLights === MAX_ENABLED_DYNAMIC_LIGHTS) {
            break
          }
        }
      }
      pLight.m_priorEnable = pLight.isEnabled()
    }
    if (numDynaLights === 0) return

    // step through each vertex buffer that needs updating
    for (let j = 0; j < this.m_numVBTilesY; j++) {
      const originY = j * VERTEX_BUFFER_TILE_LENGTH // location of this VB on the large full-size heightmap
      const yMax = originY + VERTEX_BUFFER_TILE_LENGTH
      const minY = this.getYWithOrigin(originY) + orgY
      const maxY = this.getYWithOrigin(yMax - 1) + orgY + 1
      let intersect = false
      for (let k = 0; k < numDynaLights && !intersect; k++) {
        const pLight = enabledLights[k]!
        intersect = crosses(pLight.m_minY, pLight.m_maxY, minY, maxY) || crosses(pLight.m_prevMinY, pLight.m_prevMaxY, minY, maxY)
      }
      if (!intersect) {
        continue
      }

      for (let i = 0; i < this.m_numVBTilesX; i++) {
        const originX = i * VERTEX_BUFFER_TILE_LENGTH // location of this VB on the large full-size heightmap
        const xMax = originX + VERTEX_BUFFER_TILE_LENGTH
        const minX = this.getXWithOrigin(originX) + orgX
        const maxX = this.getXWithOrigin(xMax - 1) + orgX + 1
        intersect = false
        for (let k = 0; k < numDynaLights && !intersect; k++) {
          const pLight = enabledLights[k]!
          intersect = crosses(pLight.m_minX, pLight.m_maxX, minX, maxX) || crosses(pLight.m_prevMinX, pLight.m_prevMaxX, minX, maxX)
        }
        if (!intersect) {
          continue
        }
        const tile = j * this.m_numVBTilesX + i
        this.updateVBForLight(this.m_vertexBufferTiles![tile]!, tile * HEIGHTMAP_VERTEX_NUM, originX, originY, xMax, yMax, originX, originY, enabledLights, numDynaLights)
      }
    }
  }

  /**
   * Updates the positioning of the drawn portion of the height map in the
   * heightmap.  As the view slides around, this determines what is the actually
   * rendered portion of the terrain.  Only a 129x129 section is rendered at any time,
   * even though maps can be up to 1024x1024.  This function determines which subset
   * is rendered.
   */
  override updateCenter(camera: CameraClass, pLights: readonly LightClass[] | null): void {
    const m_map = this.m_map
    if (m_map === null) {
      return
    }
    if (this.m_updating) {
      return
    }
    if (this.m_vertexBufferTiles === null) return // did not initialize resources yet.

    super.updateCenter(camera, pLights)

    this.m_updating = true
    this.moveCenter(m_map, camera, pLights)
    this.m_updating = false
  }
  private moveCenter(m_map: WorldHeightMap, camera: CameraClass, pLights: readonly LightClass[] | null): void {
    const { m_x, m_y } = this
    if (this.m_needFullUpdate) {
      this.m_needFullUpdate = false
      this.updateBlock(0, 0, m_x - 1, m_y - 1, m_map, pLights)
      return
    }
    if (m_x >= m_map.getXExtent() && m_y >= m_map.getYExtent()) {
      return // no need to center.
    }

    this.findVisibleCells(m_map, camera)

    let newOrgX: number
    if (visMaxX - visMinX > m_x) newOrgX = toInt(fround(fround(maxCell.X + minCell.X) / 2) - m_x / 2)
    else newOrgX = toInt(toInt((visMaxX + visMinX) / 2) - m_x / 2)

    let newOrgY: number
    if (visMaxY - visMinY > m_y) newOrgY = visMinY + 1
    else newOrgY = toInt(toInt((visMaxY + visMinY) / 2) - m_y / 2)

    if (G.TheTacticalView!.getFieldOfView() !== 0) {
      newOrgX = toInt(toInt((visMaxX + visMinX) / 2) - m_x / 2)
      newOrgY = toInt(toInt((visMaxY + visMinY) / 2) - m_y / 2)
      // The C++ leaves out the ground before a low camera that sees more than is drawn. The reference repairs it, and so does this: the far end is left out instead.
      const { Row } = camera.Get_Transform()
      const length = Math.hypot(Row[2]!, Row[6]!) || 1
      const border = m_map.getBorderSizeInline()
      if (visMaxX - visMinX > m_x) newOrgX = nearOrigin(rayLocation.X, -Row[2]! / length, border, m_x, visMinX, visMaxX)
      if (visMaxY - visMinY > m_y) newOrgY = nearOrigin(rayLocation.Y, -Row[6]! / length, border, m_y, visMinY, visMaxY)
    }
    let deltaX = newOrgX - m_map.getDrawOrgX()
    let deltaY = newOrgY - m_map.getDrawOrgY()
    if (Math.abs(deltaX) > toInt(m_x / 2) || Math.abs(deltaY) > toInt(m_x / 2)) {
      m_map.setDrawOrg(newOrgX, newOrgY)
      this.m_originY = 0
      this.m_originX = 0
      this.updateBlock(0, 0, m_x - 1, m_y - 1, m_map, pLights)
      return
    }
    if (Math.abs(deltaX) <= CENTER_LIMIT && Math.abs(deltaY) <= CENTER_LIMIT) return

    if (Math.abs(deltaY) >= CENTER_LIMIT) {
      if (m_map.setDrawOrg(m_map.getDrawOrgX(), newOrgY)) {
        deltaY -= newOrgY - m_map.getDrawOrgY()
        this.m_originY += deltaY
        if (this.m_originY >= m_y - 1) this.m_originY -= m_y - 1
        let minY = deltaY < 0 ? this.m_originY : this.m_originY - deltaY
        const maxY = deltaY < 0 ? this.m_originY - deltaY : this.m_originY
        minY -= 1
        if (this.m_originY < 0) this.m_originY += m_y - 1
        if (minY < 0) {
          minY += m_y - 1
          if (minY < 0) minY = 0
          this.updateBlock(0, minY, m_x - 1, m_y - 1, m_map, pLights)
          this.updateBlock(0, 0, m_x - 1, maxY, m_map, pLights)
        } else {
          this.updateBlock(0, minY, m_x - 1, maxY, m_map, pLights)
        }
      }
      // It is much more efficient to update a cople of columns one frame, and then
      // a couple of rows.  So if we aren't "jumping" to a new view, and have done X
      // recently, return.
      if (Math.abs(deltaX) < BIG_JUMP && !this.m_doXNextTime) {
        this.m_doXNextTime = true
        return // Only do the y this frame.  Do x next frame.  jba.
      }
    }
    if (Math.abs(deltaX) > CENTER_LIMIT) {
      this.m_doXNextTime = false
      newOrgX = m_map.getDrawOrgX() + deltaX
      if (m_map.setDrawOrg(newOrgX, m_map.getDrawOrgY())) {
        deltaX -= newOrgX - m_map.getDrawOrgX()
        this.m_originX += deltaX
        if (this.m_originX >= m_x - 1) this.m_originX -= m_x - 1
        let minX = deltaX < 0 ? this.m_originX : this.m_originX - deltaX
        let maxX = deltaX < 0 ? this.m_originX - deltaX : this.m_originX
        minX -= 1
        maxX += 1
        if (this.m_originX < 0) this.m_originX += m_x - 1
        if (minX < 0) {
          minX += m_x - 1
          if (minX < 0) minX = 0
          this.updateBlock(minX, 0, m_x - 1, m_y - 1, m_map, pLights)
          this.updateBlock(0, 0, maxX, m_y - 1, m_map, pLights)
        } else {
          this.updateBlock(minX, 0, maxX, m_y - 1, m_map, pLights)
        }
      }
    }
  }
  /** Which cells the camera sees: visMinX to visMaxY, and minCell to maxCell as if the ground lay flat at its lowest height. */
  private findVisibleCells(m_map: WorldHeightMap, camera: CameraClass): void {
    // determine the ray corresponding to the camera and distance to projection plane
    const { Row } = camera.Get_Transform()
    // the projected ray has the same origin as the camera
    camera.Get_Position(rayLocation)
    // determine the location of the screen coordinate in camera-model space
    let minHt = WorldHeightMap.getMaxHeightValue()
    for (let i = 0; i < this.m_x; i++) {
      for (let j = 0; j < this.m_y; j++) {
        const cur = m_map.getDisplayHeight(i, j)
        if (cur < minHt) minHt = cur
      }
    }
    const intersectionZ = minHt

    const viewport = camera.Get_Viewport_void()
    camera.Get_View_Plane(viewPlaneMin, viewPlaneMax)
    const xscale = fround(viewPlaneMax.X - viewPlaneMin.X)
    const yscale = fround(viewPlaneMax.Y - viewPlaneMin.Y)

    const zmod = -1 // Scene->vpd; // Note: view plane distance is now always 1.0 from the camera
    minCell.Set(200000, 200000)
    maxCell.Set(-200000, -200000)
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        const xmod = fround((-i + 0.5 + viewport.Min.X) * zmod * xscale) // / aspect;
        const ymod = fround((j - 0.5 - viewport.Min.Y) * zmod * yscale) // * aspect;

        // transform the screen coordinates by the camera's matrix into world coordinates.
        const x = fround(fround(zmod * Row[2]! + fround(xmod * Row[0]!)) + fround(ymod * Row[1]!))
        const y = fround(fround(zmod * Row[6]! + fround(xmod * Row[4]!)) + fround(ymod * Row[5]!))
        const z = fround(fround(zmod * Row[10]! + fround(xmod * Row[8]!)) + fround(ymod * Row[9]!))

        rayDirectionPt.Set(x, y, z)
        rayDirectionPt.Normalize()
        rayDirectionPt.plusEquals(rayLocation)

        const groundX = Vector3.Find_X_At_Z(intersectionZ, rayLocation, rayDirectionPt)
        const groundY = Vector3.Find_Y_At_Z(intersectionZ, rayLocation, rayDirectionPt)
        if (groundX < minCell.X) minCell.X = groundX
        if (groundX > maxCell.X) maxCell.X = groundX
        if (groundY < minCell.Y) minCell.Y = groundY
        if (groundY > maxCell.Y) maxCell.Y = groundY
      }
    }

    // convert back to cell indexes.
    const border = m_map.getBorderSizeInline()
    minCell.X = fround(fround(minCell.X / MAP_XY_FACTOR) + border)
    maxCell.X = fround(fround(maxCell.X / MAP_XY_FACTOR) + border)
    minCell.Y = fround(fround(minCell.Y / MAP_XY_FACTOR) + border)
    maxCell.Y = fround(fround(maxCell.Y / MAP_XY_FACTOR) + border)

    visMinX = m_map.getXExtent()
    visMinY = m_map.getYExtent()
    visMaxX = 0
    visMaxY = 0

    /// < @todo find out why values go out of range
    if (minCell.X < 0) minCell.X = 0
    if (minCell.Y < 0) minCell.Y = 0
    if (maxCell.X > visMinX) maxCell.X = visMinX
    if (maxCell.Y > visMinY) maxCell.Y = visMinY

    const limit = Math.min(toInt(fround(fround(maxCell.X - minCell.X) / 2)), WIDE_STEP / 2)
    calcVis(
      camera.Get_Frustum(), m_map, toInt(fround(minCell.X - WIDE_STEP / 2)), toInt(fround(minCell.Y - WIDE_STEP / 2)), toInt(fround(maxCell.X + WIDE_STEP / 2)),
      toInt(fround(maxCell.Y + WIDE_STEP / 2)), limit,
    )
  }

  /** Renders (draws) the terrain. */
  override Render(rinfo: RenderInfoClass): void {
    const TheGlobalData = G.TheWritableGlobalData!
    const { m_map, m_stageTwoTexture, m_stageThreeTexture } = this
    let doCloud = TheGlobalData.m_useCloudMap

    // If there are trees, tell them to draw at the transparent time to draw.
    this.m_treeBuffer?.setIsTerrain()

    DX8Wrapper.Set_Light_Environment(rinfo.light_environment)

    // Force shaders to update.
    m_stageTwoTexture!.restore()
    DX8Wrapper.Set_Texture(0, null)
    DX8Wrapper.Set_Texture(1, null)
    ShaderClass.Invalidate()

    DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, this.Transform)

    // Apply the shader and material
    DX8Wrapper.Set_Index_Buffer(this.m_indexBuffer, 0)

    let doMultiPassWireFrame = false
    let st: W3DShaderManager_ShaderTypes = W3DShaderManager_ShaderTypes.ST_TERRAIN_BASE // set default shader
    let devicePasses = 1

    const scene = rinfo.Camera.Get_User_Data() as RTS3DScene
    if (scene.getCustomPassMode() === CustomScenePassModes.SCENE_PASS_ALPHA_MASK || scene.Get_Extra_Pass_Polygon_Mode() === SceneClass_ExtraPassPolyRenderType.EXTRA_PASS_CLEAR_LINE) {
      doMultiPassWireFrame = true // one pass solid, next in wireframe.
      if (WW3D.Is_Texturing_Enabled()) {
        // first pass where we just fill the z-buffer
        if (rinfo.Additional_Pass_Count()) {
          this.renderAdditionalPass(rinfo)
          return
        }
      } else {
        // wireframe pass
        // Set to vertex diffuse lighting
        DX8Wrapper.Set_Material(this.m_vertexMaterialClass)
        // Set shader to non-textured solid color from vertex
        DX8Wrapper.Set_Shader(ShaderClass._PresetOpaqueSolidShader)
        DX8Wrapper.Apply_Render_State_Changes()
        DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_COLORARG2, D3DTA_TFACTOR)
        DX8Wrapper.Set_DX8_Render_State(D3DRS_TEXTUREFACTOR, 0xff808080)
        this.renderTerrainPass(rinfo.Camera)
        DX8Wrapper.Set_DX8_Render_State(D3DRS_TEXTUREFACTOR, 0xff008000)
        return
      }
    } else {
      DX8Wrapper.Set_Material(this.m_vertexMaterialClass)
      DX8Wrapper.Set_Shader(this.m_shaderClass)

      if (TheGlobalData.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT) {
        doCloud = false
      }

      // set correct shader based on current settings. In a reflection pass, just do base texture
      if (!ShaderClass.Is_Backface_Culling_Inverted()) {
        if (TheGlobalData.m_useLightMap && doCloud) st = W3DShaderManager_ShaderTypes.ST_TERRAIN_BASE_NOISE12
        else if (TheGlobalData.m_useLightMap) st = W3DShaderManager_ShaderTypes.ST_TERRAIN_BASE_NOISE2 // lightmap only
        else if (doCloud) st = W3DShaderManager_ShaderTypes.ST_TERRAIN_BASE_NOISE1 // cloudmap only
      }

      // Find number of passes required to render current shader
      devicePasses = W3DShaderManager.getShaderPasses(st)

      if (this.m_disableTextures) devicePasses = 1 // force to 1 lighting-only pass

      // Specify all textures that this shader may need.
      W3DShaderManager.setTexture(0, this.m_stageZeroTexture)
      W3DShaderManager.setTexture(1, this.m_stageZeroTexture)
      W3DShaderManager.setTexture(2, m_stageTwoTexture) // cloud
      W3DShaderManager.setTexture(3, m_stageThreeTexture) // noise
      this.disableDestinationAlpha()
    }

    for (let pass = 0; pass < devicePasses; pass++) {
      // multi-pass wireframe doesn't use regular shaders.
      if (!doMultiPassWireFrame) {
        if (this.m_disableTextures) {
          DX8Wrapper.Set_Shader(ShaderClass._PresetOpaque2DShader)
          DX8Wrapper.Set_Texture(0, null)
        } else {
          W3DShaderManager.setShader(st, pass)
        }
      }
      this.drawVertexBufferTiles()
    }

    if (!doMultiPassWireFrame) {
      if (devicePasses > 0) W3DShaderManager.resetShader(st) // shader was applied at least once?

      // Draw feathered shorelines
      this.renderShoreLines(rinfo.Camera)

      // Do additional pass over any tiles that have 3 textures blended together.
      if (TheGlobalData.m_use3WayTerrainBlends) this.renderExtraBlendTiles()

      const border = m_map!.getBorderSizeInline()
      const yCoordMin = m_map!.getDrawOrgY() - border
      const yCoordMax = this.m_y + yCoordMin - 1
      const xCoordMin = m_map!.getDrawOrgX() - border
      const xCoordMax = this.m_x + xCoordMin - 1
      DX8Wrapper.Set_Texture(0, null)
      DX8Wrapper.Set_Texture(1, null)
      m_stageTwoTexture!.restore()

      ShaderClass.Invalidate()
      if (!ShaderClass.Is_Backface_Culling_Inverted()) {
        DX8Wrapper.Set_Material(this.m_vertexMaterialClass)
        if (this.Scene) {
          this.m_roadBuffer!.drawRoads(rinfo.Camera, doCloud ? m_stageTwoTexture : null, TheGlobalData.m_useLightMap ? m_stageThreeTexture : null, this.m_disableTextures,
            xCoordMin, xCoordMax, yCoordMin, yCoordMax, (this.Scene as RTS3DScene).getDynamicLights())
        }
      }
      this.m_propBuffer?.drawProps(rinfo)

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

      this.m_bridgeBuffer!.drawBridges(rinfo.Camera, this.m_disableTextures, doCloud ? m_stageTwoTexture : null)

      G.TheTerrainTracksRenderObjClassSystem?.flush()

      if (this.m_shroud && rinfo.Additional_Pass_Count()) this.renderAdditionalPass(rinfo)

      ShaderClass.Invalidate()
      DX8Wrapper.Apply_Render_State_Changes()
    } else {
      this.m_bridgeBuffer!.drawBridges(rinfo.Camera, this.m_disableTextures, m_stageTwoTexture)
    }

    this.m_waypointBuffer?.drawWaypoints(rinfo)

    this.m_bibBuffer!.renderBibs()

    // We do some custom blending, so tell the shader class to reset everything.
    DX8Wrapper.Set_Texture(0, null)
    DX8Wrapper.Set_Texture(1, null)
    m_stageTwoTexture!.restore()
    ShaderClass.Invalidate()
    DX8Wrapper.Set_Material(null)
  }

  private drawVertexBufferTiles(): void {
    for (const pVB of this.m_vertexBufferTiles!) {
      DX8Wrapper.Set_Vertex_Buffer(pVB)
      if (!this.Is_Hidden()) {
        DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, HEIGHTMAP_POLYGON_NUM, 0, HEIGHTMAP_VERTEX_NUM)
      }
    }
  }
  private renderAdditionalPass(rinfo: RenderInfoClass): void {
    const pass = rinfo.Peek_Additional_Pass(0)!
    pass.Install_Materials()
    this.renderTerrainPass(rinfo.Camera)
    pass.UnInstall_Materials()
  }

  /** Performs additional terrain rendering pass, blending in the black shroud texture. */
  renderTerrainPass(pCamera: CameraClass): void {
    DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, new Matrix3D(true))

    // Apply the shader and material
    DX8Wrapper.Set_Index_Buffer(this.m_indexBuffer, 0)
    this.drawVertexBufferTiles()
  }

  /**
   * Renders an additoinal terrain pass including only those tiles which have more than 2 textures
   * blended together.  Used primarily for corner cases where 3 different textures meet.
   */
  renderExtraBlendTiles(): void {
    const m_map = this.m_map!
    const xExtent = m_map.getXExtent()
    const border = m_map.getBorderSizeInline()

    this.m_numVisibleExtraBlendTiles = 0

    if (maxBlendTiles > 10000) maxBlendTiles = 10000 // we can only fit about 10000 tiles into a single VB.

    // Loop over visible terrain and extract all the tiles that need extra blend
    const drawEdgeY = Math.min(m_map.getDrawOrgY() + m_map.getDrawHeight() - 1, m_map.getYExtent() - 1)
    const drawEdgeX = Math.min(m_map.getDrawOrgX() + m_map.getDrawWidth() - 1, xExtent - 1)
    const drawStartX = m_map.getDrawOrgX()
    const drawStartY = m_map.getDrawOrgY()
    let count = 0
    for (const position of this.m_extraBlendTilePositions) {
      const x = position & 0xffff
      const y = position >> 16
      if (x < drawStartX || x >= drawEdgeX || y < drawStartY || y >= drawEdgeY) continue
      visibleBlendTiles[count++] = position
      if (count === maxBlendTiles) break // no room in vertex buffer
    }
    if (count === 0) return // nothing to draw

    // Only as much as is needed: a repair of the reference, which asked for room for maxBlendTiles each time.
    const vb_access = new DynamicVBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, DX8_FVF_XYZNDUV2, count * 4)
    const ib_access = new DynamicIBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, count * 6)
    const lock = new DynamicVBAccessClass_WriteLockClass(vb_access)
    const lockib = new DynamicIBAccessClass_WriteLockClass(ib_access)
    const { f32, u32, offset: vbOffset } = lock.Get_Formatted_Vertex_Array()!
    const { u16, offset: ibOffset } = lockib.Get_Index_Array()!
    let vb = vbOffset >> 2
    let ib = ibOffset >> 1
    let vertexCount = 0
    const data = m_map.getDataPtr()!
    for (let j = 0; j < count; j++) {
      const x = visibleBlendTiles[j]! & 0xffff
      const y = visibleBlendTiles[j]! >> 16
      if (!m_map.getExtraAlphaUVData(x, y, U, V, alpha, flipState, cliffState)) continue

      // this tile is inside visible region and has 3rd blend layer.
      const idx = x + y * xExtent
      const p0 = data[idx]! * MAP_HEIGHT_SCALE
      const p1 = data[idx + 1]! * MAP_HEIGHT_SCALE
      const p2 = data[idx + 1 + xExtent]! * MAP_HEIGHT_SCALE
      const p3 = data[idx + xExtent]! * MAP_HEIGHT_SCALE
      const flip = flipState.value || (cliffState.value && Math.abs(p0 - p2) > Math.abs(p1 - p3)) // cliffs sometimes force a flip

      for (let corner = 0; corner < 4; corner++) {
        const cellX = x + cornerX[corner]!
        const cellY = y + cornerY[corner]!
        f32[vb] = (cellX - border) * MAP_XY_FACTOR
        f32[vb + 1] = (cellY - border) * MAP_XY_FACTOR
        f32[vb + 2] = data[cellX + cellY * xExtent]! * MAP_HEIGHT_SCALE
        f32[vb + 3] = 0
        f32[vb + 4] = 0
        f32[vb + 5] = 0
        u32[vb + 6] = (alpha[corner]! << 24) | (this.getStaticDiffuse(cellX, cellY) & 0x00ffffff)
        f32[vb + 7] = U[corner]!
        f32[vb + 8] = V[corner]!
        f32[vb + 9] = 0
        f32[vb + 10] = 0
        vb += 11
      }

      const corners = flip ? flippedCorners : straightCorners
      for (let k = 0; k < 6; k++) u16[ib++] = corners[k]! + vertexCount
      vertexCount += 4
    }
    lockib.destroy()
    lock.destroy()

    if (vertexCount) this.drawExtraBlendTiles(vb_access, ib_access, vertexCount)
    vb_access.destroy()
    ib_access.destroy()
  }
  private drawExtraBlendTiles(vb_access: DynamicVBAccessClass, ib_access: DynamicIBAccessClass, vertexCount: number): void {
    const TheGlobalData = G.TheWritableGlobalData!
    const polygonCount = vertexCount / 2
    // Check if we couldn't fit all blend tiles into vertex buffer so we can enlarge it for next frame.
    if (vertexCount === maxBlendTiles * 4) maxBlendTiles += 16 // enlarge by 16 to reduce trashing.

    ShaderClass.Invalidate() // invalidate to force shader to reset since we directly changed states
    DX8Wrapper.Set_Index_Buffer_DynamicIBAccessClass_unsignedshort(ib_access, 0)
    DX8Wrapper.Set_Vertex_Buffer_DynamicVBAccessClass(vb_access)
    const vmat = VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE)!
    DX8Wrapper.Set_Material(vmat)
    vmat.Release_Ref()
    const shader = ShaderClass._PresetOpaqueShader.clone()
    shader.Set_Depth_Mask(ShaderClass_DepthMaskType.DEPTH_WRITE_DISABLE) // disable writes to z
    DX8Wrapper.Set_Shader(shader)

    if (TheGlobalData.m_use3WayTerrainBlends === 2) {
      shader.Set_Primary_Gradient(ShaderClass_PriGradientType.GRADIENT_DISABLE) // disable lighting.
      shader.Set_Texturing(ShaderClass_TexturingType.TEXTURING_DISABLE) // disable texturing.
      DX8Wrapper.Set_Shader(shader)
      DX8Wrapper.Set_Texture(0, null) // debug mode which draws terrain tiles in white.
      if (!this.Is_Hidden()) {
        DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, polygonCount, 0, vertexCount) // draw a quad, 2 triangles, 4 verts
        this.m_numVisibleExtraBlendTiles += polygonCount / 2
      }
      return
    }

    W3DShaderManager.setTexture(0, this.m_stageOneTexture)
    W3DShaderManager.setTexture(1, this.m_stageTwoTexture) // cloud
    W3DShaderManager.setTexture(2, this.m_stageThreeTexture) // noise/lightmap

    let st: W3DShaderManager_ShaderTypes = W3DShaderManager_ShaderTypes.ST_ROAD_BASE
    const doCloud = TheGlobalData.m_useCloudMap && TheGlobalData.m_timeOfDay !== TimeOfDay.TIME_OF_DAY_NIGHT
    if (TheGlobalData.m_useLightMap && doCloud) st = W3DShaderManager_ShaderTypes.ST_ROAD_BASE_NOISE12
    else if (TheGlobalData.m_useLightMap) st = W3DShaderManager_ShaderTypes.ST_ROAD_BASE_NOISE2 // lightmap only
    else if (doCloud) st = W3DShaderManager_ShaderTypes.ST_ROAD_BASE_NOISE1 // cloudmap only

    const devicePasses = W3DShaderManager.getShaderPasses(st)
    for (let pass = 0; pass < devicePasses; pass++) {
      W3DShaderManager.setShader(st, pass)
      if (!this.Is_Hidden()) {
        DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, polygonCount, 0, vertexCount) // draw a quad, 2 triangles, 4 verts
        this.m_numVisibleExtraBlendTiles += polygonCount / 2
      }
    }
    W3DShaderManager.resetShader(st)
  }
}

/** A shade between 0 and 1 as a byte. */
const chop = (shade: number): number => toInt(fround((shade > 1 ? 1 : shade < 0 ? 0 : shade) * 255))

function rememberRange(pLight: W3DDynamicLight): void {
  pLight.m_prevMinX = pLight.m_minX
  pLight.m_prevMinY = pLight.m_minY
  pLight.m_prevMaxX = pLight.m_maxX
  pLight.m_prevMaxY = pLight.m_maxY
}

/** Whether a light reaches the columns or rows of a vertex buffer. If its last one comes before its first, it holds those outside of the two. */
const crosses = (lightMin: number, lightMax: number, min: number, max: number): boolean => (max > min ? lightMin < max && lightMax > min : lightMin <= max || lightMax >= min)

/** The two triangles of a cell, as vertices of the cell. */
const flippedCorners = [1, 3, 0, 1, 2, 3]
const straightCorners = [0, 2, 3, 0, 1, 2]
const visibleBlendTiles = new Int32Array(10000 + 1)

const CENTER_LIMIT = 2
const BIG_JUMP = 16
const WIDE_STEP = 32

// of updateCenter
const rayLocation = new Vector3()
const rayDirectionPt = new Vector3()
const viewPlaneMin = new Vector2()
const viewPlaneMax = new Vector2()
const minCell = new Vector2()
const maxCell = new Vector2()
const loc = new Vector3()

/**
 * Where the drawn columns or rows begin if the camera sees more of them than are drawn: they lie before the camera, as far as it looks along them.
 * The margin is what calcVis overlooks at an edge and what the camera may move before the ground follows.
 */
const nearOrigin = (camera: number, direction: number, border: number, size: number, visMin: number, visMax: number): number => {
  const margin = 2 * CENTER_LIMIT
  const origin = Math.floor(camera / MAP_XY_FACTOR + border + ((direction - 1) * size) / 2)
  return Math.max(visMin - margin, Math.min(visMax + margin + 1 - size, origin))
}

let visMinX = 0
let visMinY = 0
let visMaxX = 0
let visMaxY = 0
function check(frustum: FrustumClass, pMap: WorldHeightMap, x: number, y: number): boolean {
  if (x < 0 || y < 0) return false
  if (x >= pMap.getXExtent() || y >= pMap.getYExtent()) return false
  if (x >= visMinX && y >= visMinY && x <= visMaxX && y <= visMaxY) {
    return true
  }
  loc.Set((x - pMap.getBorderSizeInline()) * MAP_XY_FACTOR, (y - pMap.getBorderSizeInline()) * MAP_XY_FACTOR, pMap.getHeight(x, y) * MAP_HEIGHT_SCALE)
  if (CollisionMath.Overlap_Test_FrustumClass_Vector3(frustum, loc) === CollisionMath_OverlapType.INSIDE) {
    if (x < visMinX) visMinX = x
    if (x > visMaxX) visMaxX = x
    if (y < visMinY) visMinY = y
    if (y > visMaxY) visMaxY = y
    return true
  }
  return false
}

function calcVis(frustum: FrustumClass, pMap: WorldHeightMap, minX: number, minY: number, maxX: number, maxY: number, limit: number): void {
  if (maxX - minX < 2) return
  if (maxY - minY < 2) return
  if (minX >= visMinX && minY >= visMinY && maxX <= visMaxX && maxY <= visMaxY) {
    return
  }
  const midX = toInt((minX + maxX) / 2)
  const midY = toInt((minY + maxY) / 2)
  const recurse = maxX - minX >= limit
  // boxes are:
  //   1     2
  //   3     4
  const top = check(frustum, pMap, midX, maxY)
  const bottom = check(frustum, pMap, midX, minY)
  const middle = check(frustum, pMap, midX, midY)
  const left = check(frustum, pMap, minX, midY)
  const right = check(frustum, pMap, maxX, midY)
  if (recurse || middle || top || left) calcVis(frustum, pMap, minX, midY, midX, maxY, limit)
  if (recurse || middle || top || right) calcVis(frustum, pMap, midX, midY, maxX, maxY, limit)
  if (recurse || middle || bottom || left) calcVis(frustum, pMap, minX, minY, midX, midY, limit)
  if (recurse || middle || bottom || right) calcVis(frustum, pMap, midX, minY, maxX, midY, limit)
}
