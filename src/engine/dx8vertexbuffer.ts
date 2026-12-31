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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/dx8vertexbuffer.h. Take this line away when the file is translated.

import { FVFInfoClass, RefCountClass, Vector2, Vector3, Vector4, VertexFormatXYZNDUV2, untranslated } from './all.ts'

export class VertexBufferLockClass {
  VertexBuffer: VertexBufferClass | null = null
  Vertices: void | null = null
  constructor(vertex_buffer_: VertexBufferClass | null) { untranslated('VertexBufferLockClass::VertexBufferLockClass') }
  Get_Vertex_Array(): void | null { return untranslated('VertexBufferLockClass::Get_Vertex_Array') }
}

export class VertexBufferClass extends RefCountClass {
  type: number = 0
  VertexCount: number = 0
  engine_refs: number = 0
  fvf_info: FVFInfoClass | null = null
  constructor(type: number, FVF: number, VertexCount: number, vertex_size?: number) { super(...([] as unknown as ConstructorParameters<typeof RefCountClass>)); untranslated('VertexBufferClass::VertexBufferClass') }
  override destroy(): void { return untranslated('VertexBufferClass::~VertexBufferClass') }
  FVF_Info(): FVFInfoClass { return untranslated('VertexBufferClass::FVF_Info') }
  Get_Vertex_Count(): number { return untranslated('VertexBufferClass::Get_Vertex_Count') }
  Type(): number { return untranslated('VertexBufferClass::Type') }
  Add_Engine_Ref(): void { return untranslated('VertexBufferClass::Add_Engine_Ref') }
  Release_Engine_Ref(): void { return untranslated('VertexBufferClass::Release_Engine_Ref') }
  Engine_Refs(): number { return untranslated('VertexBufferClass::Engine_Refs') }
  static Get_Total_Buffer_Count(): number { return untranslated('VertexBufferClass::Get_Total_Buffer_Count') }
  static Get_Total_Allocated_Vertices(): number { return untranslated('VertexBufferClass::Get_Total_Allocated_Vertices') }
  static Get_Total_Allocated_Memory(): number { return untranslated('VertexBufferClass::Get_Total_Allocated_Memory') }
}

export class VertexBufferClass_WriteLockClass extends VertexBufferLockClass {
  constructor(vertex_buffer: VertexBufferClass | null, flags?: number) { super(...([] as unknown as ConstructorParameters<typeof VertexBufferLockClass>)); untranslated('VertexBufferClass::WriteLockClass::VertexBufferClass::WriteLockClass') }
  destroy(): void { return untranslated('VertexBufferClass::WriteLockClass::~WriteLockClass') }
}

export class VertexBufferClass_AppendLockClass extends VertexBufferLockClass {
  constructor(vertex_buffer: VertexBufferClass | null, start_index: number, index_range: number) { super(...([] as unknown as ConstructorParameters<typeof VertexBufferLockClass>)); untranslated('VertexBufferClass::AppendLockClass::VertexBufferClass::AppendLockClass') }
  destroy(): void { return untranslated('VertexBufferClass::AppendLockClass::~AppendLockClass') }
}

export class DynamicVBAccessClass {
  FVFInfo: FVFInfoClass = null as unknown as FVFInfoClass
  Type: number = 0
  VertexCount: number = 0
  VertexBufferOffset: number = 0
  VertexBuffer: VertexBufferClass | null = null
  constructor(type: number, fvf: number, vertex_count: number) { untranslated('DynamicVBAccessClass::DynamicVBAccessClass') }
  Allocate_Sorting_Dynamic_Buffer(): void { return untranslated('DynamicVBAccessClass::Allocate_Sorting_Dynamic_Buffer') }
  Allocate_DX8_Dynamic_Buffer(): void { return untranslated('DynamicVBAccessClass::Allocate_DX8_Dynamic_Buffer') }
  destroy(): void { return untranslated('DynamicVBAccessClass::~DynamicVBAccessClass') }
  FVF_Info(): FVFInfoClass { return untranslated('DynamicVBAccessClass::FVF_Info') }
  Get_Type(): number { return untranslated('DynamicVBAccessClass::Get_Type') }
  Get_Vertex_Count(): number { return untranslated('DynamicVBAccessClass::Get_Vertex_Count') }
  static _Deinit(): void { return untranslated('DynamicVBAccessClass::_Deinit') }
  static _Reset(frame_changed: boolean): void { return untranslated('DynamicVBAccessClass::_Reset') }
  static Get_Default_Vertex_Count(): number { return untranslated('DynamicVBAccessClass::Get_Default_Vertex_Count') }
}

