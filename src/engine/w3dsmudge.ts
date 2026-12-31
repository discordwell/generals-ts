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

// Translated to TypeScript and changed: W3DSmudge.h and W3DSmudge.cpp.
//
// Electronic Arts' code reads the texture that the picture is just being drawn into, and first tries whether the graphics card can do that. WebGL cannot. As the reference does,
// and as Electronic Arts' code did before (USE_COPY_RECTS), the picture so far is copied into a texture. So nothing has to be drawn into a texture for the sake of smudges.

import {
  BUFFER_TYPE_DYNAMIC_DX8, D3DSURFACE_DESC, D3DTADDRESS_CLAMP, D3DTEXF_LINEAR, D3DTEXF_NONE, D3DTOP_MODULATE, D3DTOP_SELECTARG2, D3DTSS_ADDRESSU, D3DTSS_ADDRESSV, D3DTSS_ALPHAOP,
  D3DTSS_COLOROP, D3DTSS_MAGFILTER, D3DTSS_MINFILTER, D3DTSS_MIPFILTER, D3DTS_VIEW, D3DTS_WORLD, D3DUSAGE_RENDERTARGET, D3DPOOL_DEFAULT, DX8IndexBufferClass, DX8Wrapper, DynamicVBAccessClass,
  DynamicVBAccessClass_WriteLockClass, FAILED, G, type IDirect3DSurface8, type IDirect3DTexture8, IndexBufferClass_WriteLockClass, Matrix3D, Matrix4x4, type RenderInfoClass, ShaderClass,
  SmudgeManager, SortingRendererClass, Vector3, Vector4, VertexFormatXYZNDUV2, VertexMaterialClass, VertexMaterialClass_PresetType, dynamic_fvf_type, ref,
} from './all.ts'

/** draw at most this many smudges per call. */
const SMUDGE_DRAW_SIZE = 500
const THE_COLOR = 0x00ffeedd

const vsVert = new Vector3()
const ssVert = new Vector4()
const view = new Matrix3D()
const proj = new Matrix4x4()
const old_view = new Matrix4x4()
const identity = new Matrix4x4(true)
const desc = new D3DSURFACE_DESC()
const surface = ref<IDirect3DSurface8 | null>(null)
const texture = ref<IDirect3DTexture8 | null>(null)

export class W3DSmudgeManager extends SmudgeManager {
  /** The picture without the smudges */
  private m_backgroundTexture: IDirect3DTexture8 | null = null
  private m_backgroundWidth = 0
  private m_backgroundHeight = 0
  private m_backgroundFormat = 0
  private m_indexBuffer: DX8IndexBufferClass | null = null

  override destroy(): void {
    super.destroy()
    this.ReleaseResources()
  }
  override init(): void {
    super.init()
    this.ReAcquireResources()
  }

  override ReleaseResources(): void {
    this.m_backgroundTexture?.Release()
    this.m_backgroundTexture = null
    this.m_indexBuffer?.Release_Ref()
    this.m_indexBuffer = null
  }

  override ReAcquireResources(): void {
    this.ReleaseResources()

    // allocate 4 triangles per smudge, each with 3 indices, and fill up the IB with static vertex indices that will be used for all smudges.
    this.m_indexBuffer = new DX8IndexBufferClass(SMUDGE_DRAW_SIZE * 4 * 3)
    const lockIdxBuffer = new IndexBufferClass_WriteLockClass(this.m_indexBuffer)
    const { u16, offset } = lockIdxBuffer.Get_Index_Array()
    // quad of 4 triangles:
    //	0-----3
    //  |\   /|
    //  |  4  |
    //	|/   \|
    //  1-----2
    // Top, right, bottom, left
    const triangles = [0, 4, 3, 3, 4, 2, 2, 4, 1, 1, 4, 0]
    for (let i = 0, ib = offset >> 1; i < SMUDGE_DRAW_SIZE; i++) for (const corner of triangles) u16[ib++] = i * 5 + corner
    lockIdxBuffer.destroy()
  }

  /** Copies what is drawn so far. The result is false if that does not work. */
  private Copy_Background(): boolean {
    const m_pDev = DX8Wrapper._Get_D3D_Device8()
    if (!m_pDev || FAILED(m_pDev.GetRenderTarget(surface))) return false
    const renderTarget = surface.value!
    renderTarget.GetDesc(desc)
    if (!this.m_backgroundTexture || this.m_backgroundWidth !== desc.Width || this.m_backgroundHeight !== desc.Height || this.m_backgroundFormat !== desc.Format) {
      this.m_backgroundTexture?.Release()
      this.m_backgroundTexture = null
      if (!FAILED(m_pDev.CreateTexture(desc.Width, desc.Height, 1, D3DUSAGE_RENDERTARGET, desc.Format, D3DPOOL_DEFAULT, texture))) this.m_backgroundTexture = texture.value
      this.m_backgroundWidth = desc.Width
      this.m_backgroundHeight = desc.Height
      this.m_backgroundFormat = desc.Format
    }
    if (this.m_backgroundTexture) {
      this.m_backgroundTexture.GetSurfaceLevel(0, surface)
      m_pDev.CopyRects(renderTarget, null, 0, surface.value!, null)
      surface.value!.Release()
    }
    renderTarget.Release()
    return this.m_backgroundTexture !== null
  }

