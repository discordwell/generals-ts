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

// Translated to TypeScript and changed: htree.cpp and htree.h.

import type { ChunkLoadClass } from '../formats/chunkio.ts'
import * as F from '../formats/w3d_file.ts'
import type { HAnimClass, HAnimComboClass } from './hanim.ts'
import type { HRawAnimClass } from './hrawanim.ts'
import { equalNoCase } from './asciistring.ts'
import { Matrix3D } from './matrix3d.ts'
import { PivotClass } from './pivot.ts'
import { Build_Matrix3D, Fast_Slerp, Quaternion } from './quat.ts'
import { Vector3 } from './vector3.ts'
import { WWMath } from './wwmath.ts'

const fround = Math.fround
const mtx = new Matrix3D()
const anim_tm = new Matrix3D()
const curr_tm = new Matrix3D()
const trans = new Vector3()
const trans0 = new Vector3()
const trans1 = new Vector3()
const q = new Quaternion()
const q0 = new Quaternion()
const q1 = new Quaternion()

const farthestOf = new WeakMap<HAnimClass, number[]>()
/** How far an animation moves this bone at most. */
function farthest(motion: HAnimClass, pivot_index: number): number {
  let known = farthestOf.get(motion)
  if (!known) farthestOf.set(motion, (known = []))
  let most = known[pivot_index]
  if (most === undefined) {
    most = 0
    for (let frame = 0; frame < motion.Get_Num_Frames(); frame++) {
      motion.Get_Translation(trans, pivot_index, frame)
      most = Math.max(most, trans.Length())
    }
    known[pivot_index] = most
  }
  return most
}

/** Not in the C++. Each object that hangs on a bone names it in 16 bits. */
const MOST_PIVOTS = 1 << 16

/**
 * A hierarchy of coordinate systems in an initial configuration. All motion data is applied to one of these objects. Motion is stored as deltas from the
 * hierarchy tree's initial configuration.
 *
 * Simple_Evaluate_Pivot without an animation is Simple_Evaluate_Pivot_int_Matrix3D, and Create_Interpolated of three trees is
 * Create_Interpolated_HTreeClass_HTreeClass_HTreeClass.
 */
export class HTreeClass {
  static readonly OK = 0
  static readonly LOAD_ERROR = 1

  private Name = ''
  private NumPivots = 0
  private Pivot: PivotClass[] = []
  /** Not in the C++: somebody has captured one of its bones, but for the root. */
  Is_Held = false
  /** Which ones, but for the root, from the first to the last */
  Held_Bones: number[] = []
  private ScaleFactor = 1

  Init_Default(): void {
    this.Free()
    this.NumPivots = 1
    this.Pivot = [new PivotClass()]
    this.Pivot[0]!.Name = 'RootTransform'
    this.Name = ''
  }

  clone(): HTreeClass {
    const copy = new HTreeClass()
    copy.Name = this.Name
    copy.NumPivots = this.NumPivots
    const places = new Float32Array(12 * this.Pivot.length)
    copy.Pivot = this.Pivot.map((src, i) => new PivotClass(places, i).set(src))
    for (const pivot of copy.Pivot) if (pivot.Parent) pivot.Parent = copy.Pivot[pivot.Parent.Index]!
    copy.ScaleFactor = this.ScaleFactor
    copy.Is_Held = this.Is_Held
    copy.Held_Bones = [...this.Held_Bones]
    return copy
  }

