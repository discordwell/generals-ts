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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/dx8fvf.h. Take this line away when the file is translated.

import { type Ref, untranslated } from './all.ts'

export class VertexFormatXYZ {
  x: number = 0
  y: number = 0
  z: number = 0
}

export class VertexFormatXYZNUV1 {
  x: number = 0
  y: number = 0
  z: number = 0
  nx: number = 0
  ny: number = 0
  nz: number = 0
  u1: number = 0
  v1: number = 0
}

export class VertexFormatXYZNUV2 {
  x: number = 0
  y: number = 0
  z: number = 0
  nx: number = 0
  ny: number = 0
  nz: number = 0
  u1: number = 0
  v1: number = 0
  u2: number = 0
  v2: number = 0
}

export class VertexFormatXYZN {
  x: number = 0
  y: number = 0
  z: number = 0
  nx: number = 0
  ny: number = 0
  nz: number = 0
}

export class VertexFormatXYZNDUV1 {
  x: number = 0
  y: number = 0
  z: number = 0
  nx: number = 0
  ny: number = 0
  nz: number = 0
  diffuse: number = 0
  u1: number = 0
  v1: number = 0
}

export class VertexFormatXYZNDUV2 {
  x: number = 0
  y: number = 0
  z: number = 0
  nx: number = 0
  ny: number = 0
  nz: number = 0
  diffuse: number = 0
  u1: number = 0
  v1: number = 0
  u2: number = 0
  v2: number = 0
}

export class VertexFormatXYZDUV1 {
  x: number = 0
  y: number = 0
  z: number = 0
  diffuse: number = 0
  u1: number = 0
  v1: number = 0
}

export class VertexFormatXYZDUV2 {
  x: number = 0
  y: number = 0
  z: number = 0
  diffuse: number = 0
  u1: number = 0
  v1: number = 0
  u2: number = 0
  v2: number = 0
}

export class VertexFormatXYZUV1 {
  x: number = 0
  y: number = 0
  z: number = 0
  u1: number = 0
  v1: number = 0
}

export class VertexFormatXYZUV2 {
  x: number = 0
  y: number = 0
  z: number = 0
  u1: number = 0
  v1: number = 0
  u2: number = 0
  v2: number = 0
}

export class VertexFormatXYZNDUV1TG3 {
  x: number = 0
  y: number = 0
  z: number = 0
  nx: number = 0
  ny: number = 0
  nz: number = 0
  diffuse: number = 0
  u1: number = 0
  v1: number = 0
  Sx: number = 0
  Sy: number = 0
  Sz: number = 0
  Tx: number = 0
  Ty: number = 0
  Tz: number = 0
  SxTx: number = 0
  SxTy: number = 0
  SxTz: number = 0
}

export class VertexFormatXYZNUV2DMAP {
  x: number = 0
  y: number = 0
  z: number = 0
  nx: number = 0
  ny: number = 0
  nz: number = 0
  T1x: number = 0
  T1y: number = 0
  T1z: number = 0
  T1w: number = 0
  T2x: number = 0
  T2y: number = 0
}

export class VertexFormatXYZNDCUBEMAP {
  x: number = 0
  y: number = 0
  z: number = 0
  nx: number = 0
  ny: number = 0
  nz: number = 0
  diffuse: number = 0
}

export class FVFInfoClass {
  FVF: number = 0
  fvf_size: number = 0
  location_offset: number = 0
  normal_offset: number = 0
  blend_offset: number = 0
  texcoord_offset: (number)[] = Array.from({ length: 8 }, () => 0)
  diffuse_offset: number = 0
  specular_offset: number = 0
  constructor(FVF: number, vertex_size?: number) { untranslated('FVFInfoClass::FVFInfoClass') }
  glueEnforcer(): number { return untranslated('FVFInfoClass::glueEnforcer') }
  Get_Location_Offset(): number { return untranslated('FVFInfoClass::Get_Location_Offset') }
  Get_Normal_Offset(): number { return untranslated('FVFInfoClass::Get_Normal_Offset') }
  Get_Tex_Offset(n: number): number { return untranslated('FVFInfoClass::Get_Tex_Offset') }
  Get_Diffuse_Offset(): number { return untranslated('FVFInfoClass::Get_Diffuse_Offset') }
  Get_Specular_Offset(): number { return untranslated('FVFInfoClass::Get_Specular_Offset') }
  Get_FVF(): number { return untranslated('FVFInfoClass::Get_FVF') }
  Get_FVF_Size(): number { return untranslated('FVFInfoClass::Get_FVF_Size') }
  Get_FVF_Name(fvfname: Ref<unknown>): void { return untranslated('FVFInfoClass::Get_FVF_Name') }
  Set_FVF(fvf: number): void { return untranslated('FVFInfoClass::Set_FVF') }
  Set_FVF_Size(size: number): void { return untranslated('FVFInfoClass::Set_FVF_Size') }
}
