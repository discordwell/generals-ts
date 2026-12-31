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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/Line3D.h. Take this line away when the file is translated.

import { AABoxClass, RenderInfoClass, RenderObjClass, ShaderClass, SphereClass, Vector3, Vector4, blank, untranslated } from './all.ts'

export class Line3DClass extends RenderObjClass {
  Length: number = 0
  Width: number = 0
  Shader: ShaderClass = blank(() => new ShaderClass())
  vert: (Vector3)[] = Array.from({ length: 8 }, () => blank(() => new Vector3()))
  Color: Vector4 = blank(() => new Vector4())
  SortLevel: unknown = null
  /** The C++ has others: (const Line3DClass &) */
  constructor(start: Vector3, end: Vector3, width: number, r: number, g: number, b: number, opacity?: number) { super(...([] as unknown as ConstructorParameters<typeof RenderObjClass>)); untranslated('Line3DClass::Line3DClass') }
  glueEnforcer(): number { return untranslated('Line3DClass::glueEnforcer') }
  set_Line3DClass(that: Line3DClass): Line3DClass { return untranslated('Line3DClass::operator=(const Line3DClass &)') }
  override destroy(): void { return untranslated('Line3DClass::~Line3DClass') }
  override Class_ID(): number { return untranslated('Line3DClass::Class_ID') }
  override Scale(scale: number): void { return untranslated('Line3DClass::Scale') }
  override Scale_float_float_float(scalex: number, scaley: number, scalez: number): void { return untranslated('Line3DClass::Scale(float, float, float)') }
  override Get_Num_Polys(): number { return untranslated('Line3DClass::Get_Num_Polys') }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { return untranslated('Line3DClass::Get_Obj_Space_Bounding_Sphere') }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { return untranslated('Line3DClass::Get_Obj_Space_Bounding_Box') }
  Reset(new_start: Vector3, new_end: Vector3): void { return untranslated('Line3DClass::Reset') }
  Reset_Vector3_Vector3_float(new_start: Vector3, new_end: Vector3, new_width: number): void { return untranslated('Line3DClass::Reset(const Vector3 &, const Vector3 &, float)') }
  Re_Color(r: number, g: number, b: number): void { return untranslated('Line3DClass::Re_Color') }
  Set_Opacity(opacity: number): void { return untranslated('Line3DClass::Set_Opacity') }
  override Set_Sort_Level(level: number): void { return untranslated('Line3DClass::Set_Sort_Level') }
  override Get_Sort_Level(): number { return untranslated('Line3DClass::Get_Sort_Level') }
  override Clone(): RenderObjClass { return untranslated('Line3DClass::Clone') }
  override Render(_rinfo: RenderInfoClass): void { return untranslated('Line3DClass::Render') }
}
