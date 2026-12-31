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

// Translated to TypeScript and changed: render2d.cpp and render2d.h. Left out: Render2DTextClass, which draws with the older fonts of Font3DInstanceClass, and the functions of Render2DClass that
// nobody calls (Add_Quad_Backfaced, Add_Quad_VGradient, Force_Alpha, Force_Color, Get_Color_Array).
//
// The four lists of the C++ for the corners are two here: x, y, u and v of each corner lie side by side.

import {
  BUFFER_TYPE_DYNAMIC_DX8, D3DRS_TEXTUREFACTOR, D3DTA_ALPHAREPLICATE, D3DTA_CURRENT, D3DTA_TEXTURE, D3DTA_TFACTOR, D3DTOP_DOTPRODUCT3, D3DTOP_MULTIPLYADD, D3DTSS_COLORARG0,
  D3DTSS_COLORARG1, D3DTSS_COLORARG2, D3DTSS_COLOROP, D3DTS_PROJECTION, D3DTS_VIEW, D3DVIEWPORT8, DX8Wrapper, DynamicIBAccessClass, DynamicIBAccessClass_WriteLockClass, DynamicVBAccessClass,
  DynamicVBAccessClass_WriteLockClass, MIP_LEVELS_1, Matrix4x4, RectClass, ShaderClass, ShaderClass_DepthCompareType, ShaderClass_DepthMaskType, ShaderClass_DstBlendFuncType,
  ShaderClass_FogFuncType, ShaderClass_PriGradientType, ShaderClass_SrcBlendFuncType, ShaderClass_TexturingType, type TextureClass, Vector2, VertexMaterialClass, VertexMaterialClass_PresetType,
  WW3D, WW3DAssetManager, dynamic_fvf_type, ref,
} from './all.ts'

const fround = Math.fround

const corner_offset = new Vector2()
const WHOLE = new RectClass(0, 0, 1, 1)
const fill_rect = new RectClass()
const width = ref(0)
const height = ref(0)
const bits = ref(0)
const windowed = ref(false)

export class Render2DClass {
  /** in pixels */
  private static readonly ScreenResolution = new RectClass(0, 0, 0, 0)

  private readonly CoordinateScale = new Vector2(1, 1)
  private readonly CoordinateOffset = new Vector2(0, 0)
  private readonly BiasedCoordinateOffset = new Vector2(0, 0)
  private Texture: TextureClass | null = null
  private readonly Shader = Render2DClass.Get_Default_Shader()
  private IsHidden = false
  private IsGrayScale = false
  private ZValue = 0

  private VertexCount = 0
  private Vertices = new Float32Array(16 * 4)
  private Colors = new Uint32Array(16)
  private IndexCount = 0
  private Indices = new Uint16Array(24)

  constructor(tex: TextureClass | null = null) { this.Set_Texture(tex) }
  destroy(): void {
    this.Texture?.Release_Ref()
    this.Texture = null
  }

  static Set_Screen_Resolution(screen: RectClass): void { Render2DClass.ScreenResolution.set(screen) }
  static Get_Screen_Resolution(): RectClass { return Render2DClass.ScreenResolution }

  static Get_Default_Shader(): ShaderClass {
    const shader = new ShaderClass()

    shader.Set_Depth_Mask(ShaderClass_DepthMaskType.DEPTH_WRITE_DISABLE)
    shader.Set_Depth_Compare(ShaderClass_DepthCompareType.PASS_ALWAYS)
    shader.Set_Dst_Blend_Func(ShaderClass_DstBlendFuncType.DSTBLEND_ONE_MINUS_SRC_ALPHA)
    shader.Set_Src_Blend_Func(ShaderClass_SrcBlendFuncType.SRCBLEND_SRC_ALPHA)
    shader.Set_Fog_Func(ShaderClass_FogFuncType.FOG_DISABLE)
    shader.Set_Primary_Gradient(ShaderClass_PriGradientType.GRADIENT_MODULATE)
    shader.Set_Texturing(ShaderClass_TexturingType.TEXTURING_ENABLE)

    return shader
  }
  Get_Shader(): ShaderClass { return this.Shader }

