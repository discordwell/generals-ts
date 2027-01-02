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

// Translated to TypeScript and changed: W3DProjectedShadow.cpp and W3DProjectedShadow.h. TheW3DProjectedShadowManager is in G.
//
// From the reference: the part of the ground that is drawn is known before the trees draw their shadows on it (prepareShadows).
//
// Left out: SHADOW_PROJECTION, the picture of an object that falls on the ground and on other objects: no file of either game asks for it, and an object that did would have no shadow
// here. With it go the render target, updateRenderTargetTextures, the bounds and the light of a texture, and queueSimpleDecal, which nobody calls. The table of the textures is a Map with
// lower-case names.

import {
  D3D8, AABoxClass, type Bool, Crate, D3D_OK, D3DFMT_INDEX16, D3DFVF_DIFFUSE, D3DFVF_TEX1, D3DFVF_XYZ, D3DLOCK_DISCARD, D3DLOCK_NOOVERWRITE, D3DPOINTER, D3DPOOL_DEFAULT,
  D3DPT_TRIANGLELIST, D3DTS_WORLD, D3DUSAGE_DYNAMIC, D3DUSAGE_WRITEONLY, type DrawableInfo, DX8Wrapper, FAILED, G, type IDirect3DIndexBuffer8,
  type IDirect3DVertexBuffer8, type Int, MAP_HEIGHT_SCALE, MAP_XY_FACTOR, Matrix3D, Matrix4x4, MAX_SHADOW_LIGHTS, PathfindLayerEnum, ProjectedShadowManager, type Real,
  REAL_TO_INT_CEIL, REAL_TO_INT_FLOOR, ref, RefCountClass, type RenderInfoClass, type RenderObjClass, ShaderClass, Shadow, type Shadow_ShadowTypeInfo, ShadowType,
  TextureClass, TextureFilterClass_FILTER_TYPE_NONE, TextureFilterClass_TEXTURE_ADDRESS_CLAMP, TheDX8MeshRenderer, toLower, Vector3, VertexMaterialClass,
  VertexMaterialClass_PresetType, WW3DAssetManager,
} from './all.ts'

const fround = Math.fround

const mapScaleInv = fround(1 / MAP_XY_FACTOR)

// Global streaming vertex buffer with x,y,z,diffuse,u,v type.
/** sizeof(SHADOW_DECAL_VERTEX) */
const SHADOW_DECAL_VERTEX = 24
const SHADOW_DECAL_FVF = D3DFVF_XYZ | D3DFVF_TEX1 | D3DFVF_DIFFUSE
const SHADOW_DECAL_VERTEX_SIZE = 32768
const SHADOW_DECAL_INDEX_SIZE = 65536

export const W3DProjectedShadowFile = {
  // Bounding rectangle around rendered portion of terrain.
  drawEdgeX: 0,
  drawEdgeY: 0,
  drawStartX: 0,
  drawStartY: 0,

  shadowDecalVertexBufferD3D: null as IDirect3DVertexBuffer8 | null,
  shadowDecalIndexBufferD3D: null as IDirect3DIndexBuffer8 | null,
  nShadowDecalVertsInBuf: 0, // model vetices in vertex buffer
  nShadowDecalStartBatchVertex: 0,
  nShadowDecalIndicesInBuf: 0, // model vetices in vertex buffer
  nShadowDecalStartBatchIndex: 0,
  nShadowDecalPolysInBatch: 0,
  nShadowDecalVertsInBatch: 0,
}
const F = W3DProjectedShadowFile

const defaultDecalName = 'shadow.tga'

/** initialize to identity matrix */
const mWorld = new Matrix4x4(true)
const pvVertices = new D3DPOINTER()
const pvIndices = new D3DPOINTER()

/**
 * This class will manage shadow textures for each render object.  Shadow textures may be based on render geometry but don't need to be.  This allows lower detail
 * 'blob' textures to be substituted to improve performance.
 */
class W3DShadowTextureManager {
  private readonly texturePtrTable = new Map<string, W3DShadowTexture>()

  /** Release all loaded textures */
  freeAllTextures(): void {
    for (const text of this.texturePtrTable.values()) text.Release_Ref()

    // Then clear the table
    this.texturePtrTable.clear()
  }

  /** Find texture in cache */
  peekTexture(name: string): W3DShadowTexture | null { return this.texturePtrTable.get(toLower(name)) ?? null }

  /** Get texture from cache and increment its reference count */
  getTexture(name: string): W3DShadowTexture | null {
    const text = this.peekTexture(name)
    text?.Add_Ref()
    return text
  }

