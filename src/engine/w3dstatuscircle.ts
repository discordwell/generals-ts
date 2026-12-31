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

// Translated to TypeScript and changed: W3DStatusCircle.h, W3DStatusCircle.cpp.

import {
  D3DBLENDOP_ADD, D3DBLENDOP_REVSUBTRACT, D3DBLEND_DESTCOLOR, D3DBLEND_SRCCOLOR, D3DBLEND_ZERO, D3DRS_BLENDOP, D3DRS_DESTBLEND, D3DRS_SRCBLEND, D3DTS_WORLD, DX8IndexBufferClass,
  DX8VertexBufferClass, DX8Wrapper, DX8_FVF_XYZDUV1, G, GAME_SHELL, IndexBufferClass_WriteLockClass, Matrix3D, PI, RenderObjClass, SHADE_CNST, ScriptEngine_TFade, ShaderClass,
  ShaderClass_AlphaTestType, ShaderClass_ColorMaskType, ShaderClass_CullModeType, ShaderClass_DepthCompareType, ShaderClass_DepthMaskType, ShaderClass_DetailAlphaFuncType,
  ShaderClass_DetailColorFuncType, ShaderClass_DstBlendFuncType, ShaderClass_FogFuncType, ShaderClass_PriGradientType, ShaderClass_SecGradientType, ShaderClass_SrcBlendFuncType,
  ShaderClass_TexturingType, Vector3, VertexBufferClass_WriteLockClass, VertexMaterialClass, VertexMaterialClass_PresetType, WWMath,
  type AABoxClass, type RenderInfoClass, type SphereClass,
} from './all.ts'

const shade = (src: number, dst: number, gradient: number): number =>
  SHADE_CNST(ShaderClass_DepthCompareType.PASS_ALWAYS, ShaderClass_DepthMaskType.DEPTH_WRITE_DISABLE, ShaderClass_ColorMaskType.COLOR_WRITE_ENABLE, src, dst, ShaderClass_FogFuncType.FOG_DISABLE,
    gradient, ShaderClass_SecGradientType.SECONDARY_GRADIENT_DISABLE, ShaderClass_TexturingType.TEXTURING_ENABLE, ShaderClass_AlphaTestType.ALPHATEST_DISABLE,
    ShaderClass_CullModeType.CULL_MODE_ENABLE, ShaderClass_DetailColorFuncType.DETAILCOLOR_DISABLE, ShaderClass_DetailAlphaFuncType.DETAILALPHA_DISABLE)
/** Texturing, no zbuffer, disabled zbuffer write, primary gradient, alpha blending */
const SC_ALPHA = shade(ShaderClass_SrcBlendFuncType.SRCBLEND_SRC_ALPHA, ShaderClass_DstBlendFuncType.DSTBLEND_ONE_MINUS_SRC_ALPHA, ShaderClass_PriGradientType.GRADIENT_MODULATE)
/** Texturing, no zbuffer, disabled zbuffer write, no gradient, add src to dest. */
const SC_ADD = shade(ShaderClass_SrcBlendFuncType.SRCBLEND_ONE, ShaderClass_DstBlendFuncType.DSTBLEND_ONE, ShaderClass_PriGradientType.GRADIENT_DISABLE)

const NUM_TRI = 20
const VERTEX = 6
/** Two triangles that cover the screen */
const SCREEN = [-1, -1, 1, 1, -1, 1, -1, -1, 1, -1, 1, 1]

/** The dot in the colour of the player's team, and the fades of the whole picture that a script makes */
export class W3DStatusCircle extends RenderObjClass {
  private static m_diffuse = 255 // blue.
  private static m_needUpdate = false
  private m_indexBuffer: DX8IndexBufferClass | null = null
  private m_vertexMaterialClass: VertexMaterialClass | null = null
  /** collection of vertexes that make the circle. */
  private m_vertexBufferCircle: DX8VertexBufferClass | null = null
  /** 2 triangle quad that covers the screen. */
  private m_vertexBufferScreen: DX8VertexBufferClass | null = null
  private readonly m_shaderClass = new ShaderClass(SC_ALPHA)
  private readonly m_shaderAdd = new ShaderClass(SC_ADD)
  private readonly tm = new Matrix3D(true)

  static setColor(r: number, g: number, b: number): void {
    W3DStatusCircle.m_needUpdate = true
    W3DStatusCircle.m_diffuse = b + (g << 8) + (r << 16)
  }

  override destroy(): void {
    this.freeMapResources()
    super.destroy()
  }

  override Clone(): RenderObjClass { return new W3DStatusCircle() }

  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void {
    const center = new Vector3(500, 500, 0)
    sphere.Init(center, center.Length())
  }

  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { box.Init(new Vector3(0, 0, 0), new Vector3(1000, 1000, 1000)) }

  freeMapResources(): void {
    this.m_indexBuffer?.Release_Ref()
    this.m_vertexBufferScreen?.Release_Ref()
    this.m_vertexBufferCircle?.Release_Ref()
    this.m_vertexMaterialClass?.Release_Ref()
    this.m_indexBuffer = this.m_vertexBufferScreen = this.m_vertexBufferCircle = this.m_vertexMaterialClass = null
  }

