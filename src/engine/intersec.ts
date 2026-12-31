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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/intersec.h. Take this line away when the file is translated.

import { LayerClass, Matrix3D, Object, type Ref, RenderObjClass, SphereClass, Vector2, Vector3, Vector4, blank, untranslated } from './all.ts'

export class IntersectionResultClass {
  IntersectedRenderObject: RenderObjClass | null = null
  IntersectedPolygon: number = 0
  ModelMatrix: Matrix3D = blank(() => new Matrix3D())
  ModelLocation: Vector3 = blank(() => new Vector3())
  Intersection: Vector3 = blank(() => new Vector3())
  Range: number = 0
  Alpha: number = 0
  Beta: number = 0
  Intersects: boolean = false
  CollisionType: number = 0
  IntersectionType: unknown = null
}

export class IntersectionClass {
  RayLocation: Vector3 | null = null
  RayDirection: Vector3 | null = null
  IntersectionNormal: Vector3 | null = null
  ScreenX: number = 0
  ScreenY: number = 0
  InterpolateNormal: boolean = false
  ConvexTest: boolean = false
  MaxDistance: number = 0
  Result: IntersectionResultClass = blank(() => new IntersectionResultClass())
  static _RayLocation: Vector3 = blank(() => new Vector3())
  static _RayDirection: Vector3 = blank(() => new Vector3())
  static _IntersectionNormal: Vector3 = blank(() => new Vector3())
  /** The C++ has others: (Vector3 *, Vector3 *, Vector3 *, bool, float, bool) and (IntersectionClass *) */
  constructor() {  }
  Set(location: Vector3 | null, direction: Vector3 | null, intersection_normal: Vector3 | null, interpolate_normal: boolean, max_distance: number, convex_test?: boolean): void { return untranslated('IntersectionClass::Set') }
  destroy(): void { return untranslated('IntersectionClass::~IntersectionClass') }
  Copy_Results(Destination: IntersectionResultClass | null, Source: IntersectionResultClass | null): void { return untranslated('IntersectionClass::Copy_Results') }
  Copy_Results_IntersectionResultClass(Source: IntersectionResultClass | null): void { return untranslated('IntersectionClass::Copy_Results(IntersectionResultClass *)') }
  Copy_Partial_Results(Destination: IntersectionResultClass | null, Source: IntersectionResultClass | null): void { return untranslated('IntersectionClass::Copy_Partial_Results') }
  set(source: IntersectionClass | null): IntersectionClass | null { return untranslated('IntersectionClass::operator=') }
  Intersect_Sphere_Quick(Sphere: SphereClass, FinalResult: IntersectionResultClass | null): boolean { return untranslated('IntersectionClass::Intersect_Sphere_Quick') }
  Intersect_Sphere(Sphere: SphereClass, FinalResult: IntersectionResultClass | null): boolean { return untranslated('IntersectionClass::Intersect_Sphere') }
  Get_Screen_Ray(ScreenX: number, ScreenY: number, Layer: LayerClass): void { return untranslated('IntersectionClass::Get_Screen_Ray') }
  Calculate_Intersection(Result: IntersectionResultClass | null): void { return untranslated('IntersectionClass::Calculate_Intersection') }
  Interpolate_Intersection_Normal(FinalResult: IntersectionResultClass | null): void { return untranslated('IntersectionClass::Interpolate_Intersection_Normal') }
  Intersect_Plane(Result: IntersectionResultClass | null, Plane_Normal: Vector3, Plane_Point: Vector3): boolean { return untranslated('IntersectionClass::Intersect_Plane') }
  Intersect_Plane_Quick(Result: IntersectionResultClass | null, Plane_Normal: Vector3, Plane_Point: Vector3): boolean { return untranslated('IntersectionClass::Intersect_Plane_Quick') }
  Intersect_Polygon(Result: IntersectionResultClass | null, PolygonNormal: Vector3, v1: Vector3, v2: Vector3, v3: Vector3): boolean { return untranslated('IntersectionClass::Intersect_Polygon') }
  Intersect_Polygon_IntersectionResultClass_Vector3_Vector3_Vector3(Result: IntersectionResultClass | null, v1: Vector3, v2: Vector3, v3: Vector3): boolean { return untranslated('IntersectionClass::Intersect_Polygon(IntersectionResultClass *, Vector3 &, Vector3 &, Vector3 &)') }
  Intersect_Polygon_Z(Result: IntersectionResultClass | null, PolygonNormal: Vector3, v1: Vector3, v2: Vector3, v3: Vector3): boolean { return untranslated('IntersectionClass::Intersect_Polygon_Z') }
  static _Intersect_Triangles_Z(ClipPoints: Vector3 | null, TrianglePoints: Vector3 | null, UV: Vector2 | null, ClippedPoints: Vector3 | null, ClippedUV: Vector2 | null): number { return untranslated('IntersectionClass::_Intersect_Triangles_Z') }
  static _Get_Z_Elevation(Point: Vector3, PlanePoint: Vector3, PlaneNormal: Vector3): number { return untranslated('IntersectionClass::_Get_Z_Elevation') }
  Intersect_Screen_Object(Final_Result: IntersectionResultClass | null, Area: Vector4, obj?: RenderObjClass | null): boolean { return untranslated('IntersectionClass::Intersect_Screen_Object') }
  Append_Object_Array(MaxCount: number, CurrentCount: Ref<number>, ObjectArray: RenderObjClass | null, Object: RenderObjClass | null): void { return untranslated('IntersectionClass::Append_Object_Array') }
  Append_Hierarchy_Objects(MaxCount: number, CurrentCount: Ref<number>, ObjectArray: RenderObjClass | null, Heirarchy: RenderObjClass | null, Test_Bounding_Spheres: boolean, Convex: boolean): void { return untranslated('IntersectionClass::Append_Hierarchy_Objects') }
  Intersect_Object_Array(ObjectCount: number, ObjectArray: RenderObjClass | null, FinalResult: IntersectionResultClass | null, Test_Bounding_Sphere: boolean, Convex: boolean): boolean { return untranslated('IntersectionClass::Intersect_Object_Array') }
  Intersect_Object_Array_int_RenderObjClass_IntersectionResultClass_IntersectionResultClass_bool_bool(ObjectCount: number, ObjectArray: RenderObjClass | null, FinalResult: IntersectionResultClass | null, TemporaryResults: IntersectionResultClass | null, Test_Bounding_Sphere: boolean, Convex: boolean): boolean { return untranslated('IntersectionClass::Intersect_Object_Array(int, RenderObjClass **, IntersectionResultClass *, IntersectionResultClass *, bool, bool)') }
  Intersect_RenderObject(RObj: RenderObjClass | null, FinalResult?: IntersectionResultClass | null): boolean { return untranslated('IntersectionClass::Intersect_RenderObject') }
  Intersect_Screen_Point_RenderObject(screen_x: number, screen_y: number, Layer: LayerClass, RObj: RenderObjClass | null, FinalResult: IntersectionResultClass | null): boolean { return untranslated('IntersectionClass::Intersect_Screen_Point_RenderObject') }
  Intersect_Screen_Point_Layer_Range(ScreenX: number, ScreenY: number, TopLayer: LayerClass, BackLayer: LayerClass): boolean { return untranslated('IntersectionClass::Intersect_Screen_Point_Layer_Range') }
  Intersect_Screen_Point_Layer(ScreenX: number, ScreenY: number, Layer: LayerClass): boolean { return untranslated('IntersectionClass::Intersect_Screen_Point_Layer') }
  Intersect_Layer(Layer: LayerClass, Test_All?: boolean): boolean { return untranslated('IntersectionClass::Intersect_Layer') }
  Intersect_Box(Box_Min: Vector3, Box_Max: Vector3, FinalResult: IntersectionResultClass | null): boolean { return untranslated('IntersectionClass::Intersect_Box') }
  Intersect_Hierarchy(Hierarchy: RenderObjClass | null, FinalResult: IntersectionResultClass | null, Test_Bounding_Sphere?: boolean, Convex?: boolean): boolean { return untranslated('IntersectionClass::Intersect_Hierarchy') }
  Intersect_Hierarchy_Sphere(Hierarchy: RenderObjClass | null, FinalResult: IntersectionResultClass | null): boolean { return untranslated('IntersectionClass::Intersect_Hierarchy_Sphere') }
  Intersect_Hierarchy_Sphere_Quick(Hierarchy: RenderObjClass | null, FinalResult: IntersectionResultClass | null): boolean { return untranslated('IntersectionClass::Intersect_Hierarchy_Sphere_Quick') }
  Intersect_Sub_Object(screenx: number, screeny: number, layer: LayerClass, robj: RenderObjClass | null, result: IntersectionResultClass | null): RenderObjClass | null { return untranslated('IntersectionClass::Intersect_Sub_Object') }
  static _Find_Polygon_Dominant_Plane(Normal: Vector3, Axis_1: Ref<number>, Axis_2: Ref<number>): void { return untranslated('IntersectionClass::_Find_Polygon_Dominant_Plane') }
  static _Largest_Normal_Index(v: Vector3): number { return untranslated('IntersectionClass::_Largest_Normal_Index') }
  static _Point_In_Polygon(FinalResult: IntersectionResultClass | null, Normal: Vector3, loc1: Vector3, loc2: Vector3, loc3: Vector3): boolean { return untranslated('IntersectionClass::_Point_In_Polygon') }
  static _Point_In_Polygon_IntersectionResultClass_Vector3_Vector3_Vector3_int_int(FinalResult: IntersectionResultClass | null, loc1: Vector3, loc2: Vector3, loc3: Vector3, axis_1: number, axis_2: number): boolean { return untranslated('IntersectionClass::_Point_In_Polygon(IntersectionResultClass *, Vector3 &, Vector3 &, Vector3 &, int, int)') }
  static _Point_In_Polygon_Vector3_Vector3_Vector3_Vector3_int_int_float_float(Point: Vector3, loc1: Vector3, loc2: Vector3, loc3: Vector3, axis_1: number, axis_2: number, Alpha: Ref<number>, Beta: Ref<number>): boolean { return untranslated('IntersectionClass::_Point_In_Polygon(Vector3 &, Vector3 &, Vector3 &, Vector3 &, int, int, float &, float &)') }
  static _Point_In_Polygon_Z(Point: Vector3, Corners: Vector3 | null): boolean { return untranslated('IntersectionClass::_Point_In_Polygon_Z') }
  static _Point_In_Polygon_Z_Vector3_Vector3_Vector3_Vector3(Point: Vector3, Corner1: Vector3, Corner2: Vector3, Corner3: Vector3): boolean { return untranslated('IntersectionClass::_Point_In_Polygon_Z(Vector3 &, Vector3 &, Vector3 &, Vector3 &)') }
  static In_Front_Of_Line(p: Vector3, e0: Vector3, de: Vector3): boolean { return untranslated('IntersectionClass::In_Front_Of_Line') }
  static Intersect_Lines(p0: Vector3, p1: Vector3, e0: Vector3, de: Vector3): number { return untranslated('IntersectionClass::Intersect_Lines') }
  static Clip_Triangle_To_LineXY(incount: number, InPoints: Vector3 | null, InUVs: Vector2 | null, OutPoints: Vector3 | null, OutUVs: Vector2 | null, edge_point0: Vector3, edge_point1: Vector3): number { return untranslated('IntersectionClass::Clip_Triangle_To_LineXY') }
  Plane_Z_Distance(PlaneNormal: Vector3, PlanePoint: Vector3): number { return untranslated('IntersectionClass::Plane_Z_Distance') }
  Transform_Model_To_World_Coords(FinalResult: IntersectionResultClass | null): void { return untranslated('IntersectionClass::Transform_Model_To_World_Coords') }
}