  /** Add texture to cache */
  addTexture(newTexture: W3DShadowTexture): Bool {
    // Increment the refcount on the new texture and add it to our table.
    newTexture.Add_Ref()
    this.texturePtrTable.set(toLower(newTexture.Get_Name()), newTexture)
    return true
  }

  /** The texture of a decal: the C++ writes this out in each function that adds one. */
  getDecalTexture(texture_name: string): W3DShadowTexture | null {
    // Check if we previously added a decal using this texture
    let st = this.getTexture(texture_name)
    if (st === null) {
      // Adding a new decal texture
      const w3dTexture = WW3DAssetManager.Get_Instance()!.Get_Texture(texture_name)
      if (!w3dTexture) return null
      w3dTexture.Get_Filter().Set_U_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
      w3dTexture.Get_Filter().Set_V_Addr_Mode(TextureFilterClass_TEXTURE_ADDRESS_CLAMP)
      w3dTexture.Get_Filter().Set_Mip_Mapping(TextureFilterClass_FILTER_TYPE_NONE)

      st = new W3DShadowTexture()
      st.Set_Name(texture_name)
      this.addTexture(st)
      st.setTexture(w3dTexture)
    }
    return st
  }
}

/** The texture of a decal, and how many shadows have it. */
export class W3DShadowTexture extends RefCountClass {
  private m_namebuf = ''
  /** texture holding the shadow for this renderobject */
  private m_texture: TextureClass | null = null

  override destroy(): void {
    this.m_texture?.Release_Ref()
    this.m_texture = null
    super.destroy()
  }

  Get_Name(): string { return this.m_namebuf }
  Set_Name(name: string): void { this.m_namebuf = name }
  getTexture(): TextureClass | null { return this.m_texture }
  setTexture(texture: TextureClass | null): void { this.m_texture = texture }
}

/** Not in the C++: a ring for the player that the rules have given a white colour or nearly so. On snow the better graphics give it a dark edge. What has been given none has those of its picture, and a fourth byte. */
const isWhite = (color: number): boolean => color >>> 24 === 0 && Math.min(color & 255, (color >> 8) & 255, (color >> 16) & 255) > 200

// of queueDecal
const objPos = new Vector3()
const objXform = new Matrix3D(true)
const uVector = new Vector3()
const vVector = new Vector3()

export class W3DProjectedShadowManager extends ProjectedShadowManager {
  readonly m_shadowList = new ShadowList()
  readonly m_decalList = new ShadowList()
  readonly m_W3DShadowTextureManager = new W3DShadowTextureManager()

  override destroy(): void {
    this.ReleaseResources()
    this.m_W3DShadowTextureManager.freeAllTextures()
    super.destroy()
  }

  /** free all existing shadows - ready for next map. */
  reset(): void { this.m_W3DShadowTextureManager.freeAllTextures() }

  /** grab assets which don't survive a device reset and need to be present for duration of game. */
  ReAcquireResources(): Bool {
    const m_pDev = DX8Wrapper._Get_D3D_Device8()
    if (!m_pDev) return false

    const indexBuffer = ref<IDirect3DIndexBuffer8 | null>(null)
    if (FAILED(m_pDev.CreateIndexBuffer(SHADOW_DECAL_INDEX_SIZE * 2, D3DUSAGE_WRITEONLY | D3DUSAGE_DYNAMIC, D3DFMT_INDEX16, D3DPOOL_DEFAULT, indexBuffer))) return false
    F.shadowDecalIndexBufferD3D = indexBuffer.value

    if (F.shadowDecalVertexBufferD3D === null) {
      // Create vertex buffer
      const vertexBuffer = ref<IDirect3DVertexBuffer8 | null>(null)
      if (FAILED(m_pDev.CreateVertexBuffer(SHADOW_DECAL_VERTEX_SIZE * SHADOW_DECAL_VERTEX, D3DUSAGE_WRITEONLY | D3DUSAGE_DYNAMIC, 0, D3DPOOL_DEFAULT, vertexBuffer))) return false
      F.shadowDecalVertexBufferD3D = vertexBuffer.value
    }

    return true
  }

  /** release device dependent D3D resources. */
  ReleaseResources(): void {
    F.shadowDecalIndexBufferD3D?.Release()
    F.shadowDecalVertexBufferD3D?.Release()
    F.shadowDecalIndexBufferD3D = null
    F.shadowDecalVertexBufferD3D = null
  }

