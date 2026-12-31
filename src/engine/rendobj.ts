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

// Translated to TypeScript and changed: rendobj.cpp and rendobj.h.
//
// References are not counted, as in hanim.ts: Get_Scene, Get_Sub_Object and the others only give the object. Not here is what the game calls nowhere: saving and loading of objects, lists
// of the files that one needs, Intersect with its spheres, and render hooks.

import { IntersectionClass, IntersectionResultClass, RenderHookClass, untranslated } from './all.ts'
import { toLower } from './asciistring.ts'
import { AABoxClass } from './aabox.ts'
import type { RayCollisionTestClass } from './coltest.ts'
import type { AABoxCollisionTestClass, AABoxIntersectionTestClass, CameraClass, DecalGeneratorClass, OBBoxCollisionTestClass, OBBoxIntersectionTestClass, RenderInfoClass, SceneClass, SpecialRenderInfoClass } from './all.ts'
import {
  COLL_TYPE_ALL, RenderObjClass_AnimMode, RenderObjClass_BOUNDING_VOLUMES_VALID, RenderObjClass_CLASSID_UNKNOWN, RenderObjClass_COLL_TYPE_MASK, RenderObjClass_DEFAULT_BITS,
  RenderObjClass_IGNORE_LOD_COST, RenderObjClass_IS_ADDITIVE, RenderObjClass_IS_ALPHA, RenderObjClass_IS_FORCE_VISIBLE, RenderObjClass_IS_NOT_ANIMATION_HIDDEN, RenderObjClass_IS_NOT_HIDDEN,
  RenderObjClass_IS_NOT_HIDDEN_AT_ALL, RenderObjClass_IS_REALLY_VISIBLE, RenderObjClass_IS_SELF_SHADOWED, RenderObjClass_IS_TRANSLUCENT, RenderObjClass_IS_VISIBLE,
  RenderObjClass_SUBOBJS_MATCH_LOD, RenderObjClass_SUBOBJ_TRANSFORMS_DIRTY,
} from './enums.ts'
import type { HAnimClass, HAnimComboClass } from './hanim.ts'
import type { HTreeClass } from './htree.ts'
import type { MaterialInfoClass } from './matinfo.ts'
import { Matrix3D } from './matrix3d.ts'
import { PredictiveLODOptimizerClass } from './predlod.ts'
import type { Ref } from './ref.ts'
import { SphereClass } from './sphere.ts'
import { Vector2 } from './vector2.ts'
import { Vector3 } from './vector3.ts'
import { WW3D } from './ww3d.ts'
import { WWMATH_FLOAT_MAX, WWMATH_PI } from './wwmath.ts'

const fround = Math.fround
const vpr_min = new Vector2()
const vpr_max = new Vector2()

/** The C++ compares the bits, so -0 is not 0. */
function Check_Is_Transform_Identity(m: Matrix3D): boolean {
  for (let i = 0; i < 12; i++) if (!Object.is(m.Row[i], i % 5 === 0 ? 1 : 0)) return false
  return true
}

/** An object of the 3D scene. The flags are numbers in the C++ and true or false here. */
export abstract class RenderObjClass {
  // Two constants for Value queries, which are returned instead of the current Value in certain cases.
  static readonly AT_MIN_LOD = WWMATH_FLOAT_MAX
  static readonly AT_MAX_LOD = -1

  protected Bits: number = RenderObjClass_DEFAULT_BITS
  protected Transform = new Matrix3D(true)
  /** user applied scaling factor inside Transform matrix. */
  protected ObjectScale = 1
  /** user applied coloring to the asset/prototype used to make this robj. */
  protected ObjectColor = 0
  protected CachedBoundingSphere = new SphereClass(new Vector3(0, 0, 0), 1)
  protected CachedBoundingBox = new AABoxClass(new Vector3(0, 0, 0), new Vector3(1, 1, 1))
  /** The screen size at which the object was designed to be viewed. */
  protected NativeScreenSize = WW3D.Get_Default_Native_Screen_Size()
  protected IsTransformIdentity = false
  protected Scene: SceneClass | null = null
  protected Container: RenderObjClass | null = null
  protected User_Data: unknown = null

