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

// Translated to TypeScript and changed: matrixmapper.cpp and matrixmapper.h. Left out: CompositeMatrixMapperClass, which nothing in the game uses.

import {
  D3DTSS_TCI_CAMERASPACENORMAL, D3DTSS_TCI_CAMERASPACEPOSITION, D3DTSS_TEXCOORDINDEX, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTS_TEXTURE0, D3DTTFF_COUNT2, D3DTTFF_COUNT3, D3DTTFF_PROJECTED,
} from './d3d8.ts'
import { DX8Wrapper, TextureMapperClass } from './all.ts'
import type { Matrix3D } from './matrix3d.ts'
import { Matrix4x4 } from './matrix4.ts'
import { Vector3 } from './vector3.ts'
import { sum3 } from './wwmath.ts'

const fround = Math.fround

export const MatrixMapperClass_MappingType = { ORTHO_PROJECTION: 0, PERSPECTIVE_PROJECTION: 1, DEPTH_GRADIENT: 2, NORMAL_GRADIENT: 3 } as const
export type MatrixMapperClass_MappingType = (typeof MatrixMapperClass_MappingType)[keyof typeof MatrixMapperClass_MappingType]
export const MatrixMapperClass_INVERT_DEPTH_GRADIENT = 1

const { ORTHO_PROJECTION, PERSPECTIVE_PROJECTION, DEPTH_GRADIENT, NORMAL_GRADIENT } = MatrixMapperClass_MappingType

/** The matrix that Apply hands over. The rows that nobody sets have no numbers in the C++, and Direct3D does not look at them. */
const m = new Matrix4x4()

/** Projects a texture onto what is drawn, by a matrix from the space of the camera into that of the texture. */
export class MatrixMapperClass extends TextureMapperClass {
  protected Flags = 0
  protected Type: MatrixMapperClass_MappingType = ORTHO_PROJECTION
  protected readonly ViewToTexture = new Matrix4x4(true)
  protected readonly ViewToPixel = new Matrix4x4(true)
  protected readonly ViewSpaceProjectionNormal = new Vector3()
  protected GradientUCoord = 0.5

  Set_Flag(flag: number, onoff: boolean): void {
    if (onoff) this.Flags |= flag
    else this.Flags &= ~flag
  }
  Get_Flag(flag: number): boolean { return (this.Flags & flag) === flag }
  Set_Type(type: MatrixMapperClass_MappingType): void { this.Type = type }
  Get_Type(): MatrixMapperClass_MappingType { return this.Type }

  Set_Texture_Transform(view_to_texture: Matrix3D, texsize: number): void {
    this.ViewToTexture.Init_Matrix3D(view_to_texture)
    this.Update_View_To_Pixel_Transform(texsize)
  }
  Set_Texture_Transform_Matrix4x4_float(view_to_texture: Matrix4x4, texsize: number): void {
    this.ViewToTexture.set(view_to_texture)
    this.Update_View_To_Pixel_Transform(texsize)
  }
  Get_Texture_Transform(): Matrix4x4 { return this.ViewToTexture }

  Set_Gradient_U_Coord(coord: number): void { this.GradientUCoord = coord }
  Get_Gradient_U_Coord(): number { return this.GradientUCoord }

  protected Update_View_To_Pixel_Transform(tex_size: number): void {
    const k = fround((0.5 * fround(tex_size - 2)) / tex_size)
    const depth = this.Get_Flag(MatrixMapperClass_INVERT_DEPTH_GRADIENT) ? -0.5 : 0.5
    const ViewToTexture = this.ViewToTexture.Row
    const ViewToPixel = this.ViewToPixel.Row
    for (let i = 0; i < 4; i++) {
      const w = ViewToTexture[12 + i]!
      ViewToPixel[i] = fround(k * ViewToTexture[i]!) + fround(k * w)
      ViewToPixel[4 + i] = fround(-k * ViewToTexture[4 + i]!) + fround(k * w)
      ViewToPixel[8 + i] = fround(depth * ViewToTexture[8 + i]!) + fround(0.5 * w)
      ViewToPixel[12 + i] = w
    }
    // Store the view space negative z vector for lighting effects
    this.ViewSpaceProjectionNormal.Set(-ViewToTexture[8]!, -ViewToTexture[9]!, -ViewToTexture[10]!)
    this.ViewSpaceProjectionNormal.Normalize()
  }

  Compute_Texture_Coordinate(point: Vector3, set_stq: Vector3): void {
    const { Row } = this.ViewToPixel
    const row = (i: number): number => fround(sum3(Row[i]!, point.X, Row[i + 1]!, point.Y, Row[i + 2]!, point.Z) + Row[i + 3]!)
    set_stq.Set(row(0), row(4), row(12))
  }

  /** Is never cloned. */
  override Clone(): never { throw new Error('MatrixMapperClass::Clone') }

  Apply(_uv_array_index: number): void {
    const ViewToPixel = this.ViewToPixel.Row
    const { Row } = m
    let texcoordindex: number = D3DTSS_TCI_CAMERASPACEPOSITION
    let transform_flags: number = D3DTTFF_COUNT2
    switch (this.Type) {
      case ORTHO_PROJECTION: // Orthographic projection
        Row.set(ViewToPixel)
        break
      case PERSPECTIVE_PROJECTION: // Perspective projection
        Row.set(ViewToPixel)
        Row.copyWithin(8, 12, 16)
        transform_flags = D3DTTFF_PROJECTED | D3DTTFF_COUNT3
        break
      case DEPTH_GRADIENT:
        Row.fill(0)
        Row[3] = this.GradientUCoord
        for (let i = 0; i < 4; i++) Row[4 + i] = ViewToPixel[8 + i]!
        break
      case NORMAL_GRADIENT:
        Row.fill(0)
        Row[3] = this.GradientUCoord
        Row[4] = this.ViewSpaceProjectionNormal.X
        Row[5] = this.ViewSpaceProjectionNormal.Y
        Row[6] = this.ViewSpaceProjectionNormal.Z
        texcoordindex = D3DTSS_TCI_CAMERASPACENORMAL
        break
    }
    DX8Wrapper.Set_Transform(D3DTS_TEXTURE0 + this.Stage, m)
    DX8Wrapper.Set_DX8_Texture_Stage_State(this.Stage, D3DTSS_TEXCOORDINDEX, texcoordindex)
    DX8Wrapper.Set_DX8_Texture_Stage_State(this.Stage, D3DTSS_TEXTURETRANSFORMFLAGS, transform_flags)
  }
  /** This is not, strictly speaking, always correct, but it is close and it is OK not to be 100% correct since this function is not called by the Apply() function. */
  Calculate_Texture_Matrix(tex_matrix: Matrix4x4): void { tex_matrix.set(this.ViewToPixel) }
}
