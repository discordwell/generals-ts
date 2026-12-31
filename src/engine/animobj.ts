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

// Translated to TypeScript and changed: animobj.cpp and animobj.h.
//
// The game gives AnimatedSoundMgrClass no SoundLibraryBridgeClass, so an animation never triggers a sound. What serves only that is left out, with the frame before the last one (PrevFrame).
// The C++ keeps the state of the three modes in a union. Each mode sets all of its fields when it begins, so three objects do the same.

import {
  CompositeRenderObjClass, HRawAnimClass, HTreeClass, RenderObjClass_AnimMode, WW3D, WW3DAssetManager,
  type HAnimClass, type HAnimComboClass, type Matrix3D, type Ref, type RenderInfoClass, type SpecialRenderInfoClass, type Vector3,
} from './all.ts'

const fround = Math.fround
const turned: Ref<number> = { value: 0 }

export const Animatable3DObjClass_NONE = 0
export const Animatable3DObjClass_BASE_POSE = 1
export const Animatable3DObjClass_SINGLE_ANIM = 2
export const Animatable3DObjClass_DOUBLE_ANIM = 3
export const Animatable3DObjClass_MULTIPLE_ANIM = 4

/** An object with bones: it has a hierarchy tree of its own, and says which animation moves it. */
export abstract class Animatable3DObjClass extends CompositeRenderObjClass {
  /** Is the hierarchy tree currently valid */
  protected IsTreeValid = false
  private IsAnimProgressed = false
  protected HTree: HTreeClass | null = null
  protected CurMotionMode = Animatable3DObjClass_BASE_POSE
  protected readonly ModeAnim = {
    Motion: null as HAnimClass | null, Frame: 0, AnimMode: RenderObjClass_AnimMode.ANIM_MODE_MANUAL as number, LastSyncTime: 0, animDirection: 1, frameRateMultiplier: 1,
  }
  protected readonly ModeInterp = { Motion0: null as HAnimClass | null, Motion1: null as HAnimClass | null, Frame0: 0, Frame1: 0, Percentage: 0 }
  protected readonly ModeCombo = { AnimCombo: null as HAnimComboClass | null }

  /** From the name of a tree, or as a copy. Without a name there is no tree, and with an empty one a tree of one bone. */
  constructor(src: string | null | Animatable3DObjClass) {
    super(src instanceof Animatable3DObjClass ? src : null)
    if (src instanceof Animatable3DObjClass) Animatable3DObjClass.prototype.set.call(this, src)
    else if (src !== null) {
      // Store a pointer to the htree
      const source = src === '' ? null : WW3DAssetManager.Get_Instance()!.Get_HTree(src)
      if (source) this.HTree = source.clone()
      else {
        this.HTree = new HTreeClass()
        this.HTree.Init_Default()
      }
    }
  }
  override destroy(): void {
    this.Release()
    super.destroy()
  }
  /** Takes the tree and not the animation. */
  override set(that: Animatable3DObjClass): this {
    if (that !== this) {
      this.Release()
      super.set(that)
      this.IsTreeValid = false
      this.CurMotionMode = Animatable3DObjClass_BASE_POSE
      this.HTree = that.HTree!.clone()
    }
    return this
  }
  /** Release any anims */
  protected Release(): void {
    this.ModeAnim.Motion = null
    this.ModeInterp.Motion0 = null
    this.ModeInterp.Motion1 = null
  }

  Render(_rinfo: RenderInfoClass): void {
    if (this.HTree === null) return
    if (!this.Is_Not_Hidden_At_All()) return
    if (this.CurMotionMode === Animatable3DObjClass_SINGLE_ANIM && this.ModeAnim.AnimMode !== RenderObjClass_AnimMode.ANIM_MODE_MANUAL) this.Single_Anim_Progress()
    if (!this.Is_Hierarchy_Valid() || this.Are_Sub_Object_Transforms_Dirty()) this.Update_Sub_Object_Transforms()
  }
  override Special_Render(_rinfo: SpecialRenderInfoClass): void {
    if (this.HTree === null) return
    if (this.CurMotionMode === Animatable3DObjClass_SINGLE_ANIM && this.ModeAnim.AnimMode !== RenderObjClass_AnimMode.ANIM_MODE_MANUAL) this.Single_Anim_Progress()
    if (!this.Is_Hierarchy_Valid()) this.Update_Sub_Object_Transforms()
  }

  override Set_Transform(m: Matrix3D): void {
    super.Set_Transform(m)
    this.Set_Hierarchy_Valid(false)
  }
  override Set_Position(v: Vector3): void {
    super.Set_Position(v)
    this.Set_Hierarchy_Valid(false)
  }

