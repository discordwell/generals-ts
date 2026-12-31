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

// Translated to TypeScript and changed: W3DTerrainBackground.cpp and W3DTerrainBackground.h.

import {
  AABoxClass, D3DPOINTER, DX8IndexBufferClass, DX8VertexBufferClass, DX8Wrapper, DX8_FVF_XYZDUV2, G, ICoord2D,
  IndexBufferClass_WriteLockClass, MAP_HEIGHT_SCALE, MAP_XY_FACTOR, MinMaxAABoxClass, TextureFilterClass_TEXTURE_ADDRESS_CLAMP, Vector3, VertexBufferClass_WriteLockClass, ref,
  type CameraClass, type IRegion2D, type Ref, type RenderInfoClass, type TerrainTextureClass, type WorldHeightMap,
} from './all.ts'

const fround = Math.fround

const PIXELS_PER_GRID = 8 // default tex resolution allocated for each tile. jba. [3/24/2003]

const CULL_STATUS_UNKNOWN = 0, CULL_STATUS_VISIBLE = 1, CULL_STATUS_INVISIBLE = 2
const TEX4X = 4, TEX2X = 2, TEX1X = 1

const mipDistance = 310
const mipSlop = 40
const sqr = (x: number): number => x * x
const mip4xDistanceSqr = sqr(mipDistance + mipSlop)
const mip2xDistanceSqr = sqr(2 * mipDistance + mipSlop)
const mipLODDistanceSqr = sqr(4 * mipDistance + mipSlop)

const cameraPos = new Vector3()
const corner = new Vector3()

/** A square of the ground at a lower level of detail: flat parts are few triangles, and its texture is what lies on it. */
export class W3DTerrainBackground {
  m_cullStatus = CULL_STATUS_UNKNOWN
  readonly m_bounds = new AABoxClass()

  /** Terrain vertex buffer. */
  m_vertexTerrain: DX8VertexBufferClass | null = null
  /** Num vertices in it. */
  m_vertexTerrainSize = 0
  /** indices defining the triangles */
  m_indexTerrain: DX8IndexBufferClass | null = null
  /** indices available in m_indexTerrain. */
  m_indexTerrainSize = 0
  m_terrainTexture: TerrainTextureClass | null = null
  m_terrainTexture2X: TerrainTextureClass | null = null
  m_terrainTexture4X: TerrainTextureClass | null = null
  m_texMultiplier = TEX1X
  /** Number of vertices used in m_vertexTerrain. */
  m_curNumTerrainVertices = 0
  /** Number of indices used in m_indexTerrain. */
  m_curNumTerrainIndices = 0

  m_xOrigin = 0
  m_yOrigin = 0
  m_width = 0
  m_map: WorldHeightMap | null = null

  /** True if the subsystem initialized. */
  m_initialized = false

  /** Destructor. Releases w3d assets. */
  destroy(): void {
    this.freeTerrainBuffers()
    this.releaseTextures()
  }

  isCulled(): boolean { return this.m_cullStatus === CULL_STATUS_INVISIBLE }
  getTexMultiplier(): number { return this.m_texMultiplier }

  private setMap(htMap: WorldHeightMap | null): void {
    htMap?.Add_Ref()
    this.m_map?.Release_Ref()
    this.m_map = htMap
  }
  private releaseTextures(): void {
    this.m_terrainTexture?.Release_Ref()
    this.m_terrainTexture = null
    this.release2X()
    this.release4X()
  }
  private release2X(): void {
    this.m_terrainTexture2X?.Release_Ref()
    this.m_terrainTexture2X = null
  }
  private release4X(): void {
    this.m_terrainTexture4X?.Release_Ref()
    this.m_terrainTexture4X = null
  }
  private getTexture(multiplier: number): TerrainTextureClass {
    const texture = this.m_map!.getFlatTexture(this.m_xOrigin, this.m_yOrigin, this.m_width, multiplier * PIXELS_PER_GRID)
    texture.Get_Filter().Set_U_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
    texture.Get_Filter().Set_V_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
    return texture
  }

  /** Sets the flip bit for required vertices. */
  setFlip(htMap: WorldHeightMap | null): void {
    if (this.m_map === null) return
    if (htMap) {
      this.setMap(htMap)
    }
    if (!this.m_initialized) {
      return
    }
    this.setFlipRecursive(0, 0, this.m_width)
  }