  Load_W3D(cload: ChunkLoadClass): number {
    this.Free()
    if (!cload.Open_Chunk()) return HTreeClass.LOAD_ERROR
    if (cload.Cur_Chunk_ID() !== F.W3D_CHUNK_HIERARCHY_HEADER) return HTreeClass.LOAD_ERROR
    const header = cload.Read_Struct(F.W3dHierarchyStruct)
    if (!header) return HTreeClass.LOAD_ERROR
    cload.Close_Chunk()

    // Check the version, if < 3.0 add a root node for everything to attach to.
    let pre30 = false
    if (header.Version < 0x30000) {
      header.NumPivots++
      pre30 = true
    }
    this.Name = header.Name
    this.NumPivots = header.NumPivots | 0
    if (this.NumPivots < 1 || this.NumPivots >= MOST_PIVOTS) return HTreeClass.LOAD_ERROR
    const places = new Float32Array(12 * this.NumPivots)
    this.Pivot = Array.from({ length: this.NumPivots }, (_, i) => new PivotClass(places, i))

    while (cload.Open_Chunk()) {
      if (cload.Cur_Chunk_ID() === F.W3D_CHUNK_PIVOTS && !this.read_pivots(cload, pre30)) {
        this.Free()
        return HTreeClass.LOAD_ERROR
      }
      cload.Close_Chunk()
    }
    return HTreeClass.OK
  }

  private read_pivots(cload: ChunkLoadClass, pre30: boolean): boolean {
    let first_piv = 0
    if (pre30) {
      this.Pivot[0]!.set(new PivotClass())
      this.Pivot[0]!.Name = 'RootTransform'
      first_piv++
    }
    for (let pidx = first_piv; pidx < this.NumPivots; pidx++) {
      const piv = cload.Read_Struct(F.W3dPivotStruct)
      if (!piv) return false
      const pivot = this.Pivot[pidx]!
      pivot.Name = piv.Name
      pivot.Index = pidx
      pivot.BaseTransform = new Matrix3D(true)
      pivot.BaseTransform.Translate(piv.Translation.X, piv.Translation.Y, piv.Translation.Z)
      q.Set(piv.Rotation.Q[0]!, piv.Rotation.Q[1]!, piv.Rotation.Q[2]!, piv.Rotation.Q[3]!)
      pivot.BaseTransform.postMul(Build_Matrix3D(q, mtx))
      // At version 3.0 a root node was added, this "fixes up" pre-3.0 files to have that root node
      if (pre30) piv.ParentIdx = (piv.ParentIdx + 1) >>> 0
      // The first pivot will have a parent index of -1 (in post-3.0 files).
      pivot.Parent = piv.ParentIdx === 0xffffffff ? null : this.Pivot[piv.ParentIdx] ?? null
    }
    this.Pivot[0]!.Transform.Make_Identity()
    this.Pivot[0]!.IsVisible = true
    return true
  }

  private Free(): void {
    this.Pivot = []
    this.NumPivots = 0
    // Also clean up other members:
    this.ScaleFactor = 1
  }

  Get_Name(): string { return this.Name }
  Num_Pivots(): number { return this.NumPivots }

  /** Where a pivot is in one frame of an animation, without a change to the tree. */
  Simple_Evaluate_Pivot(motion: HAnimClass | null, pivot_index: number, frame: number, obj_tm: Matrix3D, end_tm: Matrix3D): boolean {
    end_tm.Make_Identity()
    if (!motion || pivot_index < 0 || pivot_index >= this.NumPivots) return false
    for (let pivot: PivotClass | null = this.Pivot[pivot_index]!; pivot?.Parent; pivot = pivot.Parent) {
      // Build a matrix that represents the animation for this pivot
      motion.Get_Transform(anim_tm, pivot.Index, frame)
      anim_tm.Get_Translation(trans)
      anim_tm.Set_Translation(trans.timesEquals(this.ScaleFactor))
      // Transform the animation transform by the 'relative-to-parent' transform.
      Matrix3D.Multiply(pivot.BaseTransform, anim_tm, curr_tm)
      end_tm.preMul(curr_tm)
    }
    end_tm.preMul(obj_tm)
    return true
  }