  Reset(): void {
    this.VertexCount = 0
    this.IndexCount = 0

    this.Update_Bias() // Keep the bias updated
  }

  Set_Texture(tex: TextureClass | null): void {
    tex?.Add_Ref()
    this.Texture?.Release_Ref()
    this.Texture = tex
  }
  Peek_Texture(): TextureClass | null { return this.Texture }
  Set_Texture_char(filename: string): void {
    const tex = WW3DAssetManager.Get_Instance()!.Get_Texture(filename, MIP_LEVELS_1)
    this.Set_Texture(tex)
    tex?.Release_Ref()
  }

  Set_Hidden(hide: boolean): void { this.IsHidden = hide }
  /** Z-value support (this is usefull for playing tricks with the z-buffer) */
  Set_Z_Value(z_value: number): void { this.ZValue = z_value }

  /** added for generals to draw disabled button states - MW */
  Enable_Grayscale(b: boolean): void { this.IsGrayScale = b }

  Enable_Alpha(b: boolean): void {
    this.IsGrayScale = false
    this.Shader.Set_Dst_Blend_Func(b ? ShaderClass_DstBlendFuncType.DSTBLEND_ONE_MINUS_SRC_ALPHA : ShaderClass_DstBlendFuncType.DSTBLEND_ZERO)
    this.Shader.Set_Src_Blend_Func(b ? ShaderClass_SrcBlendFuncType.SRCBLEND_SRC_ALPHA : ShaderClass_SrcBlendFuncType.SRCBLEND_ONE)
  }

  Enable_Additive(b: boolean): void {
    this.IsGrayScale = false
    this.Shader.Set_Dst_Blend_Func(b ? ShaderClass_DstBlendFuncType.DSTBLEND_ONE : ShaderClass_DstBlendFuncType.DSTBLEND_ZERO)
    this.Shader.Set_Src_Blend_Func(ShaderClass_SrcBlendFuncType.SRCBLEND_ONE)
  }

  Enable_Texturing(b: boolean): void { this.Shader.Set_Texturing(b ? ShaderClass_TexturingType.TEXTURING_ENABLE : ShaderClass_TexturingType.TEXTURING_DISABLE) }

  Set_Coordinate_Range(range: RectClass): void {
    const { CoordinateScale, CoordinateOffset } = this
    // default range is (-1,1)-(1,-1)
    CoordinateScale.X = fround(2 / range.Width())
    CoordinateScale.Y = fround(-2 / range.Height())
    CoordinateOffset.X = fround(-fround(CoordinateScale.X * range.Left) - 1)
    CoordinateOffset.Y = fround(-fround(CoordinateScale.Y * range.Top) + 1)

    this.Update_Bias()
  }

  private Update_Bias(): void {
    const { BiasedCoordinateOffset } = this
    BiasedCoordinateOffset.set(this.CoordinateOffset)

    // Global bais setting: offset by -0.5,-0.5 in pixels, converted to (-1,1)-(1,-1) units
    if (WW3D.Is_Screen_UV_Biased()) {
      const { ScreenResolution } = Render2DClass
      BiasedCoordinateOffset.X = fround(BiasedCoordinateOffset.X + fround(-0.5 / fround(ScreenResolution.Width() * 0.5)))
      BiasedCoordinateOffset.Y = fround(BiasedCoordinateOffset.Y + fround(-0.5 / fround(ScreenResolution.Height() * -0.5)))
    }
  }

  /** Move all verts */
  Move(move: Vector2): void {
    const x = fround(move.X * this.CoordinateScale.X)
    const y = fround(move.Y * this.CoordinateScale.Y)
    const { Vertices } = this
    for (let i = 0, end = this.VertexCount * 4; i < end; i += 4) {
      Vertices[i]! += x
      Vertices[i + 1]! += y
    }
  }

