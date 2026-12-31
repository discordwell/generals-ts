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
// From the reference: the part of the ground that is drawn is known before the trees draw their shadows on it (prepareShadows), and what a projection has changed at the
// device is no longer taken for known (renderShadows). The tables of the textures are a Map with lower-case names, and the one of missing textures, which nobody asks, is
// left out.

import {
  AABoxClass, AABoxIntersectionTestClass, type Bool, CameraClass, COLL_TYPE_ALL, CollisionMath, CollisionMath_OverlapType, Coord3D, D3D_OK, D3DCMP_ALWAYS, D3DBLEND_DESTCOLOR,
  D3DBLEND_ZERO, D3DFMT_INDEX16, D3DFVF_DIFFUSE, D3DFVF_TEX1, D3DFVF_XYZ, D3DLOCK_DISCARD, D3DLOCK_NOOVERWRITE, D3DPOINTER, D3DPOOL_DEFAULT, D3DPT_TRIANGLELIST,
  D3DRS_ALPHATESTENABLE, D3DRS_DESTBLEND, D3DRS_LIGHTING, D3DRS_SRCBLEND, D3DRS_STENCILENABLE, D3DRS_STENCILFAIL, D3DRS_STENCILFUNC, D3DRS_STENCILMASK, D3DRS_STENCILPASS,
  D3DRS_STENCILREF, D3DRS_STENCILWRITEMASK, D3DRS_STENCILZFAIL, D3DSTENCILOP_INCR, D3DSTENCILOP_KEEP, D3DTS_WORLD, D3DUSAGE_DYNAMIC, D3DUSAGE_WRITEONLY, DistanceCalculationType,
  type Drawable, type DrawableInfo, DX8Wrapper, FAILED, G, type IDirect3DIndexBuffer8, type IDirect3DVertexBuffer8, type Int, KindOfType, LightEnvironmentClass, MAP_HEIGHT_SCALE,
  MAP_XY_FACTOR, MAX_SHADOW_LIGHTS, Matrix3D, Matrix3x3, Matrix4x4, MIP_LEVELS_1, PathfindLayerEnum, ProjectedShadowManager, type Real, REAL_TO_INT_CEIL, REAL_TO_INT_FLOOR, ref,
  RefCountClass, type RenderInfoClass, RenderInfoClass_RINFO_OVERRIDE_FLAGS, type RenderObjClass, ShaderClass, Shadow, type Shadow_ShadowTypeInfo, ShadowType,
  RENDER_SHADOW, SpecialRenderInfoClass, SphereClass, SurfaceClass_SurfaceDescription, TexProjectClass, TextureClass, TextureFilterClass_FILTER_TYPE_NONE,
  TextureFilterClass_TEXTURE_ADDRESS_CLAMP, TheDX8MeshRenderer, toLower, Vector3, VertexMaterialClass, VertexMaterialClass_PresetType, W3DShadowFile, type W3DModelDraw,
  W3DVolumetricShadowFile, WW3DAssetManager, WW3DFormat,
} from './all.ts'

const fround = Math.fround

/** @todo: We're going to have a pool of a couple rendertargets to use
in rare cases when dynamic shadows need to be generated.  Maybe we can
even get away with a single one that gets used immediatly to render, then
recycled.  For most of the objects, we need to have a static texture that
is reused for all instances on the level. */

const DEFAULT_RENDER_TARGET_WIDTH = 512
const DEFAULT_RENDER_TARGET_HEIGHT = 512

const mapScaleInv = fround(1 / MAP_XY_FACTOR)

// Global streaming vertex buffer with x,y,z,diffuse,u,v type.
/** sizeof(SHADOW_DECAL_VERTEX) */
const SHADOW_DECAL_VERTEX = 24
const SHADOW_DECAL_FVF = D3DFVF_XYZ | D3DFVF_TEX1 | D3DFVF_DIFFUSE
const SHADOW_DECAL_VERTEX_SIZE = 32768
const SHADOW_DECAL_INDEX_SIZE = 65536

