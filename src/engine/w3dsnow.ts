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

// Translated to TypeScript and changed: W3DSnow.h and W3DSnow.cpp.

import {
  AABoxClass, BUFFER_TYPE_DYNAMIC_DX8, CollisionMath, CollisionMath_OverlapType, D3DFVF_XYZ, D3DLOCK_DISCARD, D3DLOCK_NOOVERWRITE, D3DPOINTER, D3DPOOL_DEFAULT, D3DPT_POINTLIST,
  D3DRS_POINTSCALEENABLE, D3DRS_POINTSCALE_A, D3DRS_POINTSCALE_B, D3DRS_POINTSCALE_C, D3DRS_POINTSIZE, D3DRS_POINTSIZE_MAX, D3DRS_POINTSIZE_MIN, D3DRS_POINTSPRITEENABLE, D3DTS_VIEW, D3DTS_WORLD,
  D3DUSAGE_DYNAMIC, D3DUSAGE_POINTS, D3DUSAGE_WRITEONLY, DX8IndexBufferClass, DX8Wrapper, DynamicVBAccessClass, DynamicVBAccessClass_WriteLockClass, FAILED, FtoDW, G, type IDirect3DVertexBuffer8,
  IndexBufferClass_WriteLockClass, Matrix3D, Matrix4x4, type RenderInfoClass, ShaderClass, SnowManager, SnowManager_SNOW_NOISE_X, SnowManager_SNOW_NOISE_Y, type TextureClass, Vector3,
  VertexFormatXYZNDUV2, VertexMaterialClass, VertexMaterialClass_PresetType, WW3D, WW3DAssetManager, WWMath, dynamic_fvf_type, ref,
} from './all.ts'

const fround = Math.fround

const D3DFVF_POINTVERTEX = D3DFVF_XYZ
/** The center of the particle */
const POINTVERTEX_SIZE = 12
/** size of vertex buffer holding particles. */
const SNOW_BUFFER_SIZE = 4096
/** we render at most this many particles per drawprimitive call. This number * 6 must be less than 65536 to fit into index buffer. */
const SNOW_BATCH_SIZE = 2048
/** maximum distance of camera position from world origin. */
const MAXIMUM_CAMERA_DISTANCE = 100000

const box = new AABoxClass()
const verts = new D3DPOINTER()
const snowCenter = new Vector3()
const identity = new Matrix4x4(true)
const old_view = new Matrix4x4()
const view = new Matrix3D()

export class W3DSnowManager extends SnowManager {
  private m_indexBuffer: DX8IndexBufferClass | null = null
  private m_snowTexture: TextureClass | null = null
  private m_VertexBufferD3D: IDirect3DVertexBuffer8 | null = null
  /** index to beginning of unused vertex buffer space. */
  private m_dwBase = SNOW_BUFFER_SIZE
  /** horizontal dimensions of leaf nodes that are always rendered without visibility checks. */
  private m_leafDim = 45
  /** height at the top of the cube with camera at center. */
  private m_snowCeiling = 0
  /** height that snow flake traveled this frame. */
  private m_heightTraveled = 0
  /** how much extra padding to put on the sides of AABoxes when view culling. */
  private m_cullOverscan = 0

  override destroy(): void {
    this.ReleaseResources()
    super.destroy()
  }

  override init(): void {
    super.init()
    this.ReAcquireResources()
  }

  ReleaseResources(): void {
    this.m_snowTexture?.Release_Ref()
    this.m_snowTexture = null
    this.m_VertexBufferD3D?.Release()
    this.m_VertexBufferD3D = null
    this.m_indexBuffer?.Release_Ref()
    this.m_indexBuffer = null
  }

  ReAcquireResources(): boolean {
    this.ReleaseResources()

    const setting = G.TheWeatherSetting!.getFinalOverride()
    if (!setting.m_snowEnabled) return true // no need for resources if snow is disabled.

    if (setting.m_usePointSprites && DX8Wrapper.Get_Current_Caps()!.Support_PointSprites()) {
      const vb = ref<IDirect3DVertexBuffer8 | null>(null)
      const m_pDev = DX8Wrapper._Get_D3D_Device8()!
      if (FAILED(m_pDev.CreateVertexBuffer(SNOW_BUFFER_SIZE * POINTVERTEX_SIZE, D3DUSAGE_WRITEONLY | D3DUSAGE_DYNAMIC | D3DUSAGE_POINTS, D3DFVF_POINTVERTEX, D3DPOOL_DEFAULT, vb))) return false
      this.m_VertexBufferD3D = vb.value
    } else {
      // allocate 2 triangles per flake, each with 3 indices, and fill up the IB with static vertex indices.
      this.m_indexBuffer = new DX8IndexBufferClass(SNOW_BATCH_SIZE * 6)
      const lockIdxBuffer = new IndexBufferClass_WriteLockClass(this.m_indexBuffer)
      const { u16, offset } = lockIdxBuffer.Get_Index_Array()
      for (let i = 0, ib = offset >> 1, vbCount = 0; i < SNOW_BATCH_SIZE; i++, ib += 6, vbCount += 4) {
        //	0-----3
        //  |\   /|
        //  |  X  |
        //	|/   \|
        //  1-----2
        // Top
        u16[ib] = vbCount + 3
        u16[ib + 1] = vbCount
        u16[ib + 2] = vbCount + 2
        // Bottom
        u16[ib + 3] = vbCount + 2
        u16[ib + 4] = vbCount
        u16[ib + 5] = vbCount + 1
      }
      lockIdxBuffer.destroy()
    }

    this.m_snowTexture = WW3DAssetManager.Get_Instance()!.Get_Texture(setting.m_snowTexture)
    return true
  }

