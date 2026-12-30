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

// Translated to TypeScript and changed: hanim.cpp and hanim.h. References are not counted: Add_Ref and Release_Ref are left out, and Get_... is the same as Peek_...

import type { HTreeClass } from './htree.ts'
import type { Matrix3D } from './matrix3d.ts'
import type { Quaternion } from './quat.ts'
import type { Vector3 } from './vector3.ts'
import { WWMath, WWMATH_EPSILON } from './wwmath.ts'

const fround = Math.fround

export const EMBEDDED_SOUND_BONE_INDEX_NOT_SET = -1

/** An animation of the bones of one HTree. */
export abstract class HAnimClass {
  static readonly CLASSID_UNKNOWNANIM = 0xffffffff
  static readonly CLASSID_HRAWANIM = 0
  static readonly CLASSID_LASTANIM = 0x0000ffff

  EmbeddedSoundBoneIndex = EMBEDDED_SOUND_BONE_INDEX_NOT_SET

  abstract Get_Name(): string
  abstract Get_HName(): string
  Get_Key(): string { return this.Get_Name() }
  abstract Get_Num_Frames(): number
  abstract Get_Frame_Rate(): number
  abstract Get_Total_Time(): number
  abstract Get_Translation(translation: Vector3, pividx: number, frame: number): void
  abstract Get_Orientation(orientation: Quaternion, pividx: number, frame: number): void
  abstract Get_Transform(transform: Matrix3D, pividx: number, frame: number): void
  abstract Get_Visibility(pividx: number, frame: number): boolean
  abstract Get_Num_Pivots(): number
  abstract Is_Node_Motion_Present(pividx: number): boolean

  Has_X_Translation(_pividx: number): boolean { return true }
  Has_Y_Translation(_pividx: number): boolean { return true }
  Has_Z_Translation(_pividx: number): boolean { return true }
  Has_Rotation(_pividx: number): boolean { return true }
  Has_Visibility(_pividx: number): boolean { return true }
  Class_ID(): number { return HAnimClass.CLASSID_UNKNOWNANIM }

  // Animated sound-triggering support
  Has_Embedded_Sounds(): boolean { return this.EmbeddedSoundBoneIndex >= 0 }
  Set_Embedded_Sound_Bone_Index(bone: number): void { this.EmbeddedSoundBoneIndex = bone }
  Get_Embedded_Sound_Bone_Index(): number { return this.EmbeddedSoundBoneIndex }
}

/** A weight for each bone. The C++ inherits from a vector of floats: that is `Vector`. */
export class PivotMapClass {
  Vector: number[] = []
  As_Named_Pivot_Map(): NamedPivotMapClass | null { return null }
}

/** Weights for bones by their names, known before there is an HTree. */
export class NamedPivotMapClass extends PivotMapClass {
  private readonly WeightInfo: { Name: string; Weight: number }[] = []

  override As_Named_Pivot_Map(): NamedPivotMapClass { return this }

  /** add a name & weight to the arrays */
  Add(Name: string, Weight: number): void {
    this.WeightInfo.push({ Name, Weight })
  }

  /** configure the base pivot map using the specified tree */
  Update_Pivot_Map(Tree: HTreeClass): void {
    // first, reset all weights to 1 (the default)
    this.Vector = new Array<number>(Tree.Num_Pivots()).fill(1)
    // for each named pivot, find the correct index and set the weight if the indicated bone is present
    // note: there is no check for redundant names
    let count = this.WeightInfo.length
    while (count--) {
      const actualPivot = Tree.Get_Bone_Index(this.WeightInfo[count]!.Name)
      if (actualPivot !== -1) this.Vector[actualPivot] = this.WeightInfo[count]!.Weight
    }
  }
}

export class HAnimComboDataClass {
  private HAnim: HAnimClass | null = null
  private Frame = 0
  private PrevFrame = 0
  private Weight = 1
  private PivotMap: PivotMapClass | null = null
  /** false if the HAnimCombo allocated it */
  private readonly Shared: boolean

  constructor(shared = false) {
    this.Shared = shared
  }
  clone(): HAnimComboDataClass {
    const copy = new HAnimComboDataClass(this.Shared)
    copy.Copy(this)
    return copy
  }

  /** Everything but Shared. */
  Copy(src: HAnimComboDataClass | null): void {
    this.HAnim = src ? src.HAnim : null
    this.PivotMap = src ? src.PivotMap : null
    this.Frame = src ? src.Frame : 0
    this.PrevFrame = src ? src.PrevFrame : 0
    this.Weight = src ? src.Weight : 1
  }
  Clear(): void {
    this.Copy(null)
  }
  Set_HAnim(motion: HAnimClass | null): void { this.HAnim = motion }
  Give_HAnim(motion: HAnimClass | null): void { this.HAnim = motion }
  Set_Frame(frame: number): void { this.PrevFrame = this.Frame; this.Frame = frame }
  Set_Prev_Frame(frame: number): void { this.PrevFrame = frame }
  Set_Weight(weight: number): void { this.Weight = weight }
  Set_Pivot_Map(map: PivotMapClass | null): void { this.PivotMap = map }

  Peek_HAnim(): HAnimClass | null { return this.HAnim }
  Get_HAnim(): HAnimClass | null { return this.HAnim }
  Get_Frame(): number { return this.Frame }
  Get_Prev_Frame(): number { return this.PrevFrame }
  Get_Weight(): number { return this.Weight }
  Peek_Pivot_Map(): PivotMapClass | null { return this.PivotMap }
  Get_Pivot_Map(): PivotMapClass | null { return this.PivotMap }
  Is_Shared(): boolean { return this.Shared }

