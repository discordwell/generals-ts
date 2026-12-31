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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/render2d.h. Take this line away when the file is translated.

import { ShaderClass, TextureClass, Vector2, blank, untranslated } from './all.ts'

export class Render2DClass {
  CoordinateScale: Vector2 = blank(() => new Vector2())
  CoordinateOffset: Vector2 = blank(() => new Vector2())
  BiasedCoordinateOffset: Vector2 = blank(() => new Vector2())
  Texture: TextureClass | null = null
  Shader: ShaderClass = blank(() => new ShaderClass())
  Indices: unknown = null
  PreAllocatedIndices: (number)[] = Array.from({ length: 60 }, () => 0)
  Vertices: unknown = null
  PreAllocatedVertices: (Vector2)[] = Array.from({ length: 60 }, () => blank(() => new Vector2()))
  UVCoordinates: unknown = null
  PreAllocatedUVCoordinates: (Vector2)[] = Array.from({ length: 60 }, () => blank(() => new Vector2()))
  Colors: unknown = null
  PreAllocatedColors: (number)[] = Array.from({ length: 60 }, () => 0)
  IsHidden: boolean = false
  IsGrayScale: boolean = false
  ZValue: number = 0
  static ScreenResolution: unknown = null
  constructor(tex?: TextureClass | null) { untranslated('Render2DClass::Render2DClass') }
  glueEnforcer(): number { return untranslated('Render2DClass::glueEnforcer') }
  destroy(): void { return untranslated('Render2DClass::~Render2DClass') }
  Reset(): void { return untranslated('Render2DClass::Reset') }
  Render(): void { return untranslated('Render2DClass::Render') }
  Set_Coordinate_Range(range: unknown): void { return untranslated('Render2DClass::Set_Coordinate_Range') }
  Set_Texture(tex: TextureClass | null): void { return untranslated('Render2DClass::Set_Texture') }
  Peek_Texture(): TextureClass | null { return untranslated('Render2DClass::Peek_Texture') }
  Set_Texture_char(filename: string | null): void { return untranslated('Render2DClass::Set_Texture(const char *)') }
  Enable_Additive(b: boolean): void { return untranslated('Render2DClass::Enable_Additive') }
  Enable_Alpha(b: boolean): void { return untranslated('Render2DClass::Enable_Alpha') }
  Enable_Grayscale(b: boolean): void { return untranslated('Render2DClass::Enable_Grayscale') }
  Enable_Texturing(b: boolean): void { return untranslated('Render2DClass::Enable_Texturing') }
  Get_Shader(): ShaderClass | null { return untranslated('Render2DClass::Get_Shader') }
  static Get_Default_Shader(): ShaderClass { return untranslated('Render2DClass::Get_Default_Shader') }
  Add_Quad(v0: Vector2, v1: Vector2, v2: Vector2, v3: Vector2, uv: unknown, color?: number): void { return untranslated('Render2DClass::Add_Quad') }
  Add_Quad_Backfaced(v0: Vector2, v1: Vector2, v2: Vector2, v3: Vector2, uv: unknown, color?: number): void { return untranslated('Render2DClass::Add_Quad_Backfaced') }
  Add_Quad_RectClass_RectClass_unsignedlong(screen: unknown, uv: unknown, color?: number): void { return untranslated('Render2DClass::Add_Quad(const RectClass &, const RectClass &, unsigned long)') }
  Add_Quad_Vector2_Vector2_Vector2_Vector2_unsignedlong(v0: Vector2, v1: Vector2, v2: Vector2, v3: Vector2, color?: number): void { return untranslated('Render2DClass::Add_Quad(const Vector2 &, const Vector2 &, const Vector2 &, const Vector2 &, unsigned long)') }
  Add_Quad_RectClass_unsignedlong(screen: unknown, color?: number): void { return untranslated('Render2DClass::Add_Quad(const RectClass &, unsigned long)') }
  Add_Quad_VGradient(v0: Vector2, v1: Vector2, v2: Vector2, v3: Vector2, uv: unknown, top_color: number, bottom_color: number): void { return untranslated('Render2DClass::Add_Quad_VGradient') }
  Add_Quad_VGradient_RectClass_unsignedlong_unsignedlong(screen: unknown, top_color: number, bottom_color: number): void { return untranslated('Render2DClass::Add_Quad_VGradient(const RectClass &, unsigned long, unsigned long)') }
  Add_Quad_HGradient(v0: Vector2, v1: Vector2, v2: Vector2, v3: Vector2, uv: unknown, left_color: number, right_color: number): void { return untranslated('Render2DClass::Add_Quad_HGradient') }
  Add_Quad_HGradient_RectClass_unsignedlong_unsignedlong(screen: unknown, left_color: number, right_color: number): void { return untranslated('Render2DClass::Add_Quad_HGradient(const RectClass &, unsigned long, unsigned long)') }
  Add_Tri(v0: Vector2, v1: Vector2, v2: Vector2, uv0: Vector2, uv1: Vector2, uv2: Vector2, color?: number): void { return untranslated('Render2DClass::Add_Tri') }
  Add_Line(a: Vector2, b: Vector2, width: number, color?: number): void { return untranslated('Render2DClass::Add_Line') }
  Add_Line_Vector2_Vector2_float_RectClass_unsignedlong(a: Vector2, b: Vector2, width: number, uv: unknown, color?: number): void { return untranslated('Render2DClass::Add_Line(const Vector2 &, const Vector2 &, float, const RectClass &, unsigned long)') }
  Add_Line_Vector2_Vector2_float_unsignedlong_unsignedlong(a: Vector2, b: Vector2, width: number, color: number, color2: number): void { return untranslated('Render2DClass::Add_Line(const Vector2 &, const Vector2 &, float, unsigned long, unsigned long)') }
  Add_Line_Vector2_Vector2_float_RectClass_unsignedlong_unsignedlong(a: Vector2, b: Vector2, width: number, uv: unknown, color: number, color2: number): void { return untranslated('Render2DClass::Add_Line(const Vector2 &, const Vector2 &, float, const RectClass &, unsigned long, unsigned long)') }
  Add_Outline(rect: unknown, width?: number, color?: number): void { return untranslated('Render2DClass::Add_Outline') }
  Add_Outline_RectClass_float_RectClass_unsignedlong(rect: unknown, width: number, uv: unknown, color?: number): void { return untranslated('Render2DClass::Add_Outline(const RectClass &, float, const RectClass &, unsigned long)') }
  Add_Rect(rect: unknown, border_width?: number, border_color?: number, fill_color?: number): void { return untranslated('Render2DClass::Add_Rect') }
  Set_Hidden(hide: boolean): void { return untranslated('Render2DClass::Set_Hidden') }
  Set_Z_Value(z_value: number): void { return untranslated('Render2DClass::Set_Z_Value') }
  Move(a: Vector2): void { return untranslated('Render2DClass::Move') }
  Force_Alpha(alpha: number): void { return untranslated('Render2DClass::Force_Alpha') }
  Force_Color(color: number): void { return untranslated('Render2DClass::Force_Color') }
  Get_Color_Array(): unknown { return untranslated('Render2DClass::Get_Color_Array') }
  static Set_Screen_Resolution(screen: unknown): void { return untranslated('Render2DClass::Set_Screen_Resolution') }
  static Get_Screen_Resolution(): unknown { return untranslated('Render2DClass::Get_Screen_Resolution') }
  Convert_Vert(v: Vector2): Vector2 { return untranslated('Render2DClass::Convert_Vert') }
  Convert_Vert_Vector2_Vector2(vert_out: Vector2, vert_in: Vector2): void { return untranslated('Render2DClass::Convert_Vert(Vector2 &, const Vector2 &)') }
  Convert_Vert_Vector2_float_float(vert_out: Vector2, x_in: number, y_in: number): void { return untranslated('Render2DClass::Convert_Vert(Vector2 &, float, float)') }
  Update_Bias(): void { return untranslated('Render2DClass::Update_Bias') }
  Internal_Add_Quad_Vertices(v0: Vector2, v1: Vector2, v2: Vector2, v3: Vector2): void { return untranslated('Render2DClass::Internal_Add_Quad_Vertices') }
  Internal_Add_Quad_Vertices_RectClass(screen: unknown): void { return untranslated('Render2DClass::Internal_Add_Quad_Vertices(const RectClass &)') }
  Internal_Add_Quad_UVs(uv: unknown): void { return untranslated('Render2DClass::Internal_Add_Quad_UVs') }
  Internal_Add_Quad_Colors(color: number): void { return untranslated('Render2DClass::Internal_Add_Quad_Colors') }
  Internal_Add_Quad_VColors(color1: number, color2: number): void { return untranslated('Render2DClass::Internal_Add_Quad_VColors') }
  Internal_Add_Quad_HColors(color1: number, color2: number): void { return untranslated('Render2DClass::Internal_Add_Quad_HColors') }
  Internal_Add_Quad_Indicies(start_vert_index: number, backfaced?: boolean): void { return untranslated('Render2DClass::Internal_Add_Quad_Indicies') }
}

