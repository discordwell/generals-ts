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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/distlod.h. Take this line away when the file is translated.

import { AABoxCollisionTestClass, CameraClass, CompositeRenderObjClass, HAnimClass, HAnimComboClass, Matrix3D, OBBoxCollisionTestClass, RayCollisionTestClass, type Ref, RenderInfoClass, RenderObjClass, SpecialRenderInfoClass, Vector3, untranslated } from './all.ts'

export class DistLODClass extends CompositeRenderObjClass {
  LodCount: number = 0
  CurLod: number = 0
  VpPushLod: number = 0
  Lods: DistLODClass_LODNodeClass | null = null
  /** The C++ has others: (const DistLODClass &) */
  constructor(desc: DistLODDefClass) { super(...([] as unknown as ConstructorParameters<typeof CompositeRenderObjClass>)); untranslated('DistLODClass::DistLODClass') }
  override destroy(): void { return untranslated('DistLODClass::~DistLODClass') }
  override Class_ID(): number { return untranslated('DistLODClass::Class_ID') }
  override Get_Num_Polys(): number { return untranslated('DistLODClass::Get_Num_Polys') }
  override Set_Transform(m: Matrix3D): void { return untranslated('DistLODClass::Set_Transform') }
  override Set_Position(v: Vector3): void { return untranslated('DistLODClass::Set_Position') }
  override Get_Num_Sub_Objects(): number { return untranslated('DistLODClass::Get_Num_Sub_Objects') }
  override Get_Sub_Object(index: number): RenderObjClass | null { return untranslated('DistLODClass::Get_Sub_Object') }
  override Add_Sub_Object_To_Bone(subobj: RenderObjClass | null, bone_index: number): number { return untranslated('DistLODClass::Add_Sub_Object_To_Bone') }
  override Set_Animation(): void { return untranslated('DistLODClass::Set_Animation') }
  override Set_Animation_HAnimClass_float_int(motion: HAnimClass | null, frame: number, anim_mode?: number): void { return untranslated('DistLODClass::Set_Animation(HAnimClass *, float, int)') }
  override Set_Animation_HAnimClass_float_HAnimClass_float_float(motion0: HAnimClass | null, frame0: number, motion1: HAnimClass | null, frame1: number, percentage: number): void { return untranslated('DistLODClass::Set_Animation(HAnimClass *, float, HAnimClass *, float, float)') }
  override Set_Animation_HAnimComboClass(anim_combo: HAnimComboClass | null): void { return untranslated('DistLODClass::Set_Animation(HAnimComboClass *)') }
  override Peek_Animation(): HAnimClass | null { return untranslated('DistLODClass::Peek_Animation') }
  override Get_Num_Bones(): number { return untranslated('DistLODClass::Get_Num_Bones') }
  override Get_Bone_Name(bone_index: number): string | null { return untranslated('DistLODClass::Get_Bone_Name') }
  override Get_Bone_Index(bonename: string | null): number { return untranslated('DistLODClass::Get_Bone_Index') }
  override Get_Bone_Transform(bonename: string | null): Matrix3D { return untranslated('DistLODClass::Get_Bone_Transform') }
  override Get_Bone_Transform_int(boneindex: number): Matrix3D { return untranslated('DistLODClass::Get_Bone_Transform(int)') }
  override Capture_Bone(bindex: number): void { return untranslated('DistLODClass::Capture_Bone') }
  override Release_Bone(bindex: number): void { return untranslated('DistLODClass::Release_Bone') }
  override Is_Bone_Captured(bindex: number): boolean { return untranslated('DistLODClass::Is_Bone_Captured') }
  override Control_Bone(bindex: number, tm: Matrix3D, world_space_translation?: boolean): void { return untranslated('DistLODClass::Control_Bone') }
  override Cast_Ray(raytest: RayCollisionTestClass): boolean { return untranslated('DistLODClass::Cast_Ray') }
  override Cast_AABox(boxtest: AABoxCollisionTestClass): boolean { return untranslated('DistLODClass::Cast_AABox') }
  override Cast_OBBox(boxtest: OBBoxCollisionTestClass): boolean { return untranslated('DistLODClass::Cast_OBBox') }
  override Get_Num_Snap_Points(): number { return untranslated('DistLODClass::Get_Num_Snap_Points') }
  override Get_Snap_Point(index: number, set: Vector3 | null): void { return untranslated('DistLODClass::Get_Snap_Point') }
  override Scale(scale: number): void { return untranslated('DistLODClass::Scale') }
  override Scale_float_float_float(scalex: number, scaley: number, scalez: number): void { return untranslated('DistLODClass::Scale(float, float, float)') }
  Get_Switch_Up_Dist(index: number): number { return untranslated('DistLODClass::Get_Switch_Up_Dist') }
  Get_Switch_Down_Dist(index: number): number { return untranslated('DistLODClass::Get_Switch_Down_Dist') }
  Set_Switch_Up_Dist(index: number, dist: number): void { return untranslated('DistLODClass::Set_Switch_Up_Dist') }
  Set_Switch_Down_Dist(index: number, dist: number): void { return untranslated('DistLODClass::Set_Switch_Down_Dist') }
  Free(): void { return untranslated('DistLODClass::Free') }
  Update_Lod(camera: CameraClass): void { return untranslated('DistLODClass::Update_Lod') }
  Increment_Lod(): void { return untranslated('DistLODClass::Increment_Lod') }
  Decrement_Lod(): void { return untranslated('DistLODClass::Decrement_Lod') }
  override Clone(): RenderObjClass { return untranslated('DistLODClass::Clone') }
  override Render(_rinfo: RenderInfoClass): void { return untranslated('DistLODClass::Render') }
}

export class DistLODClass_LODNodeClass {
  Model: RenderObjClass | null = null
  ResUpDist: number = 0
  ResDownDist: number = 0
}

export class DistLODNodeDefStruct {
  Name: string | null = null
  ResDownDist: number = 0
  ResUpDist: number = 0
  constructor() {  }
}

export class DistLODDefClass {
  Name: string | null = null
  LodCount: number = 0
  Lods: DistLODNodeDefStruct | null = null
  /** The C++ has others: (const char *, int, DistLODNodeDefStruct *) */
  constructor() {  }
  destroy(): void { return untranslated('DistLODDefClass::~DistLODDefClass') }
  Load_W3D(cload: Ref<unknown>): unknown { return untranslated('DistLODDefClass::Load_W3D') }
  Get_Name(): string | null { return untranslated('DistLODDefClass::Get_Name') }
  Free(): void { return untranslated('DistLODDefClass::Free') }
  read_header(cload: Ref<unknown>): boolean { return untranslated('DistLODDefClass::read_header') }
  read_node(cload: Ref<unknown>, node: DistLODNodeDefStruct | null): boolean { return untranslated('DistLODDefClass::read_node') }
}