  /** empty queue by rendering all decals with given texture */
  flushDecals(texture: W3DShadowTexture | null, type: number): void {
    if (F.nShadowDecalVertsInBatch === 0 && F.nShadowDecalPolysInBatch === 0) return // nothing to render

    const m_pDev = DX8Wrapper._Get_D3D_Device8()
    if (!m_pDev) return // no D3D Device to render
    this.setDecalStates(texture, type)

    m_pDev.SetIndices(F.shadowDecalIndexBufferD3D, F.nShadowDecalStartBatchVertex)
    m_pDev.SetTransform(D3DTS_WORLD, mWorld.Row)

    m_pDev.SetStreamSource(0, F.shadowDecalVertexBufferD3D, SHADOW_DECAL_VERTEX)
    m_pDev.SetVertexShader(SHADOW_DECAL_FVF)

    if (DX8Wrapper._Is_Triangle_Draw_Enabled()) {
      m_pDev.DrawIndexedPrimitive(D3DPT_TRIANGLELIST, 0, F.nShadowDecalVertsInBatch, F.nShadowDecalStartBatchIndex, F.nShadowDecalPolysInBatch)
    }

    F.nShadowDecalStartBatchVertex = F.nShadowDecalVertsInBuf
    F.nShadowDecalStartBatchIndex = F.nShadowDecalIndicesInBuf
    F.nShadowDecalPolysInBatch = 0 // reset number of polys in texture batch
    F.nShadowDecalVertsInBatch = 0
  }
  /** All but the vertices, for whoever has them elsewhere */
  setDecalStates(texture: W3DShadowTexture | null, type: number): void {
    const vmat = VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE)!
    DX8Wrapper.Set_Material(vmat)
    vmat.Release_Ref()
    DX8Wrapper.Set_Texture(0, texture!.getTexture())

    switch (type) {
      case ShadowType.SHADOW_DECAL:
        DX8Wrapper.Set_Shader(ShaderClass._PresetMultiplicativeShader)
        break
      case ShadowType.SHADOW_ALPHA_DECAL:
        DX8Wrapper.Set_Shader(ShaderClass._PresetAlphaShader)
        break
      case ShadowType.SHADOW_ADDITIVE_DECAL:
        DX8Wrapper.Set_Shader(ShaderClass._PresetAdditiveShader)
        break
    }

