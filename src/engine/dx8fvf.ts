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

// Translated to TypeScript and changed: dx8fvf.cpp and dx8fvf.h. Left out: Get_FVF_Name, which only a debug build asks for.

import {
  D3DDP_MAXTEXCOORD, D3DFVF_DIFFUSE, D3DFVF_LASTBETA_UBYTE4, D3DFVF_NORMAL, D3DFVF_SPECULAR, D3DFVF_TEX1, D3DFVF_TEX2, D3DFVF_TEX3,
  D3DFVF_TEX4, D3DFVF_TEXCOORDSIZE1, D3DFVF_TEXCOORDSIZE2, D3DFVF_TEXCOORDSIZE3, D3DFVF_TEXCOORDSIZE4, D3DFVF_XYZ, D3DFVF_XYZB4, type D3DPOINTER,
} from './d3d8.ts'
import { D3DXGetFVFVertexSize } from './d3dx8.ts'

export const DX8_FVF_XYZ = D3DFVF_XYZ
export const DX8_FVF_XYZN = D3DFVF_XYZ | D3DFVF_NORMAL
export const DX8_FVF_XYZNUV1 = D3DFVF_XYZ | D3DFVF_NORMAL | D3DFVF_TEX1
export const DX8_FVF_XYZNUV2 = D3DFVF_XYZ | D3DFVF_NORMAL | D3DFVF_TEX2
export const DX8_FVF_XYZNDUV1 = D3DFVF_XYZ | D3DFVF_NORMAL | D3DFVF_TEX1 | D3DFVF_DIFFUSE
export const DX8_FVF_XYZNDUV2 = D3DFVF_XYZ | D3DFVF_NORMAL | D3DFVF_TEX2 | D3DFVF_DIFFUSE
export const DX8_FVF_XYZDUV1 = D3DFVF_XYZ | D3DFVF_TEX1 | D3DFVF_DIFFUSE
export const DX8_FVF_XYZDUV2 = D3DFVF_XYZ | D3DFVF_TEX2 | D3DFVF_DIFFUSE
export const DX8_FVF_XYZUV1 = D3DFVF_XYZ | D3DFVF_TEX1
export const DX8_FVF_XYZUV2 = D3DFVF_XYZ | D3DFVF_TEX2
export const DX8_FVF_XYZNDUV1TG3 = D3DFVF_XYZ | D3DFVF_NORMAL | D3DFVF_DIFFUSE | D3DFVF_TEX4 | D3DFVF_TEXCOORDSIZE2(0) | D3DFVF_TEXCOORDSIZE3(1) | D3DFVF_TEXCOORDSIZE3(2) | D3DFVF_TEXCOORDSIZE3(3)
export const DX8_FVF_XYZNUV2DMAP = D3DFVF_XYZ | D3DFVF_NORMAL | D3DFVF_TEX3 | D3DFVF_TEXCOORDSIZE1(0) | D3DFVF_TEXCOORDSIZE4(1) | D3DFVF_TEXCOORDSIZE2(2)
export const DX8_FVF_XYZNDCUBEMAP = D3DFVF_XYZ | D3DFVF_NORMAL | D3DFVF_DIFFUSE

