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

// Translated to TypeScript and changed: composite.cpp and composite.h.

import { untranslated } from './all.ts'
import { AABoxClass, MinMaxAABoxClass } from './aabox.ts'
import type { AABoxCollisionTestClass, AABoxIntersectionTestClass, DecalGeneratorClass, OBBoxCollisionTestClass, OBBoxIntersectionTestClass, SceneClass } from './all.ts'
import type { RayCollisionTestClass } from './coltest.ts'
import { RenderObjClass } from './rendobj.ts'
import { SphereClass } from './sphere.ts'
import { Vector3 } from './vector3.ts'

const ZERO = new Vector3(0, 0, 0)

/** An object made of others. How it keeps them is the heir's matter: this class asks for them with Get_Num_Sub_Objects and Get_Sub_Object. */
export abstract class CompositeRenderObjClass extends RenderObjClass {
  /** name of the render object */
  protected Name = ''
  /** name of the original render obj (before aggregation) */
  protected BaseModelName = ''
  /** object-space bounding sphere */
  protected ObjSphere = new SphereClass()
  /** object-space bounding box */
  protected ObjBox = new AABoxClass()

  /** A copy takes only the names: its flags and its transform are those of a new object. */
  constructor(that: CompositeRenderObjClass | null = null) {
    super()
    if (that) CompositeRenderObjClass.prototype.set.call(this, that)
  }
  override set(that: CompositeRenderObjClass): this {
    this.Set_Name(that.Get_Name())
    this.Set_Base_Model_Name(that.Get_Base_Model_Name())
    return this
  }

  override Restart(): void {
    for (let ni = 0; ni < this.Get_Num_Sub_Objects(); ni++) this.Get_Sub_Object(ni)!.Restart()
  }
  override Get_Name(): string { return this.Name }
  override Set_Name(name: string): void { this.Name = name }
  override Get_Base_Model_Name(): string | null { return this.BaseModelName === '' ? null : this.BaseModelName }
  override Set_Base_Model_Name(name: string | null): void { this.BaseModelName = name ?? '' }
  override Get_Num_Polys(): number {
    let count = 0
    for (let ni = 0; ni < this.Get_Num_Sub_Objects(); ni++) count += this.Get_Sub_Object(ni)!.Get_Num_Polys()
    return count
  }
  override Notify_Added(scene: SceneClass | null): void {
    super.Notify_Added(scene)
    for (let ni = 0; ni < this.Get_Num_Sub_Objects(); ni++) this.Get_Sub_Object(ni)!.Notify_Added(scene)
  }
  override Notify_Removed(scene: SceneClass | null): void {
    for (let ni = 0; ni < this.Get_Num_Sub_Objects(); ni++) this.Get_Sub_Object(ni)!.Notify_Removed(scene)
    super.Notify_Removed(scene)
  }

  override Cast_Ray(raytest: RayCollisionTestClass): boolean {
    let res = false
    for (let i = 0; i < this.Get_Num_Sub_Objects(); i++) res = this.Get_Sub_Object(i)!.Cast_Ray(raytest) || res
    return res
  }
  override Cast_AABox(boxtest: AABoxCollisionTestClass): boolean {
    let res = false
    for (let i = 0; i < this.Get_Num_Sub_Objects(); i++) res = this.Get_Sub_Object(i)!.Cast_AABox(boxtest) || res
    return res
  }
  override Cast_OBBox(boxtest: OBBoxCollisionTestClass): boolean {
    let res = false
    for (let i = 0; i < this.Get_Num_Sub_Objects(); i++) res = this.Get_Sub_Object(i)!.Cast_OBBox(boxtest) || res
    return res
  }
  override Intersect_AABox(boxtest: AABoxIntersectionTestClass): boolean {
    let res = false
    for (let i = 0; i < this.Get_Num_Sub_Objects(); i++) res = this.Get_Sub_Object(i)!.Intersect_AABox(boxtest) || res
    return res
  }
  override Intersect_OBBox(boxtest: OBBoxIntersectionTestClass): boolean {
    let res = false
    for (let i = 0; i < this.Get_Num_Sub_Objects(); i++) res = this.Get_Sub_Object(i)!.Intersect_OBBox(boxtest) || res
    return res
  }

  override Create_Decal(generator: DecalGeneratorClass): void {
    for (let i = 0; i < this.Get_Num_Sub_Objects(); i++) this.Get_Sub_Object(i)!.Create_Decal(generator)
  }
  override Delete_Decal(decal_id: number): void {
    for (let i = 0; i < this.Get_Num_Sub_Objects(); i++) this.Get_Sub_Object(i)!.Delete_Decal(decal_id)
  }

  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { sphere.set(this.ObjSphere) }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { box.set(this.ObjBox) }
  protected Set_Default_Bounds(): void {
    this.ObjSphere.Init(ZERO, 0)
    this.ObjBox.Init(ZERO, ZERO)
  }
  override Update_Obj_Space_Bounding_Volumes(): void {
    // if we don't have any sub objects, just set default bounds
    if (this.Get_Num_Sub_Objects() <= 0) {
      this.Set_Default_Bounds()
      return
    }
    const obj_aabox = new AABoxClass()
    const box = new MinMaxAABoxClass()
    const sphere = new SphereClass()

    // loop through all sub-objects, combining their object-space bounding spheres and boxes.
    let robj = this.Get_Sub_Object(0)!
    robj.Get_Obj_Space_Bounding_Sphere(this.ObjSphere)
    robj.Get_Obj_Space_Bounding_Box(obj_aabox)
    box.Init_AABoxClass(obj_aabox)
    for (let i = 1; i < this.Get_Num_Sub_Objects(); i++) {
      robj = this.Get_Sub_Object(i)!
      robj.Get_Obj_Space_Bounding_Sphere(sphere)
      robj.Get_Obj_Space_Bounding_Box(obj_aabox)
      this.ObjSphere.Add_Sphere(sphere)
      box.Add_Box_AABoxClass(obj_aabox)
    }
    this.ObjBox.Init_MinMaxAABoxClass(box)
    this.Invalidate_Cached_Bounding_Volumes()
    // Now update the object space bounding volumes of this object's container:
    this.Get_Container()?.Update_Obj_Space_Bounding_Volumes()
  }

  override Set_User_Data(value: unknown, recursive: boolean = false): void {
    super.Set_User_Data(value)
    if (recursive) for (let i = 0; i < this.Get_Num_Sub_Objects(); i++) this.Get_Sub_Object(i)!.Set_User_Data(value, recursive)
  }

  // Not translated yet.
  override destroy(): void { return untranslated('CompositeRenderObjClass::~CompositeRenderObjClass') }
  set_CompositeRenderObjClass(that: CompositeRenderObjClass): CompositeRenderObjClass { return untranslated('CompositeRenderObjClass::operator=(const CompositeRenderObjClass &)') }
}
