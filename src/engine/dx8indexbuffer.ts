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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/dx8indexbuffer.h. Take this line away when the file is translated.

import { RefCountClass, untranslated } from './all.ts'

export class IndexBufferClass extends RefCountClass {
  engine_refs: number = 0
  index_count: number = 0
  type: number = 0
  constructor(type: number, index_count: number) { super(...([] as unknown as ConstructorParameters<typeof RefCountClass>)); untranslated('IndexBufferClass::IndexBufferClass') }
  override destroy(): void { return untranslated('IndexBufferClass::~IndexBufferClass') }
  Copy(indices: number | null, start_index: number, index_count: number): void { return untranslated('IndexBufferClass::Copy') }
  Copy_unsignedshort_unsignedint_unsignedint(indices: number | null, start_index: number, index_count: number): void { return untranslated('IndexBufferClass::Copy(unsigned short *, unsigned int, unsigned int)') }
  Get_Index_Count(): number { return untranslated('IndexBufferClass::Get_Index_Count') }
  Type(): number { return untranslated('IndexBufferClass::Type') }
  Add_Engine_Ref(): void { return untranslated('IndexBufferClass::Add_Engine_Ref') }
  Release_Engine_Ref(): void { return untranslated('IndexBufferClass::Release_Engine_Ref') }
  Engine_Refs(): number { return untranslated('IndexBufferClass::Engine_Refs') }
  static Get_Total_Buffer_Count(): number { return untranslated('IndexBufferClass::Get_Total_Buffer_Count') }
  static Get_Total_Allocated_Indices(): number { return untranslated('IndexBufferClass::Get_Total_Allocated_Indices') }
  static Get_Total_Allocated_Memory(): number { return untranslated('IndexBufferClass::Get_Total_Allocated_Memory') }
}

export class IndexBufferClass_WriteLockClass {
  index_buffer: IndexBufferClass | null = null
  indices: number | null = null
  constructor(index_buffer: IndexBufferClass | null, flags?: number) { untranslated('IndexBufferClass::WriteLockClass::IndexBufferClass::WriteLockClass') }
  destroy(): void { return untranslated('IndexBufferClass::WriteLockClass::~WriteLockClass') }
  Get_Index_Array(): number | null { return untranslated('IndexBufferClass::WriteLockClass::Get_Index_Array') }
}

export class IndexBufferClass_AppendLockClass {
  index_buffer: IndexBufferClass | null = null
  indices: number | null = null
  constructor(index_buffer: IndexBufferClass | null, start_index: number, index_range: number) { untranslated('IndexBufferClass::AppendLockClass::IndexBufferClass::AppendLockClass') }
  destroy(): void { return untranslated('IndexBufferClass::AppendLockClass::~AppendLockClass') }
  Get_Index_Array(): number | null { return untranslated('IndexBufferClass::AppendLockClass::Get_Index_Array') }
}

export class DynamicIBAccessClass {
  Type: number = 0
  IndexCount: number = 0
  IndexBufferOffset: number = 0
  IndexBuffer: IndexBufferClass | null = null
  constructor(type: number, index_count: number) { untranslated('DynamicIBAccessClass::DynamicIBAccessClass') }
  glueEnforcer(): number { return untranslated('DynamicIBAccessClass::glueEnforcer') }
  Allocate_Sorting_Dynamic_Buffer(): void { return untranslated('DynamicIBAccessClass::Allocate_Sorting_Dynamic_Buffer') }
  Allocate_DX8_Dynamic_Buffer(): void { return untranslated('DynamicIBAccessClass::Allocate_DX8_Dynamic_Buffer') }
  destroy(): void { return untranslated('DynamicIBAccessClass::~DynamicIBAccessClass') }
  Get_Type(): number { return untranslated('DynamicIBAccessClass::Get_Type') }
  Get_Index_Count(): number { return untranslated('DynamicIBAccessClass::Get_Index_Count') }
  static _Deinit(): void { return untranslated('DynamicIBAccessClass::_Deinit') }
  static _Reset(frame_changed: boolean): void { return untranslated('DynamicIBAccessClass::_Reset') }
  static Get_Default_Index_Count(): number { return untranslated('DynamicIBAccessClass::Get_Default_Index_Count') }
}

export class DynamicIBAccessClass_WriteLockClass {
  DynamicIBAccess: DynamicIBAccessClass | null = null
  Indices: number | null = null
  constructor(ib_access: DynamicIBAccessClass | null) { untranslated('DynamicIBAccessClass::WriteLockClass::DynamicIBAccessClass::WriteLockClass') }
  destroy(): void { return untranslated('DynamicIBAccessClass::WriteLockClass::~WriteLockClass') }
  Get_Index_Array(): number | null { return untranslated('DynamicIBAccessClass::WriteLockClass::Get_Index_Array') }
}

export class DX8IndexBufferClass extends IndexBufferClass {
  index_buffer: unknown = null
  constructor(index_count: number, usage?: unknown) { super(...([] as unknown as ConstructorParameters<typeof IndexBufferClass>)); untranslated('DX8IndexBufferClass::DX8IndexBufferClass') }
  glueEnforcer(): number { return untranslated('DX8IndexBufferClass::glueEnforcer') }
  override destroy(): void { return untranslated('DX8IndexBufferClass::~DX8IndexBufferClass') }
  override Copy(indices: number | null, start_index: number, index_count: number): void { return untranslated('DX8IndexBufferClass::Copy') }
  override Copy_unsignedshort_unsignedint_unsignedint(indices: number | null, start_index: number, index_count: number): void { return untranslated('DX8IndexBufferClass::Copy(unsigned short *, unsigned int, unsigned int)') }
  Get_DX8_Index_Buffer(): unknown { return untranslated('DX8IndexBufferClass::Get_DX8_Index_Buffer') }
}

export class SortingIndexBufferClass extends IndexBufferClass {
  index_buffer: number | null = null
  constructor(index_count: number) { super(...([] as unknown as ConstructorParameters<typeof IndexBufferClass>)); untranslated('SortingIndexBufferClass::SortingIndexBufferClass') }
  glueEnforcer(): number { return untranslated('SortingIndexBufferClass::glueEnforcer') }
  override destroy(): void { return untranslated('SortingIndexBufferClass::~SortingIndexBufferClass') }
}

export function IndexBufferExceptionFunc(): number { return untranslated('IndexBufferExceptionFunc') }
