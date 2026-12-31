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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/meshgeometry.h. Take this line away when the file is translated.

import { AABTreeClass, AABoxClass, AABoxCollisionTestClass, HTreeClass, Matrix3D, OBBoxClass, OBBoxCollisionTestClass, OBBoxIntersectionTestClass, PlaneClass, RayCollisionTestClass, type Ref, RefCountClass, RenderInfoClass, SphereClass, Vector3, Vector4, blank, untranslated } from './all.ts'

export class MeshGeometryClass extends RefCountClass {
  MeshName: unknown = null
  UserText: unknown = null
  Flags: number = 0
  SortLevel: unknown = null
  W3dAttributes: number = 0
  PolyCount: number = 0
  VertexCount: number = 0
  Poly: unknown = null
  Vertex: unknown = null
  VertexNorm: unknown = null
  PlaneEq: unknown = null
  VertexShadeIdx: unknown = null
  VertexBoneLink: unknown = null
  PolySurfaceType: unknown = null
  BoundBoxMin: Vector3 = blank(() => new Vector3())
  BoundBoxMax: Vector3 = blank(() => new Vector3())
  BoundSphereCenter: Vector3 = blank(() => new Vector3())
  BoundSphereRadius: number = 0
  CullTree: AABTreeClass | null = null
  /** The C++ has others: (const MeshGeometryClass &) */
  constructor() { super(...([] as unknown as ConstructorParameters<typeof RefCountClass>));  }
  override destroy(): void { return untranslated('MeshGeometryClass::~MeshGeometryClass') }
  set(that: MeshGeometryClass): MeshGeometryClass { return untranslated('MeshGeometryClass::operator=') }
  Reset_Geometry(polycount: number, vertcount: number): void { return untranslated('MeshGeometryClass::Reset_Geometry') }
  Get_Name(): string | null { return untranslated('MeshGeometryClass::Get_Name') }
  Set_Name(newname: string | null): void { return untranslated('MeshGeometryClass::Set_Name') }
  Get_User_Text(): string | null { return untranslated('MeshGeometryClass::Get_User_Text') }
  Set_User_Text(usertext: string | null): void { return untranslated('MeshGeometryClass::Set_User_Text') }
  Set_Flag(flag: unknown, onoff: boolean): void { return untranslated('MeshGeometryClass::Set_Flag') }
  Get_Flag(flag: unknown): number { return untranslated('MeshGeometryClass::Get_Flag') }
  Set_Sort_Level(level: number): void { return untranslated('MeshGeometryClass::Set_Sort_Level') }
  Get_Sort_Level(): number { return untranslated('MeshGeometryClass::Get_Sort_Level') }
  Get_Polygon_Count(): number { return untranslated('MeshGeometryClass::Get_Polygon_Count') }
  Get_Vertex_Count(): number { return untranslated('MeshGeometryClass::Get_Vertex_Count') }
  Get_Polygon_Array(): unknown { return untranslated('MeshGeometryClass::Get_Polygon_Array') }
  Get_Vertex_Array(): Vector3 | null { return untranslated('MeshGeometryClass::Get_Vertex_Array') }
  Get_Vertex_Normal_Array(): Vector3 | null { return untranslated('MeshGeometryClass::Get_Vertex_Normal_Array') }
  Get_Plane_Array(create?: boolean): Vector4 | null { return untranslated('MeshGeometryClass::Get_Plane_Array') }
  Compute_Plane(pidx: number, set_plane: PlaneClass | null): void { return untranslated('MeshGeometryClass::Compute_Plane') }
  Get_Vertex_Shade_Index_Array(create?: boolean): number | null { return untranslated('MeshGeometryClass::Get_Vertex_Shade_Index_Array') }
  Get_Vertex_Bone_Links(): number | null { return untranslated('MeshGeometryClass::Get_Vertex_Bone_Links') }
  Get_Poly_Surface_Type_Array(): number | null { return untranslated('MeshGeometryClass::Get_Poly_Surface_Type_Array') }
  Get_Poly_Surface_Type(poly_index: number): number { return untranslated('MeshGeometryClass::Get_Poly_Surface_Type') }
  Get_Bounding_Box(set_box: AABoxClass | null): void { return untranslated('MeshGeometryClass::Get_Bounding_Box') }
  Get_Bounding_Sphere(set_sphere: SphereClass | null): void { return untranslated('MeshGeometryClass::Get_Bounding_Sphere') }
  Has_Cull_Tree(): boolean { return untranslated('MeshGeometryClass::Has_Cull_Tree') }
  Generate_Rigid_APT(view_dir: Vector3, apt: Ref<unknown>): void { return untranslated('MeshGeometryClass::Generate_Rigid_APT') }
  Generate_Rigid_APT_OBBoxClass_SimpleDynVecClass(local_box: OBBoxClass, apt: Ref<unknown>): void { return untranslated('MeshGeometryClass::Generate_Rigid_APT(const OBBoxClass &, SimpleDynVecClass<uint32> &)') }
  Generate_Rigid_APT_OBBoxClass_Vector3_SimpleDynVecClass(local_box: OBBoxClass, view_dir: Vector3, apt: Ref<unknown>): void { return untranslated('MeshGeometryClass::Generate_Rigid_APT(const OBBoxClass &, const Vector3 &, SimpleDynVecClass<uint32> &)') }
  Generate_Skin_APT(world_box: OBBoxClass, apt: Ref<unknown>, world_vertex_locs: Vector3 | null): void { return untranslated('MeshGeometryClass::Generate_Skin_APT') }
  Contains(point: Vector3): boolean { return untranslated('MeshGeometryClass::Contains') }
  Cast_Ray(raytest: RayCollisionTestClass): boolean { return untranslated('MeshGeometryClass::Cast_Ray') }
  Cast_AABox(boxtest: AABoxCollisionTestClass): boolean { return untranslated('MeshGeometryClass::Cast_AABox') }
  Cast_OBBox(boxtest: OBBoxCollisionTestClass): boolean { return untranslated('MeshGeometryClass::Cast_OBBox') }
  Intersect_OBBox(boxtest: OBBoxIntersectionTestClass): boolean { return untranslated('MeshGeometryClass::Intersect_OBBox') }
  Cast_World_Space_AABox(boxtest: AABoxCollisionTestClass, transform: Matrix3D): boolean { return untranslated('MeshGeometryClass::Cast_World_Space_AABox') }
  Load_W3D(cload: Ref<unknown>): unknown { return untranslated('MeshGeometryClass::Load_W3D') }
  Scale(sc: Vector3): void { return untranslated('MeshGeometryClass::Scale') }
  get_polys(): unknown { return untranslated('MeshGeometryClass::get_polys') }
  get_vert_normals(): Vector3 | null { return untranslated('MeshGeometryClass::get_vert_normals') }
  get_shade_indices(create?: boolean): number | null { return untranslated('MeshGeometryClass::get_shade_indices') }
  get_planes(create?: boolean): Vector4 | null { return untranslated('MeshGeometryClass::get_planes') }
  get_bone_links(create?: boolean): number | null { return untranslated('MeshGeometryClass::get_bone_links') }
  cast_semi_infinite_axis_aligned_ray(start_point: Vector3, axis_dir: number, flags: Ref<number>): number { return untranslated('MeshGeometryClass::cast_semi_infinite_axis_aligned_ray') }
  cast_aabox_identity(boxtest: AABoxCollisionTestClass, trans: Vector3): boolean { return untranslated('MeshGeometryClass::cast_aabox_identity') }
  cast_aabox_z90(boxtest: AABoxCollisionTestClass, trans: Vector3): boolean { return untranslated('MeshGeometryClass::cast_aabox_z90') }
  cast_aabox_z180(boxtest: AABoxCollisionTestClass, trans: Vector3): boolean { return untranslated('MeshGeometryClass::cast_aabox_z180') }
  cast_aabox_z270(boxtest: AABoxCollisionTestClass, trans: Vector3): boolean { return untranslated('MeshGeometryClass::cast_aabox_z270') }
  intersect_obbox_brute_force(localtest: OBBoxIntersectionTestClass): boolean { return untranslated('MeshGeometryClass::intersect_obbox_brute_force') }
  cast_ray_brute_force(raytest: RayCollisionTestClass): boolean { return untranslated('MeshGeometryClass::cast_ray_brute_force') }
  cast_aabox_brute_force(boxtest: AABoxCollisionTestClass): boolean { return untranslated('MeshGeometryClass::cast_aabox_brute_force') }
  cast_obbox_brute_force(boxtest: OBBoxCollisionTestClass): boolean { return untranslated('MeshGeometryClass::cast_obbox_brute_force') }
  Compute_Plane_Equations(array: Vector4 | null): void { return untranslated('MeshGeometryClass::Compute_Plane_Equations') }
  Compute_Vertex_Normals(array: Vector3 | null): void { return untranslated('MeshGeometryClass::Compute_Vertex_Normals') }
  Compute_Bounds(verts: Vector3 | null): void { return untranslated('MeshGeometryClass::Compute_Bounds') }
  Generate_Culling_Tree(): void { return untranslated('MeshGeometryClass::Generate_Culling_Tree') }
  read_chunks(cload: Ref<unknown>): unknown { return untranslated('MeshGeometryClass::read_chunks') }
  read_vertices(cload: Ref<unknown>): unknown { return untranslated('MeshGeometryClass::read_vertices') }
  read_vertex_normals(cload: Ref<unknown>): unknown { return untranslated('MeshGeometryClass::read_vertex_normals') }
  read_triangles(cload: Ref<unknown>): unknown { return untranslated('MeshGeometryClass::read_triangles') }
  read_user_text(cload: Ref<unknown>): unknown { return untranslated('MeshGeometryClass::read_user_text') }
  read_vertex_influences(cload: Ref<unknown>): unknown { return untranslated('MeshGeometryClass::read_vertex_influences') }
  read_vertex_shade_indices(cload: Ref<unknown>): unknown { return untranslated('MeshGeometryClass::read_vertex_shade_indices') }
  read_aabtree(cload: Ref<unknown>): unknown { return untranslated('MeshGeometryClass::read_aabtree') }
  get_deformed_vertices(dst_vert: Vector3 | null, dst_norm: Vector3 | null, htree: HTreeClass | null): void { return untranslated('MeshGeometryClass::get_deformed_vertices') }
  get_deformed_vertices_Vector3_HTreeClass(dst_vert: Vector3 | null, htree: HTreeClass | null): void { return untranslated('MeshGeometryClass::get_deformed_vertices(Vector3 *, const HTreeClass *)') }
  get_deformed_screenspace_vertices(dst_vert: Vector4 | null, rinfo: RenderInfoClass, mesh_tm: Matrix3D, htree: HTreeClass | null): void { return untranslated('MeshGeometryClass::get_deformed_screenspace_vertices') }
}
