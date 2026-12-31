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

// Translated to TypeScript and changed: of obbox.h what the draw modules ask for. The collisions of such boxes are left out until somebody calls them.

import { Matrix3x3 } from './matrix3.ts'
import { Matrix3D } from './matrix3d.ts'
import { Vector3 } from './vector3.ts'

/** A box in any direction: its center, half of its size, and the rotation. A corner is Center + Basis * Extent. */
export class OBBoxClass {
  Basis = new Matrix3x3(true)
  Center = new Vector3()
  Extent = new Vector3()

  constructor(center?: Vector3, extent?: Vector3) {
    if (center) this.Center.set(center)
    if (extent) this.Extent.set(extent)
  }

  static Transform(tm: Matrix3D, box: OBBoxClass, out: OBBoxClass): void {
    out.Extent.set(box.Extent)
    Matrix3D.Transform_Vector(tm, box.Center, out.Center)
    Matrix3x3.Multiply_Matrix3D_Matrix3x3_Matrix3x3(tm, box.Basis, out.Basis)
  }
}