  Simple_Evaluate_Pivot_int_Matrix3D(pivot_index: number, obj_tm: Matrix3D, end_tm: Matrix3D): boolean {
    end_tm.Make_Identity()
    if (pivot_index < 0 || pivot_index >= this.NumPivots) return false
    for (let pivot: PivotClass | null = this.Pivot[pivot_index]!; pivot?.Parent; pivot = pivot.Parent) {
      anim_tm.Make_Identity()
      Matrix3D.Multiply(pivot.BaseTransform, anim_tm, curr_tm)
      Matrix3D.Multiply(curr_tm, end_tm, end_tm)
    }
    Matrix3D.Multiply(obj_tm, end_tm, end_tm)
    return true
  }

  /** How far this bone can come from the root in any frame of the animation, or without one. Not in the C++. */
  Get_Reach(pivot_index: number, motion: HAnimClass | null): number {
    let reach = 0
    for (let pivot: PivotClass | null | undefined = this.Pivot[pivot_index]; pivot?.Parent; pivot = pivot.Parent) {
      reach += pivot.BaseTransform.Get_Translation(trans).Length() + (motion ? farthest(motion, pivot.Index) * this.ScaleFactor : 0)
    }
    return reach
  }

  /** Computes the base pose transform for each pivot. */
  Base_Update(root: Matrix3D): void {
    this.Pivot[0]!.Transform.set(root)
    this.Pivot[0]!.IsVisible = true
    for (let piv_idx = 1; piv_idx < this.NumPivots; piv_idx++) {
      const pivot = this.Pivot[piv_idx]!
      Matrix3D.Multiply(pivot.Parent!.Transform, pivot.BaseTransform, pivot.Transform)
      pivot.IsVisible = true
      if (pivot.Is_Captured()) pivot.Capture_Update()
    }
  }

  Anim_Update(root: Matrix3D, motion: HAnimClass, frame: number): void {
    this.Pivot[0]!.Transform.set(root)
    this.Pivot[0]!.IsVisible = true
    const num_anim_pivots = motion.Get_Num_Pivots()
    for (let piv_idx = 1; piv_idx < this.NumPivots; piv_idx++) {
      const pivot = this.Pivot[piv_idx]!
      // base pose
      Matrix3D.Multiply(pivot.Parent!.Transform, pivot.BaseTransform, pivot.Transform)
      // Don't update this pivot if the HTree doesn't have animation data for it...
      if (piv_idx < num_anim_pivots) {
        motion.Get_Translation(trans, piv_idx, frame)
        pivot.Transform.Translate_Vector3(trans.timesEquals(this.ScaleFactor))
        motion.Get_Orientation(q, piv_idx, frame)
        pivot.Transform.postMul(Build_Matrix3D(q, mtx))
        pivot.IsVisible = motion.Get_Visibility(piv_idx, frame)
      }
      this.capture(pivot)
    }
  }
  private capture(pivot: PivotClass): void {
    if (pivot.Is_Captured()) {
      pivot.Capture_Update()
      pivot.IsVisible = true
    }
  }

  /**
   * Customized version of the above which excludes interpolation and assumes HRawAnimClass. For use by 'Generals' -MW
   *
   * In Electronic Arts' release this is Anim_Update with an HRawAnimClass. The reference returns at once if no time has passed since the last picture and the
   * animation runs at 30 frames a second: that is not done here, since the bones must not depend on the pictures.
   */
  Anim_Update_Without_Interpolation(root: Matrix3D, motion: HRawAnimClass, frame: number): void {
    this.Pivot[0]!.Transform.set(root)
    this.Pivot[0]!.IsVisible = true
    const num_anim_pivots = motion.Get_Num_Pivots()
    // Get integer frame
    let iframe = WWMath.Float_To_Long(frame)
    if (iframe >= motion.Get_Num_Frames()) iframe = 0
    const nodeMotions = motion.Get_Node_Motion_Array()
    for (let piv_idx = 1; piv_idx < this.NumPivots; piv_idx++) {
      const pivot = this.Pivot[piv_idx]!
      // base pose
      Matrix3D.Multiply(pivot.Parent!.Transform, pivot.BaseTransform, pivot.Transform)
      // Don't update this pivot if the HTree doesn't have animation data for it...
      if (piv_idx < num_anim_pivots) {
        const nodeMotion = nodeMotions[piv_idx]!
        nodeMotion.Get_Vector(iframe, trans)
        if (this.ScaleFactor !== 1) trans.timesEquals(this.ScaleFactor)
        pivot.Transform.Translate_Vector3(trans)
        if (nodeMotion.Q) {
          nodeMotion.Q.Get_Vector_As_Quat(iframe, q)
          pivot.Transform.postMul(Build_Matrix3D(q, mtx))
        }
        pivot.IsVisible = nodeMotion.Vis ? nodeMotion.Vis.Get_Bit(iframe) === 1 : true
      }
      this.capture(pivot)
    }
  }

