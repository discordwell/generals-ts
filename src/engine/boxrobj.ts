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

// Translated to TypeScript and changed: boxrobj.cpp and boxrobj.h. Drawing a box and hitting one with a ray or another box are not translated yet.

import { AABoxCollisionTestClass, AABoxIntersectionTestClass, Matrix3D, OBBoxClass, OBBoxCollisionTestClass, OBBoxIntersectionTestClass, RayCollisionTestClass, RenderInfoClass, SpecialRenderInfoClass, blank } from './all.ts'
import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { Load_Box } from '../formats/w3d.ts'
import * as F from '../formats/w3d_file.ts'
import {
  PrototypeClass, PrototypeLoaderClass, RenderObjClass, RenderObjClass_CLASSID_AABOX, RenderObjClass_CLASSID_OBBOX, Vector3, untranslated,
  AABoxClass, type SphereClass,
} from './all.ts'

const fround = Math.fround


/** A box that stands for a mesh when something is to hit it. */
export abstract class BoxRenderObjClass extends RenderObjClass {
  protected Name = ''
  protected readonly Color = new Vector3(1, 1, 1)
  protected readonly ObjSpaceCenter = new Vector3(0, 0, 0)
  protected readonly ObjSpaceExtent = new Vector3(1, 1, 1)
  protected Opacity = fround(0.25)

  /** A copy takes no transform. */
  constructor(src: F.W3dBoxStruct | BoxRenderObjClass) {
    super()
    if (src instanceof BoxRenderObjClass) {
      BoxRenderObjClass.prototype.set.call(this, src)
      return
    }
    this.Name = src.Name
    this.Color.Set(fround(src.Color.R / 255), fround(src.Color.G / 255), fround(src.Color.B / 255))
    this.ObjSpaceCenter.Set(src.Center.X, src.Center.Y, src.Center.Z)
    this.ObjSpaceExtent.Set(src.Extent.X, src.Extent.Y, src.Extent.Z)
    this.Set_Collision_Type(((src.Attributes & F.W3D_BOX_ATTRIBUTE_COLLISION_TYPE_MASK) >> F.W3D_BOX_ATTRIBUTE_COLLISION_TYPE_SHIFT) << 1)
  }
  override set(that: BoxRenderObjClass): this {
    if (this !== that) {
      super.set(that)
      this.Set_Name(that.Get_Name())
      this.Color.set(that.Color)
      this.ObjSpaceCenter.set(that.ObjSpaceCenter)
      this.ObjSpaceExtent.set(that.ObjSpaceExtent)
    }
    return this
  }
  override Get_Num_Polys(): number { return 12 }
  override Get_Name(): string { return this.Name }
  override Set_Name(name: string): void { this.Name = name }
  Set_Color(color: Vector3): void { this.Color.set(color) }
  Set_Opacity(opacity: number): void { this.Opacity = opacity }
  Set_Local_Center_Extent(center: Vector3, extent: Vector3): void {
    this.ObjSpaceCenter.set(center)
    this.ObjSpaceExtent.set(extent)
  }
  Set_Local_Min_Max(min: Vector3, max: Vector3): void {
    this.Set_Local_Center_Extent(max.plus(min).dividedBy(2), max.minus(min).dividedBy(2))
  }
  Get_Local_Center(): Vector3 { return this.ObjSpaceCenter }
  Get_Local_Extent(): Vector3 { return this.ObjSpaceExtent }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { sphere.Init(this.ObjSpaceCenter, this.ObjSpaceExtent.Length()) }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { box.Init(this.ObjSpaceCenter, this.ObjSpaceExtent) }

  Render(): void { untranslated('BoxRenderObjClass::render_box') }
  override Special_Render(): void { untranslated('BoxRenderObjClass::vis_render_box') }
  override Cast_Ray(): boolean { return untranslated('BoxRenderObjClass::Cast_Ray') }
  override Cast_AABox(): boolean { return untranslated('BoxRenderObjClass::Cast_AABox') }
  override Cast_OBBox(): boolean { return untranslated('BoxRenderObjClass::Cast_OBBox') }
  override Intersect_AABox(): boolean { return untranslated('BoxRenderObjClass::Intersect_AABox') }
  override Intersect_OBBox(): boolean { return untranslated('BoxRenderObjClass::Intersect_OBBox') }
}