  /** Convert_Vert must convert from the convention defined by Set_Coordinate_Range into the convention (-1,1)-(1,-1), which is needed by the renderer. */
  private Add_Vertex(x: number, y: number, u: number, v: number, color: number): void {
    if (this.VertexCount === this.Colors.length) {
      const { Vertices, Colors } = this
      this.Vertices = new Float32Array(Vertices.length * 2)
      this.Vertices.set(Vertices)
      this.Colors = new Uint32Array(Colors.length * 2)
      this.Colors.set(Colors)
    }
    const { Vertices, CoordinateScale, BiasedCoordinateOffset } = this
    const at = this.VertexCount * 4
    Vertices[at] = fround(x * CoordinateScale.X) + BiasedCoordinateOffset.X
    Vertices[at + 1] = fround(y * CoordinateScale.Y) + BiasedCoordinateOffset.Y
    Vertices[at + 2] = u
    Vertices[at + 3] = v
    this.Colors[this.VertexCount++] = color
  }

  private Add_Triangle(a: number, b: number, c: number): void {
    if (this.IndexCount + 3 > this.Indices.length) {
      const { Indices } = this
      this.Indices = new Uint16Array(Indices.length * 2)
      this.Indices.set(Indices)
    }
    this.Indices[this.IndexCount++] = a
    this.Indices[this.IndexCount++] = b
    this.Indices[this.IndexCount++] = c
  }

  private Internal_Add_Quad_Indicies(start_vert_index: number): void {
    if (this.CoordinateScale.X * this.CoordinateScale.Y > 0) {
      this.Add_Triangle(start_vert_index + 1, start_vert_index, start_vert_index + 2)
      this.Add_Triangle(start_vert_index + 1, start_vert_index + 2, start_vert_index + 3)
    } else {
      this.Add_Triangle(start_vert_index, start_vert_index + 1, start_vert_index + 2)
      this.Add_Triangle(start_vert_index + 2, start_vert_index + 1, start_vert_index + 3)
    }
  }

  Add_Quad(v0: Vector2, v1: Vector2, v2: Vector2, v3: Vector2, uv: RectClass, color = 0xffffffff): void { this.Add_Quad_HGradient(v0, v1, v2, v3, uv, color, color) }
  Add_Quad_Vector2_Vector2_Vector2_Vector2_unsignedlong(v0: Vector2, v1: Vector2, v2: Vector2, v3: Vector2, color = 0xffffffff): void {
    this.Add_Quad_HGradient(v0, v1, v2, v3, WHOLE, color, color)
  }
  Add_Quad_HGradient(v0: Vector2, v1: Vector2, v2: Vector2, v3: Vector2, uv: RectClass, left_color: number, right_color: number): void {
    this.Internal_Add_Quad_Indicies(this.VertexCount)
    this.Add_Vertex(v0.X, v0.Y, uv.Left, uv.Top, left_color)
    this.Add_Vertex(v1.X, v1.Y, uv.Left, uv.Bottom, left_color)
    this.Add_Vertex(v2.X, v2.Y, uv.Right, uv.Top, right_color)
    this.Add_Vertex(v3.X, v3.Y, uv.Right, uv.Bottom, right_color)
  }
  Add_Quad_RectClass_RectClass_unsignedlong(screen: RectClass, uv: RectClass, color = 0xffffffff): void {
    this.Internal_Add_Quad_Indicies(this.VertexCount)
    this.Add_Vertex(screen.Left, screen.Top, uv.Left, uv.Top, color)
    this.Add_Vertex(screen.Left, screen.Bottom, uv.Left, uv.Bottom, color)
    this.Add_Vertex(screen.Right, screen.Top, uv.Right, uv.Top, color)
    this.Add_Vertex(screen.Right, screen.Bottom, uv.Right, uv.Bottom, color)
  }
  Add_Quad_RectClass_unsignedlong(screen: RectClass, color = 0xffffffff): void { this.Add_Quad_RectClass_RectClass_unsignedlong(screen, WHOLE, color) }

  Add_Tri(v0: Vector2, v1: Vector2, v2: Vector2, uv0: Vector2, uv1: Vector2, uv2: Vector2, color = 0xffffffff): void {
    const old_vert_count = this.VertexCount
    this.Add_Vertex(v0.X, v0.Y, uv0.X, uv0.Y, color)
    this.Add_Vertex(v1.X, v1.Y, uv1.X, uv1.Y, color)
    this.Add_Vertex(v2.X, v2.Y, uv2.X, uv2.Y, color)
    this.Add_Triangle(old_vert_count, old_vert_count + 1, old_vert_count + 2)
  }

