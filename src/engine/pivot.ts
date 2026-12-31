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

import { untranslated } from './all.ts'
import { Matrix3D } from './matrix3d.ts'

const CapOrientation = new Matrix3D()

/** A bone. */
export class PivotClass {
  Name = ''
  Parent: PivotClass | null = null
  /** base-pose transform (relative to parent). */
  BaseTransform = new Matrix3D(true)
  /** computed transform for this pivot */
  Transform = new Matrix3D(true)
  /** When a pivot is 'captured' animation data is ignored and this is used to control it. */
  CapTransform = new Matrix3D(true)
  Index = 0
  /** result of the visibility channel */
  IsVisible = true
  WorldSpaceTranslation = false
  IsCaptured = false

  set(that: PivotClass): this {
    this.Name = that.Name
    this.Parent = that.Parent
    this.BaseTransform.set(that.BaseTransform)
    this.Transform.set(that.Transform)
    this.CapTransform.set(that.CapTransform)
    this.Index = that.Index
    this.IsVisible = that.IsVisible
    this.WorldSpaceTranslation = that.WorldSpaceTranslation
    this.IsCaptured = that.IsCaptured
    return this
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

  // Not translated yet.
  Unused: boolean = false
  destroy(): void { return untranslated('PivotClass::~PivotClass') }
}
