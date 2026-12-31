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

// Translated to TypeScript and changed: projector.cpp and projector.h.

import { AABoxClass } from './aabox.ts'
import { MatrixMapperClass, MatrixMapperClass_MappingType } from './all.ts'
import { gm_tan } from './gamemath.ts'
import { Matrix3D } from './matrix3d.ts'
import { Matrix4x4 } from './matrix4.ts'
import { OBBoxClass } from './obbox.ts'
import { Vector3 } from './vector3.ts'

const fround = Math.fround
/** Not turned, as all that are made without a Matrix3x3 */
const localbox = new OBBoxClass()

/** Something that throws a texture into the world, as a lamp throws a slide. */
export class ProjectorClass {
  protected readonly Transform = new Matrix3D(true)
  protected readonly Projection = new Matrix4x4(true)
  protected readonly LocalBoundingVolume = new AABoxClass(new Vector3(0, 0, 0), new Vector3(1, 1, 1))
  protected readonly WorldBoundingVolume = new OBBoxClass(new Vector3(0, 0, 0), new Vector3(1, 1, 1))
  protected readonly Mapper = new MatrixMapperClass(0)

  destroy(): void { this.Mapper.Release_Ref() }

  Set_Transform(tm: Matrix3D): void {
    this.Transform.set(tm)
    this.Update_WS_Bounding_Volume()
  }
  Get_Transform(): Matrix3D { return this.Transform }

  Set_Perspective_Projection(hfov: number, vfov: number, znear: number, zfar: number): void {
    this.Mapper.Set_Type(MatrixMapperClass_MappingType.PERSPECTIVE_PROJECTION)
    this.Projection.Init_Perspective(hfov, vfov, fround(0.1), zfar) // don't use znear for the projection matrix

    const tan_hfov2 = fround(gm_tan(hfov) * 0.5)
    const tan_vfov2 = fround(gm_tan(vfov) * 0.5)
    const { Center, Extent } = this.LocalBoundingVolume
    Center.Set(0, 0, fround(-fround(zfar + znear) * 0.5)) // note, zcenter is negative
    Extent.Set(fround(zfar * tan_hfov2), fround(zfar * tan_vfov2), fround(fround(zfar - znear) * 0.5))
    this.Update_WS_Bounding_Volume()
  }
  Set_Ortho_Projection(xmin: number, xmax: number, ymin: number, ymax: number, znear: number, zfar: number): void {
    this.Mapper.Set_Type(MatrixMapperClass_MappingType.ORTHO_PROJECTION)
    this.Projection.Init_Ortho(xmin, xmax, ymin, ymax, fround(0.1), zfar) // don't use znear for the projection matrix

    const { Center, Extent } = this.LocalBoundingVolume
    Center.Set(fround(fround(xmax + xmin) * 0.5), fround(fround(ymax + ymin) * 0.5), fround(-fround(zfar + znear) * 0.5))
    Extent.Set(fround(fround(xmax - xmin) * 0.5), fround(fround(ymax - ymin) * 0.5), fround(fround(zfar - znear) * 0.5))
    this.Update_WS_Bounding_Volume()
  }

  Get_Bounding_Volume(): OBBoxClass { return this.WorldBoundingVolume }
  Compute_Texture_Coordinate(point: Vector3, set_stq: Vector3): void { this.Mapper.Compute_Texture_Coordinate(point, set_stq) }
  Peek_Mapper(): MatrixMapperClass { return this.Mapper }

  /** Recompute our world-space bounding volume */
  protected Update_WS_Bounding_Volume(): void {
    localbox.Center.set(this.LocalBoundingVolume.Center)
    localbox.Extent.set(this.LocalBoundingVolume.Extent)
    OBBoxClass.Transform(this.Transform, localbox, this.WorldBoundingVolume)
  }
}
