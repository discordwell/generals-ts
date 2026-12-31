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

// Translated to TypeScript and changed: collect.cpp and collect.h.

import { AABoxClass, AABoxCollisionTestClass, AABoxIntersectionTestClass, OBBoxCollisionTestClass, OBBoxIntersectionTestClass, RayCollisionTestClass, SphereClass, blank, untranslated } from './all.ts'
import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { Load_Collection, type W3dCollection } from '../formats/w3d.ts'
import { W3D_CHUNK_COLLECTION } from '../formats/w3d_file.ts'
import {
  CompositeRenderObjClass, Matrix3D, MinMaxAABoxClass, ProxyClass, PrototypeClass, PrototypeLoaderClass, RenderObjClass, RenderObjClass_CLASSID_COLLECTION, WW3DAssetManager,
  type RenderInfoClass, type SceneClass, type SpecialRenderInfoClass, type Vector3,
} from './all.ts'

const IDENTITY = new Matrix3D(true)

/** Several objects at one place, without bones. */
export class CollectionClass extends CompositeRenderObjClass {
  protected SubObjects: RenderObjClass[] = []
  protected ProxyList: ProxyClass[] = []
  /** Three numbers for each point. */
  protected SnapPoints: Float32Array | null = null

  constructor(src: W3dCollection | CollectionClass) {
    super(src instanceof CollectionClass ? src : null)
    if (src instanceof CollectionClass) {
      this.set(src)
      return
    }
    this.Set_Name(src.Name)
    // create the sub objects
    this.SubObjects = src.ObjectNames.map(name => WW3DAssetManager.Get_Instance()!.Create_Render_Obj(name)!)
    for (const subobj of this.SubObjects) subobj.Set_Container(this)
    this.ProxyList = src.ProxyList.map(({ Name, Transform }) => {
      const tm = new Matrix3D()
      tm.Row.set(Transform)
      return new ProxyClass(Name, tm)
    })
    this.SnapPoints = src.SnapPoints
    this.Update_Sub_Object_Bits()
    this.Update_Obj_Space_Bounding_Volumes()
  }
  override set(that: CollectionClass): this {
    if (this !== that) {
      for (const subobj of this.SubObjects) subobj.Set_Container(null)
      super.set(that)
      this.SubObjects = that.SubObjects.map(subobj => subobj.Clone())
      for (const subobj of this.SubObjects) subobj.Set_Container(this)
      this.ProxyList = that.ProxyList.map(proxy => new ProxyClass(proxy.Get_Name(), proxy.Get_Transform()))
      this.SnapPoints = that.SnapPoints
      this.Update_Sub_Object_Bits()
      this.Update_Obj_Space_Bounding_Volumes()
    }
    return this
  }
  Clone(): RenderObjClass { return new CollectionClass(this) }
  override Class_ID(): number { return RenderObjClass_CLASSID_COLLECTION }

  Render(rinfo: RenderInfoClass): void {
    if (!this.Is_Not_Hidden_At_All()) return
    if (this.Are_Sub_Object_Transforms_Dirty()) this.Update_Sub_Object_Transforms()
    for (const subobj of this.SubObjects) subobj.Render(rinfo)
  }
  override Special_Render(rinfo: SpecialRenderInfoClass): void {
    if (!this.Is_Not_Hidden_At_All()) return
    if (this.Are_Sub_Object_Transforms_Dirty()) this.Update_Sub_Object_Transforms()
    for (const subobj of this.SubObjects) subobj.Special_Render(rinfo)
  }
  override Set_Transform(m: Matrix3D): void {
    super.Set_Transform(m)
    this.Set_Sub_Object_Transforms_Dirty(true)
  }
  override Set_Position(v: Vector3): void {
    super.Set_Position(v)
    this.Set_Sub_Object_Transforms_Dirty(true)
  }

  override Get_Num_Sub_Objects(): number { return this.SubObjects.length }
  override Get_Sub_Object(index: number): RenderObjClass { return this.SubObjects[index]! }
  override Add_Sub_Object(subobj: RenderObjClass): number {
    subobj.Set_Container(this)
    subobj.Set_Transform(this.Transform)
    this.SubObjects.push(subobj)
    this.Update_Sub_Object_Bits()
    this.Update_Obj_Space_Bounding_Volumes()
    if (this.Is_In_Scene()) subobj.Notify_Added(this.Scene as SceneClass)
    return 1
  }
  override Remove_Sub_Object(robj: RenderObjClass | null): number {
    if (robj === null) return 0
    const tm = this.Get_Transform().clone()
    const i = this.SubObjects.indexOf(robj)
    if (i < 0) return 0
    if (this.Is_In_Scene()) robj.Notify_Removed(this.Scene)
    robj.Set_Container(null)
    robj.Set_Transform(tm)
    this.SubObjects.splice(i, 1)
    this.Update_Sub_Object_Bits()
    this.Update_Obj_Space_Bounding_Volumes()
    return 1
  }

