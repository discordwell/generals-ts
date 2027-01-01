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

// Translated to TypeScript and changed: pivot.cpp and pivot.h, without LAZY_CAP_MTX_ALLOC.

import { Matrix3D } from './matrix3d.ts'
import type { Vector3 } from './vector3.ts'

const CapOrientation = new Matrix3D()
/** Never written to. */
const identity = new Matrix3D(true)

/** A bone. */
export class PivotClass {
  Name = ''
  Parent: PivotClass | null = null
  /** base-pose transform (relative to parent). Copies of a tree have the same one: Set_Base_Translation makes a new one. */
  BaseTransform = identity
  /** computed transform for this pivot */
  readonly Transform: Matrix3D
  /** When a pivot is 'captured' animation data is ignored and this is used to control it. */
  CapTransform = identity
  Index = 0
  /** result of the visibility channel */
  IsVisible = true
  WorldSpaceTranslation = false
  IsCaptured = false

  /** All pivots of a tree have their places in one array. */
  constructor(places?: Float32Array, index = 0) {
    this.Transform = new Matrix3D(true, places?.subarray(12 * index, 12 * index + 12))
  }

  set(that: PivotClass): this {
    this.Name = that.Name
    this.Parent = that.Parent
    this.BaseTransform = that.BaseTransform
    this.Transform.set(that.Transform)
    if (that.CapTransform !== identity) this.Set_Cap_Transform(that.CapTransform)
    else this.CapTransform = identity
    this.Index = that.Index
    this.IsVisible = that.IsVisible
    this.WorldSpaceTranslation = that.WorldSpaceTranslation
    this.IsCaptured = that.IsCaptured
    return this
  }

  Set_Base_Translation(translation: Vector3): void {
    this.BaseTransform = new Matrix3D().set(this.BaseTransform)
    this.BaseTransform.Set_Translation(translation)
  }

  Set_Cap_Transform(tm: Matrix3D): void {
    if (this.CapTransform === identity) this.CapTransform = new Matrix3D()
    this.CapTransform.set(tm)
  }

  Capture_Update(): void {
    const ct = this.CapTransform
    if (this.WorldSpaceTranslation) {
      // The Translation of CapTransform is meant to be in world space,
      // so remove before applying orientation
      CapOrientation.set(ct)
      CapOrientation.Set_X_Translation(0)
      CapOrientation.Set_Y_Translation(0)
      CapOrientation.Set_Z_Translation(0)
      this.Transform.postMul(CapOrientation)
      // Now apply translation in world space
      this.Transform.Adjust_X_Translation(ct.Get_X_Translation())
      this.Transform.Adjust_Y_Translation(ct.Get_Y_Translation())
      this.Transform.Adjust_Z_Translation(ct.Get_Z_Translation())
    } else {
      this.Transform.postMul(ct)
    }
  }
  Is_Captured(): boolean { return this.IsCaptured }
}