  override updateIniSettings(): void {
    super.updateIniSettings()

    const { m_snowTexture } = G.TheWeatherSetting!.getFinalOverride()
    if (this.m_snowTexture && this.m_snowTexture.Get_Texture_Name().toLowerCase() !== m_snowTexture.toLowerCase()) {
      this.m_snowTexture.Release_Ref()
      this.m_snowTexture = WW3DAssetManager.Get_Instance()!.Get_Texture(m_snowTexture)
    }
  }

  override update(): void {
    this.m_time = fround(this.m_time + fround(WW3D.Get_Frame_Time() / 1000))
    // find current time offset, adjusting for overflow
    this.m_time = fround(this.m_time % this.m_fullTimePeriod)
  }

  /** Is any flake of this part of the box in sight? */
  private Is_Visible(rinfo: RenderInfoClass, originX: number, originY: number, cubeDimX: number, cubeDimY: number): boolean {
    const { m_emitterSpacing } = this
    box.Center.Set(((originX + cubeDimX) / 2) * m_emitterSpacing, ((originY + cubeDimY) / 2) * m_emitterSpacing, this.m_snowCeiling - this.m_boxDimensions / 2)
    box.Extent.Set(((cubeDimX - originX) / 2) * m_emitterSpacing + this.m_cullOverscan, ((cubeDimY - originY) / 2) * m_emitterSpacing + this.m_cullOverscan, this.m_boxDimensions / 2)
    return CollisionMath.Overlap_Test_FrustumClass_AABoxClass(rinfo.Camera.Get_Frustum(), box) !== CollisionMath_OverlapType.OUTSIDE
  }

  /** Where the flake of an emitter is now, without the movement to the sides */
  private Set_Center(x: number, y: number): number {
    // Get initial height from noise table. We add a large value to make sure it's positive. Then modulate by table dimensions to find a value.
    const noiseOffset = ((x + MAXIMUM_CAMERA_DISTANCE) & (SnowManager_SNOW_NOISE_X - 1)) + ((y + MAXIMUM_CAMERA_DISTANCE) & (SnowManager_SNOW_NOISE_Y - 1)) * SnowManager_SNOW_NOISE_X
    // find current height
    const h0 = fround(this.m_snowCeiling - ((this.m_heightTraveled + this.m_startingHeights![noiseOffset]!) % this.m_boxDimensions))
    snowCenter.Set(x * this.m_emitterSpacing, y * this.m_emitterSpacing, h0)
    return h0
  }
  /** Adjust position so snow flakes don't fall straight down. */
  private Sway(x: number, y: number, h0: number): void {
    snowCenter.X += this.m_amplitude * WWMath.Fast_Sin(fround(h0 * this.m_frequencyScaleX + x))
    snowCenter.Y += this.m_amplitude * WWMath.Fast_Sin(fround(h0 * this.m_frequencyScaleY + y))
  }