/** sizeof(SHADOW_VOLUME_VERTEX): x,y,z */
const SHADOW_VOLUME_VERTEX = 12
const SHADOW_VOLUME_FVF = D3DFVF_XYZ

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

  destroy(): void { this.freeAllTextures() }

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

  invalidateCachedLightPositions(): void {
    // step through each of our shadow textures and update previous light position.
    for (const text of this.texturePtrTable.values()) text.setLightPosHistory(idVec)
  }

  /** Create shadow geometry from a reference W3D RenderObject. 0 is success. */
  createTexture(robj: RenderObjClass, name: string): Int {
    const newTexture = new W3DShadowTexture()
    newTexture.Set_Name(name)

    const res = newTexture.init(robj)
    if (!res) {
      // load failed!
      newTexture.Release_Ref()
      return 1
    } else if (this.peekTexture(newTexture.Get_Name()) !== null) {
      // duplicate exists!
      newTexture.Release_Ref() // Release the one we just loaded
      return 1
    } else {
      this.addTexture(newTexture)
      newTexture.Release_Ref()
    }
    return 0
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
const idVec = new Vector3(0, 0, 0)

/** cached shadow data */
export class W3DShadowTexture extends RefCountClass {
  /** name of model hierarchy */
  private m_namebuf = ''
  /** texture holding the shadow for this renderobject */
  private m_texture: TextureClass | null = null
  /** position of light source at time of last texture update. */
  private readonly m_lastLightPosition = new Vector3(0, 0, 0)
  /** orientation of shadow casting object when texture was generated. */
  private readonly m_lastObjectOrientation = new Matrix3x3(true)
  /** boundary defining object-space volume affected by shadow. */
  private readonly m_areaEffectBox = new AABoxClass()
  private readonly m_areaEffectSphere = new SphereClass()
  /** world-space vectors defining the u and v texture coordinate axis: u runs along world x axis, v along world -y axis */
  private readonly m_shadowUV = [new Vector3(1, 0, 0), new Vector3(0, -1, 0)]

  override destroy(): void {
    this.m_texture?.Release_Ref()
    this.m_texture = null
    super.destroy()
  }

  init(_robj: RenderObjClass): Bool {
    /// @todo: implement this function
    const surface_desc = new SurfaceClass_SurfaceDescription()
    G.TheW3DProjectedShadowManager!.getRenderTarget()!.Get_Level_Description(surface_desc)
    this.setTexture(new TextureClass(surface_desc.Width, surface_desc.Height, surface_desc.Format, MIP_LEVELS_1))
    return true
  }

  Get_Name(): string { return this.m_namebuf }
  Set_Name(name: string): void { this.m_namebuf = name }
  getTexture(): TextureClass | null { return this.m_texture }
  setTexture(texture: TextureClass | null): void { this.m_texture = texture }
  /** updates the last position of light */
  setLightPosHistory(pos: Vector3): void { this.m_lastLightPosition.set(pos) }
  getLightPosHistory(): Vector3 { return this.m_lastLightPosition }
  setObjectOrientationHistory(mat: Matrix3x3): void { this.m_lastObjectOrientation.set(mat) }
  getObjectOrientationHistory(): Matrix3x3 { return this.m_lastObjectOrientation }
  getBoundingSphere(): SphereClass { return this.m_areaEffectSphere }
  getBoundingBox(): AABoxClass { return this.m_areaEffectBox }
  setBoundingSphere(sphere: SphereClass): void { this.m_areaEffectSphere.set(sphere) }
  setBoundingBox(box: AABoxClass): void { this.m_areaEffectBox.set(box) }
  setDecalUVAxis(u: Vector3, v: Vector3): void {
    this.m_shadowUV[0]!.set(u)
    this.m_shadowUV[1]!.set(v)
  }
  getDecalUVAxis(u: Vector3, v: Vector3): void {
    u.set(this.m_shadowUV[0]!)
    v.set(this.m_shadowUV[1]!)
  }

  /** update extent of shadow */
  updateBounds(lightPos: Vector3, robj: RenderObjClass): void {
    const box = this.m_areaEffectBox /// @todo: fix for multiple lights

    // calculate local bounding box of shadow projection
    const objPos = robj.Get_Position()
    box.set(robj.Get_Bounding_Box())
    const floorZ = fround(objPos.Z - 2) // lower slightly so shadows go under ground.

    projectBoxCorners(box, lightPos, floorZ, Corners)

    box.Init_Vector3_int(Corners, 8) // generate a new bounding box to fit the shadow projection
    this.m_areaEffectSphere.Init(box.Center, box.Extent.Length())

    this.m_areaEffectSphere.Center.minusEquals(objPos) // translate sphere to object space.
    box.Translate(objPos.negated()) // translate box to object space.
  }
}

const Corners = Array.from({ length: 8 }, () => new Vector3())
const lightRay = new Vector3()

/**
 * project each box corner to base of object to determine rough extent of shadow: the first four are the top of the box, the others where their shadows meet the ground.
 * The result is the maximum required extrusion length. W3DVolumetricShadow::updateMeshVolume has the same lines in the C++.
 */
export function projectBoxCorners(box: AABoxClass, lightPos: Vector3, floorZ: Real, Corners: readonly Vector3[]): Real {
  // Get vertices of top of bounding box
  Vector3.Add(box.Center, box.Extent, Corners[0]!) // top right corner
  Corners[1]!.set(Corners[0]!)
  Corners[1]!.X = fround(Corners[1]!.X - fround(2 * box.Extent.X)) // top left corner
  Corners[2]!.set(Corners[1]!)
  Corners[2]!.Y = fround(Corners[2]!.Y - fround(2 * box.Extent.Y)) // bottom left corner
  Corners[3]!.set(Corners[2]!)
  Corners[3]!.X = fround(Corners[3]!.X + fround(2 * box.Extent.X)) // bottom right corner

  // Project top volume corners onto ground plane
  let vectorScaleMax = 0
  for (let i = 0; i < 4; i++) {
    const corner = Corners[i]!
    Vector3.Subtract(corner, lightPos, lightRay) // vector light to corner
    const length = fround(1 / lightRay.Length())
    lightRay.timesEquals(length)
    const vectorScale = Math.abs(fround(fround(corner.Z - floorZ) / lightRay.Z)) // length of vector from top corner to ground.
    Corners[i + 4]!.Set(fround(corner.X + fround(lightRay.X * vectorScale)), fround(corner.Y + fround(lightRay.Y * vectorScale)), fround(corner.Z + fround(lightRay.Z * vectorScale)))
    const extrusion = fround(vectorScale * length)
    if (i === 0 || extrusion > vectorScaleMax) vectorScaleMax = extrusion // keep track of maximum required extrusion length.
  }
  return vectorScaleMax
}

// of renderShadows
const aaBox = new AABoxClass()
const sphere = new SphereClass()
// of queueDecal and queueSimpleDecal
const objPos = new Vector3()
const objXform = new Matrix3D(true)
const uVector = new Vector3()
const vVector = new Vector3()
const normal = new Coord3D()
const groundNormal = new Vector3()
const vertex = new Vector3()
// of renderProjectedTerrainShadow
const alpha = new Uint8Array(4)
const UA = new Float32Array(4)
const VA = new Float32Array(4)
const flipForBlend = ref(false)

export class W3DProjectedShadowManager extends ProjectedShadowManager {
  m_shadowList: W3DProjectedShadow | null = null
  m_decalList: W3DProjectedShadow | null = null
  /** offscreen video memory texture used to render all shadow textures. */
  m_dynamicRenderTarget: TextureClass | null = null
  /** does render target have destination alpha support? */
  m_renderTargetHasAlpha = false
  /** camera used to render all shadow textures - configured by projector */
  m_shadowCamera: CameraClass | null = null
  readonly m_shadowLightEnv = new LightEnvironmentClass()
  m_shadowContext: SpecialRenderInfoClass | null = null
  m_W3DShadowTextureManager: W3DShadowTextureManager | null = null
  /** number of decal shadows in the system. */
  m_numDecalShadows: Int = 0
  /** number of projected shadows in the system. */
  m_numProjectionShadows: Int = 0

  override destroy(): void {
    this.ReleaseResources()
    this.m_renderTargetHasAlpha = false
    this.m_shadowContext?.destroy()
    this.m_shadowContext = null
    this.m_shadowCamera?.destroy()
    this.m_shadowCamera = null
    this.m_W3DShadowTextureManager?.destroy()
    this.m_W3DShadowTextureManager = null
    super.destroy()
  }

  /** free all existing shadows - ready for next map. */
  reset(): void { this.m_W3DShadowTextureManager!.freeAllTextures() }

  /** allocate one-time shadow assets for length of entire game. */
  init(): Bool {
    this.m_W3DShadowTextureManager = new W3DShadowTextureManager()
    this.m_shadowCamera = new CameraClass()
    this.m_shadowContext = new SpecialRenderInfoClass(this.m_shadowCamera, RENDER_SHADOW)
    this.m_shadowContext.light_environment = this.m_shadowLightEnv
    return true
  }

  /** grab assets which don't survive a device reset and need to be present for duration of game. */
  ReAcquireResources(): Bool {
    /// @todo: We should allocate our render target pool here.
    this.m_renderTargetHasAlpha = true
    if ((this.m_dynamicRenderTarget = DX8Wrapper.Create_Render_Target(DEFAULT_RENDER_TARGET_WIDTH, DEFAULT_RENDER_TARGET_HEIGHT, WW3DFormat.WW3D_FORMAT_A8R8G8B8)) === null) {
      this.m_renderTargetHasAlpha = false

      // failed to get a render target with alpha.
      // try again without.
      this.m_dynamicRenderTarget = DX8Wrapper.Create_Render_Target(DEFAULT_RENDER_TARGET_WIDTH, DEFAULT_RENDER_TARGET_HEIGHT)
    }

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
    this.invalidateCachedLightPositions() // textures need to be updated
    this.m_dynamicRenderTarget?.Release_Ref() // need to create a new render target
    this.m_dynamicRenderTarget = null
    F.shadowDecalIndexBufferD3D?.Release()
    F.shadowDecalVertexBufferD3D?.Release()
    F.shadowDecalIndexBufferD3D = null
    F.shadowDecalVertexBufferD3D = null
  }

  /** forces shadows to update regardless of last lightposition */
  invalidateCachedLightPositions(): void { this.m_W3DShadowTextureManager?.invalidateCachedLightPositions() }

  getRenderTarget(): TextureClass | null { return this.m_dynamicRenderTarget }
  getRenderContext(): SpecialRenderInfoClass | null { return this.m_shadowContext }

  /** render into any textures that need updating. */
  updateRenderTargetTextures(): void {
    /// @todo: Don't update texture for shadows that can't be seen!!
    if (!this.m_shadowList) return // there are no shadows to render.

    if (!G.TheWritableGlobalData!.m_useShadowDecals) return

    if (this.m_numProjectionShadows) {
      for (let shadow: W3DProjectedShadow | null = this.m_shadowList; shadow; shadow = shadow.m_next) {
        // decals don't need any updates on a per-frame basis since
        // the image never changes.
        if (shadow.m_type !== ShadowType.SHADOW_DECAL) shadow.update()
      }
    }
  }

  /** Renders shadow on part of terrain covered by world-space bounding box. */
  private renderProjectedTerrainShadow(_shadow: W3DProjectedShadow, box: AABoxClass): Int {
    if (!G.TheTerrainRenderObject) return 0
    const hmap = G.TheTerrainRenderObject.getMap()!
    const V = W3DVolumetricShadowFile

    // Find size of heightmap sub-rectangle affected by shadow
    const cx = box.Center.X
    const cy = box.Center.Y
    const dx = box.Extent.X
    const dy = box.Extent.Y
    const m_pDev = DX8Wrapper._Get_D3D_Device8()

    if (!m_pDev) return 0

    // Get terrain cell index for area with shadow
    let startX = REAL_TO_INT_FLOOR(fround(fround(cx - dx) * mapScaleInv))
    let endX = REAL_TO_INT_CEIL(fround(fround(cx + dx) * mapScaleInv))
    let startY = REAL_TO_INT_FLOOR(fround(fround(cy - dy) * mapScaleInv))
    let endY = REAL_TO_INT_CEIL(fround(fround(cy + dy) * mapScaleInv))

    // clip bounds to extents of heightmap
    startX = Math.max(startX, 0)
    endX = Math.min(endX, hmap.getXExtent() - 1)
    startY = Math.max(startY, 0)
    endY = Math.min(endY, hmap.getYExtent() - 1)

    const vertsPerRow = endX - startX + 1 // number of cells +1
    const vertsPerColumn = endY - startY + 1 // number of cells +1

    if (vertsPerRow <= 1 || vertsPerColumn <= 1) return 0 // nothing to render

    const numVerts = vertsPerRow * vertsPerColumn // number of terrain vertices

    if (!V.lockShadowVertices(numVerts, pvVertices)) return 0
    // insert each cell's bottom/left edge vertex
    const { f32 } = pvVertices
    let v = pvVertices.offset >> 2
    for (let j = startY; j <= endY; j++) {
      const ycoord = j * MAP_XY_FACTOR
      for (let i = startX; i <= endX; i++, v += 3) {
        f32[v] = i * MAP_XY_FACTOR
        f32[v + 1] = ycoord
        f32[v + 2] = hmap.getHeight(i, j) * MAP_HEIGHT_SCALE
      }
    }
    V.shadowVertexBufferD3D!.Unlock()

    const numIndex = (endX - startX) * (endY - startY) * 6 // 6 indices per terrain cell (2 triangles).

    if (!V.lockShadowIndices(numIndex, pvIndices)) return 0
    // fill each cell's vertex indices
    const { u16 } = pvIndices
    let n = pvIndices.offset >> 1
    for (let j = startY, rowStart = 0; j < endY; j++, rowStart += vertsPerRow) {
      for (let i = rowStart, k = startX; k < endX; i++, k++, n += 6) {
        /// @todo: Fix this to deal with flipped triangles
        hmap.getAlphaUVData(k, j, UA, VA, alpha, flipForBlend, false)
        writeCell(u16, n, i, vertsPerRow, flipForBlend.value)
      }
    }
    V.shadowIndexBufferD3D!.Unlock()

    m_pDev.SetIndices(V.shadowIndexBufferD3D, V.nShadowStartBatchVertex)

    m_pDev.SetTransform(D3DTS_WORLD, mWorld.Row)

    m_pDev.SetStreamSource(0, V.shadowVertexBufferD3D, SHADOW_VOLUME_VERTEX)
    m_pDev.SetVertexShader(SHADOW_VOLUME_FVF)

    const numPolys = (endX - startX) * (endY - startY) * 2 // 2 triangles per cell

    m_pDev.SetRenderState(D3DRS_ALPHATESTENABLE, 1) // should reject background pixels
    m_pDev.SetRenderState(D3DRS_STENCILENABLE, 1)
    m_pDev.SetRenderState(D3DRS_STENCILFUNC, D3DCMP_ALWAYS)
    m_pDev.SetRenderState(D3DRS_STENCILREF, 0x1)
    m_pDev.SetRenderState(D3DRS_STENCILMASK, 0xffffffff)
    m_pDev.SetRenderState(D3DRS_STENCILWRITEMASK, 0xffffffff)
    m_pDev.SetRenderState(D3DRS_STENCILZFAIL, D3DSTENCILOP_KEEP)
    m_pDev.SetRenderState(D3DRS_STENCILFAIL, D3DSTENCILOP_KEEP)
    m_pDev.SetRenderState(D3DRS_STENCILPASS, D3DSTENCILOP_INCR)

    m_pDev.SetRenderState(D3DRS_LIGHTING, 0)
    m_pDev.SetRenderState(D3DRS_SRCBLEND, D3DBLEND_DESTCOLOR)
    m_pDev.SetRenderState(D3DRS_DESTBLEND, D3DBLEND_ZERO)

    if (DX8Wrapper._Is_Triangle_Draw_Enabled()) m_pDev.DrawIndexedPrimitive(D3DPT_TRIANGLELIST, 0, numVerts, V.nShadowStartBatchIndex, numPolys)

    m_pDev.SetRenderState(D3DRS_ALPHATESTENABLE, 0) // should reject background pixels
    m_pDev.SetRenderState(D3DRS_STENCILENABLE, 0)
    m_pDev.SetRenderState(D3DRS_LIGHTING, 1)

    V.nShadowVertsInBuf += numVerts
    V.nShadowStartBatchVertex = V.nShadowVertsInBuf

    V.nShadowIndicesInBuf += numIndex
    V.nShadowStartBatchIndex = V.nShadowIndicesInBuf
    return 1
  }

  /** empty queue by rendering all decals with given texture */
  flushDecals(texture: W3DShadowTexture | null, type: number): void {
    if (F.nShadowDecalVertsInBatch === 0 && F.nShadowDecalPolysInBatch === 0) return // nothing to render

    const m_pDev = DX8Wrapper._Get_D3D_Device8()
    if (!m_pDev) return // no D3D Device to render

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

  /** The two locks of queueDecal and queueSimpleDecal: if there is no room, the decals so far are drawn and the buffer begins anew. */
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

    if (!this.lockDecalVertices(shadow, numVerts)) return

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

  /**
   * Simpler/faster decal system that always uses 2 triangles that are roughly oriented to terrain.  Since they are not projected onto terrain, there may be clipping
   * artifacts in certain situations.
   * TODO: Too much clipping.  Need to check terrain heights at all 4 corners and adjust tilt to match
   */
  /// @todo: We should have a pre-made static filled index buffer since we always send down 2 triangles.
  queueSimpleDecal(shadow: W3DProjectedShadow): void {
    if (!G.TheTerrainRenderObject) return

    if (!DX8Wrapper._Get_D3D_Device8()) return // no D3D Device to render

    shadow.m_robj!.Get_Position(objPos)
    const groundHeight = G.TheTerrainRenderObject.getHeightMapHeight(objPos.X, objPos.Y, normal)
    groundNormal.Set(normal.x, normal.y, normal.z)

    // Find new tu vector parallel to terrain by projecting existing x_vector onto
    // terrain normal and subtracting the result.
    shadow.m_robj!.Get_Transform().Get_X_Vector(uVector)
    const uVectorAlongNormal = Vector3.Dot_Product(uVector, groundNormal)
    uVector.Set(fround(uVector.X - fround(uVectorAlongNormal * groundNormal.X)), fround(uVector.Y - fround(uVectorAlongNormal * groundNormal.Y)),
      fround(uVector.Z - fround(uVectorAlongNormal * groundNormal.Z)))
    uVector.Normalize()
    // Find new tv vector parallel to terrain by crossing new tu vector with terrain normal.
    Vector3.Cross_Product(uVector, groundNormal, vVector)

    const numVerts = 4 // number of decal vertices
    const numIndex = 6 // (2 triangles).

    if (!this.lockDecalVertices(shadow, numVerts)) return

    objPos.Z = groundHeight // force decal to ground level
    objPos.plusEquals(groundNormal) // offset decal slightly above terrain to reduce z-fighting.

    // The sides of the decal
    uVector.timesEquals(shadow.m_decalSizeX)
    vVector.timesEquals(shadow.m_decalSizeY)

    const { f32, u32 } = pvVertices
    let v = pvVertices.offset >> 2
    // Top-left
    vertex.Set(objPos.X - (vVector.X + uVector.X) * 0.5, objPos.Y - (vVector.Y + uVector.Y) * 0.5, objPos.Z - (vVector.Z + uVector.Z) * 0.5)
    for (let corner = 0; corner < 4; corner++, v += 6) {
      if (corner === 1) vertex.plusEquals(vVector) // Bottom-left
      else if (corner === 2) vertex.plusEquals(uVector) // Bottom-right
      else if (corner === 3) vertex.minusEquals(vVector) // Top-right
      f32[v] = vertex.X
      f32[v + 1] = vertex.Y
      f32[v + 2] = vertex.Z
      u32[v + 3] = shadow.m_diffuse // the original forgets it
      f32[v + 4] = corner >> 1
      f32[v + 5] = corner === 1 || corner === 2 ? 1 : 0
    }

    F.shadowDecalVertexBufferD3D!.Unlock()

    if (!this.lockDecalIndices(shadow, numIndex)) return

    const { u16 } = pvIndices
    const n = pvIndices.offset >> 1
    const first = F.nShadowDecalVertsInBatch
    u16[n] = first
    u16[n + 1] = first + 1
    u16[n + 2] = first + 2
    u16[n + 3] = first
    u16[n + 4] = first + 2
    u16[n + 5] = first + 3
    F.shadowDecalIndexBufferD3D!.Unlock()

    F.nShadowDecalPolysInBatch += 2 // 2 triangles per decal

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

  /** iterate over each object and render its shadow onto affected objects. */
  renderShadows(rinfo: RenderInfoClass): Int {
    let projectionCount = 0

    if (!G.TheTerrainRenderObject?.getMap()) return projectionCount
    this.prepareShadows()

    if (!this.m_shadowList && !this.m_decalList) return projectionCount // there are no shadows to render.

    // According to Nvidia there's a D3D bug that happens if you don't start with a
    // new dynamic VB each frame - so we force a DISCARD by overflowing the counter.
    F.nShadowDecalVertsInBuf = 0xffff
    F.nShadowDecalIndicesInBuf = 0xffff

    if (G.TheWritableGlobalData!.m_useShadowDecals) {
      // Render the object
      TheDX8MeshRenderer.Set_Camera(rinfo.Camera)

      // keep track of active decal texture so we can render all decals at once.
      let lastShadowDecalTexture: W3DShadowTexture | null = null
      let lastShadowType: number = ShadowType.SHADOW_NONE

      for (let shadow = this.m_shadowList; shadow; shadow = shadow.m_next) {
        if (!shadow.m_isEnabled || shadow.m_isInvisibleEnabled) continue
        const texture = shadow.m_shadowTexture[0]!
        if (shadow.m_type & ShadowType.SHADOW_DECAL) {
          if (texture !== lastShadowDecalTexture || shadow.m_type !== lastShadowType) {
            this.flushDecals(lastShadowDecalTexture, lastShadowType) // switched to a new texture, need to render polys using last texture.
            lastShadowDecalTexture = texture
            lastShadowType = shadow.m_type
          }
          /// @todo: may need to fix this if shadows are large enough to be seen while object is not visible
          if (shadow.m_robj!.Is_Really_Visible()) {
            this.queueDecal(shadow) // only draw shadow if casting object is visible
            projectionCount++
          }
          continue
        }
        if (this.renderProjection(rinfo, shadow, texture)) projectionCount++
      }

      this.flushDecals(lastShadowDecalTexture, lastShadowType) // make sure there are not any unrendered decals left over.
      TheDX8MeshRenderer.Flush() // draw all the shadow receiving objects
    }
    if (this.m_decalList) {
      // keep track of active decal texture so we can render all decals at once.
      let lastShadowDecalTexture: W3DShadowTexture | null = null
      let lastShadowType: number = ShadowType.SHADOW_NONE

      for (let shadow: W3DProjectedShadow | null = this.m_decalList; shadow; shadow = shadow.m_next) {
        if (!shadow.m_isEnabled || shadow.m_isInvisibleEnabled) continue
        const texture = shadow.m_shadowTexture[0]!
        if (texture !== lastShadowDecalTexture || shadow.m_type !== lastShadowType) {
          this.flushDecals(lastShadowDecalTexture, lastShadowType) // switched to a new texture, need to render polys using last texture.
          lastShadowDecalTexture = texture
          lastShadowType = shadow.m_type
        }
        /// @todo: may need to fix this if shadows are large enough to be seen while object is not visible
        if (!shadow.m_robj || shadow.m_robj.Is_Really_Visible()) {
          this.queueDecal(shadow) // only draw shadow if casting object is visible
          projectionCount++
        }
      }

      this.flushDecals(lastShadowDecalTexture, lastShadowType) // make sure there are not any unrendered decals left over.
    }
    return projectionCount
  }

  /** The part of renderShadows for a shadow that is no decal: on the ground and on the objects near it. The result is whether it fell on anything. */
  private renderProjection(rinfo: RenderInfoClass, shadow: W3DProjectedShadow, texture: W3DShadowTexture): Bool {
    const { OUTSIDE, OVERLAPPED } = CollisionMath_OverlapType
    const shadowCameraFrustum = W3DShadowFile.shadowCameraFrustum!
    const caster = shadow.m_robj!

    // First test if shadow is visible on screen
    sphere.set(texture.getBoundingSphere())
    caster.Get_Position(objPos)
    sphere.Center.plusEquals(objPos)

    const result = CollisionMath.Overlap_Test_FrustumClass_SphereClass(shadowCameraFrustum, sphere)
    if (result === OUTSIDE) return false
    aaBox.set(texture.getBoundingBox())
    aaBox.Translate(objPos) // translate bounding box to world space.
    // do a more accurate test against bounding box.
    if (result === OVERLAPPED && CollisionMath.Overlap_Test_FrustumClass_AABoxClass(shadowCameraFrustum, aaBox) === OUTSIDE) return false

    // Shadow is visible on screen.  Figure out which visible objects it may affect.
    if (shadow.m_type !== ShadowType.SHADOW_PROJECTION) return false

    // build inverse camera/view transforms needed for projection
    shadow.updateProjectionParameters(rinfo.Camera.Get_Transform())
    const pass = shadow.getShadowProjector()!.Peek_Material_Pass()!

    // terrain is always visible and affected by all shadows so must render
    pass.Install_Materials()
    DX8Wrapper.Apply_Render_State_Changes() // force update of view and projection matrices
    let fell = this.renderProjectedTerrainShadow(shadow, aaBox) !== 0
    pass.UnInstall_Materials()
    DX8Wrapper.Invalidate_Cached_Render_States()

    const center = new Coord3D(sphere.Center.X, sphere.Center.Y, sphere.Center.Z)
    const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(
      center, sphere.Radius, DistanceCalculationType.FROM_CENTER_3D)
    const boxtest = new AABoxIntersectionTestClass(aaBox, COLL_TYPE_ALL)

    for (let obj = iter.first(); obj; obj = iter.next()) {
      const draw = obj.getDrawable()
      if (!draw) continue

      for (const dm of draw.getDrawModules()) {
        const di = dm.getObjectDrawInterface()
        if (!di) continue
        const robj = (di as unknown as W3DModelDraw).getRenderObject()

        /// @todo: don't apply shadows to translcuent objects unless they are MOBILE - hack to get tanks to work.
        if (robj && (!robj.Is_Alpha() || !obj.isKindOf(KindOfType.KINDOF_IMMOBILE)) && robj !== caster && robj.Is_Really_Visible()) {
          // do a more accurate test against W3D render bounding boxes.
          if (robj.Intersect_AABox(boxtest)) {
            // Shadow reached a visible object so it needs to be rendered with shadow applied.
            rinfo.Push_Material_Pass(pass)
            rinfo.Push_Override_Flags(RenderInfoClass_RINFO_OVERRIDE_FLAGS.RINFO_OVERRIDE_ADDITIONAL_PASSES_ONLY)
            robj.Render(rinfo)
            rinfo.Pop_Override_Flags()
            rinfo.Pop_Material_Pass()
            fell = true
          }
        }
      }
    }
    iter.destroy()
    return fell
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
    const st = this.m_W3DShadowTextureManager!.getDecalTexture(`${shadowInfo.m_ShadowName}.tga`) // append texture extension
    if (!st) return null

    const shadow = new W3DProjectedShadow()

    shadow.setRenderObject(null)
    shadow.setTexture(0, st) /// @todo: Fix projected shadows to allow multiple lights
    shadow.m_type = shadowInfo.m_type // type of projection
    shadow.m_allowWorldAlign = shadowInfo.allowWorldAlign // wrap shadow around world geometry - else align perpendicular to local z-axis.

    // Prestore some values used during projection to optimize out division.
    shadow.m_oowDecalSizeX = fround(1 / shadowInfo.m_sizeX) // one over width
    shadow.m_oowDecalSizeY = fround(1 / shadowInfo.m_sizeY) // one over height
    shadow.m_decalSizeX = shadowInfo.m_sizeX // width
    shadow.m_decalSizeY = shadowInfo.m_sizeY // height

    shadow.m_decalOffsetU = 0
    shadow.m_decalOffsetV = 0

    shadow.m_flags = shadowInfo.m_type & ShadowType.SHADOW_DIRECTIONAL_PROJECTION

    shadow.init()

    this.m_decalList = insertShadow(this.m_decalList, shadow, st)
    this.countShadow(shadow.m_type)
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
    const st = this.m_W3DShadowTextureManager!.getDecalTexture(`${shadowInfo.m_ShadowName}.tga`) // append texture extension
    if (!st) return null

    const shadow = new W3DProjectedShadow()

    shadow.setRenderObject(robj)
    shadow.setTexture(0, st) /// @todo: Fix projected shadows to allow multiple lights
    shadow.m_type = shadowInfo.m_type // type of projection
    shadow.m_allowWorldAlign = shadowInfo.allowWorldAlign // wrap shadow around world geometry - else align perpendicular to local z-axis.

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

    shadow.m_flags = shadowInfo.m_type & ShadowType.SHADOW_DIRECTIONAL_PROJECTION

    shadow.init()

    this.m_decalList = insertShadow(this.m_decalList, shadow, st)
    this.countShadow(shadow.m_type)
    return shadow
  }

  /** add a new shadow with texture of given name or that of robj. */
  addShadow(robj: RenderObjClass | null, shadowInfo: Shadow_ShadowTypeInfo | null, _draw: Drawable | null): W3DProjectedShadow | null {
    if (!this.m_dynamicRenderTarget || !robj || !G.TheWritableGlobalData!.m_useShadowDecals) return null // right now we require hardware render-to-texture support

    let st: W3DShadowTexture | null = null
    let shadowType: ShadowType = ShadowType.SHADOW_NONE // type of projection
    let allowSunDirection = 0
    let sizeX = 0, sizeY = 0, offsetX = 0, offsetY = 0

    // determine what kind of shadow is needed
    if (shadowInfo?.m_type === ShadowType.SHADOW_DECAL) {
      // simple decal using the premade texture specified.
      // can be always perpendicular to model's z-axis or projected
      // onto world geometry.
      st = this.m_W3DShadowTextureManager!.getDecalTexture(decalTextureName(shadowInfo))
      if (!st) return null
      shadowType = ShadowType.SHADOW_DECAL
      allowSunDirection = shadowInfo.m_type & ShadowType.SHADOW_DIRECTIONAL_PROJECTION
      sizeX = shadowInfo.m_sizeX
      sizeY = shadowInfo.m_sizeY
      offsetX = shadowInfo.m_offsetX
      offsetY = shadowInfo.m_offsetY
    } else if (!shadowInfo || shadowInfo.m_type === ShadowType.SHADOW_PROJECTION) {
      // projection of object geometry into a texture.
      // can be applied on a plane horizontal to model's z-axis or
      // projected onto world geometry.
      // the shadow can be based on another render object
      // to allow multiple models to share same shadow - for
      // example, all trees could use same shadow even if slightly
      // different color, etc.
      const texture_name = shadowInfo?.m_ShadowName || robj.Get_Name() // not texture name give, assume model name.

      st = this.m_W3DShadowTextureManager!.getTexture(texture_name)
      if (st === null) {
        // texture doesn't exist, use current render object to create it
        this.m_W3DShadowTextureManager!.createTexture(robj, texture_name)
        // try loading again
        st = this.m_W3DShadowTextureManager!.getTexture(texture_name)

        if (st === null) return null // could not create the shadow texture
      }
      shadowType = ShadowType.SHADOW_PROJECTION
    }

    const shadow = new W3DProjectedShadow()

    shadow.setRenderObject(robj)
    shadow.setTexture(0, st) /// @todo: Fix projected shadows to allow multiple lights
    shadow.m_type = shadowType // type of projection
    shadow.m_allowWorldAlign = false // wrap shadow around world geometry - else align perpendicular to local z-axis.

    const box = new AABoxClass()
    robj.Get_Obj_Space_Bounding_Box(box)

    stretchDecal(shadow, sizeX, sizeY, offsetX, offsetY, box.Extent.X, box.Extent.Y)

    shadow.m_flags = allowSunDirection

    shadow.init()

    this.m_shadowList = insertShadow(this.m_shadowList, shadow, st!)
    this.countShadow(shadow.m_type)
    return shadow
  }

  /** A shadow that is in no list: whoever has it draws it with queueDecal and flushDecals. */
  createDecalShadow(shadowInfo: Shadow_ShadowTypeInfo): W3DProjectedShadow | null {
    const defaultWidth = 10

    // simple decal using the premade texture specified.
    // can be always perpendicular to model's z-axis or projected
    // onto world geometry.
    const st = this.m_W3DShadowTextureManager!.getDecalTexture(decalTextureName(shadowInfo))
    if (!st) return null

    const shadow = new W3DProjectedShadow()

    shadow.setTexture(0, st)
    shadow.m_type = ShadowType.SHADOW_DECAL // type of projection
    shadow.m_allowWorldAlign = false // wrap shadow around world geometry - else align perpendicular to local z-axis.

    stretchDecal(shadow, shadowInfo.m_sizeX, shadowInfo.m_sizeY, shadowInfo.m_offsetX, shadowInfo.m_offsetY, defaultWidth, defaultWidth)

    shadow.m_flags = 0

    shadow.init()

    return shadow
  }

  private countShadow(type: number): void {
    switch (type) {
      case ShadowType.SHADOW_DECAL:
      case ShadowType.SHADOW_ALPHA_DECAL:
      case ShadowType.SHADOW_ADDITIVE_DECAL:
        this.m_numDecalShadows++
        break
      case ShadowType.SHADOW_PROJECTION:
        this.m_numProjectionShadows++
        break
    }
  }

  removeShadow(shadow: W3DProjectedShadow): void {
    if (shadow.m_type & (ShadowType.SHADOW_ALPHA_DECAL | ShadowType.SHADOW_ADDITIVE_DECAL) && this.unlinkShadow('m_decalList', shadow)) return
    this.unlinkShadow('m_shadowList', shadow)
  }
  private unlinkShadow(list: 'm_shadowList' | 'm_decalList', shadow: W3DProjectedShadow): Bool {
    // search for this shadow
    let prev_shadow: W3DProjectedShadow | null = null
    for (let next_shadow = this[list]; next_shadow; prev_shadow = next_shadow, next_shadow = next_shadow.m_next) {
      if (next_shadow !== shadow) continue
      if (prev_shadow) prev_shadow.m_next = shadow.m_next
      else this[list] = shadow.m_next
      switch (shadow.m_type) {
        case ShadowType.SHADOW_DECAL:
        case ShadowType.SHADOW_ALPHA_DECAL:
        case ShadowType.SHADOW_ADDITIVE_DECAL:
          this.m_numDecalShadows--
          break
        case ShadowType.SHADOW_PROJECTION:
          this.m_numProjectionShadows--
          break
      }
      shadow.destroy()
      return true
    }
    return false
  }

  removeAllShadows(): void {
    const lists = [this.m_shadowList, this.m_decalList]
    this.m_shadowList = null
    this.m_decalList = null
    this.m_numDecalShadows = 0
    this.m_numProjectionShadows = 0

    for (let cur_shadow of lists) {
      while (cur_shadow) {
        const next_shadow: W3DProjectedShadow | null = cur_shadow.m_next
        cur_shadow.m_next = null
        cur_shadow.destroy()
        cur_shadow = next_shadow
      }
    }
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

/** Check if app is overriding any of the default texture stretch factors. Without a size twice the extent counts. */
function stretchDecal(shadow: W3DProjectedShadow, sizeX: Real, sizeY: Real, offsetX: Real, offsetY: Real, extentX: Real, extentY: Real): void {
  const oowDecalSizeX = fround(1 / (sizeX || fround(extentX * 2))) // world space distance to stretch full texture scale
  const oowDecalSizeY = fround(-1 / (sizeY || fround(extentY * 2)))

  // Prestore some values used during projection to optimize out division.
  shadow.m_oowDecalSizeX = oowDecalSizeX // one over width
  shadow.m_oowDecalSizeY = oowDecalSizeY // one over height
  shadow.m_decalSizeX = fround(1 / oowDecalSizeX) // width
  shadow.m_decalSizeY = fround(1 / oowDecalSizeY) // height

  shadow.m_decalOffsetU = offsetX ? fround(-offsetX * oowDecalSizeX) : 0
  shadow.m_decalOffsetV = offsetY ? fround(-offsetY * oowDecalSizeY) : 0
}

/** add to our shadow list through the shadow next links, insert next to other shadows using same texture. The result is the head of the list. */
function insertShadow(list: W3DProjectedShadow | null, shadow: W3DProjectedShadow, st: W3DShadowTexture): W3DProjectedShadow {
  let prevShadow: W3DProjectedShadow | null = null
  for (let nextShadow = list; nextShadow; prevShadow = nextShadow, nextShadow = nextShadow.m_next) {
    if (nextShadow.m_shadowTexture[0] === st) {
      // found start of other shadows using same texture, insert new shadow here.
      shadow.m_next = nextShadow
      if (!prevShadow) return shadow
      prevShadow.m_next = shadow
      return list!
    }
  }
  // shadow with new texture. Add to top of list.
  shadow.m_next = list
  return shadow
}

/** 64 texels per 2 terrain cells (20 units) */
const DECAL_TEXELS_PER_WORLD_UNIT = fround(64 / 20)

/** Object for maintaining and updating an object's shadow texture. */
export class W3DProjectedShadow extends Shadow {
  /** cached shadow data */
  readonly m_shadowTexture: (W3DShadowTexture | null)[] = Array.from({ length: MAX_SHADOW_LIGHTS }, () => null)
  /** object used to generate texture and projection matrix. */
  m_shadowProjector: TexProjectClass | null = null
  /** render object used to cast the shadow. */
  m_robj: RenderObjClass | null = null
  /** position of object at time of projection matrix update. */
  readonly m_lastObjPosition = new Vector3(0, 0, 0)
  /** for the shadow manager list */
  m_next: W3DProjectedShadow | null = null
  /** wrap shadow around world geometry - else align perpendicular to local z-axis. */
  m_allowWorldAlign = false
  /** texture coordinate offset so not centered at object origin. */
  m_decalOffsetU: Real = 0
  m_decalOffsetV: Real = 0
  /** custom rendering flags */
  m_flags: Int = 0

  constructor() {
    super()
    this.m_isEnabled = true
  }

  destroy(): void {
    this.m_shadowProjector?.Release_Ref()
    this.m_shadowProjector = null
    for (let i = 0; i < MAX_SHADOW_LIGHTS; i++) {
      this.m_shadowTexture[i]?.Release_Ref()
      this.m_shadowTexture[i] = null
    }
  }

  setRenderObject(robj: RenderObjClass | null): void { this.m_robj = robj }
  /** position of object when projection matrix was updated. */
  setObjPosHistory(pos: Vector3): void { this.m_lastObjPosition.set(pos) }
  /** textur with light's shadow */
  setTexture(lightIndex: Int, texture: W3DShadowTexture | null): void { this.m_shadowTexture[lightIndex] = texture }
  getTexture(lightIndex: Int): W3DShadowTexture | null { return this.m_shadowTexture[lightIndex]! }
  getShadowProjector(): TexProjectClass | null { return this.m_shadowProjector }

  /** release shadow from manager */
  override release(): void { G.TheW3DProjectedShadowManager!.removeShadow(this) }

  /** allocates local member variables used for projection */
  init(): void {
    if (this.m_type === ShadowType.SHADOW_PROJECTION) {
      this.m_shadowProjector = new TexProjectClass()
      this.m_shadowProjector.Set_Intensity(fround(0.4), true)
      this.m_shadowProjector.Set_Texture(this.m_shadowTexture[0]!.getTexture())
    }
  }

  /**
   * force light always 2000 units from object - for some reason projection fails if light is too far.
   */
  /// @todo: See why infinite light sources don't project shadows correctly.
  private Compute_Projection(lightPos: Vector3): void {
    const pos = this.m_robj!.Get_Position()
    const objToLight = lightPos.minus(pos)
    objToLight.Normalize()
    this.m_shadowProjector!.Compute_Perspective_Projection(this.m_robj, objToLight.timesEquals(2000).plusEquals(pos))
  }

  /** updates the shadow texture image using render object and given light position. */
  updateTexture(lightPos: Vector3): void {
    const texture = this.m_shadowTexture[0]!
    const robj = this.m_robj!
    const manager = G.TheW3DProjectedShadowManager!

    if (this.m_type === ShadowType.SHADOW_PROJECTION) {
      // projected shadows use custom runtime generated textures based on object geometry
      const objPos = robj.Get_Position()
      if (objPos.X === 0 && objPos.Y === 0 && objPos.Z === 0) return // render object does not have a valid position (never rendered).

      this.Compute_Projection(lightPos)
      this.m_shadowProjector!.Set_Render_Target(manager.getRenderTarget())

      // Set ambient to 0, so we get a black shadow on solid backgroud
      const context = manager.getRenderContext()!

      context.light_environment!.Reset(objPos, new Vector3(0, 0, 0))

      if (!this.m_shadowProjector!.Compute_Texture(robj, context)) return

      // Need to copy generated texture into permanent texture.
      const oldSurface = texture.getTexture()!.Get_Surface_Level()!
      const newSurface = manager.getRenderTarget()!.Get_Surface_Level()!

      // Copy shadow from temporary video-memory surface into a permanent texture
      oldSurface.Copy(0, 0, 0, 0, DEFAULT_RENDER_TARGET_WIDTH, DEFAULT_RENDER_TARGET_HEIGHT, newSurface)
      newSurface.Release_Ref()
      oldSurface.Release_Ref()
      texture.updateBounds(G.TheW3DShadowManager!.getLightPosWorld(0), robj) // update local shadow bounds
    } else if (this.m_type === ShadowType.SHADOW_DECAL) {
      // decal shadows use artist supplied textures.  We just need to tweak the uv coordinates to match
      // the light direction.
      const objectToLight = new Vector3(1, 0, 0)
      if (this.m_flags & ShadowType.SHADOW_DIRECTIONAL_PROJECTION) {
        Vector3.Subtract(lightPos, robj.Get_Position(), objectToLight)
        // we're ignoring sun's distance from horizon, so drop vertical component
        objectToLight.Z = 0
        objectToLight.Normalize()
      }

      const surface_desc = new SurfaceClass_SurfaceDescription()
      texture.getTexture()!.Get_Level_Description(surface_desc)
      // default shadow texture points along world -x axis (west).  Rotate uv coordinates to fit actual light direction
      const uVec = objectToLight.times(DECAL_TEXELS_PER_WORLD_UNIT).dividedByEquals(surface_desc.Width)
      objectToLight.Rotate_Z_float_float(-1, 0) // rotate u vector by -90 degress to get v vector.
      const vVec = objectToLight.times(DECAL_TEXELS_PER_WORLD_UNIT).dividedByEquals(surface_desc.Height)

      texture.setDecalUVAxis(uVec, vVec)

      /// @todo: tweak decal bounding volumes to something sensible
      robj.Get_Obj_Space_Bounding_Box(texture.getBoundingBox()) // shadow uses same bounding box as object
      robj.Get_Obj_Space_Bounding_Sphere(texture.getBoundingSphere())
    }

    texture.setLightPosHistory(lightPos) // store position of light at time of texture update.
  }

  /** recompute projection matrix - needed when light or object moves. */
  updateProjectionParameters(cameraXform: Matrix3D): void { this.m_shadowProjector!.Pre_Render_Update(cameraXform) }

  /** updates the texture and/or projection parameters when the object or light moves. */
  update(): void {
    const lightPos = G.TheW3DShadowManager!.getLightPosWorld(0)
    // light has moved since last time this shadow was calculated. Need update
    if (!this.m_shadowTexture[0]!.getLightPosHistory().equals(lightPos)) this.updateTexture(lightPos)
    this.m_robj!.Get_Position(objPos)
    if (!this.m_lastObjPosition.equals(objPos)) {
      // object has moved.  Texture stays the same but projection matrix needs updating.
      if (this.m_type === ShadowType.SHADOW_PROJECTION) this.Compute_Projection(lightPos)
      this.setObjPosHistory(objPos)
    }
  }
}