  Add_Line(a: Vector2, b: Vector2, width: number, color = 0xffffffff): void { this.Internal_Add_Line(a.X, a.Y, b.X, b.Y, width, WHOLE, color, color) }
  Add_Line_Vector2_Vector2_float_RectClass_unsignedlong(a: Vector2, b: Vector2, width: number, uv: RectClass, color = 0xffffffff): void {
    this.Internal_Add_Line(a.X, a.Y, b.X, b.Y, width, uv, color, color)
  }
  Add_Line_Vector2_Vector2_float_unsignedlong_unsignedlong(a: Vector2, b: Vector2, width: number, color: number, color2: number): void {
    this.Internal_Add_Line(a.X, a.Y, b.X, b.Y, width, WHOLE, color, color2)
  }
  Add_Line_Vector2_Vector2_float_RectClass_unsignedlong_unsignedlong(a: Vector2, b: Vector2, width: number, uv: RectClass, color: number, color2: number): void {
    this.Internal_Add_Line(a.X, a.Y, b.X, b.Y, width, uv, color, color2)
  }
  private Internal_Add_Line(ax: number, ay: number, bx: number, by: number, width: number, uv: RectClass, color: number, color2: number): void {
    // get line relative to b, rotate 90, and scale to length width/2
    corner_offset.Set(fround(ay - by), -fround(ax - bx))
    corner_offset.Normalize()
    corner_offset.timesEquals(fround(width / 2))
    const { X, Y } = corner_offset

    this.Internal_Add_Quad_Indicies(this.VertexCount)
    this.Add_Vertex(fround(ax - X), fround(ay - Y), uv.Left, uv.Top, color)
    this.Add_Vertex(fround(ax + X), fround(ay + Y), uv.Left, uv.Bottom, color)
    this.Add_Vertex(fround(bx - X), fround(by - Y), uv.Right, uv.Top, color2)
    this.Add_Vertex(fround(bx + X), fround(by + Y), uv.Right, uv.Bottom, color2)
  }

  Add_Rect(rect: RectClass, border_width = 1, border_color = 0xff000000, fill_color = 0xffffffff): void {
    // First add the outline
    if (border_width > 0) this.Add_Outline(rect, border_width, border_color)

    // Next, fill the contents
    fill_rect.set(rect)
    if (border_width > 0) {
      fill_rect.Left = fround(fill_rect.Left + fround(border_width + 1))
      fill_rect.Top = fround(fill_rect.Top + fround(border_width + 1))
      fill_rect.Right = fround(fill_rect.Right - fround(border_width - 1))
      fill_rect.Bottom = fround(fill_rect.Bottom - fround(border_width - 1))
    }
    this.Add_Quad_RectClass_unsignedlong(fill_rect, fill_color)
  }

  /** Pretty straight forward, simply add the four side of the rectangle as lines. The C++ can take a uv, which it does not use. */
  Add_Outline(rect: RectClass, width = 1, color = 0xffffffff): void {
    const { Left, Top, Right, Bottom } = rect
    this.Internal_Add_Line(fround(Left + 1), Bottom, fround(Left + 1), fround(Top + 1), width, WHOLE, color, color)
    this.Internal_Add_Line(Left, fround(Top + 1), fround(Right - 1), fround(Top + 1), width, WHOLE, color, color)
    this.Internal_Add_Line(Right, Top, Right, fround(Bottom - 1), width, WHOLE, color, color)
    this.Internal_Add_Line(Right, Bottom, fround(Left + 1), Bottom, width, WHOLE, color, color)
  }

