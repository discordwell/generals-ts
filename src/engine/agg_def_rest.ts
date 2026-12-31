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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/agg_def.h. Take this line away when the file is translated.

import { type Ref, RenderObjClass, untranslated } from './all.ts'

export class AggregateDefClass {
  m_Version: number = 0
  m_SubobjectList: unknown = null
  m_Info: unknown = null
  m_MiscInfo: unknown = null
  m_pName: string | null = null
  /** The C++ has others: (RenderObjClass &) and (const AggregateDefClass &) */
  constructor() {  }
  destroy(): void { return untranslated('AggregateDefClass::~AggregateDefClass') }
  set(src: AggregateDefClass): AggregateDefClass { return untranslated('AggregateDefClass::operator=') }
  Load_W3D(chunk_load: Ref<unknown>): unknown { return untranslated('AggregateDefClass::Load_W3D') }
  Save_W3D(chunk_save: Ref<unknown>): unknown { return untranslated('AggregateDefClass::Save_W3D') }
  Get_Name(): string | null { return untranslated('AggregateDefClass::Get_Name') }
  Set_Name(pname: string | null): void { return untranslated('AggregateDefClass::Set_Name') }
  Create(): RenderObjClass | null { return untranslated('AggregateDefClass::Create') }
  Clone(): AggregateDefClass | null { return untranslated('AggregateDefClass::Clone') }
  Class_ID(): number { return untranslated('AggregateDefClass::Class_ID') }
  Initialize(base_model: RenderObjClass): void { return untranslated('AggregateDefClass::Initialize') }
  Read_Header(chunk_load: Ref<unknown>): unknown { return untranslated('AggregateDefClass::Read_Header') }
  Read_Info(chunk_load: Ref<unknown>): unknown { return untranslated('AggregateDefClass::Read_Info') }
  Read_Subobject(chunk_load: Ref<unknown>): unknown { return untranslated('AggregateDefClass::Read_Subobject') }
  Read_Class_Info(chunk_load: Ref<unknown>): unknown { return untranslated('AggregateDefClass::Read_Class_Info') }
  Save_Header(chunk_save: Ref<unknown>): unknown { return untranslated('AggregateDefClass::Save_Header') }
  Save_Info(chunk_save: Ref<unknown>): unknown { return untranslated('AggregateDefClass::Save_Info') }
  Save_Subobject(chunk_save: Ref<unknown>, psubobject: unknown): unknown { return untranslated('AggregateDefClass::Save_Subobject') }
  Save_Class_Info(chunk_save: Ref<unknown>): unknown { return untranslated('AggregateDefClass::Save_Class_Info') }
  Attach_Subobjects(base_model: RenderObjClass): void { return untranslated('AggregateDefClass::Attach_Subobjects') }
  Find_Subobject(model: RenderObjClass, mesh_path: (((...args: any[]) => any) | null)[], bone_path: (((...args: any[]) => any) | null)[]): RenderObjClass | null { return untranslated('AggregateDefClass::Find_Subobject') }
  Free_Subobject_List(): void { return untranslated('AggregateDefClass::Free_Subobject_List') }
  Add_Subobject(subobj_info: unknown): void { return untranslated('AggregateDefClass::Add_Subobject') }
  Load_Assets(asset_name: string | null): boolean { return untranslated('AggregateDefClass::Load_Assets') }
  Create_Render_Object(passet_name: string | null): RenderObjClass | null { return untranslated('AggregateDefClass::Create_Render_Object') }
  Is_Object_In_List(passet_name: string | null, node_list: Ref<unknown>): boolean { return untranslated('AggregateDefClass::Is_Object_In_List') }
  Build_Subobject_List(original_model: RenderObjClass, model: RenderObjClass): void { return untranslated('AggregateDefClass::Build_Subobject_List') }
}

export class AggregateDefClass__TEXTURE_INFO {
  names: unknown = null
  pnew_texture: unknown = null
  equals(src: AggregateDefClass__TEXTURE_INFO): boolean { return untranslated('AggregateDefClass::_TEXTURE_INFO::operator==') }
  notEquals(src: AggregateDefClass__TEXTURE_INFO): boolean { return untranslated('AggregateDefClass::_TEXTURE_INFO::operator!=') }
}
