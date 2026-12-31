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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/Scene.h. Take this line away when the file is translated.

import { CameraClass, type Ref, RefCountClass, RenderInfoClass, RenderObjClass, Vector3, blank, untranslated } from './all.ts'

export class SceneIterator {
  constructor() {  }
  destroy(): void { return untranslated('SceneIterator::~SceneIterator') }
  First(): void { return untranslated('SceneIterator::First = 0') }
  Next(): void { return untranslated('SceneIterator::Next = 0') }
  Is_Done(): boolean { return untranslated('SceneIterator::Is_Done = 0') }
  Current_Item(): RenderObjClass | null { return untranslated('SceneIterator::Current_Item = 0') }
}

export class SceneClass extends RefCountClass {
  AmbientLight: Vector3 = blank(() => new Vector3())
  PolyRenderMode: unknown = null
  ExtraPassPolyRenderMode: unknown = null
  FogEnabled: boolean = false
  FogColor: Vector3 = blank(() => new Vector3())
  FogStart: number = 0
  FogEnd: number = 0
  /** The C++ has others: (const SceneClass &) */
  constructor() { super(...([] as unknown as ConstructorParameters<typeof RefCountClass>));  }
  override destroy(): void { return untranslated('SceneClass::~SceneClass') }
  Get_Scene_ID(): number { return untranslated('SceneClass::Get_Scene_ID') }
  Add_Render_Object(obj: RenderObjClass | null): void { return untranslated('SceneClass::Add_Render_Object') }
  Remove_Render_Object(obj: RenderObjClass | null): void { return untranslated('SceneClass::Remove_Render_Object') }
  Create_Iterator(onlyvisible?: boolean): SceneIterator | null { return untranslated('SceneClass::Create_Iterator = 0') }
  Destroy_Iterator(it: SceneIterator | null): void { return untranslated('SceneClass::Destroy_Iterator = 0') }
  Set_Ambient_Light(color: Vector3): void { return untranslated('SceneClass::Set_Ambient_Light') }
  Get_Ambient_Light(): Vector3 { return untranslated('SceneClass::Get_Ambient_Light') }
  Set_Fog_Enable(set: boolean): void { return untranslated('SceneClass::Set_Fog_Enable') }
  Get_Fog_Enable(): boolean { return untranslated('SceneClass::Get_Fog_Enable') }
  Set_Fog_Color(color: Vector3): void { return untranslated('SceneClass::Set_Fog_Color') }
  Get_Fog_Color(): Vector3 { return untranslated('SceneClass::Get_Fog_Color') }
  Set_Fog_Range(start: number, end: number): void { return untranslated('SceneClass::Set_Fog_Range') }
  Get_Fog_Range(start: Ref<number> | null, end: Ref<number> | null): void { return untranslated('SceneClass::Get_Fog_Range') }
  Set_Polygon_Mode(mode: unknown): void { return untranslated('SceneClass::Set_Polygon_Mode') }
  Get_Polygon_Mode(): unknown { return untranslated('SceneClass::Get_Polygon_Mode') }
  Set_Extra_Pass_Polygon_Mode(mode: unknown): void { return untranslated('SceneClass::Set_Extra_Pass_Polygon_Mode') }
  Get_Extra_Pass_Polygon_Mode(): unknown { return untranslated('SceneClass::Get_Extra_Pass_Polygon_Mode') }
  Register(obj: RenderObjClass | null, for_what: unknown): void { return untranslated('SceneClass::Register = 0') }
  Unregister(obj: RenderObjClass | null, for_what: unknown): void { return untranslated('SceneClass::Unregister = 0') }
  Compute_Point_Visibility(rinfo: RenderInfoClass, point: Vector3): number { return untranslated('SceneClass::Compute_Point_Visibility') }
  Save(csave: Ref<unknown>): void { return untranslated('SceneClass::Save') }
  Load(cload: Ref<unknown>): void { return untranslated('SceneClass::Load') }
  Render(rinfo: RenderInfoClass): void { return untranslated('SceneClass::Render') }
  equals(arg0: SceneClass): SceneClass { return untranslated('SceneClass::operator==') }
  Customized_Render(rinfo: RenderInfoClass): void { return untranslated('SceneClass::Customized_Render = 0') }
  Pre_Render_Processing(rinfo: RenderInfoClass): void { return untranslated('SceneClass::Pre_Render_Processing') }
  Post_Render_Processing(rinfo: RenderInfoClass): void { return untranslated('SceneClass::Post_Render_Processing') }
}

export class SimpleSceneClass extends SceneClass {
  Visibility_Checked: boolean = false
  RenderList: unknown = null
  UpdateList: unknown = null
  LightList: unknown = null
  ReleaseList: unknown = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SceneClass>));  }
  override destroy(): void { return untranslated('SimpleSceneClass::~SimpleSceneClass') }
  override Get_Scene_ID(): number { return untranslated('SimpleSceneClass::Get_Scene_ID') }
  override Add_Render_Object(obj: RenderObjClass | null): void { return untranslated('SimpleSceneClass::Add_Render_Object') }
  override Remove_Render_Object(obj: RenderObjClass | null): void { return untranslated('SimpleSceneClass::Remove_Render_Object') }
  Remove_All_Render_Objects(): void { return untranslated('SimpleSceneClass::Remove_All_Render_Objects') }
  override Register(obj: RenderObjClass | null, for_what: unknown): void { return untranslated('SimpleSceneClass::Register') }
  override Unregister(obj: RenderObjClass | null, for_what: unknown): void { return untranslated('SimpleSceneClass::Unregister') }
  override Create_Iterator(onlyvisible?: boolean): SceneIterator | null { return untranslated('SimpleSceneClass::Create_Iterator') }
  override Destroy_Iterator(it: SceneIterator | null): void { return untranslated('SimpleSceneClass::Destroy_Iterator') }
  Visibility_Check(camera: CameraClass | null): void { return untranslated('SimpleSceneClass::Visibility_Check') }
  override Compute_Point_Visibility(rinfo: RenderInfoClass, point: Vector3): number { return untranslated('SimpleSceneClass::Compute_Point_Visibility') }
  override Customized_Render(rinfo: RenderInfoClass): void { return untranslated('SimpleSceneClass::Customized_Render') }
  override Post_Render_Processing(rinfo: RenderInfoClass): void { return untranslated('SimpleSceneClass::Post_Render_Processing') }
}