  /**
   * Updates a partial block of vertices from [x0,y0 to x1,y1]
   * The coordinates in partialRange are map cell coordinates, relative to the entire map.
   * The vertex coordinates and texture coordinates, as well as static lighting are updated.
   */
  doPartialUpdate(partialRange: IRegion2D, htMap: WorldHeightMap | null, doTextures: boolean): void {
    if (this.m_map === null) return
    if (htMap) {
      this.setMap(htMap)
    }
    if (!this.m_initialized) {
      return
    }
    this.doTesselatedUpdate(partialRange, htMap, doTextures)
  }

  /** To the next vertex along the left and upper side of a square. */
  advanceLeft(left: ICoord2D, xOffset: number, yOffset: number, width: number): boolean {
    const m_map = this.m_map!
    while (left.y < yOffset + width) {
      left.y++
      if (m_map.getFlipState(left.x + this.m_xOrigin, left.y + this.m_yOrigin)) {
        return true
      }
    }
    while (left.x < xOffset + width - 1) {
      left.x++
      if (m_map.getFlipState(left.x + this.m_xOrigin, left.y + this.m_yOrigin)) {
        return true
      }
    }
    return false
  }

  /** To the next vertex along the lower and right side of a square. */
  advanceRight(right: ICoord2D, xOffset: number, yOffset: number, width: number): boolean {
    const m_map = this.m_map!
    while (right.x < xOffset + width) {
      right.x++
      if (m_map.getFlipState(right.x + this.m_xOrigin, right.y + this.m_yOrigin)) {
        return true
      }
    }
    while (right.y < yOffset + width - 1) {
      right.y++
      if (m_map.getFlipState(right.x + this.m_xOrigin, right.y + this.m_yOrigin)) {
        return true
      }
    }
    return false
  }

  /** Whether a square is flat, so that two rows of triangles are enough for it. One of a single cell always counts as such. */
  private isFlat(xOffset: number, yOffset: number, width: number): boolean {
    if (width === 1) return true
    const m_map = this.m_map!
    const limitX = m_map.getXExtent() - 1
    const limitY = m_map.getYExtent() - 1
    const minX = this.m_xOrigin + xOffset
    const minY = this.m_yOrigin + yOffset
    const cornerHeight = m_map.getHeight(minX, minY)
    for (let i = 0; i <= width; i++) {
      for (let j = 0; j <= width; j++) {
        if (cornerHeight !== m_map.getHeight(Math.min(minX + i, limitX), Math.min(minY + j, limitY))) return false
      }
    }
    return true
  }

  /** Fills in the index buffer, or only counts its indices if ib is null. */
  fillVBRecursive(ib: D3DPOINTER | null, xOffset: number, yOffset: number, width: number, ndx: Uint16Array, curIndex: Ref<number>): void {
    if (!this.isFlat(xOffset, yOffset, width)) {
      const halfWidth = width >> 1
      this.fillVBRecursive(ib, xOffset, yOffset, halfWidth, ndx, curIndex)
      this.fillVBRecursive(ib, xOffset, yOffset + halfWidth, halfWidth, ndx, curIndex)
      this.fillVBRecursive(ib, xOffset + halfWidth, yOffset, halfWidth, ndx, curIndex)
      this.fillVBRecursive(ib, xOffset + halfWidth, yOffset + halfWidth, halfWidth, ndx, curIndex)
      return
    }

    const row = this.m_width + 1
    const add = (a: number, b: number, c: number): void => {
      if (ib) {
        const at = (ib.offset >> 1) + curIndex.value
        ib.u16[at] = a
        ib.u16[at + 1] = b
        ib.u16[at + 2] = c
      }
      curIndex.value += 3
    }
    const left = new ICoord2D(xOffset, yOffset)
    const right = new ICoord2D(xOffset, yOffset)
    this.advanceLeft(left, xOffset, yOffset, width)
    this.advanceRight(right, xOffset, yOffset, width)
    let prevNdxRight = ndx[right.x + right.y * row]!
    let prevNdxLeft = ndx[left.x + left.y * row]!
    add(ndx[xOffset + yOffset * row]!, prevNdxRight, prevNdxLeft)

    let didLeft = true
    let didRight = true
    while (didLeft || didRight) {
      didLeft = this.advanceLeft(left, xOffset, yOffset, width)
      if (didLeft) {
        const next = ndx[left.x + left.y * row]!
        add(prevNdxLeft, prevNdxRight, next)
        prevNdxLeft = next
      }
      didRight = this.advanceRight(right, xOffset, yOffset, width)
      if (didRight) {
        const next = ndx[right.x + right.y * row]!
        add(prevNdxLeft, prevNdxRight, next)
        prevNdxRight = next
      }
    }
    add(prevNdxLeft, prevNdxRight, ndx[xOffset + width + (yOffset + width) * row]!)
  }

