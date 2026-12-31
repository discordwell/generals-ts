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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/inttest.h. Take this line away when the file is translated.

import { AABoxClass, Matrix3D, OBBoxClass, TriClass, Vector3, blank, untranslated } from './all.ts'

export class IntersectionTestClass {
  CollisionType: number = 0
  /** The C++ has others: (const IntersectionTestClass &) */
  constructor(collision_type: number) { untranslated('IntersectionTestClass::IntersectionTestClass') }
}

export class AABoxIntersectionTestClass extends IntersectionTestClass {
  Box: AABoxClass = blank(() => new AABoxClass())
  /** The C++ has others: (const AABoxIntersectionTestClass &) */
  constructor(box: AABoxClass, collision_type: number) { super(...([] as unknown as ConstructorParameters<typeof IntersectionTestClass>)); untranslated('AABoxIntersectionTestClass::AABoxIntersectionTestClass') }
  Cull(cull_min: Vector3, cull_max: Vector3): boolean { return untranslated('AABoxIntersectionTestClass::Cull') }
  Cull_AABoxClass(cull_box: AABoxClass): boolean { return untranslated('AABoxIntersectionTestClass::Cull(const AABoxClass &)') }
  Intersect_Triangle(tri: TriClass): boolean { return untranslated('AABoxIntersectionTestClass::Intersect_Triangle') }
}

export class OBBoxIntersectionTestClass extends IntersectionTestClass {
  Box: OBBoxClass = blank(() => new OBBoxClass())
  BoundingBox: AABoxClass = blank(() => new AABoxClass())
  /** The C++ has others: (const OBBoxIntersectionTestClass &) and (const OBBoxIntersectionTestClass &, const Matrix3D &) and (const AABoxIntersectionTestClass &, const Matrix3D &) */
  constructor(box: OBBoxClass, collision_type: number) { super(...([] as unknown as ConstructorParameters<typeof IntersectionTestClass>)); untranslated('OBBoxIntersectionTestClass::OBBoxIntersectionTestClass') }
  Cull(min: Vector3, max: Vector3): boolean { return untranslated('OBBoxIntersectionTestClass::Cull') }
  Cull_AABoxClass(box: AABoxClass): boolean { return untranslated('OBBoxIntersectionTestClass::Cull(const AABoxClass &)') }
  Intersect_Triangle(tri: TriClass): boolean { return untranslated('OBBoxIntersectionTestClass::Intersect_Triangle') }
  update_bounding_box(): void { return untranslated('OBBoxIntersectionTestClass::update_bounding_box') }
}