  /** percentage: 0.0 = motion0. 1.0 = motion1 */
  Blend_Update(root: Matrix3D, motion0: HAnimClass, frame0: number, motion1: HAnimClass, frame1: number, percentage: number): void {
    this.Pivot[0]!.Transform.set(root)
    this.Pivot[0]!.IsVisible = true
    const num_anim_pivots = Math.min(motion1.Get_Num_Pivots(), motion0.Get_Num_Pivots())
    for (let piv_idx = 1; piv_idx < this.NumPivots; piv_idx++) {
      const pivot = this.Pivot[piv_idx]!
      Matrix3D.Multiply(pivot.Parent!.Transform, pivot.BaseTransform, pivot.Transform)
      if (piv_idx < num_anim_pivots) {
        // interpolated translation
        motion0.Get_Translation(trans0, piv_idx, frame0)
        motion1.Get_Translation(trans1, piv_idx, frame1)
        const lerped = trans0.timesEquals(fround(1 - percentage)).plusEquals(trans1.timesEquals(percentage))
        pivot.Transform.Translate_Vector3(lerped.timesEquals(this.ScaleFactor))
        // interpolated rotation
        motion0.Get_Orientation(q0, piv_idx, frame0)
        motion1.Get_Orientation(q1, piv_idx, frame1)
        Fast_Slerp(q, q0, q1, percentage)
        pivot.Transform.postMul(Build_Matrix3D(q, mtx))
        pivot.IsVisible = motion0.Get_Visibility(piv_idx, frame0) || motion1.Get_Visibility(piv_idx, frame1)
      }
      this.capture(pivot)
    }
  }

  Combo_Update(root: Matrix3D, anim: HAnimComboClass): void {
    this.Pivot[0]!.Transform.set(root)
    this.Pivot[0]!.IsVisible = true
    let num_anim_pivots = 100000
    for (let anim_num = 0; anim_num < anim.Get_Num_Anims(); anim_num++) {
      num_anim_pivots = Math.min(anim.Peek_Motion(anim_num)!.Get_Num_Pivots(), num_anim_pivots)
    }
    if (num_anim_pivots === 100000) num_anim_pivots = 0
    for (let piv_idx = 1; piv_idx < this.NumPivots; piv_idx++) {
      const pivot = this.Pivot[piv_idx]!
      Matrix3D.Multiply(pivot.Parent!.Transform, pivot.BaseTransform, pivot.Transform)
      if (piv_idx < num_anim_pivots) {
        trans.Set(0, 0, 0)
        let weight_total = 0
        let wcount = 0
        for (let anim_num = 0; anim_num < anim.Get_Num_Anims(); anim_num++) {
          const motion = anim.Get_Motion(anim_num)
          if (!motion) continue
          const frame_num = anim.Get_Frame(anim_num)
          const pivot_map = anim.Get_Pivot_Weight_Map(anim_num)
          let weight = anim.Get_Weight(anim_num)
          if (pivot_map) weight = fround(weight * pivot_map.Vector[piv_idx]!)
          if (weight !== 0) {
            wcount++
            motion.Get_Translation(trans0, piv_idx, frame_num)
            trans.plusEquals(trans0.timesEquals(fround(weight * this.ScaleFactor)))
            weight_total = fround(weight_total + weight)
            motion.Get_Orientation(q1, piv_idx, frame_num)
            if (wcount === 1) q0.set(q1)
            else Fast_Slerp(q0, q0, q1, fround(weight / weight_total))
          }
        }
        if (weight_total !== 0) {
          // SKB: Removed assert because I have a case where I don't want normalization.
          //      One anim moves X, the other moves Y.  Assert was just in to warn programmers.
          pivot.Transform.Translate_Vector3(trans)
          pivot.Transform.postMul(Build_Matrix3D(q0, mtx))
        }
        pivot.IsVisible = false
        for (let anim_num = 0; anim_num < anim.Get_Num_Anims() && !pivot.IsVisible; anim_num++) {
          const motion = anim.Get_Motion(anim_num)
          if (motion) pivot.IsVisible = motion.Get_Visibility(piv_idx, anim.Get_Frame(anim_num))
        }
      }
      this.capture(pivot)
    }
  }