  /** A copy is in no scene and in no container. */
  constructor(src: RenderObjClass | null = null) {
    if (!src) return
    this.Bits = src.Bits
    this.Transform.set(src.Transform)
    this.NativeScreenSize = src.NativeScreenSize
    this.CachedBoundingSphere.set(src.CachedBoundingSphere)
    this.CachedBoundingBox.set(src.CachedBoundingBox)
    this.IsTransformIdentity = src.IsTransformIdentity
  }
  /** Assignment leaves the transform as it is. */
  set(that: RenderObjClass): this {
    if (this !== that) {
      this.Set_Hidden(that.Is_Hidden())
      this.Set_Animation_Hidden(that.Is_Animation_Hidden())
      this.Set_Force_Visible(that.Is_Force_Visible())
      this.Set_Collision_Type(that.Get_Collision_Type())
      this.Set_Native_Screen_Size(that.Get_Native_Screen_Size())
      this.IsTransformIdentity = false
    }
    return this
  }
  destroy(): void {}

  // Cloning and Identification
  abstract Clone(): RenderObjClass
  Class_ID(): number { return RenderObjClass_CLASSID_UNKNOWN }
  Get_Name(): string { return 'UNNAMED' }
  Set_Name(_name: string): void {}
  Get_Base_Model_Name(): string | null { return null }
  Set_Base_Model_Name(_name: string | null): void {}
  Get_Num_Polys(): number { return 0 }

  // Rendering
  abstract Render(rinfo: RenderInfoClass): void
  Special_Render(_rinfo: SpecialRenderInfoClass): void {}
  On_Frame_Update(): void {}
  /** Puts the object back into a state as if it has never been rendered. */
  Restart(): void {}

  // "Scene Graph"
  Add(scene: SceneClass): void {
    this.Scene = scene
    this.Scene.Add_Render_Object(this)
  }
  Remove(): void {
    // All render objects have their scene pointers set. This is a "top level" object if its Container pointer is NULL.
    if (this.Container === null) this.Scene?.Remove_Render_Object(this)
    else this.Container.Remove_Sub_Object(this)
  }
  Get_Scene(): SceneClass | null { return this.Scene }
  Peek_Scene(): SceneClass | null { return this.Scene }
  Set_Container(con: RenderObjClass | null): void { this.Container = con }
  Get_Container(): RenderObjClass | null { return this.Container }

  Validate_Transform(): void {
    // Recurse up the tree to see if any of my parents are saying that their sub-object transforms are dirty.
    // The topmost one is asked only if it is my own container.
    let con = this.Container
    let dirty = false
    if (con !== null) {
      dirty = con.Are_Sub_Object_Transforms_Dirty()
      while (con.Get_Container() !== null) {
        dirty = con.Are_Sub_Object_Transforms_Dirty() || dirty
        con = con.Get_Container()!
      }
      // If the transforms are dirty, update them
      if (dirty) con.Update_Sub_Object_Transforms()
    }
    if (dirty) this.IsTransformIdentity = Check_Is_Transform_Identity(this.Transform)
  }
  Set_Transform(m: Matrix3D): void {
    this.Transform.set(m)
    this.IsTransformIdentity = Check_Is_Transform_Identity(m)
    this.Invalidate_Cached_Bounding_Volumes()
  }
  Set_Position(v: Vector3): void {
    this.Transform.Set_Translation(v)
    this.IsTransformIdentity = Check_Is_Transform_Identity(this.Transform)
    this.Invalidate_Cached_Bounding_Volumes()
  }
  /** The matrix is the object's own. */
  Get_Transform(): Matrix3D {
    this.Validate_Transform()
    return this.Transform
  }
  Get_Transform_bool(is_transform_identity: Ref<boolean>): Matrix3D {
    this.Validate_Transform()
    is_transform_identity.value = this.IsTransformIdentity
    return this.Transform
  }
  // Be sure to call these three only if the transform is known to be valid!
  Get_Transform_No_Validity_Check(): Matrix3D { return this.Transform }
  Get_Transform_No_Validity_Check_bool(is_transform_identity: Ref<boolean>): Matrix3D {
    is_transform_identity.value = this.IsTransformIdentity
    return this.Transform
  }
  Is_Transform_Identity_No_Validity_Check(): boolean { return this.IsTransformIdentity }
  Is_Transform_Identity(): boolean {
    this.Validate_Transform()
    return this.IsTransformIdentity
  }
  Get_Position(set = new Vector3()): Vector3 {
    this.Validate_Transform()
    return this.Transform.Get_Translation(set)
  }
  Notify_Added(scene: SceneClass | null): void { this.Scene = scene }
  Notify_Removed(_scene: SceneClass | null): void { this.Scene = null }

