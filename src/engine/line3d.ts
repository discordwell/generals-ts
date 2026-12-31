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

// Translated to TypeScript and changed: line3d.h and line3d.cpp.

import {
  Crate, type AABoxClass, BUFFER_TYPE_DYNAMIC_DX8, D3DTS_WORLD, DX8Wrapper, DynamicIBAccessClass, DynamicIBAccessClass_WriteLockClass, DynamicVBAccessClass, DynamicVBAccessClass_WriteLockClass, Matrix3D,
  RenderObjClass, RenderObjClass_CLASSID_LINE3D, ShaderClass, type SphereClass, Vector3, Vector4, VertexFormatXYZNDUV2, VertexMaterialClass,
  VertexMaterialClass_PresetType, WW3D, dynamic_fvf_type, type RenderInfoClass,
} from './all.ts'
import { SORT_LEVEL_NONE } from '../formats/w3d_file.ts'

const fround = Math.fround

/** 12 Triangles for index buffer */
const Indices = [3, 5, 1, 7, 5, 3, 1, 5, 0, 5, 4, 0, 4, 2, 0, 4, 6, 2, 7, 3, 2, 6, 7, 2, 7, 6, 5, 5, 6, 4, 2, 3, 1, 2, 1, 0]

const transform = new Matrix3D()

/**
 * Render3DObject for rendering 3D line segments. These are conceptually cylinders with a given width - some approximation of this will be rendered.
 * (The current approximation assumes that Line3DClass objects are unlit, therefore only the silhouette needs to be approximated: a box.)
 */
export class Line3DClass extends RenderObjClass {
  /** This is kept to facilitate changing the line endpoints. */
  Length = 0
  /** This is kept to facilitate changing the line width. */
  Width = 0
  readonly Shader = new ShaderClass()
  readonly vert = Array.from({ length: 8 }, () => new Vector3())
  readonly Color = new Vector4()
  SortLevel = 0

  constructor(src: Line3DClass)
  constructor(start: Vector3, end: Vector3, width: number, r: number, g: number, b: number, opacity?: number)
  constructor(start: Line3DClass | Vector3, end?: Vector3, width = 0, r = 0, g = 0, b = 0, opacity = 1) {
    super(start instanceof Line3DClass ? start : null)
    if (start instanceof Line3DClass) {
      this.Length = start.Length
      this.Width = start.Width
      this.Shader.set(start.Shader)
      this.Color.set(start.Color)
      // The C++ forgets it, so that a copy has any level.
      this.SortLevel = start.SortLevel
      this.vert.forEach((v, i) => v.set(start.vert[i]!))
      return
    }
    this.Length = end!.minus(start).Length()
    this.Width = width

    // Create box model with origin at start point (X is major axis).
    const halfw = fround(this.Width * 0.5)
    this.vert.forEach((v, i) => v.Set(i & 4 ? this.Length : 0, i & 1 ? halfw : -halfw, i & 2 ? halfw : -halfw))

    this.Color.Set(r, g, b, 0)
    this.Set_Opacity(opacity)
    this.Look(start, end!)
  }

  Clone(): RenderObjClass { return new Line3DClass(this) }
  override Class_ID(): number { return RenderObjClass_CLASSID_LINE3D }
  override Get_Num_Polys(): number { return 12 }

  Render(_rinfo: RenderInfoClass): void {
    if (!this.Is_Not_Hidden_At_All() || Crate.rows?.line(this)) return

    // If static sort lists are enabled and this mesh has a sort level, put it on the list instead of rendering it.
    const sort_level = this.Get_Sort_Level()
    if (WW3D.Are_Static_Sort_Lists_Enabled() && sort_level !== SORT_LEVEL_NONE) {
      WW3D.Add_To_Static_Sort_List(this, sort_level)
      return
    }

    DX8Wrapper.Set_Shader(this.Shader)
    DX8Wrapper.Set_Texture(0, null)
    DX8Wrapper.Set_Material(VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE))
    DX8Wrapper.Set_Transform_D3DTRANSFORMSTATETYPE_Matrix3D(D3DTS_WORLD, this.Transform)