  override Get_Num_Bones(): number { return this.HTree ? this.HTree.Num_Pivots() : 1 }
  override Get_Bone_Name(bone_index: number): string { return this.HTree ? this.HTree.Get_Bone_Name(bone_index) : 'RootTransform' }
  override Get_Bone_Index(bonename: string): number { return this.HTree ? this.HTree.Get_Bone_Index(bonename) : 0 }

  /** set the animation state to "none" (base pose) */
  override Set_Animation(): void {
    this.Release()
    this.CurMotionMode = Animatable3DObjClass_BASE_POSE
    this.Set_Hierarchy_Valid(false)
  }
  override Set_Animation_HAnimClass_float_int(motion: HAnimClass | null, frame: number, mode: number = RenderObjClass_AnimMode.ANIM_MODE_MANUAL): void {
    if (motion) {
      this.Release()
      this.CurMotionMode = Animatable3DObjClass_SINGLE_ANIM
      this.ModeAnim.Motion = motion
      this.ModeAnim.Frame = frame
      this.ModeAnim.LastSyncTime = WW3D.Get_Sync_Time()
      this.ModeAnim.frameRateMultiplier = 1
      this.ModeAnim.AnimMode = mode
      this.ModeAnim.animDirection = mode < RenderObjClass_AnimMode.ANIM_MODE_LOOP_BACKWARDS ? 1 : -1
    } else {
      this.CurMotionMode = Animatable3DObjClass_BASE_POSE
      this.Release()
    }
    this.Set_Hierarchy_Valid(false)
  }
  /** a blend of two anims */
  override Set_Animation_HAnimClass_float_HAnimClass_float_float(
    motion0: HAnimClass | null, frame0: number, motion1: HAnimClass | null, frame1: number, percentage: number,
  ): void {
    this.Release()
    this.CurMotionMode = Animatable3DObjClass_DOUBLE_ANIM
    this.ModeInterp.Motion0 = motion0
    this.ModeInterp.Motion1 = motion1
    this.ModeInterp.Frame0 = frame0
    this.ModeInterp.Frame1 = frame1
    this.ModeInterp.Percentage = percentage
    this.Set_Hierarchy_Valid(false)
  }
  override Set_Animation_HAnimComboClass(anim_combo: HAnimComboClass | null): void {
    this.Release()
    this.CurMotionMode = Animatable3DObjClass_MULTIPLE_ANIM
    this.ModeCombo.AnimCombo = anim_combo
    this.Set_Hierarchy_Valid(false)
  }
  Set_Animation_Frame_Rate_Multiplier(multiplier: number): void { this.ModeAnim.frameRateMultiplier = multiplier }

  override Peek_Animation(): HAnimClass | null { return this.CurMotionMode === Animatable3DObjClass_SINGLE_ANIM ? this.ModeAnim.Motion : null }
  /** Writes nothing if there is no single animation. */
  Peek_Animation_And_Info(frame: Ref<number>, numFrames: Ref<number>, mode: Ref<number>, mult: Ref<number>): HAnimClass | null {
    if (this.CurMotionMode !== Animatable3DObjClass_SINGLE_ANIM) return null
    frame.value = this.ModeAnim.Frame
    numFrames.value = this.ModeAnim.Motion ? this.ModeAnim.Motion.Get_Num_Frames() : 0
    mode.value = this.ModeAnim.AnimMode
    mult.value = this.ModeAnim.frameRateMultiplier
    return this.ModeAnim.Motion
  }
  Is_Animation_Complete(): boolean {
    if (this.CurMotionMode === Animatable3DObjClass_SINGLE_ANIM) {
      if (this.ModeAnim.AnimMode === RenderObjClass_AnimMode.ANIM_MODE_ONCE) return this.ModeAnim.Frame === this.ModeAnim.Motion!.Get_Num_Frames() - 1
      if (this.ModeAnim.AnimMode === RenderObjClass_AnimMode.ANIM_MODE_ONCE_BACKWARDS) return this.ModeAnim.Frame === 0
    }
    return false
  }

