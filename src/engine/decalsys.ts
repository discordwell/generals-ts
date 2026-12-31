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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/decalsys.h. Take this line away when the file is translated.

import { DecalMeshClass, MaterialPassClass, Matrix3D, ProjectorClass, type Ref, RenderObjClass, untranslated } from './all.ts'

export class DecalSystemClass {
  static DecalIDGenerator: number = 0
  constructor() {  }
  destroy(): void { return untranslated('DecalSystemClass::~DecalSystemClass') }
  Lock_Decal_Generator(): DecalGeneratorClass | null { return untranslated('DecalSystemClass::Lock_Decal_Generator') }
  Unlock_Decal_Generator(generator: DecalGeneratorClass | null): void { return untranslated('DecalSystemClass::Unlock_Decal_Generator') }
  Decal_Mesh_Destroyed(decal_id: number, mesh: DecalMeshClass | null): void { return untranslated('DecalSystemClass::Decal_Mesh_Destroyed') }
  Generate_Decal_Id(): number { return untranslated('DecalSystemClass::Generate_Decal_Id') }
  static Generate_Unique_Global_Decal_Id(): number { return untranslated('DecalSystemClass::Generate_Unique_Global_Decal_Id') }
}

export class DecalGeneratorClass extends ProjectorClass {
  System: DecalSystemClass | null = null
  DecalID: number = 0
  BackfaceVal: number = 0
  ApplyToTranslucentMeshes: boolean = false
  Material: MaterialPassClass | null = null
  MeshList: unknown = null
  constructor(id: number, system: DecalSystemClass | null) { super(...([] as unknown as ConstructorParameters<typeof ProjectorClass>)); untranslated('DecalGeneratorClass::DecalGeneratorClass') }
  Add_Mesh(mesh: RenderObjClass | null): void { return untranslated('DecalGeneratorClass::Add_Mesh') }
  Get_Mesh_List(): unknown { return untranslated('DecalGeneratorClass::Get_Mesh_List') }
  Get_Decal_ID(): number { return untranslated('DecalGeneratorClass::Get_Decal_ID') }
  Peek_Decal_System(): DecalSystemClass | null { return untranslated('DecalGeneratorClass::Peek_Decal_System') }
  Set_Backface_Threshhold(val: number): void { return untranslated('DecalGeneratorClass::Set_Backface_Threshhold') }
  Get_Backface_Threshhold(): number { return untranslated('DecalGeneratorClass::Get_Backface_Threshhold') }
  Apply_To_Translucent_Meshes(onoff: boolean): void { return untranslated('DecalGeneratorClass::Apply_To_Translucent_Meshes') }
  Is_Applied_To_Translucent_Meshes(): boolean { return untranslated('DecalGeneratorClass::Is_Applied_To_Translucent_Meshes') }
  Get_Material(): MaterialPassClass | null { return untranslated('DecalGeneratorClass::Get_Material') }
  Set_Mesh_Transform(tm: Matrix3D): void { return untranslated('DecalGeneratorClass::Set_Mesh_Transform') }
  override destroy(): void { return untranslated('DecalGeneratorClass::~DecalGeneratorClass') }
}

export class MultiFixedPoolDecalSystemClass extends DecalSystemClass {
  Generator_PoolID: number = 0
  Generator_SlotID: number = 0
  Pools: MultiFixedPoolDecalSystemClass_LogicalDecalPoolClass | null = null
  PoolCount: number = 0
  /** The C++ has others: (const MultiFixedPoolDecalSystemClass &) */
  constructor(num_pools: number, pool_sizes: number | null) { super(...([] as unknown as ConstructorParameters<typeof DecalSystemClass>)); untranslated('MultiFixedPoolDecalSystemClass::MultiFixedPoolDecalSystemClass') }
  override destroy(): void { return untranslated('MultiFixedPoolDecalSystemClass::~MultiFixedPoolDecalSystemClass') }
  override Lock_Decal_Generator(): DecalGeneratorClass | null { return untranslated('MultiFixedPoolDecalSystemClass::Lock_Decal_Generator') }
  override Unlock_Decal_Generator(generator: DecalGeneratorClass | null): void { return untranslated('MultiFixedPoolDecalSystemClass::Unlock_Decal_Generator') }
  override Decal_Mesh_Destroyed(id: number, mesh: DecalMeshClass | null): void { return untranslated('MultiFixedPoolDecalSystemClass::Decal_Mesh_Destroyed') }
  Clear_Decal_Slot(pool_id: number, slot_id: number): void { return untranslated('MultiFixedPoolDecalSystemClass::Clear_Decal_Slot') }
  Clear_Pool(pool_id: number): void { return untranslated('MultiFixedPoolDecalSystemClass::Clear_Pool') }
  Clear_All_Decals(): void { return untranslated('MultiFixedPoolDecalSystemClass::Clear_All_Decals') }
  override Generate_Decal_Id(): number { return untranslated('MultiFixedPoolDecalSystemClass::Generate_Decal_Id') }
  find_logical_decal(pool_id: number, slot_id: number): MultiFixedPoolDecalSystemClass_LogicalDecalClass { return untranslated('MultiFixedPoolDecalSystemClass::find_logical_decal') }
  find_logical_decal_uint32(decal_id: number): MultiFixedPoolDecalSystemClass_LogicalDecalClass { return untranslated('MultiFixedPoolDecalSystemClass::find_logical_decal(uint32)') }
  static encode_decal_id(pool_id: number, slot_id: number): number { return untranslated('MultiFixedPoolDecalSystemClass::encode_decal_id') }
  static decode_decal_id(decal_id: number, pool_id: Ref<number>, slot_id: Ref<number>): void { return untranslated('MultiFixedPoolDecalSystemClass::decode_decal_id') }
}

export class MultiFixedPoolDecalSystemClass_LogicalDecalClass {
  MeshList: unknown = null
  constructor() {  }
  destroy(): void { return untranslated('MultiFixedPoolDecalSystemClass::LogicalDecalClass::~LogicalDecalClass') }
  Set(generator: DecalGeneratorClass | null): void { return untranslated('MultiFixedPoolDecalSystemClass::LogicalDecalClass::Set') }
  Clear(decal_id: number): void { return untranslated('MultiFixedPoolDecalSystemClass::LogicalDecalClass::Clear') }
}

export class MultiFixedPoolDecalSystemClass_LogicalDecalPoolClass {
  Array: MultiFixedPoolDecalSystemClass_LogicalDecalClass | null = null
  Size: number = 0
  constructor() {  }
  destroy(): void { return untranslated('MultiFixedPoolDecalSystemClass::LogicalDecalPoolClass::~LogicalDecalPoolClass') }
  Initialize(size: number): void { return untranslated('MultiFixedPoolDecalSystemClass::LogicalDecalPoolClass::Initialize') }
}