  Get_Num_Sub_Objects(): number { return 0 }
  Get_Sub_Object(_index: number): RenderObjClass | null { return null }
  Add_Sub_Object(_subobj: RenderObjClass): number { return 0 }
  Remove_Sub_Object(_robj: RenderObjClass | null): number { return 0 }
  Get_Sub_Object_By_Name(name: string, index: Ref<number> | null = null): RenderObjClass | null {
    const wanted = toLower(name)
    // first try the un-altered name, then what stands behind the first point
    for (const whole of [true, false]) {
      for (let i = 0; i < this.Get_Num_Sub_Objects(); i++) {
        const robj = this.Get_Sub_Object(i)
        if (!robj) continue
        const subobjname = robj.Get_Name()
        if (toLower(whole ? subobjname : subobjname.slice(subobjname.indexOf('.') + 1)) === wanted) {
          if (index) index.value = i
          return robj
        }
      }
    }
    return null
  }
  Get_Num_Sub_Objects_On_Bone(_boneindex: number): number { return 0 }
  Get_Sub_Object_On_Bone(_index: number, _boneindex: number): RenderObjClass | null { return null }
  Get_Sub_Object_Bone_Index(_subobj: RenderObjClass): number { return 0 }
  Get_Sub_Object_Bone_Index_int_int(_LodIndex: number, _ModelIndex: number): number { return 0 }
  Add_Sub_Object_To_Bone(_subobj: RenderObjClass, _bone_index: number): number { return 0 }
  Add_Sub_Object_To_Bone_RenderObjClass_char(subobj: RenderObjClass, bname: string): number {
    return this.Add_Sub_Object_To_Bone(subobj, this.Get_Bone_Index(bname))
  }
  Remove_Sub_Objects_From_Bone(boneindex: number): number {
    const count = this.Get_Num_Sub_Objects_On_Bone(boneindex)
    let remove_count = 0
    for (let i = count - 1; i >= 0; i--) {
      const robj = this.Get_Sub_Object_On_Bone(i, boneindex)
      if (robj) remove_count += this.Remove_Sub_Object(robj)
    }
    return remove_count
  }
  Remove_Sub_Objects_From_Bone_char(bname: string): number { return this.Remove_Sub_Objects_From_Bone(this.Get_Bone_Index(bname)) }
  /** This is public only so objects can recursively call this on their sub-objects */
  Update_Sub_Object_Transforms(): void {}

  // Hierarchical Animation
  Set_Animation(): void {}
  Set_Animation_HAnimClass_float_int(_motion: HAnimClass | null, _frame: number, _anim_mode: number = RenderObjClass_AnimMode.ANIM_MODE_MANUAL): void {}
  Set_Animation_HAnimClass_float_HAnimClass_float_float(_motion0: HAnimClass | null, _frame0: number, _motion1: HAnimClass | null, _frame1: number, _percentage: number): void {}
  Set_Animation_HAnimComboClass(_anim_combo: HAnimComboClass | null): void {}
  Peek_Animation(): HAnimClass | null { return null }
  Get_Num_Bones(): number { return 0 }
  Get_Bone_Name(_bone_index: number): string | null { return null }
  Get_Bone_Index(_bonename: string): number { return 0 }
  Get_Bone_Transform(_bonename: string): Matrix3D { return this.Get_Transform() }
  Get_Bone_Transform_int(_boneindex: number): Matrix3D { return this.Get_Transform() }
  Capture_Bone(_bindex: number): void {}
  Release_Bone(_bindex: number): void {}
  Is_Bone_Captured(_bindex: number): boolean { return false }
  Control_Bone(_bindex: number, _objtm: Matrix3D, _world_space_translation: boolean = false): void {}
  Get_HTree(): HTreeClass | null { return null }