  /** The matrix is the tree's own and changes with the next update. */
  Get_Transform(pivot: number): Matrix3D { return this.Pivot[pivot]!.Transform }
  Get_Visibility(pivot: number): boolean { return this.Pivot[pivot]!.IsVisible }

  /** 0, the root, if no bone has that name. Upper and lower case are the same. */
  Get_Bone_Index(name: string): number {
    for (let i = 0; i < this.NumPivots; i++) if (equalNoCase(this.Pivot[i]!.Name, name)) return i
    return 0
  }
  Get_Bone_Name(boneidx: number): string { return this.Pivot[boneidx]!.Name }
  Get_Parent_Index(boneidx: number): number { return this.Pivot[boneidx]!.Parent?.Index ?? 0 }

  /** Scale this HTree by a constant factor */
  Scale(factor: number): void {
    if (factor === 1) return
    for (const pivot of this.Pivot) {
      pivot.BaseTransform.Get_Translation(trans)
      pivot.Set_Base_Translation(trans.timesEquals(factor))
    }
    // Set state used later to scale animations:
    this.ScaleFactor = fround(this.ScaleFactor * factor)
  }

  // User control over a bone. While a bone is captured, you can over-ride the animation transform used by the bone.
  Capture_Bone(boneindex: number): void {
    const pivot = this.Pivot[boneindex]!
    if (pivot.IsCaptured) return
    pivot.IsCaptured = true
    if (boneindex === 0) return
    this.Is_Held = true
    const { Held_Bones } = this
    let at = Held_Bones.length
    while (at > 0 && Held_Bones[at - 1]! > boneindex) at--
    Held_Bones.splice(at, 0, boneindex)
  }
  Control_Bone(boneindex: number, relative_tm: Matrix3D, world_space_translation = false): void {
    this.Pivot[boneindex]!.WorldSpaceTranslation = world_space_translation
    this.Pivot[boneindex]!.Set_Cap_Transform(relative_tm)
  }
  /** Return the bone's control transform to the caller */
  Get_Bone_Control(boneindex: number, relative_tm: Matrix3D): void {
    const pivot = this.Pivot[boneindex]!
    if (pivot.IsCaptured) relative_tm.set(pivot.CapTransform)
    else relative_tm.Make_Identity()
  }