    DX8Wrapper.Apply_Render_State_Changes() // force update of view and projection matrices
  }

  /** The two locks of queueDecal: if there is no room, the decals so far are drawn and the buffer begins anew. */
  private lockDecalVertices(shadow: W3DProjectedShadow, numVerts: Int): Bool {
    if (F.nShadowDecalVertsInBuf > SHADOW_DECAL_VERTEX_SIZE - numVerts) {
      // flush the buffer by drawing the contents and re-locking again
      this.flushDecals(shadow.m_shadowTexture[0]!, shadow.m_type)
      if (F.shadowDecalVertexBufferD3D!.Lock(0, numVerts * SHADOW_DECAL_VERTEX, pvVertices, D3DLOCK_DISCARD) !== D3D_OK) return false

      F.nShadowDecalStartBatchVertex = 0
      F.nShadowDecalPolysInBatch = 0 // reset number of polys in texture batch
      F.nShadowDecalVertsInBatch = 0
      F.nShadowDecalVertsInBuf = 0
      return true
    }
    return F.shadowDecalVertexBufferD3D!.Lock(F.nShadowDecalVertsInBuf * SHADOW_DECAL_VERTEX, numVerts * SHADOW_DECAL_VERTEX, pvVertices, D3DLOCK_NOOVERWRITE) === D3D_OK
  }
  private lockDecalIndices(shadow: W3DProjectedShadow, numIndex: Int): Bool {
    if (F.nShadowDecalIndicesInBuf > SHADOW_DECAL_INDEX_SIZE - numIndex) {
      // flush the buffer by drawing the contents and re-locking again
      this.flushDecals(shadow.m_shadowTexture[0]!, shadow.m_type)
      if (F.shadowDecalIndexBufferD3D!.Lock(0, numIndex * 2, pvIndices, D3DLOCK_DISCARD) !== D3D_OK) return false

      F.nShadowDecalStartBatchIndex = 0
      F.nShadowDecalPolysInBatch = 0 // reset number of polys in texture batch
      F.nShadowDecalVertsInBatch = 0
      F.nShadowDecalIndicesInBuf = 0
      return true
    }
    return F.shadowDecalIndexBufferD3D!.Lock(F.nShadowDecalIndicesInBuf * 2, numIndex * 2, pvIndices, D3DLOCK_NOOVERWRITE) === D3D_OK
  }

  /**
   * add shadow decal to render list - decal conforms to terrain.
   * Decals have a low poly count so its better to render large numbers at once.  This system will queue them up until the buffers fill up.  It will then flush the buffer
   * (draw decals) and be ready for new decals.  This is an optimized system that only uses the render objects bounding box to determine shadow visibility.
   */
  queueDecal(shadow: W3DProjectedShadow): void {
    const robj = shadow.m_robj
    let layerHeight: Real = 0

    if (!G.TheTerrainRenderObject) return

    if (!DX8Wrapper._Get_D3D_Device8()) return // no D3D Device to render

    const hmap = G.TheTerrainRenderObject.getMap()!
    const borderSize = hmap.getBorderSizeInline()
    if (robj) {
      robj.Get_Position(objPos)
      objXform.set(robj.Get_Transform())
      const info = robj.Get_User_Data() as DrawableInfo | null
      if (info) {
        const object = info.m_drawable!.getObject()
        if (object) {
          const objectLayer = object.getLayer()
          // check if object that this decal belongs to is not on the ground (bridge?)
          if (objectLayer !== PathfindLayerEnum.LAYER_GROUND) {
            layerHeight = fround(BRIDGE_OFFSET_FACTOR + G.TheTerrainLogic!.getLayerHeight(objPos.X, objPos.Y, objectLayer))
          }
        }
      }
    } else {
      // no render object so use shadow's local position and default orientation
      objPos.Set(shadow.m_x, shadow.m_y, shadow.m_z)
      objXform.Make_Identity()
      objXform.Rotate_Z(shadow.m_localAngle)
    }

    // Find size of heightmap sub-rectangle affected by shadow
    // If user supplied size values, ignore bounding box

    objPos.Z = 0 // we don't care about object height since shadows project top-down

    objXform.Get_X_Vector(uVector)

    uVector.Z = 0
    let vecLength = uVector.Length()
    if (vecLength !== 0) {
      // prevent divide by zero
      uVector.timesEquals(fround(1 / vecLength))
      vVector.set(uVector)
      vVector.Rotate_Z_float_float(-1, 0) // rotate u vector by -90 degress to get v vector.
    } else {
      objXform.Get_Y_Vector(vVector)
      vVector.Z = 0
      vecLength = vVector.Length()
      if (vecLength !== 0) vVector.timesEquals(fround(1 / vecLength)) // prevent divide by zero
      else vVector.Set(0, -1, 0) // Point uvector in default direction

      uVector.set(vVector)
      uVector.Rotate_Z_float_float(1, 0) // rotate v vector by 90 degress to get u vector.
    }

    // Compute bounding box of projection
    const dx = shadow.m_decalSizeX
    const dy = shadow.m_decalSizeY
    const left = fround(0.5 + shadow.m_decalOffsetU)
    const right = fround(0.5 - shadow.m_decalOffsetU)
    const top = fround(0.5 + shadow.m_decalOffsetV)
    const bottom = fround(0.5 - shadow.m_decalOffsetV)
    const left_x_X = fround(-dx * fround(uVector.X * left)), left_x_Y = fround(-dx * fround(uVector.Y * left))
    const right_x_X = fround(dx * fround(uVector.X * right)), right_x_Y = fround(dx * fround(uVector.Y * right))
    const top_y_X = fround(-dy * fround(vVector.X * top)), top_y_Y = fround(-dy * fround(vVector.Y * top))
    const bottom_y_X = fround(dy * fround(vVector.X * bottom)), bottom_y_Y = fround(dy * fround(vVector.Y * bottom))
    // The corners are left_x + top_y, right_x + top_y, right_x + bottom_y and left_x + bottom_y.
    const min_x = fround(Math.min(left_x_X, right_x_X) + Math.min(top_y_X, bottom_y_X))
    const max_x = fround(Math.max(left_x_X, right_x_X) + Math.max(top_y_X, bottom_y_X))
    const min_y = fround(Math.min(left_x_Y, right_x_Y) + Math.min(top_y_Y, bottom_y_Y))
    const max_y = fround(Math.max(left_x_Y, right_x_Y) + Math.max(top_y_Y, bottom_y_Y))

    uVector.timesEquals(shadow.m_oowDecalSizeX)
    vVector.timesEquals(shadow.m_oowDecalSizeY)
    const uOffset = fround(shadow.m_decalOffsetU + 0.5)
    const vOffset = fround(shadow.m_decalOffsetV + 0.5)

    // Get terrain cell index for area with shadow
    let startX = REAL_TO_INT_FLOOR(fround(fround(objPos.X + min_x) * mapScaleInv)) + borderSize
    let endX = REAL_TO_INT_CEIL(fround(fround(objPos.X + max_x) * mapScaleInv)) + borderSize
    let startY = REAL_TO_INT_FLOOR(fround(fround(objPos.Y + min_y) * mapScaleInv)) + borderSize
    let endY = REAL_TO_INT_CEIL(fround(fround(objPos.Y + max_y) * mapScaleInv)) + borderSize

    startX = Math.min(Math.max(startX, F.drawStartX), F.drawEdgeX)
    startY = Math.min(Math.max(startY, F.drawStartY), F.drawEdgeY)

    endX = Math.min(Math.max(endX, F.drawStartX), F.drawEdgeX)
    endY = Math.min(Math.max(endY, F.drawStartY), F.drawEdgeY)

    // Check if decal too large to fit inside 65536 index buffer.
    // try clipping each direction to < 104 since that's more than
    // enough to cover typical map.
    const numExtraX = endX - startX + 1 - 104
    if (numExtraX > 0) {
      // figure out how much to clip out at each edge of decal
      const numStartExtraX = REAL_TO_INT_FLOOR(numExtraX / 2)
      const numEdgeExtraX = numExtraX - numStartExtraX
      startX += numStartExtraX
      endX -= numEdgeExtraX
    }
    const numExtraY = endY - startY + 1 - 104
    if (numExtraY > 0) {
      const numStartExtraY = REAL_TO_INT_FLOOR(numExtraY / 2)
      const numEdgeExtraY = numExtraY - numStartExtraY

      startY += numStartExtraY
      endY -= numEdgeExtraY
    }

    const vertsPerRow = endX - startX + 1 // number of cells +1
    const vertsPerColumn = endY - startY + 1 // number of cells +1

    if (vertsPerRow <= 1 || vertsPerColumn <= 1) return // nothing to render

    const numVerts = vertsPerRow * vertsPerColumn // number of terrain vertices
    const numIndex = (endX - startX) * (endY - startY) * 6 // 6 indices per terrain cell (2 triangles).

    if (robj) D3D8.Moves?.(robj.Get_Number(), objXform.Row, SHADOW_DECAL_VERTEX)
    const isLocked = this.lockDecalVertices(shadow, numVerts)
    D3D8.Moves?.(0, null)
    if (!isLocked) return

    // insert each cell's bottom/left edge vertex
    const { f32, u32 } = pvVertices
    let v = pvVertices.offset >> 2
    for (let j = startY; j <= endY; j++) {
      const y = (j - borderSize) * MAP_XY_FACTOR
      const fromY = fround(y - objPos.Y)

      for (let i = startX; i <= endX; i++, v += 6) {
        const x = (i - borderSize) * MAP_XY_FACTOR
        const fromX = fround(x - objPos.X)
        const height = hmap.getHeight(i, j) * MAP_HEIGHT_SCALE
        f32[v] = x
        f32[v + 1] = y
        f32[v + 2] = layerHeight ? Math.max(height, layerHeight) : height + DECAL_HEIGHT
        u32[v + 3] = shadow.m_diffuse
        f32[v + 4] = fround(fround(uVector.X * fromX) + fround(uVector.Y * fromY)) + uOffset
        f32[v + 5] = fround(fround(vVector.X * fromX) + fround(vVector.Y * fromY)) + vOffset
      }
    }

    F.shadowDecalVertexBufferD3D!.Unlock()

    if (!this.lockDecalIndices(shadow, numIndex)) return

    // fill each cell's vertex indices
    const { u16 } = pvIndices
    let n = pvIndices.offset >> 1
    for (let j = startY, rowStart = F.nShadowDecalVertsInBatch; j < endY; j++, rowStart += vertsPerRow) {
      for (let i = rowStart, k = startX; k < endX; i++, k++, n += 6) writeCell(u16, n, i, vertsPerRow, hmap.getFlipState(k, j))
    }
    F.shadowDecalIndexBufferD3D!.Unlock()

    F.nShadowDecalPolysInBatch += (endX - startX) * (endY - startY) * 2 // 2 triangles per cell

    F.nShadowDecalVertsInBuf += numVerts
    F.nShadowDecalVertsInBatch += numVerts

    F.nShadowDecalIndicesInBuf += numIndex
  }

  /** Find extents of visible terrain */
  prepareShadows(): void {
    const hmap = G.TheTerrainRenderObject?.getMap()
    if (!hmap) return
    F.drawEdgeY = Math.min(hmap.getDrawOrgY() + hmap.getDrawHeight() - 1, hmap.getYExtent() - 1)
    F.drawEdgeX = Math.min(hmap.getDrawOrgX() + hmap.getDrawWidth() - 1, hmap.getXExtent() - 1)
    F.drawStartX = hmap.getDrawOrgX()
    F.drawStartY = hmap.getDrawOrgY()
  }

  /** Draws all decals on the ground: first the shadows, then the others. */
  renderShadows(rinfo: RenderInfoClass): void {
    if (!this.m_shadowList.first && !this.m_decalList.first) return // there are no shadows to render.
    if (!G.TheTerrainRenderObject?.getMap()) return
    this.prepareShadows()

    // According to Nvidia there's a D3D bug that happens if you don't start with a
    // new dynamic VB each frame - so we force a DISCARD by overflowing the counter.
    F.nShadowDecalVertsInBuf = 0xffff
    F.nShadowDecalIndicesInBuf = 0xffff

    if (G.TheWritableGlobalData!.m_useShadowDecals) {
      TheDX8MeshRenderer.Set_Camera(rinfo.Camera)
      this.renderDecals(this.m_shadowList.first)
      TheDX8MeshRenderer.Flush() // the shadows lie under all objects, the other decals on those that are flat
    }
    this.renderDecals(this.m_decalList.first)
  }
  private renderDecals(list: W3DProjectedShadow | null): void {
    // keep track of active decal texture so we can render all decals at once.
    let lastShadowDecalTexture: W3DShadowTexture | null = null
    let lastShadowType: number = ShadowType.SHADOW_NONE
    let isLastPale = false

    for (let shadow = list; shadow; shadow = shadow.m_next) {
      if (!shadow.m_isEnabled || shadow.m_isInvisibleEnabled || (shadow.m_isInCrate && Crate.has(shadow.m_robj!))) continue
      const texture = shadow.m_shadowTexture[0]!
      const isPale = (shadow.m_type & ShadowType.SHADOW_ALPHA_DECAL) !== 0 && isWhite(shadow.m_color)
      if (texture !== lastShadowDecalTexture || shadow.m_type !== lastShadowType || isPale !== isLastPale) {
        this.flushDecals(lastShadowDecalTexture, lastShadowType) // switched to a new texture, need to render polys using last texture.
        lastShadowDecalTexture = texture
        lastShadowType = shadow.m_type
        if (isPale !== isLastPale) Crate.rows?.painted((isLastPale = isPale) ? 3 : 0)
      }
      /// @todo: may need to fix this if shadows are large enough to be seen while object is not visible
      if (!shadow.m_robj || shadow.m_robj.Is_Really_Visible()) this.queueDecal(shadow) // only draw shadow if casting object is visible
    }

    this.flushDecals(lastShadowDecalTexture, lastShadowType) // make sure there are not any unrendered decals left over.
    if (isLastPale) Crate.rows?.painted(0)
  }

  /**
   * add a non-shadow decal which does not follow an object.
   * Generic function which can be used to create arbitrary decals that don't have to be used for shadows. Some examples: Scorch marks, blood, stains, selection/status
   * indicators, etc.
   */
  override addDecal_Shadow_ShadowTypeInfo(shadowInfo: Shadow_ShadowTypeInfo | null): Shadow | null {
    if (!shadowInfo) return null

    // simple decal using the premade texture specified.
    // can be always perpendicular to model's z-axis or projected
    // onto world geometry.
    const st = this.m_W3DShadowTextureManager.getDecalTexture(`${shadowInfo.m_ShadowName}.tga`) // append texture extension
    if (!st) return null

    const shadow = new W3DProjectedShadow()

    shadow.setRenderObject(null)
    shadow.setTexture(0, st)
    shadow.m_type = shadowInfo.m_type // type of projection

    // Prestore some values used during projection to optimize out division.
    shadow.m_oowDecalSizeX = fround(1 / shadowInfo.m_sizeX) // one over width
    shadow.m_oowDecalSizeY = fround(1 / shadowInfo.m_sizeY) // one over height
    shadow.m_decalSizeX = shadowInfo.m_sizeX // width
    shadow.m_decalSizeY = shadowInfo.m_sizeY // height

    shadow.m_decalOffsetU = 0
    shadow.m_decalOffsetV = 0

    this.m_decalList.insert(shadow)
    return shadow
  }

  /**
   * add a non-shadow decal
   * Generic function which can be used to create arbitrary decals that follow the renderObject but don't have to be used for shadows. Some examples: Scorch marks, blood,
   * stains, selection/status indicators, etc.
   */
  override addDecal(robj: RenderObjClass | null, shadowInfo: Shadow_ShadowTypeInfo | null): Shadow | null {
    if (!robj || !shadowInfo) return null

    // simple decal using the premade texture specified.
    // can be always perpendicular to model's z-axis or projected
    // onto world geometry.
    const st = this.m_W3DShadowTextureManager.getDecalTexture(`${shadowInfo.m_ShadowName}.tga`) // append texture extension
    if (!st) return null

    const shadow = new W3DProjectedShadow()

    shadow.setRenderObject(robj)
    shadow.setTexture(0, st)
    shadow.m_type = shadowInfo.m_type // type of projection

    const box = new AABoxClass()
    robj.Get_Obj_Space_Bounding_Box(box)

    // Check if app is overriding any of the default texture stretch factors.
    // Prestore some values used during projection to optimize out division.
    shadow.m_decalSizeX = shadowInfo.m_sizeX || fround(box.Extent.X * 2) // use bounding box to determine size
    shadow.m_oowDecalSizeX = fround(1 / shadow.m_decalSizeX) // one over width

    shadow.m_decalSizeY = shadowInfo.m_sizeY || fround(box.Extent.Y * 2) // world space distance to stretch full texture
    shadow.m_oowDecalSizeY = fround(1 / shadow.m_decalSizeY) // one over height

    shadow.m_decalOffsetU = shadowInfo.m_offsetX ? fround(shadowInfo.m_offsetX * shadow.m_oowDecalSizeX) : 0
    shadow.m_decalOffsetV = shadowInfo.m_offsetY ? fround(shadowInfo.m_offsetY * shadow.m_oowDecalSizeY) : 0

    this.m_decalList.insert(shadow)
    return shadow
  }

  /** add a new shadow with texture of given name. */
  addShadow(robj: RenderObjClass | null, shadowInfo: Shadow_ShadowTypeInfo | null): W3DProjectedShadow | null {
    if (!robj || shadowInfo?.m_type !== ShadowType.SHADOW_DECAL || !G.TheWritableGlobalData!.m_useShadowDecals) return null

    const shadow = this.createDecalShadow(shadowInfo, robj)
    if (shadow) {
      this.m_shadowList.insert(shadow)
      robj.Own_Shadow = shadow
    }
    return shadow
  }

  /** A shadow that is in no list: whoever has it draws it with queueDecal and flushDecals. */
  createDecalShadow(shadowInfo: Shadow_ShadowTypeInfo, robj: RenderObjClass | null = null): W3DProjectedShadow | null {
    // simple decal using the premade texture specified, projected
    // onto world geometry.
    const st = this.m_W3DShadowTextureManager.getDecalTexture(decalTextureName(shadowInfo))
    if (!st) return null

    const shadow = new W3DProjectedShadow()

    shadow.setRenderObject(robj)
    shadow.setTexture(0, st)
    shadow.m_type = ShadowType.SHADOW_DECAL // type of projection

    const box = new AABoxClass(undefined, new Vector3(10, 10, 0)) // the default without an object
    robj?.Get_Obj_Space_Bounding_Box(box)

    // Check if app is overriding any of the default texture stretch factors, else use bounding box to determine size.
    const oowDecalSizeX = fround(1 / (shadowInfo.m_sizeX || fround(box.Extent.X * 2))) // world space distance to stretch full texture scale
    const oowDecalSizeY = fround(-1 / (shadowInfo.m_sizeY || fround(box.Extent.Y * 2)))

    // Prestore some values used during projection to optimize out division.
    shadow.m_oowDecalSizeX = oowDecalSizeX // one over width
    shadow.m_oowDecalSizeY = oowDecalSizeY // one over height
    shadow.m_decalSizeX = fround(1 / oowDecalSizeX) // width
    shadow.m_decalSizeY = fround(1 / oowDecalSizeY) // height

    shadow.m_decalOffsetU = shadowInfo.m_offsetX ? fround(-shadowInfo.m_offsetX * oowDecalSizeX) : 0
    shadow.m_decalOffsetV = shadowInfo.m_offsetY ? fround(-shadowInfo.m_offsetY * oowDecalSizeY) : 0

    return shadow
  }

  removeShadow(shadow: W3DProjectedShadow): void {
    if (!shadow.m_list && !shadow.m_restsIn) return
    shadow.m_list?.remove(shadow)
    shadow.m_restsIn = null
    shadow.destroy()
  }
}

