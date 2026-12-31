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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/aabtree.h. Take this line away when the file is translated.

import { AABTreeBuilderClass, AABTreeBuilderClass_CullNodeStruct, AABoxCollisionTestClass, MeshGeometryClass, OBBoxClass, OBBoxCollisionTestClass, OBBoxIntersectionTestClass, RayCollisionTestClass, type Ref, RefCountClass, Vector3, blank, untranslated } from './all.ts'

export class AABTreeClass extends RefCountClass {
  NodeCount: number = 0
  Nodes: AABTreeClass_CullNodeStruct | null = null
  PolyCount: number = 0
  PolyIndices: number | null = null
  Mesh: MeshGeometryClass | null = null
  /** The C++ has others: (AABTreeBuilderClass *) and (const AABTreeClass &) */
  constructor() { super(...([] as unknown as ConstructorParameters<typeof RefCountClass>));  }
  glueEnforcer(): number { return untranslated('AABTreeClass::glueEnforcer') }
  override destroy(): void { return untranslated('AABTreeClass::~AABTreeClass') }
  Load_W3D(cload: Ref<unknown>): void { return untranslated('AABTreeClass::Load_W3D') }
  Scale(scale: number): void { return untranslated('AABTreeClass::Scale') }
  Get_Node_Count(): number { return untranslated('AABTreeClass::Get_Node_Count') }
  Get_Poly_Count(): number { return untranslated('AABTreeClass::Get_Poly_Count') }
  Compute_Ram_Size(): number { return untranslated('AABTreeClass::Compute_Ram_Size') }
  Generate_APT(box: OBBoxClass, apt: Ref<unknown>): void { return untranslated('AABTreeClass::Generate_APT') }
  Generate_APT_OBBoxClass_Vector3_SimpleDynVecClass(box: OBBoxClass, viewdir: Vector3, apt: Ref<unknown>): void { return untranslated('AABTreeClass::Generate_APT(const OBBoxClass &, const Vector3 &, SimpleDynVecClass<uint32> &)') }
  Cast_Ray(raytest: RayCollisionTestClass): boolean { return untranslated('AABTreeClass::Cast_Ray') }
  Cast_Semi_Infinite_Axis_Aligned_Ray(start_point: Vector3, axis_dir: number, flags: Ref<number>): number { return untranslated('AABTreeClass::Cast_Semi_Infinite_Axis_Aligned_Ray') }
  Cast_AABox(boxtest: AABoxCollisionTestClass): boolean { return untranslated('AABTreeClass::Cast_AABox') }
  Cast_OBBox(boxtest: OBBoxCollisionTestClass): boolean { return untranslated('AABTreeClass::Cast_OBBox') }
  Intersect_OBBox(boxtest: OBBoxIntersectionTestClass): boolean { return untranslated('AABTreeClass::Intersect_OBBox') }
  Set_Mesh(mesh: MeshGeometryClass | null): void { return untranslated('AABTreeClass::Set_Mesh') }
  set(that: AABTreeClass): AABTreeClass { return untranslated('AABTreeClass::operator=') }
  Read_Poly_Indices(cload: Ref<unknown>): void { return untranslated('AABTreeClass::Read_Poly_Indices') }
  Read_Nodes(cload: Ref<unknown>): void { return untranslated('AABTreeClass::Read_Nodes') }
  Build_Tree_Recursive(node: AABTreeBuilderClass_CullNodeStruct | null, curpolyindex: Ref<number>): void { return untranslated('AABTreeClass::Build_Tree_Recursive') }
  Reset(): void { return untranslated('AABTreeClass::Reset') }
  Update_Bounding_Boxes(): void { return untranslated('AABTreeClass::Update_Bounding_Boxes') }
  Update_Min_Max(index: number, min: Vector3, max: Vector3): void { return untranslated('AABTreeClass::Update_Min_Max') }
  Generate_OBBox_APT_Recursive(node: AABTreeClass_CullNodeStruct | null, context: AABTreeClass_OBBoxAPTContextStruct): void { return untranslated('AABTreeClass::Generate_OBBox_APT_Recursive') }
  Generate_OBBox_APT_Recursive_CullNodeStruct_OBBoxRayAPTContextStruct(node: AABTreeClass_CullNodeStruct | null, context: AABTreeClass_OBBoxRayAPTContextStruct): void { return untranslated('AABTreeClass::Generate_OBBox_APT_Recursive(CullNodeStruct *, OBBoxRayAPTContextStruct &)') }
  Cast_Ray_Recursive(node: AABTreeClass_CullNodeStruct | null, raytest: RayCollisionTestClass): boolean { return untranslated('AABTreeClass::Cast_Ray_Recursive') }
  Cast_Semi_Infinite_Axis_Aligned_Ray_Recursive(node: AABTreeClass_CullNodeStruct | null, start_point: Vector3, axis_r: number, axis_1: number, axis_2: number, direction: number, flags: Ref<number>): number { return untranslated('AABTreeClass::Cast_Semi_Infinite_Axis_Aligned_Ray_Recursive') }
  Cast_AABox_Recursive(node: AABTreeClass_CullNodeStruct | null, boxtest: AABoxCollisionTestClass): boolean { return untranslated('AABTreeClass::Cast_AABox_Recursive') }
  Cast_OBBox_Recursive(node: AABTreeClass_CullNodeStruct | null, boxtest: OBBoxCollisionTestClass): boolean { return untranslated('AABTreeClass::Cast_OBBox_Recursive') }
  Intersect_OBBox_Recursive(node: AABTreeClass_CullNodeStruct | null, boxtest: OBBoxIntersectionTestClass): boolean { return untranslated('AABTreeClass::Intersect_OBBox_Recursive') }
  Cast_Ray_To_Polys(node: AABTreeClass_CullNodeStruct | null, raytest: RayCollisionTestClass): boolean { return untranslated('AABTreeClass::Cast_Ray_To_Polys') }
  Cast_Semi_Infinite_Axis_Aligned_Ray_To_Polys(node: AABTreeClass_CullNodeStruct | null, start_point: Vector3, axis_r: number, axis_1: number, axis_2: number, direction: number, flags: Ref<number>): number { return untranslated('AABTreeClass::Cast_Semi_Infinite_Axis_Aligned_Ray_To_Polys') }
  Cast_AABox_To_Polys(node: AABTreeClass_CullNodeStruct | null, boxtest: AABoxCollisionTestClass): boolean { return untranslated('AABTreeClass::Cast_AABox_To_Polys') }
  Cast_OBBox_To_Polys(node: AABTreeClass_CullNodeStruct | null, boxtest: OBBoxCollisionTestClass): boolean { return untranslated('AABTreeClass::Cast_OBBox_To_Polys') }
  Intersect_OBBox_With_Polys(node: AABTreeClass_CullNodeStruct | null, boxtest: OBBoxIntersectionTestClass): boolean { return untranslated('AABTreeClass::Intersect_OBBox_With_Polys') }
  Update_Bounding_Boxes_Recursive(node: AABTreeClass_CullNodeStruct | null): void { return untranslated('AABTreeClass::Update_Bounding_Boxes_Recursive') }
}