  // Collision Detection
  Cast_Ray(_raytest: RayCollisionTestClass): boolean { return false }
  Cast_AABox(_boxtest: AABoxCollisionTestClass): boolean { return false }
  Cast_OBBox(_boxtest: OBBoxCollisionTestClass): boolean { return false }
  Intersect_AABox(_boxtest: AABoxIntersectionTestClass): boolean { return false }
  Intersect_OBBox(_boxtest: OBBoxIntersectionTestClass): boolean { return false }

  // Bounding Volumes. The sphere and the box are the object's own.
  Get_Bounding_Sphere(): SphereClass {
    if (!(this.Bits & RenderObjClass_BOUNDING_VOLUMES_VALID)) this.Update_Cached_Bounding_Volumes()
    return this.CachedBoundingSphere
  }
  Get_Bounding_Box(): AABoxClass {
    if (!(this.Bits & RenderObjClass_BOUNDING_VOLUMES_VALID)) this.Update_Cached_Bounding_Volumes()
    return this.CachedBoundingBox
  }
  Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void {
    sphere.Center.Set(0, 0, 0)
    sphere.Radius = 1
  }
  Get_Obj_Space_Bounding_Box(box: AABoxClass): void {
    box.Center.Set(0, 0, 0)
    box.Extent.Set(0, 0, 0)
  }
  Update_Obj_Space_Bounding_Volumes(): void {}

  // Predictive LOD
  Prepare_LOD(_camera: CameraClass): void {
    // Since we are not adding this object to the predictive LOD optimizer, at least add its cost in.
    PredictiveLODOptimizerClass.Add_Cost(this.Get_Cost())
  }
  Recalculate_Static_LOD_Factors(): void {}
  Increment_LOD(): void {}
  Decrement_LOD(): void {}
  Get_Cost(): number {
    const polycount = this.Get_Num_Polys()
    // If polycount is zero set Cost to a small nonzero amount to avoid divisions by zero.
    return fround(polycount !== 0 ? polycount : 0.000001)
  }
  Get_Value(): number { return RenderObjClass.AT_MIN_LOD }
  Get_Post_Increment_Value(): number { return RenderObjClass.AT_MAX_LOD }
  Set_LOD_Level(_lod: number): void {}
  Get_LOD_Level(): number { return 0 }
  Get_LOD_Count(): number { return 1 }
  Set_LOD_Bias(_bias: number): void {}
  Calculate_Cost_Value_Arrays(_screen_area: number, values: Float32Array, costs: Float32Array): number {
    values[0] = RenderObjClass.AT_MIN_LOD
    values[1] = RenderObjClass.AT_MAX_LOD
    costs[0] = this.Get_Cost()
    return 0
  }
  Get_Current_LOD(): RenderObjClass | null { return this }

  // Decals
  Create_Decal(_generator: DecalGeneratorClass): void {}
  Delete_Decal(_decal_id: number): void {}

  // Attributes, Options, Properties, etc
  Get_Material_Info(): MaterialInfoClass | null { return null }
  Set_User_Data(value: unknown, _recursive: boolean = false): void { this.User_Data = value }
  Get_User_Data(): unknown { return this.User_Data }
  Get_Num_Snap_Points(): number { return 0 }
  Get_Snap_Point(_index: number, _set: Vector3): void {}
  /** get normalized area of object: its bounding sphere on the screen, as if the object was at the center. */
  Get_Screen_Size(camera: CameraClass): number {
    const cam = camera.Get_Position()
    const viewport = camera.Get_Viewport_void()
    camera.Get_View_Plane(vpr_min, vpr_max)
    const width_factor = fround(viewport.Width() / fround(vpr_max.X - vpr_min.X))
    const height_factor = fround(viewport.Height() / fround(vpr_max.Y - vpr_min.Y))
    const sphere = this.Get_Bounding_Sphere()
    const dist = sphere.Center.minus(cam).Length()
    const radius = dist ? fround(sphere.Radius / dist) : 0
    return fround(fround(fround(fround(WWMATH_PI * radius) * radius) * width_factor) * height_factor)
  }
  Scale(_scale: number): void {}
  Scale_float_float_float(_scalex: number, _scaley: number, _scalez: number): void {}
  /** set's a scale factor that's factored into transform matrix. */
  Set_ObjectScale(scale: number): void { this.ObjectScale = scale }
  Get_ObjectScale(): number { return this.ObjectScale }
  /** the color that was used to modify the asset for player team color (for Generals). -MW */
  Set_ObjectColor(color: number): void { this.ObjectColor = color >>> 0 }
  Get_ObjectColor(): number { return this.ObjectColor }
  Get_Sort_Level(): number { return 0 }
  Set_Sort_Level(_level: number): void {}