  renderSubBox(rinfo: RenderInfoClass, originX: number, originY: number, cubeDimX: number, cubeDimY: number): void {
    // check if this box is too large and needs subdivision
    const boxDimX = cubeDimX - originX
    const boxDimY = cubeDimY - originY
    if (boxDimX > this.m_leafDim || boxDimY > this.m_leafDim) {
      const middleX = boxDimX > this.m_leafDim ? originX + Math.ceil(boxDimX * 0.5) : cubeDimX
      const middleY = boxDimY > this.m_leafDim ? originY + Math.ceil(boxDimY * 0.5) : cubeDimY
      // The upper row first, each from the left to the right
      for (let upper = middleY < cubeDimY ? 1 : 0; upper >= 0; upper--) {
        const y0 = upper ? middleY : originY
        const y1 = upper ? cubeDimY : middleY
        if (this.Is_Visible(rinfo, originX, y0, middleX, y1)) this.renderSubBox(rinfo, originX, y0, middleX, y1)
        if (middleX < cubeDimX && this.Is_Visible(rinfo, middleX, y0, cubeDimX, y1)) this.renderSubBox(rinfo, middleX, y0, cubeDimX, y1)
      }
      return
    }

    // Box too small to subdivide so render it.
    const totalPart = boxDimX * boxDimY
    const m_pDev = DX8Wrapper._Get_D3D_Device8()!
    for (let first = 0; first < totalPart;) {
      const batchSize = Math.min(totalPart - first, SNOW_BATCH_SIZE)
      if (this.m_dwBase + batchSize > SNOW_BUFFER_SIZE) this.m_dwBase = 0
      if (FAILED(this.m_VertexBufferD3D!.Lock(this.m_dwBase * POINTVERTEX_SIZE, batchSize * POINTVERTEX_SIZE, verts, this.m_dwBase ? D3DLOCK_NOOVERWRITE : D3DLOCK_DISCARD))) return
      const { f32 } = verts
      for (let i = 0, v = verts.offset >> 2; i < batchSize; i++, v += 3) {
        const x = originX + ((first + i) % boxDimX)
        const y = originY + Math.floor((first + i) / boxDimX)
        this.Sway(x, y, this.Set_Center(x, y))
        f32[v] = snowCenter.X
        f32[v + 1] = snowCenter.Y
        f32[v + 2] = snowCenter.Z
      }
      this.m_VertexBufferD3D!.Unlock()

      m_pDev.DrawPrimitive(D3DPT_POINTLIST, this.m_dwBase, batchSize)
      this.m_dwBase += batchSize
      first += batchSize
    }
  }

  render(rinfo: RenderInfoClass): void {
    const setting = G.TheWeatherSetting!.getFinalOverride()
    if (!setting.m_snowEnabled || !this.m_isVisible) return

    const usePointSprites = setting.m_usePointSprites && DX8Wrapper.Get_Current_Caps()!.Support_PointSprites()
    const { m_emitterSpacing } = this
    const camPos = G.TheTacticalView!.get3DCameraPosition()

    // Number of emitters from cube center to edge of visible extent.
    const mumEmittersInHalf = Math.floor(fround(fround(this.m_boxDimensions / m_emitterSpacing) * 0.5))

    // Find origin of visible cube surrounding camera.
    const cubeCenterX = Math.floor(fround(camPos.x / m_emitterSpacing))
    const cubeCenterY = Math.floor(fround(camPos.y / m_emitterSpacing))

    // Find extents of visible cube surrounding camera.
    let cubeOriginX = cubeCenterX - mumEmittersInHalf // top/left extents.
    let cubeOriginY = cubeCenterY - mumEmittersInHalf
    let cubeDimX = cubeCenterX + mumEmittersInHalf // bottom/right extents.
    let cubeDimY = cubeCenterY + mumEmittersInHalf

    // Get a bounding box around our visible universe. Bounded by terrain and the sky, so much tighter fitting volume than what's actually visible.
    // This will cull particles falling under the ground.
    G.TheTerrainRenderObject!.getMaximumVisibleBox(rinfo.Camera.Get_Frustum(), box, true)

    // Particles move outside the visible box as a result of local sine movement so adjust bounding box to include them.
    const extentX = box.Extent.X + this.m_amplitude + this.m_quadSize
    const extentY = box.Extent.Y + this.m_amplitude + this.m_quadSize

    // Clip our visible snow rendering box
    if (cubeOriginX * m_emitterSpacing < box.Center.X - extentX) cubeOriginX = Math.floor((box.Center.X - extentX) / m_emitterSpacing)
    if (cubeOriginY * m_emitterSpacing < box.Center.Y - extentY) cubeOriginY = Math.floor((box.Center.Y - extentY) / m_emitterSpacing)
    if (cubeDimX * m_emitterSpacing > box.Center.X + extentX) cubeDimX = Math.floor((box.Center.X + extentX) / m_emitterSpacing)
    if (cubeDimY * m_emitterSpacing > box.Center.Y + extentY) cubeDimY = Math.floor((box.Center.Y + extentY) / m_emitterSpacing)
    if (cubeDimY <= cubeOriginY || cubeDimX <= cubeOriginX) return // entire snow box is culled by either x or y screen boundary.

    // Height at the top of the cube with camera at center.
    this.m_snowCeiling = fround(camPos.z + fround(this.m_boxDimensions / 2))

    // Offset to allow cube extents to move with camera.
    const cameraOffset = fround(camPos.z % this.m_boxDimensions)
    this.m_heightTraveled = fround(fround(this.m_time * this.m_velocity) + cameraOffset)

    DX8Wrapper.Set_Transform(D3DTS_WORLD, identity)
    DX8Wrapper.Set_Shader(ShaderClass._PresetAlphaShader)
    DX8Wrapper.Set_Material(VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE))