  /** The matrix is the tree's own and changes with the next update. */
  override Get_Bone_Transform(bonename: string): Matrix3D {
    return this.HTree ? this.Get_Bone_Transform_int(this.HTree.Get_Bone_Index(bonename)) : this.Get_Transform()
  }
  override Get_Bone_Transform_int(boneindex: number): Matrix3D {
    this.Validate_Transform()
    if (!this.HTree) return this.Transform
    // If our hierarchy isn't valid, we just need to evaluate our animation state.
    if (!this.Is_Hierarchy_Valid()) this.Update_Sub_Object_Transforms()
    return this.HTree.Get_Transform(boneindex)
  }
  /** Capture the specified bone (override animation) */
  override Capture_Bone(boneindex: number): void { this.HTree?.Capture_Bone(boneindex) }
  override Release_Bone(boneindex: number): void { this.HTree?.Release_Bone(boneindex) }
  override Is_Bone_Captured(boneindex: number): boolean { return this.HTree ? this.HTree.Is_Bone_Captured(boneindex) : false }
  override Control_Bone(bindex: number, objtm: Matrix3D, world_space_translation: boolean = false): void {
    if (!this.HTree) return
    this.HTree.Control_Bone(bindex, objtm, world_space_translation)
    this.Set_Hierarchy_Valid(false)
  }
  override Get_HTree(): HTreeClass | null { return this.HTree }

  /**
   * Where a bone is, for when the caller doesn't want to update the hierarchy. True only for simple animations: for the others the hierarchy is updated after all, and the answer is
   * false although tm is right.
   */
  Simple_Evaluate_Bone(boneindex: number, tm: Matrix3D): boolean {
    if (this.CurMotionMode <= Animatable3DObjClass_SINGLE_ANIM) {
      // Determine which frame we should be on, then use this information to determine the bone's transform.
      return this.Simple_Evaluate_Bone_int_float_Matrix3D(boneindex, this.Compute_Current_Frame(), tm)
    }
    this.Update_Sub_Object_Transforms()
    tm.set(this.HTree!.Get_Transform(boneindex))
    return false
  }
  Simple_Evaluate_Bone_int_float_Matrix3D(boneindex: number, frame: number, tm: Matrix3D): boolean {
    if (this.HTree !== null) {
      if (this.CurMotionMode === Animatable3DObjClass_SINGLE_ANIM) {
        return this.HTree.Simple_Evaluate_Pivot(this.ModeAnim.Motion, boneindex, frame, this.Get_Transform(), tm)
      }
      if (this.CurMotionMode <= Animatable3DObjClass_BASE_POSE) return this.HTree.Simple_Evaluate_Pivot_int_Matrix3D(boneindex, this.Get_Transform(), tm)
    }
    tm.set(this.Transform)
    return false
  }

  Set_HTree(new_htree: HTreeClass): void { this.HTree = new_htree.clone() }
  /** Generals change so we can set sub-object transforms directly without having them revert to base pose when marked dirty. DON'T USE THIS UNLESS YOU HAVE A GOOD REASON! -MW */
  Friend_Set_Hierarchy_Valid(onoff: boolean): void { this.IsTreeValid = onoff }

  /** The frame of now, after the time that has gone by. In a new direction, if the animation turns around. */
  protected Compute_Current_Frame(newDirection: Ref<number> | null = null): number {
    const { Motion, AnimMode, animDirection } = this.ModeAnim
    let frame = 0
    let direction = animDirection
    if (this.CurMotionMode === Animatable3DObjClass_SINGLE_ANIM) {
      frame = this.ModeAnim.Frame
      // Compute the current frame based on elapsed time.
      if (AnimMode !== RenderObjClass_AnimMode.ANIM_MODE_MANUAL) {
        const sync_time_diff = fround((WW3D.Get_Sync_Time() - this.ModeAnim.LastSyncTime) >>> 0)
        const rate = fround(fround(Motion!.Get_Frame_Rate() * this.ModeAnim.frameRateMultiplier) * animDirection)
        frame = fround(frame + fround(fround(rate * sync_time_diff) * fround(0.001)))

        // Wrap the frame
        const last = Motion!.Get_Num_Frames() - 1
        switch (AnimMode) {
          case RenderObjClass_AnimMode.ANIM_MODE_ONCE:
            if (frame >= last) frame = last
            break
          case RenderObjClass_AnimMode.ANIM_MODE_LOOP:
            if (frame >= last) frame = fround(frame - last)
            // If it is still too far out, reset
            if (frame >= last) frame = 0
            break
          case RenderObjClass_AnimMode.ANIM_MODE_ONCE_BACKWARDS:
            if (frame < 0) frame = 0
            break
          case RenderObjClass_AnimMode.ANIM_MODE_LOOP_BACKWARDS:
            if (frame < 0) frame = fround(frame + last)
            // If it is still too far out, reset
            if (frame < 0) frame = last
            break
          case RenderObjClass_AnimMode.ANIM_MODE_LOOP_PINGPONG:
            if (animDirection >= 1) {
              // playing forwards, reverse direction
              if (frame >= last) {
                // step backwards in animation by excess time
                frame = fround(last * 2 - frame)
                // If it is still too far out, reset
                if (frame >= last) frame = last
                direction = -animDirection
              }
            } else if (frame < 0) {
              // step forwards in animation by excess time
              frame = -frame
              // If it is still too far out, reset
              if (frame >= last) frame = 0
              direction = -animDirection
            }
            break
        }
      }
    }
    if (newDirection) newDirection.value = direction
    return frame
  }