  private flag(bit: number, onoff: boolean): void {
    if (onoff) this.Bits |= bit
    else this.Bits &= ~bit
  }
  Is_Really_Visible(): boolean { return (this.Bits & RenderObjClass_IS_REALLY_VISIBLE) === RenderObjClass_IS_REALLY_VISIBLE }
  Is_Not_Hidden_At_All(): boolean { return (this.Bits & RenderObjClass_IS_NOT_HIDDEN_AT_ALL) === RenderObjClass_IS_NOT_HIDDEN_AT_ALL }
  Is_Visible(): boolean { return (this.Bits & RenderObjClass_IS_VISIBLE) !== 0 }
  Set_Visible(onoff: boolean): void { this.flag(RenderObjClass_IS_VISIBLE, onoff) }
  Is_Hidden(): boolean { return !(this.Bits & RenderObjClass_IS_NOT_HIDDEN) }
  Set_Hidden(onoff: boolean): void { this.flag(RenderObjClass_IS_NOT_HIDDEN, !onoff) }
  Is_Animation_Hidden(): boolean { return !(this.Bits & RenderObjClass_IS_NOT_ANIMATION_HIDDEN) }
  Set_Animation_Hidden(onoff: boolean): void { this.flag(RenderObjClass_IS_NOT_ANIMATION_HIDDEN, !onoff) }
  Is_Force_Visible(): boolean { return (this.Bits & RenderObjClass_IS_FORCE_VISIBLE) !== 0 }
  Set_Force_Visible(onoff: boolean): void { this.flag(RenderObjClass_IS_FORCE_VISIBLE, onoff) }
  Is_Translucent(): boolean { return (this.Bits & RenderObjClass_IS_TRANSLUCENT) !== 0 }
  Set_Translucent(onoff: boolean): void { this.flag(RenderObjClass_IS_TRANSLUCENT, onoff) }
  Is_Alpha(): boolean { return (this.Bits & RenderObjClass_IS_ALPHA) !== 0 }
  Set_Alpha(onoff: boolean): void { this.flag(RenderObjClass_IS_ALPHA, onoff) }
  Is_Additive(): boolean { return (this.Bits & RenderObjClass_IS_ADDITIVE) !== 0 }
  Set_Additive(onoff: boolean): void { this.flag(RenderObjClass_IS_ADDITIVE, onoff) }
  Get_Collision_Type(): number { return this.Bits & RenderObjClass_COLL_TYPE_MASK }
  Set_Collision_Type(type: number): void {
    this.Bits &= ~RenderObjClass_COLL_TYPE_MASK
    this.Bits |= (type & RenderObjClass_COLL_TYPE_MASK) | COLL_TYPE_ALL
  }
  Is_Complete(): boolean { return false }
  Is_In_Scene(): boolean { return this.Scene !== null }
  Get_Native_Screen_Size(): number { return this.NativeScreenSize }
  Set_Native_Screen_Size(screensize: number): void { this.NativeScreenSize = screensize }
  Set_Sub_Objects_Match_LOD(onoff: boolean): void { this.flag(RenderObjClass_SUBOBJS_MATCH_LOD, onoff) }
  Is_Sub_Objects_Match_LOD_Enabled(): boolean { return (this.Bits & RenderObjClass_SUBOBJS_MATCH_LOD) !== 0 }
  Set_Sub_Object_Transforms_Dirty(onoff: boolean): void { this.flag(RenderObjClass_SUBOBJ_TRANSFORMS_DIRTY, onoff) }
  Are_Sub_Object_Transforms_Dirty(): boolean { return (this.Bits & RenderObjClass_SUBOBJ_TRANSFORMS_DIRTY) !== 0 }
  Set_Ignore_LOD_Cost(onoff: boolean): void { this.flag(RenderObjClass_IGNORE_LOD_COST, onoff) }
  Is_Ignoring_LOD_Cost(): boolean { return (this.Bits & RenderObjClass_IGNORE_LOD_COST) !== 0 }
  Set_Is_Self_Shadowed(): void { this.flag(RenderObjClass_IS_SELF_SHADOWED, true) }
  Unset_Is_Self_Shadowed(): void { this.flag(RenderObjClass_IS_SELF_SHADOWED, false) }
  Is_Self_Shadowed(): boolean { return (this.Bits & RenderObjClass_IS_SELF_SHADOWED) !== 0 }