  private initData(): void {
    W3DStatusCircle.m_needUpdate = true
    this.freeMapResources() // free old data and ib/vb

    this.m_indexBuffer = new DX8IndexBufferClass(NUM_TRI * 3)
    const lock = new IndexBufferClass_WriteLockClass(this.m_indexBuffer)
    const ib = lock.Get_Index_Array()
    for (let i = 0; i < 3 * NUM_TRI; i++) ib.u16[(ib.offset >> 1) + i] = i
    lock.destroy()

    this.m_vertexBufferCircle = new DX8VertexBufferClass(DX8_FVF_XYZDUV1, NUM_TRI * 3)
    this.m_vertexBufferScreen = new DX8VertexBufferClass(DX8_FVF_XYZDUV1, 2 * 3)
    // go with a preset material for now.
    this.m_vertexMaterialClass = VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE)
  }

  /** puts a circle with a team color vertex buffer. */
  private updateCircleVB(): void {
    W3DStatusCircle.m_needUpdate = false
    const theRadius = 0.02
    const theAlpha = 127
    const diffuse = W3DStatusCircle.m_diffuse + (theAlpha << 24) // b g<<8 r<<16 a<<24.
    const lock = new VertexBufferClass_WriteLockClass(this.m_vertexBufferCircle!)
    const { f32, u32, offset } = lock.Get_Vertex_Array()
    for (let i = 0, o = offset >> 2; i < NUM_TRI; i++) {
      for (let k = 0; k < 3; k++, o += VERTEX) {
        const angle = ((i + k - 1) % NUM_TRI) * ((2 * PI) / NUM_TRI)
        f32[o] = k ? theRadius * WWMath.Cosf(angle) : 0
        f32[o + 1] = k ? theRadius * WWMath.Sinf(angle) : 0
        f32[o + 2] = 0
        u32[o + 3] = diffuse
        f32[o + 4] = f32[o + 5] = 0
      }
    }
    lock.destroy()
  }

  private updateScreenVB(diffuse: number): void {
    W3DStatusCircle.m_needUpdate = false
    const lock = new VertexBufferClass_WriteLockClass(this.m_vertexBufferScreen!)
    const { f32, u32, offset } = lock.Get_Vertex_Array()
    for (let i = 0, o = offset >> 2; i < 6; i++, o += VERTEX) {
      f32[o] = SCREEN[2 * i]!
      f32[o + 1] = SCREEN[2 * i + 1]!
      f32[o + 2] = 0
      u32[o + 3] = diffuse
      f32[o + 4] = f32[o + 5] = 0
    }
    lock.destroy()
  }

  override Render(_rinfo: RenderInfoClass): void {
    const { tm } = this
    if (!G.TheGameLogic!.isInGame() || G.TheGameLogic!.getGameMode() === GAME_SHELL) return
    if (!this.m_indexBuffer) this.initData()

    const fade = G.TheScriptEngine!.getFade()
    const { m_showTeamDot } = G.TheWritableGlobalData!
    if (!m_showTeamDot && fade === ScriptEngine_TFade.FADE_NONE) return
    // Apply the shader and material
    DX8Wrapper.Set_Material(this.m_vertexMaterialClass)
    DX8Wrapper.Set_Texture(0, null)
    DX8Wrapper.Set_Index_Buffer(this.m_indexBuffer, 0)

    if (m_showTeamDot) {
      if (W3DStatusCircle.m_needUpdate) this.updateCircleVB()
      DX8Wrapper.Set_Shader(this.m_shaderClass)
      DX8Wrapper.Set_Vertex_Buffer(this.m_vertexBufferCircle)
      tm.Make_Identity()
      tm.Set_Translation(new Vector3(0.95, 0.67, 0))
      DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, tm)
      DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, NUM_TRI, 0, NUM_TRI * 3)
    }
    if (fade === ScriptEngine_TFade.FADE_NONE) return

    const draw = (): void => DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, 2, 0, 2 * 3)
    const clr = Math.trunc(255 * G.TheScriptEngine!.getFadeValue())
    this.updateScreenVB((0xff << 24) | (clr << 16) | (clr << 8) | clr)
    tm.Make_Identity()
    DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, tm)
    DX8Wrapper.Set_Shader(this.m_shaderAdd)
    DX8Wrapper.Set_Vertex_Buffer(this.m_vertexBufferScreen)
    DX8Wrapper.Apply_Render_State_Changes()
    switch (fade) {
      default:
      case ScriptEngine_TFade.FADE_ADD:
        draw()
        break
      case ScriptEngine_TFade.FADE_SUBTRACT:
        DX8Wrapper.Set_DX8_Render_State(D3DRS_BLENDOP, D3DBLENDOP_REVSUBTRACT)
        draw()
        DX8Wrapper.Set_DX8_Render_State(D3DRS_BLENDOP, D3DBLENDOP_ADD)
        break
      case ScriptEngine_TFade.FADE_SATURATE:
        // 4x multiply
        DX8Wrapper.Set_DX8_Render_State(D3DRS_SRCBLEND, D3DBLEND_DESTCOLOR)
        DX8Wrapper.Set_DX8_Render_State(D3DRS_DESTBLEND, D3DBLEND_SRCCOLOR)
        draw()
        draw()
        break
      case ScriptEngine_TFade.FADE_MULTIPLY:
        // Straight multiply
        DX8Wrapper.Set_DX8_Render_State(D3DRS_SRCBLEND, D3DBLEND_ZERO)
        DX8Wrapper.Set_DX8_Render_State(D3DRS_DESTBLEND, D3DBLEND_SRCCOLOR)
        draw()
        break
    }
    ShaderClass.Invalidate()
  }
}