  /** Marks the vertices that are needed. */
  setFlipRecursive(xOffset: number, yOffset: number, width: number): void {
    if (this.isFlat(xOffset, yOffset, width)) {
      const m_map = this.m_map!
      const minX = this.m_xOrigin + xOffset
      const minY = this.m_yOrigin + yOffset
      m_map.setFlipState(minX, minY, true)
      m_map.setFlipState(minX + width, minY, true)
      m_map.setFlipState(minX + width, minY + width, true)
      m_map.setFlipState(minX, minY + width, true)
      return
    }
    const halfWidth = width >> 1
    this.setFlipRecursive(xOffset, yOffset, halfWidth)
    this.setFlipRecursive(xOffset, yOffset + halfWidth, halfWidth)
    this.setFlipRecursive(xOffset + halfWidth, yOffset, halfWidth)
    this.setFlipRecursive(xOffset + halfWidth, yOffset + halfWidth, halfWidth)
  }

  doTesselatedUpdate(partialRange: IRegion2D, htMap: WorldHeightMap | null, doTextures: boolean): void {
    if (this.m_map === null) return
    if (htMap) {
      this.setMap(htMap)
    }
    if (!this.m_initialized) {
      return
    }
    const { m_map, m_width } = this
    const minX = this.m_xOrigin
    const minY = this.m_yOrigin
    const maxX = this.m_xOrigin + m_width
    const maxY = this.m_yOrigin + m_width
    const limitX = m_map.getXExtent() - 1
    const limitY = m_map.getYExtent() - 1

    if (partialRange.lo.x > maxX) return
    if (partialRange.lo.y > maxY) return
    if (partialRange.hi.x < minX) return
    if (partialRange.hi.y < minY) return

    this.setFlip(htMap)

    const ndx = new Uint16Array((m_width + 1) * (m_width + 1))
    let requiredVertex = 0
    for (let j = minY; j <= maxY; j++) {
      for (let i = minX; i <= maxX; i++) {
        if (m_map.getFlipState(i, j)) {
          requiredVertex++
        }
      }
    }

    if (this.m_vertexTerrainSize < requiredVertex || this.m_vertexTerrain === null) {
      this.m_vertexTerrainSize = requiredVertex
      this.m_vertexTerrain?.Release_Ref()
      this.m_vertexTerrain = new DX8VertexBufferClass(DX8_FVF_XYZDUV2, this.m_vertexTerrainSize + 4)
    }

    this.m_curNumTerrainVertices = 0
    const border = m_map.getBorderSizeInline()
    const bounds = new MinMaxAABoxClass()
    bounds.Init_Empty()
    const pos = new Vector3()
    // Lock the buffer.
    const lockVtxBuffer = new VertexBufferClass_WriteLockClass(this.m_vertexTerrain)
    const { f32, u32, offset } = lockVtxBuffer.Get_Vertex_Array()!
    let curVb = offset >> 2
    // Add to the vertex buffer.
    for (let j = minY; j <= maxY; j++) {
      for (let i = minX; i <= maxX; i++) {
        pos.Set((i - border) * MAP_XY_FACTOR, (j - border) * MAP_XY_FACTOR, m_map.getHeight(Math.min(i, limitX), Math.min(j, limitY)) * MAP_HEIGHT_SCALE)
        bounds.Add_Point(pos)
        if (!m_map.getFlipState(i, j)) continue
        f32[curVb] = pos.X
        f32[curVb + 1] = pos.Y
        f32[curVb + 2] = pos.Z
        u32[curVb + 3] = G.TheTerrainRenderObject!.getStaticDiffuse(i, j)
        f32[curVb + 4] = (i - minX) / m_width
        f32[curVb + 5] = 1 - fround((j - minY) / m_width)
        curVb += 8
        ndx[i - minX + (m_width + 1) * (j - minY)] = this.m_curNumTerrainVertices
        this.m_curNumTerrainVertices++
      }
    }
    lockVtxBuffer.destroy()

    const requiredIndex = ref(0)
    this.fillVBRecursive(null, 0, 0, m_width, ndx, requiredIndex)
    if (this.m_indexTerrainSize < requiredIndex.value || this.m_indexTerrain === null) {
      this.m_indexTerrainSize = requiredIndex.value
      this.m_indexTerrain?.Release_Ref()
      this.m_indexTerrain = new DX8IndexBufferClass(this.m_indexTerrainSize + 4)
    }
    const lockIdxBuffer = new IndexBufferClass_WriteLockClass(this.m_indexTerrain)
    requiredIndex.value = 0
    this.fillVBRecursive(lockIdxBuffer.Get_Index_Array(), 0, 0, m_width, ndx, requiredIndex)
    this.m_curNumTerrainIndices = requiredIndex.value
    lockIdxBuffer.destroy()

    this.m_bounds.Init_MinMaxAABoxClass(bounds)
    if (this.m_terrainTexture === null || doTextures) {
      this.releaseTextures()
      this.m_terrainTexture = this.getTexture(TEX1X)
    }
  }