const BRIDGE_OFFSET_FACTOR = 1.5
/** So much above the ground does a decal lie. */
const DECAL_HEIGHT = fround(fround(0.01) * MAP_XY_FACTOR)

/** The two triangles of a cell of the ground whose first vertex is i. */
function writeCell(u16: Uint16Array, n: number, i: Int, vertsPerRow: Int, flip: Bool): void {
  /// @todo: fix the winding order in heightmap to be in strip order like above!
  if (flip) {
    u16[n] = i + 1
    u16[n + 1] = i + vertsPerRow
    u16[n + 2] = i
    u16[n + 3] = i + 1
    u16[n + 4] = i + 1 + vertsPerRow
    u16[n + 5] = i + vertsPerRow
  } else {
    u16[n] = i
    u16[n + 1] = i + 1 + vertsPerRow
    u16[n + 2] = i + vertsPerRow
    u16[n + 3] = i
    u16[n + 4] = i + 1
    u16[n + 5] = i + 1 + vertsPerRow
  }
}

const decalTextureName = (shadowInfo: Shadow_ShadowTypeInfo): string =>
  shadowInfo.m_ShadowName.length <= 1 ? defaultDecalName : `${shadowInfo.m_ShadowName}.tga` // no texture name given, use the default one

/** Those with one texture stand beside each other, as they are drawn at once. Thousands of soldiers have one each, and whoever comes or goes is not looked for. */
class ShadowList {
  first: W3DProjectedShadow | null = null
  /** The first one of each texture */
  private readonly starts = new Map<W3DShadowTexture | null, W3DProjectedShadow>()