  /** Replaces the pivot map with one that is 1 for the bones that the animation moves and 0 for the others. */
  Build_Active_Pivot_Map(): void {
    this.PivotMap = null
    if (!this.HAnim) return
    this.PivotMap = new PivotMapClass()
    const numpivots = this.HAnim.Get_Num_Pivots()
    for (let count = 0; count < numpivots; count++) this.PivotMap.Vector.push(this.HAnim.Is_Node_Motion_Present(count) ? 1 : 0)
  }
}

/** Defines a combination of animations for blending/mixing. */
export class HAnimComboClass {
  private HAnimComboData: HAnimComboDataClass[] = []

  /** allocates specified number of channels and sets them all to not-shared */
  constructor(num_animations = 0) {
    while (num_animations--) this.HAnimComboData.push(new HAnimComboDataClass())
  }
  /** zeros all data */
  Clear(): void {
    for (const data of this.HAnimComboData) if (!data.Is_Shared()) data.Clear()
  }
  /** empties the dynamic vector */
  Reset(): void {
    this.HAnimComboData = []
  }

  /** Normalizes all weights (returns true if succeeded) */
  Normalize_Weights(): boolean {
    // NOTE: This can only work if either no anims have pivot weight maps (in which case we will
    // adjust the anim weights to ensure normalization), or else if all do (in which case we will
    // adjust the pivot maps). Otherwise we do nothing and return false.
    const anim_count = this.Get_Num_Anims()
    if (!anim_count) return true // Trivially succeeded

    let all_pivot_maps = true
    let none_pivot_maps = true
    let num_anim_pivots = 100000
    for (let anim_idx = 0; anim_idx < anim_count; anim_idx++) {
      num_anim_pivots = Math.min(this.Peek_Motion(anim_idx)!.Get_Num_Pivots(), num_anim_pivots)
      if (this.Peek_Pivot_Weight_Map(anim_idx)) none_pivot_maps = false
      else all_pivot_maps = false
    }
    if (num_anim_pivots === 100000) num_anim_pivots = 0

    if (none_pivot_maps) {
      let weight_total = 0
      for (let anim_idx = 0; anim_idx < anim_count; anim_idx++) weight_total = fround(weight_total + this.Get_Weight(anim_idx))
      // weight_total should be very close to 1. If not, normalize this pivot's weights
      if (weight_total !== 0 && WWMath.Fabsf_Legacy(fround(weight_total - 1)) > WWMATH_EPSILON) {
        const oo_total = fround(1 / weight_total)
        for (let anim_idx = 0; anim_idx < anim_count; anim_idx++) this.Set_Weight(anim_idx, fround(this.Get_Weight(anim_idx) * oo_total))
      }
    } else if (all_pivot_maps) {
      for (let piv_idx = 1; piv_idx < num_anim_pivots; piv_idx++) {
        let weight_total = 0
        for (let anim_idx = 0; anim_idx < anim_count; anim_idx++) {
          const weight = fround(this.Get_Weight(anim_idx) * this.Peek_Pivot_Weight_Map(anim_idx)!.Vector[piv_idx]!)
          weight_total = fround(weight_total + weight)
        }
        if (weight_total !== 0 && WWMath.Fabsf_Legacy(fround(weight_total - 1)) > WWMATH_EPSILON) {
          const oo_total = fround(1 / weight_total)
          for (let anim_idx = 0; anim_idx < anim_count; anim_idx++) {
            const pivot_map = this.Get_Pivot_Weight_Map(anim_idx)!
            pivot_map.Vector[piv_idx] = fround(pivot_map.Vector[piv_idx]! * oo_total)
          }
        }
      }
    } else {
      return false
    }
    return true
  }

  Get_Num_Anims(): number { return this.HAnimComboData.length }
  Set_Motion(index: number, motion: HAnimClass | null): void { this.HAnimComboData[index]!.Set_HAnim(motion) }
  Get_Motion(index: number): HAnimClass | null { return this.HAnimComboData[index]!.Peek_HAnim() }
  Peek_Motion(index: number): HAnimClass | null { return this.HAnimComboData[index]!.Peek_HAnim() }
  Set_Frame(index: number, frame: number): void { this.HAnimComboData[index]!.Set_Frame(frame) }
  Get_Frame(index: number): number { return this.HAnimComboData[index]!.Get_Frame() }
  Set_Prev_Frame(index: number, frame: number): void { this.HAnimComboData[index]!.Set_Prev_Frame(frame) }
  Get_Prev_Frame(index: number): number { return this.HAnimComboData[index]!.Get_Prev_Frame() }
  Set_Weight(index: number, weight: number): void { this.HAnimComboData[index]!.Set_Weight(weight) }
  Get_Weight(index: number): number { return this.HAnimComboData[index]!.Get_Weight() }
  Set_Pivot_Weight_Map(index: number, map: PivotMapClass | null): void { this.HAnimComboData[index]!.Set_Pivot_Map(map) }
  Get_Pivot_Weight_Map(index: number): PivotMapClass | null { return this.HAnimComboData[index]!.Get_Pivot_Map() }
  Peek_Pivot_Weight_Map(index: number): PivotMapClass | null { return this.HAnimComboData[index]!.Peek_Pivot_Map() }
  Append_Anim_Combo_Data(Data: HAnimComboDataClass): void { this.HAnimComboData.push(Data) }
  /** DynamicVectorClass::Delete: the first that is the same. */
  Remove_Anim_Combo_Data(Data: HAnimComboDataClass): void {
    const at = this.HAnimComboData.indexOf(Data)
    if (at >= 0) this.HAnimComboData.splice(at, 1)
  }
  Peek_Anim_Combo_Data(index: number): HAnimComboDataClass { return this.HAnimComboData[index]! }
}