  /** A copy whose bones are scaled by a different factor for each axis. Arms and hands take that of Z for Y, since they are stretched out along Y. */
  static Alter_Avatar_HTree(tree: HTreeClass, scale: Vector3): HTreeClass {
    const flip_list = [
      ' RIGHTFOREARM', ' RIGHTHAND', ' LEFTFOREARM', ' LEFTHAND', 'RIGHTINDEX', 'RIGHTFINGERS', 'RIGHTTHUMB', 'LEFTINDEX', 'LEFTFINGERS', 'LEFTTHUMB',
    ]
    const new_tree = tree.clone()
    const parent_inverse_transform = new Matrix3D()
    for (let pi = 0; pi < new_tree.NumPivots; ++pi) {
      const piv = tree.Pivot[pi]!
      const adjusted_scale = scale.clone()
      if (!piv.Parent) continue
      if (flip_list.includes(piv.Name)) adjusted_scale.Y = scale.Z
      // Get the positions of the pivot and the pivot's parent in worldspace & apply the altering scale to it
      const pivot_pos = piv.Transform.Get_Translation()
      const pivot_parent_pos = piv.Parent.Transform.Get_Translation()
      pivot_pos.Scale(adjusted_scale)
      pivot_parent_pos.Scale(adjusted_scale)
      // Rotate the new vector by the pivot's parent's inverse transform to put it in local space
      piv.Parent.Transform.Get_Inverse(parent_inverse_transform)
      new_tree.Pivot[pi]!.Set_Base_Translation(parent_inverse_transform.Rotate_Vector(pivot_pos.minus(pivot_parent_pos)))
    }
    return new_tree
  }

  /** Morph the bones on the HTree using weights from a number of other HTrees */
  static Create_Morphed(morph_weights: readonly number[], tree_array: readonly HTreeClass[]): HTreeClass {
    const new_tree = tree_array[0]!.clone()
    const pos = new Vector3()
    for (let pi = 0; pi < new_tree.NumPivots; pi++) {
      pos.Set(0, 0, 0)
      for (const [nm, tree] of tree_array.entries()) pos.plusEquals(tree.Pivot[pi]!.BaseTransform.Get_Translation(trans).timesEquals(morph_weights[nm]!))
      new_tree.Pivot[pi]!.Set_Base_Translation(pos)
    }
    return new_tree
  }

  /** Create an HTree by Interpolating between others */
  static Create_Interpolated(
    tree_a0_b0: HTreeClass, tree_a0_b1: HTreeClass, tree_a1_b0: HTreeClass, tree_a1_b1: HTreeClass, lerp_a: number, lerp_b: number,
  ): HTreeClass {
    const new_tree = tree_a0_b0.clone()
    const at = (tree: HTreeClass, pi: number): Vector3 => tree.Pivot[pi]!.BaseTransform.Get_Translation()
    for (let pi = 0; pi < new_tree.NumPivots; pi++) {
      Vector3.Lerp(at(tree_a0_b0, pi), at(tree_a0_b1, pi), lerp_b, trans0)
      Vector3.Lerp(at(tree_a1_b0, pi), at(tree_a1_b1, pi), lerp_b, trans1)
      Vector3.Lerp(trans0, trans1, lerp_a, trans)
      new_tree.Pivot[pi]!.Set_Base_Translation(trans)
    }
    return new_tree
  }

  static Create_Interpolated_HTreeClass_HTreeClass_HTreeClass(
    tree_base: HTreeClass, tree_a: HTreeClass, tree_b: HTreeClass, a_scale: number, b_scale: number,
  ): HTreeClass {
    const new_tree = tree_base.clone()
    const at = (tree: HTreeClass, pi: number): Vector3 => tree.Pivot[pi]!.BaseTransform.Get_Translation()
    const a_scale_abs = WWMath.Fabsf_Legacy(a_scale)
    const b_scale_abs = WWMath.Fabsf_Legacy(b_scale)
    const sum = fround(a_scale_abs + b_scale_abs)
    if (sum > 0) {
      for (let pi = 0; pi < new_tree.NumPivots; pi++) {
        Vector3.Lerp(at(tree_base, pi), at(tree_a, pi), a_scale, trans0)
        Vector3.Lerp(at(tree_base, pi), at(tree_b, pi), b_scale, trans1)
        const pos = trans0.timesEquals(a_scale_abs).plusEquals(trans1.timesEquals(b_scale_abs)).dividedByEquals(sum)
        new_tree.Pivot[pi]!.Set_Base_Translation(pos)
      }
    }
    return new_tree
  }
}
