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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/Light.h. Take this line away when the file is translated.

import { AABoxClass, LightClass_LightType, type Ref, RenderInfoClass, RenderObjClass, SceneClass, SphereClass, Vector3, blank, untranslated } from './all.ts'

export class LightClass extends RenderObjClass {
  Type: LightClass_LightType = null as unknown as LightClass_LightType
  Flags: number = 0
  CastShadows: boolean = false
  Intensity: number = 0
  Ambient: Vector3 = blank(() => new Vector3())
  Diffuse: Vector3 = blank(() => new Vector3())
  Specular: Vector3 = blank(() => new Vector3())
  NearAttenStart: number = 0
  NearAttenEnd: number = 0
  FarAttenStart: number = 0
  FarAttenEnd: number = 0
  SpotAngle: number = 0
  SpotAngleCos: number = 0
  SpotExponent: number = 0
  SpotDirection: Vector3 = blank(() => new Vector3())
  /** The C++ has others: (const LightClass &) */
  constructor(type?: LightClass_LightType) { super(...([] as unknown as ConstructorParameters<typeof RenderObjClass>)); untranslated('LightClass::LightClass') }
  set_LightClass(arg0: LightClass): LightClass { return untranslated('LightClass::operator=(const LightClass &)') }
  override destroy(): void { return untranslated('LightClass::~LightClass') }
  override Class_ID(): number { return untranslated('LightClass::Class_ID') }
  Is_Vertex_Processor(): boolean { return untranslated('LightClass::Is_Vertex_Processor') }
  override Notify_Added(scene: SceneClass | null): void { return untranslated('LightClass::Notify_Added') }
  override Notify_Removed(scene: SceneClass | null): void { return untranslated('LightClass::Notify_Removed') }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { return untranslated('LightClass::Get_Obj_Space_Bounding_Sphere') }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { return untranslated('LightClass::Get_Obj_Space_Bounding_Box') }
  Get_Type(): LightClass_LightType { return untranslated('LightClass::Get_Type') }
  Set_Intensity(inten: number): void { return untranslated('LightClass::Set_Intensity') }
  Get_Intensity(): number { return untranslated('LightClass::Get_Intensity') }
  Set_Ambient(color: Vector3): void { return untranslated('LightClass::Set_Ambient') }
  Get_Ambient(set_c: Vector3 | null): void { return untranslated('LightClass::Get_Ambient') }
  Set_Diffuse(color: Vector3): void { return untranslated('LightClass::Set_Diffuse') }
  Get_Diffuse(set_c: Vector3 | null): void { return untranslated('LightClass::Get_Diffuse') }
  Set_Specular(color: Vector3): void { return untranslated('LightClass::Set_Specular') }
  Get_Specular(set_c: Vector3 | null): void { return untranslated('LightClass::Get_Specular') }
  Set_Far_Attenuation_Range(fStart: number, fEnd: number): void { return untranslated('LightClass::Set_Far_Attenuation_Range') }
  Get_Far_Attenuation_Range(fStart: Ref<number>, fEnd: Ref<number>): void { return untranslated('LightClass::Get_Far_Attenuation_Range') }
  Get_Far_Attenuation_Range_float_float(fStart: Ref<number>, fEnd: Ref<number>): void { return untranslated('LightClass::Get_Far_Attenuation_Range(float &, float &)') }
  Set_Near_Attenuation_Range(nStart: number, nEnd: number): void { return untranslated('LightClass::Set_Near_Attenuation_Range') }
  Get_Near_Attenuation_Range(nStart: Ref<number>, nEnd: Ref<number>): void { return untranslated('LightClass::Get_Near_Attenuation_Range') }
  Get_Attenuation_Range(): number { return untranslated('LightClass::Get_Attenuation_Range') }
  Set_Flag(flag: unknown, onoff: boolean): void { return untranslated('LightClass::Set_Flag') }
  Get_Flag(flag: unknown): number { return untranslated('LightClass::Get_Flag') }
  Enable_Shadows(onoff: boolean): void { return untranslated('LightClass::Enable_Shadows') }
  Are_Shadows_Enabled(): boolean { return untranslated('LightClass::Are_Shadows_Enabled') }
  Set_Spot_Angle(a: number): void { return untranslated('LightClass::Set_Spot_Angle') }
  Get_Spot_Angle(): number { return untranslated('LightClass::Get_Spot_Angle') }
  Get_Spot_Angle_Cos(): number { return untranslated('LightClass::Get_Spot_Angle_Cos') }
  Set_Spot_Direction(dir: Vector3): void { return untranslated('LightClass::Set_Spot_Direction') }
  Get_Spot_Direction(dir: Vector3): void { return untranslated('LightClass::Get_Spot_Direction') }
  Set_Spot_Exponent(k: number): void { return untranslated('LightClass::Set_Spot_Exponent') }
  Get_Spot_Exponent(): number { return untranslated('LightClass::Get_Spot_Exponent') }
  Load_W3D(cload: Ref<unknown>): unknown { return untranslated('LightClass::Load_W3D') }
  Save_W3D(csave: Ref<unknown>): unknown { return untranslated('LightClass::Save_W3D') }
  override Get_Factory(): unknown { return untranslated('LightClass::Get_Factory') }
  override Save(csave: Ref<unknown>): boolean { return untranslated('LightClass::Save') }
  override Load(cload: Ref<unknown>): boolean { return untranslated('LightClass::Load') }
  override Clone(): RenderObjClass { return untranslated('LightClass::Clone') }
  override Render(_rinfo: RenderInfoClass): void { return untranslated('LightClass::Render') }
}