  /** Frees the index and vertex buffers. */
  freeTerrainBuffers(): void {
    this.m_vertexTerrain?.Release_Ref()
    this.m_vertexTerrain = null
    this.m_indexTerrain?.Release_Ref()
    this.m_indexTerrain = null
    this.m_curNumTerrainVertices = 0
    this.m_curNumTerrainIndices = 0
    this.m_initialized = false
    this.setMap(null)
  }

  /** Allocates the index and vertex buffers. */
  allocateTerrainBuffers(htMap: WorldHeightMap | null, xOrigin: number, yOrigin: number, width: number): void {
    if (htMap === null) return
    this.freeTerrainBuffers() // in case already allocated. jba [3/24/2003]
    this.m_xOrigin = xOrigin
    this.m_yOrigin = yOrigin
    this.m_width = width
    this.m_initialized = true
    this.setMap(htMap)
  }

  /** Updates the culling status. */
  updateCenter(camera: CameraClass): void {
    if (camera.Cull_Box(this.m_bounds)) {
      this.m_cullStatus = CULL_STATUS_INVISIBLE
      this.release2X()
      this.release4X()
      this.m_texMultiplier = TEX1X
      return
    }
    this.m_cullStatus = CULL_STATUS_VISIBLE
    camera.Get_Position(cameraPos)

    const { Center, Extent } = this.m_bounds
    let minDistSqr = 2 * mip2xDistanceSqr
    for (let i = -1; i < 2; i++) {
      for (let j = -1; j < 2; j++) {
        for (let k = -1; k < 2; k++) {
          corner.Set(cameraPos.X - (Center.X + Extent.X * i), cameraPos.Y - (Center.Y + Extent.Y * j), cameraPos.Z - (Center.Z + Extent.Z * k))
          const distSqr = corner.X * corner.X + corner.Y * corner.Y + corner.Z * corner.Z
          if (distSqr < minDistSqr) minDistSqr = distSqr
        }
      }
    }
    this.m_texMultiplier = TEX1X
    if (minDistSqr < mip4xDistanceSqr) {
      this.m_texMultiplier = TEX4X
    } else if (minDistSqr < mip2xDistanceSqr) {
      this.m_texMultiplier = TEX2X
    } else {
      this.release4X()
      this.release2X()
      this.m_terrainTexture!.setLOD(minDistSqr > mipLODDistanceSqr ? 1 : 0)
    }
  }

  /** Makes the texture that fits the distance of the camera. */
  updateTexture(): void {
    if (this.m_cullStatus === CULL_STATUS_INVISIBLE) {
      this.release2X()
      this.release4X()
      return
    }
    if (this.m_texMultiplier === TEX4X) {
      this.release2X()
      this.m_terrainTexture4X ??= this.getTexture(TEX4X)
    } else if (this.m_texMultiplier === TEX2X) {
      this.release4X()
      this.m_terrainTexture2X ??= this.getTexture(TEX2X)
    } else {
      this.release4X()
      this.release2X()
    }
  }

  /** Draws the terrain. */
  drawVisiblePolys(rinfo: RenderInfoClass, disableTextures: boolean): void {
    if (this.m_curNumTerrainIndices === 0) {
      return
    }
    if (this.m_cullStatus === CULL_STATUS_INVISIBLE) {
      return
    }
    // Setup the vertex buffer, shader & texture.
    DX8Wrapper.Set_Index_Buffer(this.m_indexTerrain, 0)
    DX8Wrapper.Set_Vertex_Buffer(this.m_vertexTerrain)
    if (!disableTextures) DX8Wrapper.Set_Texture(1, this.m_terrainTexture4X ?? this.m_terrainTexture2X ?? this.m_terrainTexture)
    DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, this.m_curNumTerrainIndices / 3, 0, this.m_curNumTerrainVertices)
  }
}
