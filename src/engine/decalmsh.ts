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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/decalmsh.h. Take this line away when the file is translated.

import { DecalGeneratorClass, DecalSystemClass, MeshClass, OBBoxClass, type Ref, RefCountClass, untranslated } from './all.ts'

export class DecalMeshClass extends RefCountClass {
  Parent: MeshClass | null = null
  DecalSystem: DecalSystemClass | null = null
  NextVisible: DecalMeshClass | null = null
  constructor(parent: MeshClass | null, system: DecalSystemClass | null) { super(...([] as unknown as ConstructorParameters<typeof RefCountClass>)); untranslated('DecalMeshClass::DecalMeshClass') }
  override destroy(): void { return untranslated('DecalMeshClass::~DecalMeshClass') }
  Render(): void { return untranslated('DecalMeshClass::Render = 0') }
  Create_Decal(generator: DecalGeneratorClass | null, localbox: OBBoxClass, apt: Ref<unknown>, world_vertex_locs?: unknown): boolean { return untranslated('DecalMeshClass::Create_Decal = 0') }
  Delete_Decal(id: number): boolean { return untranslated('DecalMeshClass::Delete_Decal = 0') }
  Decal_Count(): number { return untranslated('DecalMeshClass::Decal_Count = 0') }
  Get_Decal_ID(decal_index: number): number { return untranslated('DecalMeshClass::Get_Decal_ID = 0') }
  Peek_Parent(): MeshClass | null { return untranslated('DecalMeshClass::Peek_Parent') }
  Peek_System(): DecalSystemClass | null { return untranslated('DecalMeshClass::Peek_System') }
  Peek_Next_Visible(): DecalMeshClass | null { return untranslated('DecalMeshClass::Peek_Next_Visible') }
  Set_Next_Visible(mesh: DecalMeshClass | null): void { return untranslated('DecalMeshClass::Set_Next_Visible') }
}

export class RigidDecalMeshClass extends DecalMeshClass {
  Polys: unknown = null
  Verts: unknown = null
  VertNorms: unknown = null
  Shaders: unknown = null
  Textures: unknown = null
  VertexMaterials: unknown = null
  TexCoords: unknown = null
  Decals: unknown = null
  constructor(parent: MeshClass | null, system: DecalSystemClass | null) { super(...([] as unknown as ConstructorParameters<typeof DecalMeshClass>)); untranslated('RigidDecalMeshClass::RigidDecalMeshClass') }
  override destroy(): void { return untranslated('RigidDecalMeshClass::~RigidDecalMeshClass') }
  override Render(): void { return untranslated('RigidDecalMeshClass::Render') }
  override Create_Decal(generator: DecalGeneratorClass | null, localbox: OBBoxClass, apt: Ref<unknown>, world_vertex_locs?: unknown): boolean { return untranslated('RigidDecalMeshClass::Create_Decal') }
  override Delete_Decal(id: number): boolean { return untranslated('RigidDecalMeshClass::Delete_Decal') }
  override Decal_Count(): number { return untranslated('RigidDecalMeshClass::Decal_Count') }
  override Get_Decal_ID(decal_index: number): number { return untranslated('RigidDecalMeshClass::Get_Decal_ID') }
  Process_Material_Run(start_index: number): number { return untranslated('RigidDecalMeshClass::Process_Material_Run') }
}

export class RigidDecalMeshClass_DecalStruct {
  DecalID: number = 0
  VertexStartIndex: number = 0
  VertexCount: number = 0
  FaceStartIndex: number = 0
  FaceCount: number = 0
}

export class SkinDecalMeshClass extends DecalMeshClass {
  Polys: unknown = null
  ParentVertexIndices: unknown = null
  Shaders: unknown = null
  Textures: unknown = null
  VertexMaterials: unknown = null
  TexCoords: unknown = null
  Decals: unknown = null
  constructor(parent: MeshClass | null, system: DecalSystemClass | null) { super(...([] as unknown as ConstructorParameters<typeof DecalMeshClass>)); untranslated('SkinDecalMeshClass::SkinDecalMeshClass') }
  override destroy(): void { return untranslated('SkinDecalMeshClass::~SkinDecalMeshClass') }
  override Render(): void { return untranslated('SkinDecalMeshClass::Render') }
  override Create_Decal(generator: DecalGeneratorClass | null, localbox: OBBoxClass, apt: Ref<unknown>, world_vertex_locs: unknown): boolean { return untranslated('SkinDecalMeshClass::Create_Decal') }
  override Delete_Decal(id: number): boolean { return untranslated('SkinDecalMeshClass::Delete_Decal') }
  override Decal_Count(): number { return untranslated('SkinDecalMeshClass::Decal_Count') }
  override Get_Decal_ID(decal_index: number): number { return untranslated('SkinDecalMeshClass::Get_Decal_ID') }
  Process_Material_Run(start_index: number): number { return untranslated('SkinDecalMeshClass::Process_Material_Run') }
}

export class SkinDecalMeshClass_DecalStruct {
  DecalID: number = 0
  VertexStartIndex: number = 0
  VertexCount: number = 0
  FaceStartIndex: number = 0
  FaceCount: number = 0
}
