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

// Translated to TypeScript and changed: frustum.h and frustum.cpp of WWMath.

import { Matrix3D } from './matrix3d.ts'
import { PlaneClass } from './plane.ts'
import type { Vector2 } from './vector2.ts'
import { Vector3 } from './vector3.ts'

const zv = new Vector3()
const xvector = new Vector3()
const yvector = new Vector3()
const zvector = new Vector3()

export class FrustumClass {
  readonly CameraTransform = new Matrix3D()
  /** The normals point outward: near, bottom, right, top, left, far. */
  readonly Planes: readonly PlaneClass[] = Array.from({ length: 6 }, () => new PlaneClass())
  /** Upper left, upper right, lower left and lower right of the near plane, then those of the far one. */
  readonly Corners: readonly Vector3[] = Array.from({ length: 8 }, () => new Vector3())
  readonly BoundMin = new Vector3()
  readonly BoundMax = new Vector3()

  set(that: FrustumClass): this {
    this.CameraTransform.set(that.CameraTransform)
    for (let i = 0; i < 6; i++) this.Planes[i]!.set(that.Planes[i]!)
    for (let i = 0; i < 8; i++) this.Corners[i]!.set(that.Corners[i]!)
    this.BoundMin.set(that.BoundMin)
    this.BoundMax.set(that.BoundMax)
    return this
  }
  Get_Bound_Min(): Vector3 { return this.BoundMin }
  Get_Bound_Max(): Vector3 { return this.BoundMax }

  /** The viewport lies at a distance of 1. The planes are at negative z; positive ones are turned around. */
  Init(camera: Matrix3D, vpmin: Vector2, vpmax: Vector2, znear: number, zfar: number): void {
    const { CameraTransform, Corners, Planes, BoundMin, BoundMax } = this
    CameraTransform.set(camera)

    // Forward is negative Z in our viewspace coordinate system.
    if (znear > 0 && zfar > 0) {
      znear = -znear
      zfar = -zfar
    }

    // The corners are multiplied with a negative z, which exchanges least and greatest. The reference turns them around before; Electronic Arts' code has
    // an oblique frustum at the wrong side.
    const left = -vpmax.X
    const right = -vpmin.X
    const bottom = -vpmax.Y
    const top = -vpmin.Y

    // If the z-vector of the camera does not point where a right-handed one would, we have a reflected matrix: flip the corners horizontally.
    Vector3.Cross_Product(CameraTransform.Get_X_Vector(xvector), CameraTransform.Get_Y_Vector(yvector), zv)
    const flip = Vector3.Dot_Product(CameraTransform.Get_Z_Vector(zvector), zv) < 0 ? 1 : 0
    Corners[0 ^ flip]!.Set(left, top, 1)
    Corners[1 ^ flip]!.Set(right, top, 1)
    Corners[2 ^ flip]!.Set(left, bottom, 1)
    Corners[3 ^ flip]!.Set(right, bottom, 1)
    for (let i = 0; i < 4; i++) {
      Corners[i + 4]!.set(Corners[i]!).timesEquals(zfar)
      Corners[i]!.timesEquals(znear)
    }

    // Transform the eight corners of the view frustum from camera space to world space.
    for (let i = 0; i < 8; i++) Matrix3D.Transform_Vector(CameraTransform, Corners[i]!, Corners[i]!)

    Planes[0]!.Set_Vector3_Vector3_Vector3(Corners[0]!, Corners[3]!, Corners[1]!)
    Planes[1]!.Set_Vector3_Vector3_Vector3(Corners[0]!, Corners[5]!, Corners[4]!)
    Planes[2]!.Set_Vector3_Vector3_Vector3(Corners[0]!, Corners[6]!, Corners[2]!)
    Planes[3]!.Set_Vector3_Vector3_Vector3(Corners[2]!, Corners[7]!, Corners[3]!)
    Planes[4]!.Set_Vector3_Vector3_Vector3(Corners[1]!, Corners[7]!, Corners[5]!)
    Planes[5]!.Set_Vector3_Vector3_Vector3(Corners[4]!, Corners[7]!, Corners[6]!)

    // find the bounding box of the entire frustum (may be used for sloppy quick rejection)
    BoundMin.set(Corners[0]!)
    BoundMax.set(Corners[0]!)
    for (let i = 1; i < 8; i++) {
      BoundMin.Update_Min(Corners[i]!)
      BoundMax.Update_Max(Corners[i]!)
    }
  }
}
