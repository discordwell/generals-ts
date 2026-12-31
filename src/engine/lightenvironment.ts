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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/lightenvironment.h. Take this line away when the file is translated.

import { LightClass, Matrix3D, Vector3, blank, untranslated } from './all.ts'

export class LightEnvironmentClass {
  LightCount: number = 0
  ObjectCenter: Vector3 = blank(() => new Vector3())
  InputLights: (LightEnvironmentClass_InputLightStruct)[] = Array.from({ length: 4 }, () => blank(() => new LightEnvironmentClass_InputLightStruct()))
  OutputAmbient: Vector3 = blank(() => new Vector3())
  OutputLights: (LightEnvironmentClass_OutputLightStruct)[] = Array.from({ length: 4 }, () => blank(() => new LightEnvironmentClass_OutputLightStruct()))
  FillLight: LightEnvironmentClass_InputLightStruct = blank(() => new LightEnvironmentClass_InputLightStruct())
  FillIntensity: number = 0
  constructor() {  }
  destroy(): void { return untranslated('LightEnvironmentClass::~LightEnvironmentClass') }
  Reset(object_center: Vector3, scene_ambient: Vector3): void { return untranslated('LightEnvironmentClass::Reset') }
  Add_Light(light: LightClass): void { return untranslated('LightEnvironmentClass::Add_Light') }
  Pre_Render_Update(camera_tm: Matrix3D): void { return untranslated('LightEnvironmentClass::Pre_Render_Update') }
  Add_Fill_Light(): void { return untranslated('LightEnvironmentClass::Add_Fill_Light') }
  Calculate_Fill_Light(): void { return untranslated('LightEnvironmentClass::Calculate_Fill_Light') }
  Set_Fill_Intensity(intensity: number): void { return untranslated('LightEnvironmentClass::Set_Fill_Intensity') }
  Get_Equivalent_Ambient(): Vector3 { return untranslated('LightEnvironmentClass::Get_Equivalent_Ambient') }
  Set_Output_Ambient(oa: Vector3): void { return untranslated('LightEnvironmentClass::Set_Output_Ambient') }
  Get_Light_Count(): number { return untranslated('LightEnvironmentClass::Get_Light_Count') }
  Get_Light_Direction(i: number): Vector3 { return untranslated('LightEnvironmentClass::Get_Light_Direction') }
  Get_Light_Diffuse(i: number): Vector3 { return untranslated('LightEnvironmentClass::Get_Light_Diffuse') }
  isPointLight(i: number): boolean { return untranslated('LightEnvironmentClass::isPointLight') }
  getPointIrad(i: number): number { return untranslated('LightEnvironmentClass::getPointIrad') }
  getPointOrad(i: number): number { return untranslated('LightEnvironmentClass::getPointOrad') }
  getPointDiffuse(i: number): Vector3 { return untranslated('LightEnvironmentClass::getPointDiffuse') }
  getPointAmbient(i: number): Vector3 { return untranslated('LightEnvironmentClass::getPointAmbient') }
  getPointCenter(i: number): Vector3 { return untranslated('LightEnvironmentClass::getPointCenter') }
  static Set_Lighting_LOD_Cutoff(inten: number): void { return untranslated('LightEnvironmentClass::Set_Lighting_LOD_Cutoff') }
  static Get_Lighting_LOD_Cutoff(): number { return untranslated('LightEnvironmentClass::Get_Lighting_LOD_Cutoff') }
  static Get_Max_Lights(): number { return untranslated('LightEnvironmentClass::Get_Max_Lights') }
  equals(that: LightEnvironmentClass): boolean { return untranslated('LightEnvironmentClass::operator==') }
}

export class LightEnvironmentClass_InputLightStruct {
  Direction: Vector3 = blank(() => new Vector3())
  Ambient: Vector3 = blank(() => new Vector3())
  Diffuse: Vector3 = blank(() => new Vector3())
  DiffuseRejected: boolean = false
  m_point: boolean = false
  m_center: Vector3 = blank(() => new Vector3())
  m_innerRadius: number = 0
  m_outerRadius: number = 0
  m_ambient: Vector3 = blank(() => new Vector3())
  m_diffuse: Vector3 = blank(() => new Vector3())
  Init(light: LightClass, object_center: Vector3): void { return untranslated('LightEnvironmentClass::InputLightStruct::Init') }
  Init_From_Point_Or_Spot_Light(light: LightClass, object_center: Vector3): void { return untranslated('LightEnvironmentClass::InputLightStruct::Init_From_Point_Or_Spot_Light') }
  Init_From_Directional_Light(light: LightClass, object_center: Vector3): void { return untranslated('LightEnvironmentClass::InputLightStruct::Init_From_Directional_Light') }
  Contribution(): number { return untranslated('LightEnvironmentClass::InputLightStruct::Contribution') }
}

export class LightEnvironmentClass_OutputLightStruct {
  Direction: Vector3 = blank(() => new Vector3())
  Diffuse: Vector3 = blank(() => new Vector3())
  Init(input: LightEnvironmentClass_InputLightStruct, camera_tm: Matrix3D): void { return untranslated('LightEnvironmentClass::OutputLightStruct::Init') }
}
