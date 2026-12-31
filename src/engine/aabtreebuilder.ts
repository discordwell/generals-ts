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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/aabtreebuilder.h. Take this line away when the file is translated.

import { type Ref, Vector3, blank, untranslated } from './all.ts'

export class AABTreeBuilderClass {
  Root: AABTreeBuilderClass_CullNodeStruct | null = null
  CurPolyIndex: number = 0
  PolyCount: number = 0
  Polys: unknown = null
  VertCount: number = 0
  Verts: Vector3 | null = null
  constructor() {  }
  destroy(): void { return untranslated('AABTreeBuilderClass::~AABTreeBuilderClass') }
  Build_AABTree(polycount: number, polys: unknown, vertcount: number, verts: Vector3 | null): void { return untranslated('AABTreeBuilderClass::Build_AABTree') }
  Build_AABTree_int_Vector3i_int_Vector3(polycount: number, polys: unknown, vertcount: number, verts: Vector3 | null): void { return untranslated('AABTreeBuilderClass::Build_AABTree(int, Vector3i *, int, Vector3 *)') }
  Export(csave: Ref<unknown>): void { return untranslated('AABTreeBuilderClass::Export') }
  Node_Count(): number { return untranslated('AABTreeBuilderClass::Node_Count') }
  Poly_Count(): number { return untranslated('AABTreeBuilderClass::Poly_Count') }
  Reset(): void { return untranslated('AABTreeBuilderClass::Reset') }
  Build_Tree(node: AABTreeBuilderClass_CullNodeStruct | null, polycount: number, polyindices: Ref<number> | null): void { return untranslated('AABTreeBuilderClass::Build_Tree') }
  Select_Splitting_Plane(polycount: number, polyindices: Ref<number> | null): AABTreeBuilderClass_SplitChoiceStruct { return untranslated('AABTreeBuilderClass::Select_Splitting_Plane') }
  Compute_Plane_Score(polycont: number, polyindices: Ref<number> | null, plane: unknown): AABTreeBuilderClass_SplitChoiceStruct { return untranslated('AABTreeBuilderClass::Compute_Plane_Score') }
  Split_Polys(polycount: number, polyindices: Ref<number> | null, sc: AABTreeBuilderClass_SplitChoiceStruct, arrays: AABTreeBuilderClass_SplitArraysStruct | null): void { return untranslated('AABTreeBuilderClass::Split_Polys') }
  Which_Side(plane: unknown, poly_index: number): unknown { return untranslated('AABTreeBuilderClass::Which_Side') }
  Compute_Bounding_Box(node: AABTreeBuilderClass_CullNodeStruct | null): void { return untranslated('AABTreeBuilderClass::Compute_Bounding_Box') }
  Assign_Index(node: AABTreeBuilderClass_CullNodeStruct | null, index: number): number { return untranslated('AABTreeBuilderClass::Assign_Index') }
  Node_Count_Recursive(node: AABTreeBuilderClass_CullNodeStruct | null, curcount: number): number { return untranslated('AABTreeBuilderClass::Node_Count_Recursive') }
  Update_Min(poly_index: number, set_min: Vector3): void { return untranslated('AABTreeBuilderClass::Update_Min') }
  Update_Max(poly_index: number, set_max: Vector3): void { return untranslated('AABTreeBuilderClass::Update_Max') }
  Update_Min_Max(poly_index: number, set_min: Vector3, set_max: Vector3): void { return untranslated('AABTreeBuilderClass::Update_Min_Max') }
  Build_W3D_AABTree_Recursive(node: AABTreeBuilderClass_CullNodeStruct | null, w3dnodes: unknown, poly_indices: number | null, cur_node: Ref<number>, cur_poly: Ref<number>): void { return untranslated('AABTreeBuilderClass::Build_W3D_AABTree_Recursive') }
}

export class AABTreeBuilderClass_CullNodeStruct {
  Index: number = 0
  Min: Vector3 = blank(() => new Vector3())
  Max: Vector3 = blank(() => new Vector3())
  Front: AABTreeBuilderClass_CullNodeStruct | null = null
  Back: AABTreeBuilderClass_CullNodeStruct | null = null
  PolyCount: number = 0
  PolyIndices: number | null = null
  constructor() {  }
  destroy(): void { return untranslated('AABTreeBuilderClass::CullNodeStruct::~CullNodeStruct') }
}

export class AABTreeBuilderClass_SplitChoiceStruct {
  Cost: number = 0
  FrontCount: number = 0
  BackCount: number = 0
  BMin: Vector3 = blank(() => new Vector3())
  BMax: Vector3 = blank(() => new Vector3())
  FMin: Vector3 = blank(() => new Vector3())
  FMax: Vector3 = blank(() => new Vector3())
  Plane: unknown = null
  constructor() {  }
}

export class AABTreeBuilderClass_SplitArraysStruct {
  FrontCount: number = 0
  BackCount: number = 0
  FrontPolys: number | null = null
  BackPolys: number | null = null
  constructor() {  }
}