export class AABTreeClass_CullNodeStruct {
  Min: Vector3 = blank(() => new Vector3())
  Max: Vector3 = blank(() => new Vector3())
  FrontOrPoly0: number = 0
  BackOrPolyCount: number = 0
  Is_Leaf(): boolean { return untranslated('AABTreeClass::CullNodeStruct::Is_Leaf') }
  Get_Back_Child(): number { return untranslated('AABTreeClass::CullNodeStruct::Get_Back_Child') }
  Get_Front_Child(): number { return untranslated('AABTreeClass::CullNodeStruct::Get_Front_Child') }
  Get_Poly0(): number { return untranslated('AABTreeClass::CullNodeStruct::Get_Poly0') }
  Get_Poly_Count(): number { return untranslated('AABTreeClass::CullNodeStruct::Get_Poly_Count') }
  Set_Front_Child(index: number): void { return untranslated('AABTreeClass::CullNodeStruct::Set_Front_Child') }
  Set_Back_Child(index: number): void { return untranslated('AABTreeClass::CullNodeStruct::Set_Back_Child') }
  Set_Poly0(index: number): void { return untranslated('AABTreeClass::CullNodeStruct::Set_Poly0') }
  Set_Poly_Count(count: number): void { return untranslated('AABTreeClass::CullNodeStruct::Set_Poly_Count') }
}

export class AABTreeClass_OBBoxAPTContextStruct {
  Box: OBBoxClass = blank(() => new OBBoxClass())
  APT: unknown = null
  constructor(box: OBBoxClass, apt: Ref<unknown>) { untranslated('AABTreeClass::OBBoxAPTContextStruct::AABTreeClass::OBBoxAPTContextStruct') }
}

export class AABTreeClass_OBBoxRayAPTContextStruct {
  Box: OBBoxClass = blank(() => new OBBoxClass())
  ViewVector: Vector3 = blank(() => new Vector3())
  APT: unknown = null
  constructor(box: OBBoxClass, viewdir: Vector3, apt: Ref<unknown>) { untranslated('AABTreeClass::OBBoxRayAPTContextStruct::AABTreeClass::OBBoxRayAPTContextStruct') }
}