  /** Progress anims for single anim (loop and once) */
  protected Single_Anim_Progress(): void {
    if (this.CurMotionMode !== Animatable3DObjClass_SINGLE_ANIM) return
    // Update the frame number and sync time
    this.ModeAnim.Frame = this.Compute_Current_Frame(turned)
    this.ModeAnim.animDirection = turned.value
    this.ModeAnim.LastSyncTime = WW3D.Get_Sync_Time()
    // Force the hierarchy to be recalculated
    this.Set_Hierarchy_Valid(false)
  }

  /**
   * For an object that nobody sees, in place of an update of its sub-objects: only what that does to the frame of the animation, since whoever moves the object asks whether it has ended. The
   * sub-objects follow as soon as somebody wants to know where they are, and the animation goes on as if they had now.
   */
  Progress_Unseen(): void {
    if (!this.Are_Sub_Object_Transforms_Dirty() || this.IsAnimProgressed) return
    if (this.CurMotionMode === Animatable3DObjClass_SINGLE_ANIM && this.ModeAnim.AnimMode !== RenderObjClass_AnimMode.ANIM_MODE_MANUAL) this.Single_Anim_Progress()
    this.IsAnimProgressed = true
  }
  override Set_Sub_Object_Transforms_Dirty(onoff: boolean): void {
    super.Set_Sub_Object_Transforms_Dirty(onoff)
    this.IsAnimProgressed = false
  }

  /** Update the sub-object transforms according to the current anim state and root transform. */
  override Update_Sub_Object_Transforms(): void {
    // The RenderObj impementation will cause our 'container' to update if we are not valid yet
    super.Update_Sub_Object_Transforms()

    switch (this.CurMotionMode) {
      case Animatable3DObjClass_BASE_POSE:
        this.Base_Update(this.Transform)
        break
      case Animatable3DObjClass_SINGLE_ANIM:
        if (this.ModeAnim.AnimMode !== RenderObjClass_AnimMode.ANIM_MODE_MANUAL && !this.IsAnimProgressed) this.Single_Anim_Progress()
        this.Anim_Update(this.Transform, this.ModeAnim.Motion, this.ModeAnim.Frame)
        break
      case Animatable3DObjClass_DOUBLE_ANIM:
        this.Blend_Update(this.Transform, this.ModeInterp.Motion0!, this.ModeInterp.Frame0, this.ModeInterp.Motion1!, this.ModeInterp.Frame1, this.ModeInterp.Percentage)
        break
      case Animatable3DObjClass_MULTIPLE_ANIM:
        this.Combo_Update(this.Transform, this.ModeCombo.AnimCombo!)
        break
    }
    this.Set_Hierarchy_Valid(true)
  }

  /** Update the transforms using the base pose only */
  protected Base_Update(root: Matrix3D): void {
    this.HTree?.Base_Update(root)
    this.Set_Hierarchy_Valid(true)
  }
  protected Anim_Update(root: Matrix3D, motion: HAnimClass | null, frame: number): void {
    if (motion && this.HTree) {
      if (motion instanceof HRawAnimClass) this.HTree.Anim_Update_Without_Interpolation(root, motion, frame)
      else this.HTree.Anim_Update(root, motion, frame)
    }
    this.Set_Hierarchy_Valid(true)
  }
  protected Blend_Update(root: Matrix3D, motion0: HAnimClass, frame0: number, motion1: HAnimClass, frame1: number, percentage: number): void {
    this.HTree?.Blend_Update(root, motion0, frame0, motion1, frame1, percentage)
    this.Set_Hierarchy_Valid(true)
  }
  protected Combo_Update(root: Matrix3D, anim: HAnimComboClass): void {
    this.HTree?.Combo_Update(root, anim)
    this.Set_Hierarchy_Valid(true)
  }

  protected Is_Hierarchy_Valid(): boolean { return this.IsTreeValid }
  protected Set_Hierarchy_Valid(onoff: boolean): void { this.IsTreeValid = onoff }
}
