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

// Translated to TypeScript and changed: WWMath/v3_rnd.h and v3_rnd.cpp.

import { Random3Class } from './random.ts'
import type { Vector3 } from './vector3.ts'
import { sum2, WWMath } from './wwmath.ts'

const fround = Math.fround
const OOIntMax = fround(1 / fround(0x7fffffff))
const Randomizer = new Random3Class()
const Get_Random_Float_Minus1_To_1 = (): number => fround(fround(Randomizer.Get()) * OOIntMax)

export const Vector3Randomizer_CLASSID_SOLIDBOX = 0
export const Vector3Randomizer_CLASSID_SOLIDSPHERE = 1
export const Vector3Randomizer_CLASSID_HOLLOWSPHERE = 2
export const Vector3Randomizer_CLASSID_SOLIDCYLINDER = 3

/** Gives random vectors in some shape around the origin. */
export interface Vector3Randomizer {
  Class_ID(): number
  Get_Vector(vector: Vector3): void
  /** The largest component that a vector can have. */
  Get_Maximum_Extent(): number
  /** Scale all vectors produced in future. */
  Scale(scale: number): void
  Clone(): Vector3Randomizer
}

export class Vector3SolidBoxRandomizer implements Vector3Randomizer {
  private readonly Extents: Vector3
  constructor(extents: Vector3) {
    this.Extents = extents.clone()
    this.Extents.X = Math.max(extents.X, 0)
    this.Extents.Y = Math.max(extents.Y, 0)
    this.Extents.Z = Math.max(extents.Z, 0)
  }
  Class_ID(): number { return Vector3Randomizer_CLASSID_SOLIDBOX }
  Get_Extents(): Vector3 { return this.Extents }
  Get_Vector(vector: Vector3): void {
    vector.X = fround(Get_Random_Float_Minus1_To_1() * this.Extents.X)
    vector.Y = fround(Get_Random_Float_Minus1_To_1() * this.Extents.Y)
    vector.Z = fround(Get_Random_Float_Minus1_To_1() * this.Extents.Z)
  }
  Get_Maximum_Extent(): number { return Math.max(this.Extents.X, this.Extents.Y, this.Extents.Z) }
  Scale(scale: number): void { this.Extents.timesEquals(Math.max(scale, 0)) }
  Clone(): Vector3Randomizer { return new Vector3SolidBoxRandomizer(this.Extents) }
}

export class Vector3SolidSphereRandomizer implements Vector3Randomizer {
  private Radius: number
  constructor(radius: number) { this.Radius = Math.max(radius, 0) }
  Class_ID(): number { return Vector3Randomizer_CLASSID_SOLIDSPHERE }
  Get_Radius(): number { return this.Radius }
  Get_Vector(vector: Vector3): void {
    // Generate vectors in a cube and discard the ones not in a sphere
    const rad_squared = fround(this.Radius * this.Radius)
    do {
      vector.X = fround(Get_Random_Float_Minus1_To_1() * this.Radius)
      vector.Y = fround(Get_Random_Float_Minus1_To_1() * this.Radius)
      vector.Z = fround(Get_Random_Float_Minus1_To_1() * this.Radius)
    } while (vector.Length2() > rad_squared)
  }
  Get_Maximum_Extent(): number { return this.Radius }
  Scale(scale: number): void { this.Radius = fround(this.Radius * Math.max(scale, 0)) }
  Clone(): Vector3Randomizer { return new Vector3SolidSphereRandomizer(this.Radius) }
}

export class Vector3HollowSphereRandomizer implements Vector3Randomizer {
  private Radius: number
  constructor(radius: number) { this.Radius = Math.max(radius, 0) }
  Class_ID(): number { return Vector3Randomizer_CLASSID_HOLLOWSPHERE }
  Get_Radius(): number { return this.Radius }
  Get_Vector(vector: Vector3): void {
    // Generate vectors in a 2x2x2 origin-centered cube, discard the ones not in a unit-radius sphere and scale the result to Radius.
    let v_l2: number
    do {
      vector.X = Get_Random_Float_Minus1_To_1()
      vector.Y = Get_Random_Float_Minus1_To_1()
      vector.Z = Get_Random_Float_Minus1_To_1()
      v_l2 = vector.Length2()
    } while (v_l2 > 1 || v_l2 === 0)
    vector.timesEquals(fround(this.Radius * WWMath.Inv_Sqrt(v_l2)))
  }
  Get_Maximum_Extent(): number { return this.Radius }
  Scale(scale: number): void { this.Radius = fround(this.Radius * Math.max(scale, 0)) }
  Clone(): Vector3Randomizer { return new Vector3HollowSphereRandomizer(this.Radius) }
}

/** The cylinder lies along the X axis. */
export class Vector3SolidCylinderRandomizer implements Vector3Randomizer {
  private Extent: number
  private Radius: number
  constructor(extent: number, radius: number) {
    this.Extent = Math.max(extent, 0)
    this.Radius = Math.max(radius, 0)
  }
  Class_ID(): number { return Vector3Randomizer_CLASSID_SOLIDCYLINDER }
  Get_Radius(): number { return this.Radius }
  Get_Height(): number { return this.Extent }
  Get_Vector(vector: Vector3): void {
    vector.X = fround(Get_Random_Float_Minus1_To_1() * this.Extent)
    // Generate 2D vectors in a square and discard the ones not in a circle
    const rad_squared = fround(this.Radius * this.Radius)
    do {
      vector.Y = fround(Get_Random_Float_Minus1_To_1() * this.Radius)
      vector.Z = fround(Get_Random_Float_Minus1_To_1() * this.Radius)
    } while (sum2(vector.Y, vector.Y, vector.Z, vector.Z) > rad_squared)
  }
  Get_Maximum_Extent(): number { return Math.max(this.Extent, this.Radius) }
  Scale(scale: number): void {
    scale = Math.max(scale, 0)
    this.Extent = fround(this.Extent * scale)
    this.Radius = fround(this.Radius * scale)
  }
  Clone(): Vector3Randomizer { return new Vector3SolidCylinderRandomizer(this.Extent, this.Radius) }
}