    const vb = new DynamicVBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, dynamic_fvf_type, 8)
    const Lock = new DynamicVBAccessClass_WriteLockClass(vb)
    const { f32, u32, offset } = Lock.Get_Formatted_Vertex_Array()
    const color = DX8Wrapper.Convert_Color_Vector4(this.Color)
    for (let i = 0, v = offset >> 2; i < 8; i++, v += VertexFormatXYZNDUV2.SIZE) {
      const vert = this.vert[i]!
      f32[v] = vert.X
      f32[v + 1] = vert.Y
      f32[v + 2] = vert.Z
      u32[v + VertexFormatXYZNDUV2.diffuse] = color
    }
    Lock.destroy()

    const ib = new DynamicIBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, 36)
    const lock = new DynamicIBAccessClass_WriteLockClass(ib)
    const mem = lock.Get_Index_Array()
    for (let i = 0, to = mem.offset >> 1; i < 36; i++) mem.u16[to + i] = Indices[i]!
    lock.destroy()

    DX8Wrapper.Set_Vertex_Buffer_DynamicVBAccessClass(vb)
    DX8Wrapper.Set_Index_Buffer_DynamicIBAccessClass_unsignedshort(ib, 0)
    DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, 36 / 3, 0, 8)
    ib.destroy()
    vb.destroy()
  }

  override Scale(scale: number): void { this.Scale_float_float_float(scale, scale, scale) }
  /** The line width is always the same in the y and z axes (the line approximates a cylinder). */
  override Scale_float_float_float(scalex: number, scaley: number, scalez: number): void {
    for (const v of this.vert) v.Set(fround(v.X * scalex), fround(v.Y * scaley), fround(v.Z * scalez))
    this.Length = fround(this.Length * scalex)
    this.Width = fround(this.Width * scaley)
    this.Volumes_Changed()
  }
  private Volumes_Changed(): void {
    this.Invalidate_Cached_Bounding_Volumes()
    // Now update the object space bounding volumes of this object's container:
    this.Get_Container()?.Update_Obj_Space_Bounding_Volumes()
  }

  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void {
    const half_l = fround(this.Length * 0.5)
    sphere.Center.Set(half_l, 0, 0)
    sphere.Radius = half_l
  }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void {
    const half_l = fround(this.Length * 0.5)
    box.Center.Set(half_l, 0, 0)
    box.Extent.Set(half_l, 0, 0)
  }

  /** Set box transform so that the origin is at the start point and it 'looks towards' the endpoint. */
  private Look(start: Vector3, end: Vector3): void {
    transform.Make_Identity()
    transform.Obj_Look_At(start, end, 0)
    this.Set_Transform(transform)
  }

  /** Reset the line start and end points */
  Reset(new_start: Vector3, new_end: Vector3): void { this.Reset_Vector3_Vector3_float(new_start, new_end, this.Width) }
  /** Reset line start and end points, and the line width */
  Reset_Vector3_Vector3_float(new_start: Vector3, new_end: Vector3, new_width: number): void {
    // make sure we don't have a zero length
    const new_length = Vector3.Distance(new_end, new_start) || fround(0.001)
    const width_scale = new_width === this.Width ? 1 : fround(new_width / this.Width)
    this.Scale_float_float_float(fround(new_length / this.Length), width_scale, width_scale)
    this.Length = new_length
    this.Width = new_width
    this.Look(new_start, new_end)
    this.Volumes_Changed()
  }

  Re_Color(r: number, g: number, b: number): void { this.Color.Set(r, g, b, this.Color.W) }

  Set_Opacity(opacity: number): void {
    if (opacity < 1) {
      this.Shader.set(ShaderClass._PresetAlphaSolidShader)
      this.Set_Sort_Level(1)
    } else {
      this.Shader.set(ShaderClass._PresetOpaqueSolidShader)
      this.Set_Sort_Level(SORT_LEVEL_NONE)
    }
    this.Color.W = opacity
  }

  /** For non-opaque lines, allow them to render last. */
  override Set_Sort_Level(level: number): void { this.SortLevel = level }
  override Get_Sort_Level(): number { return this.SortLevel }
}