  protected Update_Cached_Bounding_Volumes(): void {
    this.Get_Obj_Space_Bounding_Box(this.CachedBoundingBox)
    this.Get_Obj_Space_Bounding_Sphere(this.CachedBoundingSphere)
    this.Get_Transform().mulVector3(this.CachedBoundingSphere.Center)
    this.CachedBoundingSphere.Radius = fround(this.ObjectScale * this.CachedBoundingSphere.Radius)
    this.CachedBoundingBox.Transform(this.Get_Transform())
    this.Validate_Cached_Bounding_Volumes()
  }
  protected Update_Sub_Object_Bits(): void {
    // this doesn't do anything for non-composite objects
    if (this.Get_Num_Sub_Objects() === 0) return

    let coltype = 0
    let istrans = false
    let isalpha = false
    let isadditive = false
    for (let ni = 0; ni < this.Get_Num_Sub_Objects(); ni++) {
      const robj = this.Get_Sub_Object(ni)!
      coltype |= robj.Get_Collision_Type()
      istrans = robj.Is_Translucent() || istrans
      isalpha = robj.Is_Alpha() || isalpha
      isadditive = robj.Is_Additive() || isadditive
    }
    this.Set_Collision_Type(coltype)
    this.Set_Translucent(istrans)
    this.Set_Alpha(isalpha)
    this.Set_Additive(isadditive)
    // if we are a sub-object, tell our container to do this
    this.Container?.Update_Sub_Object_Bits()
  }
  protected Bounding_Volumes_Valid(): boolean { return (this.Bits & RenderObjClass_BOUNDING_VOLUMES_VALID) !== 0 }
  protected Invalidate_Cached_Bounding_Volumes(): void { this.flag(RenderObjClass_BOUNDING_VOLUMES_VALID, false) }
  protected Validate_Cached_Bounding_Volumes(): void { this.flag(RenderObjClass_BOUNDING_VOLUMES_VALID, true) }

  // Not translated yet.
  RenderHook: RenderHookClass | null = null
  Intersect(Intersection: IntersectionClass | null, Final_Result: IntersectionResultClass | null): boolean { return untranslated('RenderObjClass::Intersect') }
  Intersect_Sphere(Intersection: IntersectionClass | null, Final_Result: IntersectionResultClass | null): boolean { return untranslated('RenderObjClass::Intersect_Sphere') }
  Intersect_Sphere_Quick(Intersection: IntersectionClass | null, Final_Result: IntersectionResultClass | null): boolean { return untranslated('RenderObjClass::Intersect_Sphere_Quick') }
  Build_Dependency_List(file_list: Ref<unknown>, recursive?: boolean): boolean { return untranslated('RenderObjClass::Build_Dependency_List') }
  Build_Texture_List(texture_file_list: Ref<unknown>, recursive?: boolean): boolean { return untranslated('RenderObjClass::Build_Texture_List') }
  Get_Factory(): unknown { return untranslated('RenderObjClass::Get_Factory') }
  Save(csave: Ref<unknown>): boolean { return untranslated('RenderObjClass::Save') }
  Load(cload: Ref<unknown>): boolean { return untranslated('RenderObjClass::Load') }
  Get_Render_Hook(): RenderHookClass | null { return untranslated('RenderObjClass::Get_Render_Hook') }
  Set_Render_Hook(hook: RenderHookClass | null): void { return untranslated('RenderObjClass::Set_Render_Hook') }
  Add_Dependencies_To_List(file_list: Ref<unknown>, textures_only?: boolean): void { return untranslated('RenderObjClass::Add_Dependencies_To_List') }
}

export function Bound_Degrees(angle: number): number {
  while (angle > 359) angle = fround(angle - 360)
  while (angle < 0) angle = fround(angle + 360)
  return angle
}
