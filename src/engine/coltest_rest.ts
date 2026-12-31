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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/Coltest.h. Take this line away when the file is translated.

import { AABoxClass, CastResultStruct, Matrix3D, OBBoxClass, RenderObjClass, TriClass, Vector3, blank, untranslated } from './all.ts'

export class CollisionTestClass {
  Result: CastResultStruct | null = null
  CollisionType: number = 0
  CollidedRenderObj: RenderObjClass | null = null
  /** The C++ has others: (const CollisionTestClass &) */
  constructor(res: CastResultStruct | null, collision_type: number) { untranslated('CollisionTestClass::CollisionTestClass') }
}

export class AABoxCollisionTestClass extends CollisionTestClass {
  Box: AABoxClass = blank(() => new AABoxClass())
  Move: Vector3 = blank(() => new Vector3())
  SweepMin: Vector3 = blank(() => new Vector3())
  SweepMax: Vector3 = blank(() => new Vector3())
  /** The C++ has others: (const AABoxCollisionTestClass &) */
  constructor(aabox: AABoxClass, move: Vector3, res: CastResultStruct | null, collision_type?: number) { super(...([] as unknown as ConstructorParameters<typeof CollisionTestClass>)); untranslated('AABoxCollisionTestClass::AABoxCollisionTestClass') }
  Cull(min: Vector3, max: Vector3): boolean { return untranslated('AABoxCollisionTestClass::Cull') }
  Cull_AABoxClass(box: AABoxClass): boolean { return untranslated('AABoxCollisionTestClass::Cull(const AABoxClass &)') }
  Cast_To_Triangle(tri: TriClass): boolean { return untranslated('AABoxCollisionTestClass::Cast_To_Triangle') }
  Translate(translation: Vector3): void { return untranslated('AABoxCollisionTestClass::Translate') }
  Rotate(rotation: unknown): void { return untranslated('AABoxCollisionTestClass::Rotate') }
  Transform(tm: Matrix3D): void { return untranslated('AABoxCollisionTestClass::Transform') }
  set(arg0: AABoxCollisionTestClass): AABoxCollisionTestClass { return untranslated('AABoxCollisionTestClass::operator=') }
}

export class OBBoxCollisionTestClass extends CollisionTestClass {
  Box: OBBoxClass = blank(() => new OBBoxClass())
  Move: Vector3 = blank(() => new Vector3())
  SweepMin: Vector3 = blank(() => new Vector3())
  SweepMax: Vector3 = blank(() => new Vector3())
  /** The C++ has others: (const OBBoxCollisionTestClass &) and (const OBBoxCollisionTestClass &, const Matrix3D &) and (const AABoxCollisionTestClass &, const Matrix3D &) */
  constructor(obbox: OBBoxClass, move: Vector3, res: CastResultStruct | null, type?: number) { super(...([] as unknown as ConstructorParameters<typeof CollisionTestClass>)); untranslated('OBBoxCollisionTestClass::OBBoxCollisionTestClass') }
  Cull(min: Vector3, max: Vector3): boolean { return untranslated('OBBoxCollisionTestClass::Cull') }
  Cull_AABoxClass(box: AABoxClass): boolean { return untranslated('OBBoxCollisionTestClass::Cull(const AABoxClass &)') }
  Cast_To_Triangle(tri: TriClass): boolean { return untranslated('OBBoxCollisionTestClass::Cast_To_Triangle') }
  set(arg0: OBBoxCollisionTestClass): OBBoxCollisionTestClass { return untranslated('OBBoxCollisionTestClass::operator=') }
}