  Snap_Point_Count(): number { return this.SnapPoints ? this.SnapPoints.length / 3 : 0 }
  override Get_Snap_Point(index: number, set: Vector3): void {
    const at = index * 3
    if (this.SnapPoints) set.Set(this.SnapPoints[at]!, this.SnapPoints[at + 1]!, this.SnapPoints[at + 2]!)
    else set.Set(0, 0, 0)
  }
  override Scale(scale: number): void {
    for (const subobj of this.SubObjects) subobj.Scale(scale)
  }
  override Scale_float_float_float(scalex: number, scaley: number, scalez: number): void {
    for (const subobj of this.SubObjects) subobj.Scale_float_float_float(scalex, scaley, scalez)
  }

  override Update_Obj_Space_Bounding_Volumes(): void {
    if (this.SubObjects.length <= 0) {
      this.Set_Default_Bounds()
      return
    }
    const tm = this.Get_Transform().clone()
    this.Set_Transform(IDENTITY)
    // loop through all sub-objects, combining their bounding spheres and boxes in the root coordinate system, which is the identity now.
    const box = new MinMaxAABoxClass()
    box.Init_Empty()
    for (const [i, subobj] of this.SubObjects.entries()) {
      if (i === 0) this.ObjSphere.set(subobj.Get_Bounding_Sphere())
      else this.ObjSphere.Add_Sphere(subobj.Get_Bounding_Sphere())
    }
    for (const subobj of this.SubObjects) box.Add_Box_AABoxClass(subobj.Get_Bounding_Box())
    this.ObjBox.Init_MinMaxAABoxClass(box)
    this.Invalidate_Cached_Bounding_Volumes()
    // Now update the object space bounding volumes of this object's container:
    this.Get_Container()?.Update_Obj_Space_Bounding_Volumes()
    this.Set_Transform(tm)
  }
  override Update_Sub_Object_Transforms(): void {
    super.Update_Sub_Object_Transforms()
    for (const subobj of this.SubObjects) {
      subobj.Set_Transform(this.Transform)
      subobj.Update_Sub_Object_Transforms()
    }
    this.Set_Sub_Object_Transforms_Dirty(false)
  }

  Get_Proxy_Count(): number { return this.ProxyList.length }
  Get_Proxy(index: number, proxy: ProxyClass): boolean {
    const from = this.ProxyList[index]
    if (!from) return false
    proxy.Set_Name(from.Get_Name())
    proxy.Set_Transform(from.Get_Transform())
    return true
  }

  // Not translated yet.
  BoundSphere: SphereClass = blank(() => new SphereClass())
  BoundBox: AABoxClass = blank(() => new AABoxClass())
  set_CollectionClass(arg0: CollectionClass): CollectionClass { return untranslated('CollectionClass::operator=(const CollectionClass &)') }
  override destroy(): void { return untranslated('CollectionClass::~CollectionClass') }
  override Get_Num_Polys(): number { return untranslated('CollectionClass::Get_Num_Polys') }
  override Cast_Ray(raytest: RayCollisionTestClass): boolean { return untranslated('CollectionClass::Cast_Ray') }
  override Cast_AABox(boxtest: AABoxCollisionTestClass): boolean { return untranslated('CollectionClass::Cast_AABox') }
  override Cast_OBBox(boxtest: OBBoxCollisionTestClass): boolean { return untranslated('CollectionClass::Cast_OBBox') }
  override Intersect_AABox(boxtest: AABoxIntersectionTestClass): boolean { return untranslated('CollectionClass::Intersect_AABox') }
  override Intersect_OBBox(boxtest: OBBoxIntersectionTestClass): boolean { return untranslated('CollectionClass::Intersect_OBBox') }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { return untranslated('CollectionClass::Get_Obj_Space_Bounding_Sphere') }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { return untranslated('CollectionClass::Get_Obj_Space_Bounding_Box') }
  Free(): void { return untranslated('CollectionClass::Free') }
}

export class CollectionPrototypeClass extends PrototypeClass {
  private readonly ColDef: W3dCollection
  constructor(def: W3dCollection) {
    super()
    this.ColDef = def
  }
  Get_Name(): string { return this.ColDef.Name }
  Get_Class_ID(): number { return RenderObjClass_CLASSID_COLLECTION }
  Create(): RenderObjClass { return new CollectionClass(this.ColDef) }
}
export class CollectionLoaderClass extends PrototypeLoaderClass {
  Chunk_Type(): number { return W3D_CHUNK_COLLECTION }
  Load_W3D(cload: ChunkLoadClass): PrototypeClass | null {
    const def = Load_Collection(cload)
    return def && new CollectionPrototypeClass(def)
  }
}
export const _CollectionLoader = new CollectionLoaderClass()