  insert(shadow: W3DProjectedShadow): void {
    // found start of other shadows using same texture, insert new shadow here, or shadow with new texture. Add to top of list.
    const texture = shadow.m_shadowTexture[0]!, next = this.starts.get(texture) ?? this.first, prev = next?.m_prev ?? null
    shadow.m_list = this
    shadow.m_next = next
    shadow.m_prev = prev
    if (next) next.m_prev = shadow
    if (prev) prev.m_next = shadow
    else this.first = shadow
    this.starts.set(texture, shadow)
  }
  remove(shadow: W3DProjectedShadow): void {
    const { m_next: next, m_prev: prev } = shadow, texture = shadow.m_shadowTexture[0]!
    if (next) next.m_prev = prev
    if (prev) prev.m_next = next
    else this.first = next
    if (this.starts.get(texture) === shadow) {
      if (next && next.m_shadowTexture[0] === texture) this.starts.set(texture, next)
      else this.starts.delete(texture)
    }
    shadow.m_list = shadow.m_next = shadow.m_prev = null
  }
}

/** A decal on the ground. */
export class W3DProjectedShadow extends Shadow {
  /** cached shadow data */
  readonly m_shadowTexture: (W3DShadowTexture | null)[] = Array.from({ length: MAX_SHADOW_LIGHTS }, () => null)
  /** render object used to cast the shadow. */
  m_robj: RenderObjClass | null = null
  /** for the shadow manager list */
  m_next: W3DProjectedShadow | null = null
  m_prev: W3DProjectedShadow | null = null
  m_list: ShadowList | null = null
  /** The list to which it belongs and in which it is not: rest */
  m_restsIn: ShadowList | null = null
  /** texture coordinate offset so not centered at object origin. */
  m_decalOffsetU: Real = 0
  m_decalOffsetV: Real = 0
  /** The crate lays it onto the ground when it draws the object: src/browser/rows.ts */
  m_isInCrate = false

  constructor() {
    super()
    this.m_isEnabled = true
  }

  destroy(): void {
    if (this.m_robj?.Own_Shadow === this) this.m_robj.Own_Shadow = null
    for (let i = 0; i < MAX_SHADOW_LIGHTS; i++) {
      this.m_shadowTexture[i]?.Release_Ref()
      this.m_shadowTexture[i] = null
    }
  }

  override rest(isResting: boolean): void {
    if (isResting) {
      this.m_restsIn ??= this.m_list
      this.m_list?.remove(this)
    } else if (this.m_restsIn) {
      this.m_restsIn.insert(this)
      this.m_restsIn = null
    }
  }

  setRenderObject(robj: RenderObjClass | null): void { this.m_robj = robj }
  /** textur with light's shadow */
  setTexture(lightIndex: Int, texture: W3DShadowTexture | null): void { this.m_shadowTexture[lightIndex] = texture }
  getTexture(lightIndex: Int): W3DShadowTexture | null { return this.m_shadowTexture[lightIndex]! }

  /** release shadow from manager */
  override release(): void { G.TheW3DProjectedShadowManager!.removeShadow(this) }
}