  Render(): void {
    const { IndexCount, VertexCount } = this
    if (!IndexCount || this.IsHidden) return

    // save the view and projection matrices since we're nuking them
    DX8Wrapper.Get_Transform(D3DTS_VIEW, view)
    DX8Wrapper.Get_Transform(D3DTS_PROJECTION, proj)

    // Configure the viewport for entire screen
    WW3D.Get_Device_Resolution(width, height, bits, windowed)
    vp.Width = width.value
    vp.Height = height.value
    DX8Wrapper.Set_Viewport(vp)
    DX8Wrapper.Set_Texture(0, this.Texture)

    const vm = VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE)
    DX8Wrapper.Set_Material(vm)
    vm.Release_Ref()

    DX8Wrapper.Set_World_Identity()
    DX8Wrapper.Set_View_Identity()
    DX8Wrapper.Set_Transform(D3DTS_PROJECTION, identity)

    const vb = new DynamicVBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, dynamic_fvf_type, VertexCount)
    {
      const Lock = new DynamicVBAccessClass_WriteLockClass(vb)
      const { f32, u32, offset } = Lock.Get_Formatted_Vertex_Array()
      const fi = vb.FVF_Info()
      const stride = fi.Get_FVF_Size() >> 2
      const diffuse = fi.Get_Diffuse_Offset() >> 2
      const tex = fi.Get_Tex_Offset(0) >> 2
      const { Vertices, Colors, ZValue } = this
      for (let i = 0, from = 0, to = (offset + fi.Get_Location_Offset()) >> 2; i < VertexCount; i++, from += 4, to += stride) {
        f32[to] = Vertices[from]!
        f32[to + 1] = Vertices[from + 1]!
        f32[to + 2] = ZValue
        u32[to + diffuse] = Colors[i]!
        f32[to + tex] = Vertices[from + 2]!
        f32[to + tex + 1] = Vertices[from + 3]!
      }
      Lock.destroy()
    }

    const ib = new DynamicIBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, IndexCount)
    {
      const Lock = new DynamicIBAccessClass_WriteLockClass(ib)
      const { u16, offset } = Lock.Get_Index_Array()
      const { Indices } = this
      for (let i = 0, to = offset >> 1; i < IndexCount; i++) u16[to + i] = Indices[i]!
      Lock.destroy()
    }

    DX8Wrapper.Set_Vertex_Buffer_DynamicVBAccessClass(vb)
    DX8Wrapper.Set_Index_Buffer_DynamicIBAccessClass_unsignedshort(ib, 0)

    if (this.IsGrayScale) {
      // special case added to draw grayscale non-alpha blended images. Override W3D states with customizations for grayscale. The C++ has another way for cards without D3DTOP_DOTPRODUCT3.
      DX8Wrapper.Set_Shader(ShaderClass._PresetOpaqueShader)
      DX8Wrapper.Apply_Render_State_Changes() // force update of all regular W3D states.
      DX8Wrapper.Set_DX8_Render_State(D3DRS_TEXTUREFACTOR, 0x80a5ca8e)
      DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_COLORARG0, D3DTA_TFACTOR | D3DTA_ALPHAREPLICATE)
      DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_COLORARG1, D3DTA_TEXTURE)
      DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_COLORARG2, D3DTA_TFACTOR | D3DTA_ALPHAREPLICATE)
      DX8Wrapper.Set_DX8_Texture_Stage_State(0, D3DTSS_COLOROP, D3DTOP_MULTIPLYADD)

      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_COLORARG1, D3DTA_CURRENT)
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_COLORARG2, D3DTA_TFACTOR)
      DX8Wrapper.Set_DX8_Texture_Stage_State(1, D3DTSS_COLOROP, D3DTOP_DOTPRODUCT3)
    } else DX8Wrapper.Set_Shader(this.Shader)
    DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, IndexCount / 3, 0, VertexCount)

    DX8Wrapper.Set_Transform(D3DTS_VIEW, view)
    DX8Wrapper.Set_Transform(D3DTS_PROJECTION, proj)
    if (this.IsGrayScale) ShaderClass.Invalidate() // force both stages to be reset.

    vb.destroy()
    ib.destroy()
  }
}

const view = new Matrix4x4()
const proj = new Matrix4x4()
const identity = new Matrix4x4(true)
const vp = new D3DVIEWPORT8()