    // make sure we have all the resources we need
    if (usePointSprites ? !this.m_VertexBufferD3D : !this.m_indexBuffer) this.ReAcquireResources()

    DX8Wrapper.Set_Texture(0, this.m_snowTexture)

    if (!usePointSprites) {
      this.renderAsQuads(rinfo, cubeOriginX, cubeOriginY, cubeDimX, cubeDimY)
      return
    }

    DX8Wrapper.Apply_Render_State_Changes()

    // Set the render states for using point sprites
    DX8Wrapper.Set_DX8_Render_State(D3DRS_POINTSPRITEENABLE, 1)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_POINTSCALEENABLE, 1)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_POINTSIZE, FtoDW(this.m_pointSize))
    DX8Wrapper.Set_DX8_Render_State(D3DRS_POINTSIZE_MIN, FtoDW(this.m_minPointSize))
    DX8Wrapper.Set_DX8_Render_State(D3DRS_POINTSIZE_MAX, FtoDW(this.m_maxPointSize))
    DX8Wrapper.Set_DX8_Render_State(D3DRS_POINTSCALE_A, FtoDW(0))
    DX8Wrapper.Set_DX8_Render_State(D3DRS_POINTSCALE_B, FtoDW(0))
    DX8Wrapper.Set_DX8_Render_State(D3DRS_POINTSCALE_C, FtoDW(1))

    const m_pDev = DX8Wrapper._Get_D3D_Device8()!
    m_pDev.SetStreamSource(0, this.m_VertexBufferD3D, POINTVERTEX_SIZE)
    m_pDev.SetVertexShader(D3DFVF_POINTVERTEX)
    this.m_dwBase = SNOW_BUFFER_SIZE // start with a new vertex buffer each frame.

    // Particle centers can deviate from center by by amplitude of sine offset. They also have radius m_quadSize. Enlarge culling bounds to compensate.
    this.m_cullOverscan = fround(this.m_amplitude + this.m_quadSize)

    this.renderSubBox(rinfo, cubeOriginX, cubeOriginY, cubeDimX, cubeDimY)

    // Reset render states
    DX8Wrapper.Set_DX8_Render_State(D3DRS_POINTSPRITEENABLE, 0)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_POINTSCALEENABLE, 0)
  }

  renderAsQuads(rinfo: RenderInfoClass, cubeOriginX: number, cubeOriginY: number, cubeDimX: number, cubeDimY: number): void {
    rinfo.Camera.Get_View_Matrix(view)
    DX8Wrapper.Get_Transform(D3DTS_VIEW, old_view)
    DX8Wrapper.Set_Transform(D3DTS_VIEW, identity)
    DX8Wrapper.Set_Index_Buffer(this.m_indexBuffer, 0)

    const { SIZE, diffuse, u1, v1 } = VertexFormatXYZNDUV2
    const half = this.m_quadSize * 0.5
    const boxDimX = cubeDimX - cubeOriginX
    const totalPart = boxDimX * (cubeDimY - cubeOriginY)
    for (let first = 0; first < totalPart; first += SNOW_BATCH_SIZE) {
      const batchSize = Math.min(totalPart - first, SNOW_BATCH_SIZE)
      const vb_access = new DynamicVBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, dynamic_fvf_type, batchSize * 4) // allocate 4 verts per flake
      const lock = new DynamicVBAccessClass_WriteLockClass(vb_access)
      const { f32, u32, offset } = lock.Get_Formatted_Vertex_Array()
      let v = offset >> 2
      for (let i = first; i < first + batchSize; i++) {
        const x = cubeOriginX + (i % boxDimX)
        const y = cubeOriginY + Math.floor(i / boxDimX)
        const h0 = this.Set_Center(x, y)
        // Get view-space position
        view.mulVector3(snowCenter)
        this.Sway(x, y, h0)
        // from the upper left corner, against the clock
        for (let corner = 0; corner < 4; corner++, v += SIZE) {
          const right = corner >> 1
          const down = corner === 1 || corner === 2 ? 1 : 0
          f32[v] = snowCenter.X + (right ? half : -half)
          f32[v + 1] = snowCenter.Y + (down ? -half : half)
          f32[v + 2] = snowCenter.Z
          u32[v + diffuse] = 0xffffffff // set to opaque
          f32[v + u1] = right
          f32[v + v1] = down
        }
      }
      lock.destroy()

      DX8Wrapper.Set_Vertex_Buffer_DynamicVBAccessClass(vb_access)
      DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, batchSize * 2, 0, batchSize * 4)
      vb_access.destroy()
    }
    // The C++ leaves the view as it is here.
    DX8Wrapper.Set_Transform(D3DTS_VIEW, old_view)
  }
}
