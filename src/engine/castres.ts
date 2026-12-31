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

// Translated to TypeScript and changed: castres.h.

import { Vector3 } from './vector3.ts'

/** Result of a volume or ray cast operation. */
export class CastResultStruct {
  /** was the inital configuration interpenetrating something? */
  StartBad = false
  /** fraction of the move up until collision */
  Fraction = 1
  /** surface normal at the collision point */
  readonly Normal = new Vector3()
  /** surface type of polygon at collision point (see W3D_SURFACE_TYPES in w3d_file.h) */
  SurfaceType = 0
  /** This signals the collision code to compute the point of collision */
  ComputeContactPoint = false
  /** This will be set to the point of collision if ComputeContactPoint is true */
  readonly ContactPoint = new Vector3()

  Reset(): void {
    this.StartBad = false
    this.Fraction = 1
    this.Normal.Set(0, 0, 0)
    this.SurfaceType = 0
    this.ComputeContactPoint = false
    this.ContactPoint.Set(0, 0, 0)
  }
}