export class Render2DTextClass extends Render2DClass {
  Font: unknown = null
  Location: Vector2 = blank(() => new Vector2())
  Cursor: Vector2 = blank(() => new Vector2())
  WrapWidth: number = 0
  DrawExtents: unknown = null
  TotalExtents: unknown = null
  BlockUV: unknown = null
  ClipRect: unknown = null
  IsClippedEnabled: boolean = false
  constructor(font?: unknown) { super(...([] as unknown as ConstructorParameters<typeof Render2DClass>)); untranslated('Render2DTextClass::Render2DTextClass') }
  override destroy(): void { return untranslated('Render2DTextClass::~Render2DTextClass') }
  override Reset(): void { return untranslated('Render2DTextClass::Reset') }
  Peek_Font(): unknown { return untranslated('Render2DTextClass::Peek_Font') }
  Set_Font(font: unknown): void { return untranslated('Render2DTextClass::Set_Font') }
  Set_Location(loc: Vector2): void { return untranslated('Render2DTextClass::Set_Location') }
  Set_Wrapping_Width(width: number): void { return untranslated('Render2DTextClass::Set_Wrapping_Width') }
  Set_Clipping_Rect(rect: unknown): void { return untranslated('Render2DTextClass::Set_Clipping_Rect') }
  Is_Clipping_Enabled(): boolean { return untranslated('Render2DTextClass::Is_Clipping_Enabled') }
  Enable_Clipping(onoff: boolean): void { return untranslated('Render2DTextClass::Enable_Clipping') }
  Draw_Text(text: string | null, color?: number): void { return untranslated('Render2DTextClass::Draw_Text') }
  Draw_Text_WCHAR_unsignedlong(text: unknown, color?: number): void { return untranslated('Render2DTextClass::Draw_Text(const WCHAR *, unsigned long)') }
  Draw_Block(screen: unknown, color?: number): void { return untranslated('Render2DTextClass::Draw_Block') }
  Get_Draw_Extents(): unknown { return untranslated('Render2DTextClass::Get_Draw_Extents') }
  Get_Total_Extents(): unknown { return untranslated('Render2DTextClass::Get_Total_Extents') }
  Get_Cursor(): Vector2 { return untranslated('Render2DTextClass::Get_Cursor') }
  Get_Text_Extents(text: unknown): Vector2 { return untranslated('Render2DTextClass::Get_Text_Extents') }
  Draw_Char(ch: unknown, color: number): void { return untranslated('Render2DTextClass::Draw_Char') }
}
