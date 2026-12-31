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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/matrixmapper.h. Take this line away when the file is translated.

import { Matrix3D, Matrix4x4, TextureMapperClass, Vector3, blank, untranslated } from './all.ts'

export class MatrixMapperClass extends TextureMapperClass {
  Flags: number = 0
  Type: unknown = null
  ViewToTexture: Matrix4x4 = blank(() => new Matrix4x4())
  ViewToPixel: Matrix4x4 = blank(() => new Matrix4x4())
  ViewSpaceProjectionNormal: Vector3 = blank(() => new Vector3())
  GradientUCoord: number = 0
  constructor(stage: number) { super(...([] as unknown as ConstructorParameters<typeof TextureMapperClass>)); untranslated('MatrixMapperClass::MatrixMapperClass') }
  glueEnforcer(): number { return untranslated('MatrixMapperClass::glueEnforcer') }
  Set_Flag(flag: number, onoff: boolean): void { return untranslated('MatrixMapperClass::Set_Flag') }
  Get_Flag(flag: number): boolean { return untranslated('MatrixMapperClass::Get_Flag') }
  Set_Type(type: unknown): void { return untranslated('MatrixMapperClass::Set_Type') }
  Get_Type(): unknown { return untranslated('MatrixMapperClass::Get_Type') }
  Set_Texture_Transform(view_to_texture: Matrix3D, texsize: number): void { return untranslated('MatrixMapperClass::Set_Texture_Transform') }
  Set_Texture_Transform_Matrix4x4_float(view_to_texture: Matrix4x4, texsize: number): void { return untranslated('MatrixMapperClass::Set_Texture_Transform(const Matrix4x4 &, float)') }
  Get_Texture_Transform(): Matrix4x4 { return untranslated('MatrixMapperClass::Get_Texture_Transform') }
  Set_Gradient_U_Coord(coord: number): void { return untranslated('MatrixMapperClass::Set_Gradient_U_Coord') }
  Get_Gradient_U_Coord(): number { return untranslated('MatrixMapperClass::Get_Gradient_U_Coord') }
  Compute_Texture_Coordinate(point: Vector3, set_stq: Vector3 | null): void { return untranslated('MatrixMapperClass::Compute_Texture_Coordinate') }
  override Clone(): TextureMapperClass | null { return untranslated('MatrixMapperClass::Clone') }
  override Apply(uv_array_index: number): void { return untranslated('MatrixMapperClass::Apply') }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('MatrixMapperClass::Calculate_Texture_Matrix') }
  Update_View_To_Pixel_Transform(texsize: number): void { return untranslated('MatrixMapperClass::Update_View_To_Pixel_Transform') }
}

export class CompositeMatrixMapperClass extends MatrixMapperClass {
  InternalMapper: TextureMapperClass | null = null
  /** The C++ has others: (const CompositeMatrixMapperClass &) */
  constructor(internal_mapper: TextureMapperClass | null, stage: number) { super(...([] as unknown as ConstructorParameters<typeof MatrixMapperClass>)); untranslated('CompositeMatrixMapperClass::CompositeMatrixMapperClass') }
  override destroy(): void { return untranslated('CompositeMatrixMapperClass::~CompositeMatrixMapperClass') }
  override Clone(): TextureMapperClass | null { return untranslated('CompositeMatrixMapperClass::Clone') }
  override Apply(uv_array_index: number): void { return untranslated('CompositeMatrixMapperClass::Apply') }
  override Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { return untranslated('CompositeMatrixMapperClass::Calculate_Texture_Matrix') }
}