export class DynamicVBAccessClass_WriteLockClass {
  DynamicVBAccess: DynamicVBAccessClass | null = null
  Vertices: VertexFormatXYZNDUV2 | null = null
  constructor(vb_access: DynamicVBAccessClass | null) { untranslated('DynamicVBAccessClass::WriteLockClass::DynamicVBAccessClass::WriteLockClass') }
  destroy(): void { return untranslated('DynamicVBAccessClass::WriteLockClass::~WriteLockClass') }
  Get_Formatted_Vertex_Array(): VertexFormatXYZNDUV2 | null { return untranslated('DynamicVBAccessClass::WriteLockClass::Get_Formatted_Vertex_Array') }
}

export class DX8VertexBufferClass extends VertexBufferClass {
  VertexBuffer: unknown = null
  /** The C++ has others: (const Vector3 *, const Vector3 *, const Vector2 *, unsigned short, UsageType) and (const Vector3 *, const Vector3 *, const Vector4 *, const Vector2 *, unsigned short, UsageType) and (const Vector3 *, const Vector4 *, const Vector2 *, unsigned short, UsageType) and (const Vector3 *, const Vector2 *, unsigned short, UsageType) */
  constructor(FVF: number, VertexCount: number, usage?: unknown, vertex_size?: number) { super(...([] as unknown as ConstructorParameters<typeof VertexBufferClass>)); untranslated('DX8VertexBufferClass::DX8VertexBufferClass') }
  glueEnforcer(): number { return untranslated('DX8VertexBufferClass::glueEnforcer') }
  override destroy(): void { return untranslated('DX8VertexBufferClass::~DX8VertexBufferClass') }
  Get_DX8_Vertex_Buffer(): unknown { return untranslated('DX8VertexBufferClass::Get_DX8_Vertex_Buffer') }
  Copy(loc: Vector3 | null, first_vertex: number, count: number): void { return untranslated('DX8VertexBufferClass::Copy') }
  Copy_Vector3_Vector2_unsignedint_unsignedint(loc: Vector3 | null, uv: Vector2 | null, first_vertex: number, count: number): void { return untranslated('DX8VertexBufferClass::Copy(const Vector3 *, const Vector2 *, unsigned int, unsigned int)') }
  Copy_Vector3_Vector3_unsignedint_unsignedint(loc: Vector3 | null, norm: Vector3 | null, first_vertex: number, count: number): void { return untranslated('DX8VertexBufferClass::Copy(const Vector3 *, const Vector3 *, unsigned int, unsigned int)') }
  Copy_Vector3_Vector3_Vector2_unsignedint_unsignedint(loc: Vector3 | null, norm: Vector3 | null, uv: Vector2 | null, first_vertex: number, count: number): void { return untranslated('DX8VertexBufferClass::Copy(const Vector3 *, const Vector3 *, const Vector2 *, unsigned int, unsigned int)') }
  Copy_Vector3_Vector3_Vector2_Vector4_unsignedint_unsignedint(loc: Vector3 | null, norm: Vector3 | null, uv: Vector2 | null, diffuse: Vector4 | null, first_vertex: number, count: number): void { return untranslated('DX8VertexBufferClass::Copy(const Vector3 *, const Vector3 *, const Vector2 *, const Vector4 *, unsigned int, unsigned int)') }
  Copy_Vector3_Vector2_Vector4_unsignedint_unsignedint(loc: Vector3 | null, uv: Vector2 | null, diffuse: Vector4 | null, first_vertex: number, count: number): void { return untranslated('DX8VertexBufferClass::Copy(const Vector3 *, const Vector2 *, const Vector4 *, unsigned int, unsigned int)') }
  Create_Vertex_Buffer(usage: unknown): void { return untranslated('DX8VertexBufferClass::Create_Vertex_Buffer') }
}

export class SortingVertexBufferClass extends VertexBufferClass {
  VertexBuffer: VertexFormatXYZNDUV2 | null = null
  constructor(VertexCount: number) { super(...([] as unknown as ConstructorParameters<typeof VertexBufferClass>)); untranslated('SortingVertexBufferClass::SortingVertexBufferClass') }
  glueEnforcer(): number { return untranslated('SortingVertexBufferClass::glueEnforcer') }
  override destroy(): void { return untranslated('SortingVertexBufferClass::~SortingVertexBufferClass') }
}