  render(rinfo: RenderInfoClass): void {
    let count = 0
    for (const set of this.m_usedSmudgeSetList) count += set.getUsedSmudgeCount()
    if (!count) return // nothing to render.

    // make sure background particles have finished drawing.
    SortingRendererClass.Flush() // draw sorted translucent polys like particles.
    if (!this.Copy_Background()) return

    const camera = rinfo.Camera
    camera.Get_View_Matrix(view)
    camera.Get_Projection_Matrix(proj)

    const texClampX = G.TheTacticalView!.getWidth() / this.m_backgroundWidth
    const texClampY = G.TheTacticalView!.getHeight() / this.m_backgroundHeight
    const texScaleX = texClampX * 0.5
    const texScaleY = texClampY * 0.5

    // Do a first pass over the smudges to fill in their view-space positions and screen uv coordinates.
    for (const set of this.m_usedSmudgeSetList) {
      const smudges = set.getUsedSmudgeList()
      for (let n = 0; n < set.getUsedSmudgeCount(); n++) {
        const smudge = smudges[n]!
        // Get view-space center
        Matrix3D.Transform_Vector(view, smudge.m_pos, vsVert)
        const verts = smudge.m_verts
        const center = verts[4]!
        center.pos.set(vsVert)

        const half = smudge.m_size * 0.5
        for (let i = 0; i < 4; i++) {
          const { pos, uv } = verts[i]!
          pos.Set(vsVert.X + (i > 1 ? half : -half), vsVert.Y + (i === 0 || i === 3 ? half : -half), vsVert.Z)
          // Get uv coordinates for each vertex: from camera space, which is -1,-1 (bottom-left) to 1,1 (top-right), to uv space: 0,0 (top-left), 1,1 (bottom-right)
          ssVert.Set(pos.X, pos.Y, pos.Z, 1)
          Matrix4x4.Transform_Vector_Matrix4x4_Vector4_Vector4(proj, ssVert, ssVert)
          uv.Set((ssVert.X / ssVert.W + 1) * texScaleX, (1 - ssVert.Y / ssVert.W) * texScaleY)
          // Clamp coordinates so we're not referencing texels outside the view.
          if (uv.X > texClampX || uv.X < 0) smudge.m_offset.X = 0
          if (uv.Y > texClampY || uv.Y < 0) smudge.m_offset.Y = 0
        }

        // Finish center vertex. Get uv coordinates by interpolating corner uv coordinates and applying desired offset. The C++ takes the X of the offset twice.
        const uv0 = verts[0]!.uv
        center.uv.Set(uv0.X + (verts[3]!.uv.X - uv0.X) * (0.5 + smudge.m_offset.X), uv0.Y + (verts[1]!.uv.Y - uv0.Y) * (0.5 + smudge.m_offset.X))
      }
    }

    DX8Wrapper.Get_Transform(D3DTS_VIEW, old_view)
    DX8Wrapper.Set_Transform(D3DTS_WORLD, identity)
    DX8Wrapper.Set_Transform(D3DTS_VIEW, identity)
    DX8Wrapper.Set_Index_Buffer(this.m_indexBuffer, 0)
    DX8Wrapper.Set_Shader(ShaderClass._PresetAlphaShader)
    DX8Wrapper.Set_Texture(0, null)
    DX8Wrapper.Set_Material(VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE))
    DX8Wrapper.Apply_Render_State_Changes()

    DX8Wrapper.Set_DX8_Texture(0, this.m_backgroundTexture)
    // Need these states in case texture is non-power-of-2
    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_ADDRESSU, D3DTADDRESS_CLAMP)
    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_ADDRESSV, D3DTADDRESS_CLAMP)
    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_MAGFILTER, D3DTEXF_LINEAR)
    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_MINFILTER, D3DTEXF_LINEAR)
    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_MIPFILTER, D3DTEXF_NONE)
    // Disable reading texture alpha since it's undefined.
    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_ALPHAOP, D3DTOP_SELECTARG2)

    const { SIZE, diffuse, u1, v1 } = VertexFormatXYZNDUV2
    for (const set of this.m_usedSmudgeSetList) {
      const smudges = set.getUsedSmudgeList()
      // keep drawing smudges until we run out.
      for (let first = 0; first < set.getUsedSmudgeCount(); first += SMUDGE_DRAW_SIZE) {
        const batch = Math.min(set.getUsedSmudgeCount() - first, SMUDGE_DRAW_SIZE)
        const vb_access = new DynamicVBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, dynamic_fvf_type, batch * 5) // allocate 5 verts per smudge.
        const lock = new DynamicVBAccessClass_WriteLockClass(vb_access)
        const { f32, u32, offset } = lock.Get_Formatted_Vertex_Array()
        let v = offset >> 2
        for (let n = first; n < first + batch; n++) {
          const smudge = smudges[n]!
          for (let i = 0; i < 5; i++, v += SIZE) {
            const { pos, uv } = smudge.m_verts[i]!
            f32[v] = pos.X
            f32[v + 1] = pos.Y
            f32[v + 2] = pos.Z
            // Only the center is seen.
            u32[v + diffuse] = i === 4 ? (Math.trunc(smudge.m_opacity * 255) << 24) | THE_COLOR : THE_COLOR
            f32[v + u1] = uv.X
            f32[v + v1] = uv.Y
          }
        }
        lock.destroy()

        DX8Wrapper.Set_Vertex_Buffer_DynamicVBAccessClass(vb_access)
        DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, batch * 4, 0, batch * 5)
        vb_access.destroy()
      }
    }

    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_COLOROP, D3DTOP_MODULATE)
    DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_ALPHAOP, D3DTOP_MODULATE)
    DX8Wrapper.Set_DX8_Texture(0, null)
    // The C++ leaves the view as it is here.
    DX8Wrapper.Set_Transform(D3DTS_VIEW, old_view)
  }
}