/** The box stays along the axes of the world and only its place follows the transform. */
export class AABoxRenderObjClass extends BoxRenderObjClass {
  Clone(): RenderObjClass { return new AABoxRenderObjClass(this) }
  override Class_ID(): number { return RenderObjClass_CLASSID_AABOX }

  // Not translated yet.
  CachedBox: AABoxClass = blank(() => new AABoxClass())
  glueEnforcer(): number { return untranslated('AABoxRenderObjClass::glueEnforcer') }
  set_AABoxRenderObjClass(arg0: AABoxRenderObjClass): AABoxRenderObjClass { return untranslated('AABoxRenderObjClass::operator=(const AABoxRenderObjClass &)') }
  override Set_Transform(m: Matrix3D): void { return untranslated('AABoxRenderObjClass::Set_Transform') }
  override Set_Position(v: Vector3): void { return untranslated('AABoxRenderObjClass::Set_Position') }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { return untranslated('AABoxRenderObjClass::Get_Obj_Space_Bounding_Sphere') }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { return untranslated('AABoxRenderObjClass::Get_Obj_Space_Bounding_Box') }
  Get_Box(): AABoxClass { return untranslated('AABoxRenderObjClass::Get_Box') }
  update_cached_box(): void { return untranslated('AABoxRenderObjClass::update_cached_box') }
}
/** The box turns with its transform. */
export class OBBoxRenderObjClass extends BoxRenderObjClass {
  Clone(): RenderObjClass { return new OBBoxRenderObjClass(this) }
  override Class_ID(): number { return RenderObjClass_CLASSID_OBBOX }

  // Not translated yet.
  CachedBox: OBBoxClass = blank(() => new OBBoxClass())
  glueEnforcer(): number { return untranslated('OBBoxRenderObjClass::glueEnforcer') }
  set_OBBoxRenderObjClass(arg0: OBBoxRenderObjClass): OBBoxRenderObjClass { return untranslated('OBBoxRenderObjClass::operator=(const OBBoxRenderObjClass &)') }
  override Set_Transform(m: Matrix3D): void { return untranslated('OBBoxRenderObjClass::Set_Transform') }
  override Set_Position(v: Vector3): void { return untranslated('OBBoxRenderObjClass::Set_Position') }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void { return untranslated('OBBoxRenderObjClass::Get_Obj_Space_Bounding_Sphere') }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void { return untranslated('OBBoxRenderObjClass::Get_Obj_Space_Bounding_Box') }
  Get_Box(): OBBoxClass { return untranslated('OBBoxRenderObjClass::Get_Box') }
  update_cached_box(): void { return untranslated('OBBoxRenderObjClass::update_cached_box') }
}

export class BoxPrototypeClass extends PrototypeClass {
  private readonly Definition: F.W3dBoxStruct
  constructor(box: F.W3dBoxStruct) {
    super()
    this.Definition = box
  }
  Get_Name(): string { return this.Definition.Name }
  Get_Class_ID(): number { return this.Definition.Attributes & F.W3D_BOX_ATTRIBUTE_ORIENTED ? RenderObjClass_CLASSID_OBBOX : RenderObjClass_CLASSID_AABOX }
  Create(): RenderObjClass {
    return this.Definition.Attributes & F.W3D_BOX_ATTRIBUTE_ORIENTED ? new OBBoxRenderObjClass(this.Definition) : new AABoxRenderObjClass(this.Definition)
  }

  // Not translated yet.
  glueEnforcer(): number { return untranslated('BoxPrototypeClass::glueEnforcer') }
  override DeleteSelf(): void { return untranslated('BoxPrototypeClass::DeleteSelf') }
}
export class BoxLoaderClass extends PrototypeLoaderClass {
  Chunk_Type(): number { return F.W3D_CHUNK_BOX }
  Load_W3D(cload: ChunkLoadClass): PrototypeClass | null {
    const box = Load_Box(cload)
    return box && new BoxPrototypeClass(box)
  }
}
export const _BoxLoader = new BoxLoaderClass()