// The vertices of these formats: the place of each field, counted in fields of four bytes, and SIZE is the number of them. diffuse is a D3DCOLOR and goes into u32, the others into f32.
// As a type each is a pointer to such vertices. How a vertex is written stands at the top of dx8vertexbuffer.ts.
export const VertexFormatXYZ = { x: 0, y: 1, z: 2, SIZE: 3 } as const
export type VertexFormatXYZ = D3DPOINTER
export const VertexFormatXYZNUV1 = { x: 0, y: 1, z: 2, nx: 3, ny: 4, nz: 5, u1: 6, v1: 7, SIZE: 8 } as const
export type VertexFormatXYZNUV1 = D3DPOINTER
export const VertexFormatXYZNUV2 = { x: 0, y: 1, z: 2, nx: 3, ny: 4, nz: 5, u1: 6, v1: 7, u2: 8, v2: 9, SIZE: 10 } as const
export type VertexFormatXYZNUV2 = D3DPOINTER
export const VertexFormatXYZN = { x: 0, y: 1, z: 2, nx: 3, ny: 4, nz: 5, SIZE: 6 } as const
export type VertexFormatXYZN = D3DPOINTER
export const VertexFormatXYZNDUV1 = { x: 0, y: 1, z: 2, nx: 3, ny: 4, nz: 5, diffuse: 6, u1: 7, v1: 8, SIZE: 9 } as const
export type VertexFormatXYZNDUV1 = D3DPOINTER
export const VertexFormatXYZNDUV2 = { x: 0, y: 1, z: 2, nx: 3, ny: 4, nz: 5, diffuse: 6, u1: 7, v1: 8, u2: 9, v2: 10, SIZE: 11 } as const
export type VertexFormatXYZNDUV2 = D3DPOINTER
export const VertexFormatXYZDUV1 = { x: 0, y: 1, z: 2, diffuse: 3, u1: 4, v1: 5, SIZE: 6 } as const
export type VertexFormatXYZDUV1 = D3DPOINTER
export const VertexFormatXYZDUV2 = { x: 0, y: 1, z: 2, diffuse: 3, u1: 4, v1: 5, u2: 6, v2: 7, SIZE: 8 } as const
export type VertexFormatXYZDUV2 = D3DPOINTER
export const VertexFormatXYZUV1 = { x: 0, y: 1, z: 2, u1: 3, v1: 4, SIZE: 5 } as const
export type VertexFormatXYZUV1 = D3DPOINTER
export const VertexFormatXYZUV2 = { x: 0, y: 1, z: 2, u1: 3, v1: 4, u2: 5, v2: 6, SIZE: 7 } as const
export type VertexFormatXYZUV2 = D3DPOINTER
export const VertexFormatXYZNDUV1TG3 = { x: 0, y: 1, z: 2, nx: 3, ny: 4, nz: 5, diffuse: 6, u1: 7, v1: 8, Sx: 9, Sy: 10, Sz: 11, Tx: 12, Ty: 13, Tz: 14, SxTx: 15, SxTy: 16, SxTz: 17, SIZE: 18 } as const
export type VertexFormatXYZNDUV1TG3 = D3DPOINTER
export const VertexFormatXYZNUV2DMAP = { x: 0, y: 1, z: 2, nx: 3, ny: 4, nz: 5, T1x: 6, T1y: 7, T1z: 8, T1w: 9, T2x: 10, T2y: 11, SIZE: 12 } as const
export type VertexFormatXYZNUV2DMAP = D3DPOINTER
export const VertexFormatXYZNDCUBEMAP = { x: 0, y: 1, z: 2, nx: 3, ny: 4, nz: 5, diffuse: 6, SIZE: 7 } as const
export type VertexFormatXYZNDCUBEMAP = D3DPOINTER

/** Where the parts of a vertex begin, in bytes. */
export class FVFInfoClass {
  private FVF: number
  private fvf_size: number
  private readonly location_offset: number
  private readonly normal_offset: number
  private readonly blend_offset: number
  private readonly texcoord_offset: number[] = []
  private readonly diffuse_offset: number
  private readonly specular_offset: number

  constructor(FVF: number, vertex_size = 0) {
    this.FVF = FVF
    this.fvf_size = FVF !== 0 ? D3DXGetFVFVertexSize(FVF) : vertex_size
    const has = (bits: number): boolean => ((FVF & bits) >>> 0) === bits

    this.location_offset = 0
    this.blend_offset = this.location_offset + (has(D3DFVF_XYZ) ? 12 : 0)
    this.normal_offset = this.blend_offset + (has(D3DFVF_XYZB4) && has(D3DFVF_LASTBETA_UBYTE4) ? 16 : 0)
    this.diffuse_offset = this.normal_offset + (has(D3DFVF_NORMAL) ? 12 : 0)
    this.specular_offset = this.diffuse_offset + (has(D3DFVF_DIFFUSE) ? 4 : 0)
    this.texcoord_offset[0] = this.specular_offset + (has(D3DFVF_SPECULAR) ? 4 : 0)
    for (let i = 1; i < D3DDP_MAXTEXCOORD; i++) {
      const size = has(D3DFVF_TEXCOORDSIZE1(i - 1)) ? 4 : has(D3DFVF_TEXCOORDSIZE2(i - 1)) ? 8 : has(D3DFVF_TEXCOORDSIZE3(i - 1)) ? 12 : has(D3DFVF_TEXCOORDSIZE4(i - 1)) ? 16 : 0
      this.texcoord_offset[i] = this.texcoord_offset[i - 1]! + size
    }
  }

  Get_Location_Offset(): number { return this.location_offset }
  Get_Normal_Offset(): number { return this.normal_offset }
  Get_Tex_Offset(n: number): number { return this.texcoord_offset[n]! }
  Get_Diffuse_Offset(): number { return this.diffuse_offset }
  Get_Specular_Offset(): number { return this.specular_offset }
  Get_FVF(): number { return this.FVF }
  Get_FVF_Size(): number { return this.fvf_size }

  /** for enabling vertex shaders */
  Set_FVF(fvf: number): void { this.FVF = fvf }
  Set_FVF_Size(size: number): void { this.fvf_size = size }
}
