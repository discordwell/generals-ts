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

// Translated to TypeScript and changed: segline.h and segline.cpp.

import {
  AABoxClass, LineSegClass, PredictiveLODOptimizerClass, RenderObjClass, RenderObjClass_CLASSID_SEGLINE, type ShaderClass, SphereClass, Vector2, Vector3, WW3D, ref,
  type CameraClass, type RayCollisionTestClass, type RenderInfoClass, type TextureClass,
} from './all.ts'
import { SORT_LEVEL_NONE } from '../formats/w3d_file.ts'
import { MAX_SEGLINE_SUBDIV_LEVELS, SegLineRendererClass, type SegLineRendererClass_TextureMapMode } from './seglinerenderer.ts'

const fround = Math.fround
/** of SURFACE_TYPE in w3d_file.h */
const SURFACE_TYPE_DEFAULT = 13

const point = new Vector3(), min_coords = new Vector3(), max_coords = new Vector3(), min_coords2 = new Vector3(), max_coords2 = new Vector3(), enlarge_offset = new Vector3()
const box_of_sphere = new AABoxClass()
const bounding_sphere = new SphereClass()

/** A render object for rendering thick segmented lines. The points are segment points, and include the start and end point: there must be at least two. */
export class SegmentedLineClass extends RenderObjClass {
  /** If >0, the line will be subdivided with random noise: more levels, more polygons. */
  MaxSubdivisionLevels = 0
  /** Used in LOD calculations */
  NormalizedScreenArea = 0
  /** In object space, three numbers for each point */
  PointLocations = new Float32Array(6)
  NumPoints = 0
  readonly LineRenderer: SegLineRendererClass

  constructor(src: SegmentedLineClass | null = null) {
    super(src)
    this.LineRenderer = new SegLineRendererClass(src && src.LineRenderer)
    if (!src) return
    this.MaxSubdivisionLevels = src.MaxSubdivisionLevels
    this.NormalizedScreenArea = src.NormalizedScreenArea
    this.PointLocations = src.PointLocations.slice()
    this.NumPoints = src.NumPoints
  }
  override destroy(): void {
    this.LineRenderer.destroy()
    super.destroy()
  }
  Clone(): RenderObjClass { return new SegmentedLineClass(this) }
  override Class_ID(): number { return RenderObjClass_CLASSID_SEGLINE }

  Reset_Line(): void { this.LineRenderer.Reset_Line() }

  protected Reserve(num_points: number): void {
    if (num_points * 3 <= this.PointLocations.length) return
    const old = this.PointLocations
    this.PointLocations = new Float32Array(Math.max(num_points * 3, old.length * 2))
    this.PointLocations.set(old)
  }
  private Put(point_idx: number, location: Vector3): void {
    this.PointLocations[point_idx * 3] = location.X
    this.PointLocations[point_idx * 3 + 1] = location.Y
    this.PointLocations[point_idx * 3 + 2] = location.Z
  }
  Set_Points(num_points: number, locs: readonly Vector3[]): void {
    if (num_points < 2) return
    this.Reserve(num_points)
    for (let i = 0; i < num_points; i++) this.Put(i, locs[i]!)
    this.NumPoints = num_points
    this.Invalidate_Cached_Bounding_Volumes()
  }
  Get_Num_Points(): number { return this.NumPoints }
  /** If given position beyond end of point list, do nothing. */
  Set_Point_Location(point_idx: number, location: Vector3): void {
    if (point_idx < this.NumPoints) this.Put(point_idx, location)
    this.Invalidate_Cached_Bounding_Volumes()
  }
  /** If position beyond end of point list, will return 0,0,0. */
  Get_Point_Location(point_idx: number, loc: Vector3): void {
    const { PointLocations: p } = this
    if (point_idx < this.NumPoints) loc.Set(p[point_idx * 3]!, p[point_idx * 3 + 1]!, p[point_idx * 3 + 2]!)
    else loc.Set(0, 0, 0)
  }
  Add_Point(location: Vector3): void {
    this.Reserve(this.NumPoints + 1)
    this.Put(this.NumPoints++, location)
  }
  Delete_Point(point_idx: number): void {
    if (point_idx < this.NumPoints) this.PointLocations.copyWithin(point_idx * 3, point_idx * 3 + 3, this.NumPoints-- * 3)
  }

  // These are the values of the renderer.
  Get_Texture(): TextureClass | null { return this.LineRenderer.Get_Texture() }
  Get_Shader(): ShaderClass { return this.LineRenderer.Get_Shader() }
  Get_Width(): number { return this.LineRenderer.Get_Width() }
  Get_Color(color: Vector3): void { color.set(this.LineRenderer.Get_Color()) }
  Get_Opacity(): number { return this.LineRenderer.Get_Opacity() }
  Get_Noise_Amplitude(): number { return this.LineRenderer.Get_Noise_Amplitude() }
  Get_Merge_Abort_Factor(): number { return this.LineRenderer.Get_Merge_Abort_Factor() }
  Get_Subdivision_Levels(): number { return this.MaxSubdivisionLevels }
  Get_Texture_Mapping_Mode(): SegLineRendererClass_TextureMapMode { return this.LineRenderer.Get_Texture_Mapping_Mode() }
  Get_Texture_Tile_Factor(): number { return this.LineRenderer.Get_Texture_Tile_Factor() }
  Get_UV_Offset_Rate(): Vector2 { return this.LineRenderer.Get_UV_Offset_Rate() }
  Is_Merge_Intersections(): number { return this.LineRenderer.Is_Merge_Intersections() }
  Is_Freeze_Random(): number { return this.LineRenderer.Is_Freeze_Random() }
  Is_Sorting_Disabled(): number { return this.LineRenderer.Is_Sorting_Disabled() }
  Are_End_Caps_Enabled(): number { return this.LineRenderer.Are_End_Caps_Enabled() }

  Set_Texture(texture: TextureClass | null): void { this.LineRenderer.Set_Texture(texture) }
  Set_Shader(shader: ShaderClass): void { this.LineRenderer.Set_Shader(shader) }
  Set_Width(width: number): void {
    // Widths need to be clamped because they are not automatically clamped later (like colors and alphas are).
    this.LineRenderer.Set_Width(Math.max(width, 0))
    this.Invalidate_Cached_Bounding_Volumes()
  }
  Set_Color(color: Vector3): void { this.LineRenderer.Set_Color(color) }
  Set_Opacity(opacity: number): void { this.LineRenderer.Set_Opacity(opacity) }
  Set_Noise_Amplitude(amplitude: number): void {
    this.LineRenderer.Set_Noise_Amplitude(Math.abs(amplitude))
    this.Invalidate_Cached_Bounding_Volumes()
  }
  Set_Merge_Abort_Factor(factor: number): void { this.LineRenderer.Set_Merge_Abort_Factor(factor) }
  Set_Subdivision_Levels(levels: number): void {
    this.MaxSubdivisionLevels = Math.min(levels, MAX_SEGLINE_SUBDIV_LEVELS)
    this.Invalidate_Cached_Bounding_Volumes()
  }
  Set_Texture_Mapping_Mode(mode: SegLineRendererClass_TextureMapMode): void { this.LineRenderer.Set_Texture_Mapping_Mode(mode) }
  Set_Texture_Tile_Factor(factor: number): void { this.LineRenderer.Set_Texture_Tile_Factor(factor) }
  Set_UV_Offset_Rate(rate: Vector2): void { this.LineRenderer.Set_UV_Offset_Rate(rate) }
  Set_Merge_Intersections(onoff: number): void { this.LineRenderer.Set_Merge_Intersections(onoff) }
  Set_Freeze_Random(onoff: number): void { this.LineRenderer.Set_Freeze_Random(onoff) }
  Set_Disable_Sorting(onoff: number): void { this.LineRenderer.Set_Disable_Sorting(onoff) }
  Set_End_Caps(onoff: number): void { this.LineRenderer.Set_End_Caps(onoff) }

  override Get_Num_Polys(): number { return 2 * (this.NumPoints - 1) * (1 << this.LineRenderer.Get_Current_Subdivision_Level()) }

  Render(rinfo: RenderInfoClass): void {
    if (!this.Is_Not_Hidden_At_All()) return
    const sort_level = WW3D.Is_Sorting_Enabled() ? SORT_LEVEL_NONE : this.Get_Shader().Guess_Sort_Level()
    if (WW3D.Are_Static_Sort_Lists_Enabled() && sort_level !== SORT_LEVEL_NONE) WW3D.Add_To_Static_Sort_List(this, sort_level)
    else this.Render_Line(rinfo)
  }
  protected Render_Line(rinfo: RenderInfoClass): void { this.Render_Seg_Line(rinfo) }
  Render_Seg_Line(rinfo: RenderInfoClass): void {
    // Line must have at least two points to be valid
    if (this.NumPoints < 2) return
    this.Get_Obj_Space_Bounding_Sphere(bounding_sphere)
    this.LineRenderer.Render(rinfo, this.Transform, this.NumPoints, this.PointLocations, bounding_sphere)
  }

  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void {
    this.Get_Obj_Space_Bounding_Box(box_of_sphere)
    sphere.Center.set(box_of_sphere.Center)
    sphere.Radius = box_of_sphere.Extent.Length()
  }
  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void {
    const num_points = this.NumPoints
    if (num_points < 2) {
      // Invalid line - return something
      box.Center.Set(0, 0, 0)
      box.Extent.Set(1, 1, 1)
      return
    }

    // We create two bounding boxes; one from the points, and if we have random noise subdivision we create another one from the midpoints and factor the noise
    // amplitude into the second box, and then combine the two.
    this.Get_Point_Location(0, point)
    max_coords.set(point)
    min_coords.set(point)
    for (let i = 1; i < num_points; i++) {
      this.Get_Point_Location(i, point)
      max_coords.Update_Max(point)
      min_coords.Update_Min(point)
    }

    // Enlarge bounding box by half the width
    let enlarge_factor = fround(this.LineRenderer.Get_Width() * 0.5)
    enlarge_offset.Set(enlarge_factor, enlarge_factor, enlarge_factor)
    max_coords.plusEquals(enlarge_offset)
    min_coords.minusEquals(enlarge_offset)

    if (this.MaxSubdivisionLevels > 0) {
      const { PointLocations: p } = this
      for (let i = 0, o = 0; i < num_points - 1; i++, o += 3) {
        point.Set(fround(fround(p[o]! + p[o + 3]!) * 0.5), fround(fround(p[o + 1]! + p[o + 4]!) * 0.5), fround(fround(p[o + 2]! + p[o + 5]!) * 0.5))
        if (i === 0) {
          max_coords2.set(point)
          min_coords2.set(point)
        } else {
          max_coords2.Update_Max(point)
          min_coords2.Update_Min(point)
        }
      }

      // We ignore the actual number of subdivision levels: we multiply the random noise amplitude by 2, which is the limit as the number of subdivision levels goes to infinity.
      enlarge_factor = fround(enlarge_factor + fround(2 * this.LineRenderer.Get_Noise_Amplitude()))
      enlarge_offset.Set(enlarge_factor, enlarge_factor, enlarge_factor)
      max_coords.Update_Max(max_coords2.plusEquals(enlarge_offset))
      min_coords.Update_Min(min_coords2.minusEquals(enlarge_offset))
    }

    box.Init_Min_Max(min_coords, max_coords)
  }

  override Prepare_LOD(camera: CameraClass): void {
    // Find the maximum screen dimension of the object in pixels
    this.NormalizedScreenArea = this.Get_Screen_Size(camera)

    // Ensure subdivision level is legal
    this.LineRenderer.Set_Current_Subdivision_Level(Math.min(this.LineRenderer.Get_Current_Subdivision_Level(), this.MaxSubdivisionLevels))

    // Prepare LOD processing if the line has subdivision enabled:
    if (this.MaxSubdivisionLevels > 0) PredictiveLODOptimizerClass.Add_Object(this)
    else PredictiveLODOptimizerClass.Add_Cost(this.Get_Cost()) // Not added to optimizer, need to add cost
  }
  override Increment_LOD(): void {
    this.LineRenderer.Set_Current_Subdivision_Level(Math.min(this.LineRenderer.Get_Current_Subdivision_Level() + 1, this.MaxSubdivisionLevels))
  }
  override Decrement_LOD(): void {
    const lvl = this.LineRenderer.Get_Current_Subdivision_Level()
    if (lvl > 0) this.LineRenderer.Set_Current_Subdivision_Level(lvl - 1)
  }
  override Get_Cost(): number { return this.Get_Num_Polys() }
  override Get_Value(): number {
    // If we are at the minimum LOD, we must return AT_MIN_LOD.
    if (this.LineRenderer.Get_Current_Subdivision_Level() === 0) return RenderObjClass.AT_MIN_LOD
    return fround(this.Benefit(this.Get_Num_Polys()) / this.Get_Cost())
  }
  override Get_Post_Increment_Value(): number {
    // If we are at the maximum LOD, we must return AT_MAX_LOD.
    if (this.LineRenderer.Get_Current_Subdivision_Level() === this.MaxSubdivisionLevels) return RenderObjClass.AT_MAX_LOD
    // Assumption: each subdivision level doubles polycount, and Cost() == polycount
    const polycount = 2 * this.Get_Num_Polys()
    return fround(this.Benefit(polycount) / polycount)
  }
  private Benefit(polycount: number): number {
    const benefit_factor = fround(1 - fround(0.5 / fround(polycount * polycount)))
    return fround(benefit_factor * this.NormalizedScreenArea)
  }
  override Set_LOD_Level(lod: number): void { this.LineRenderer.Set_Current_Subdivision_Level(Math.min(Math.max(0, lod), this.MaxSubdivisionLevels)) }
  override Get_LOD_Level(): number { return this.LineRenderer.Get_Current_Subdivision_Level() }
  override Get_LOD_Count(): number { return this.MaxSubdivisionLevels }

  override Cast_Ray(raytest: RayCollisionTestClass): boolean {
    if ((this.Get_Collision_Type() & raytest.CollisionType) === 0) return false
    const fraction = ref(1)
    // Check each line segment against the ray
    for (let index = 1; index < this.NumPoints; index++) {
      const curr_start = new Vector3()
      const curr_end = new Vector3()
      this.Get_Point_Location(index - 1, curr_start)
      this.Get_Point_Location(index, curr_end)
      this.Transform.mulVector3(curr_start)
      this.Transform.mulVector3(curr_end)
      const p0 = new Vector3()
      const p1 = new Vector3()
      if (!raytest.Ray.Find_Intersection(new LineSegClass(curr_start, curr_end), p0, fraction, p1, null)) continue
      // Determine if the ray was close enough to this line to be considered intersecting
      if (Vector3.Distance(p0, p1) <= this.LineRenderer.Get_Width() && fraction.value >= 0 && fraction.value < raytest.Result.Fraction) {
        raytest.Result.Fraction = fraction.value
        raytest.Result.SurfaceType = SURFACE_TYPE_DEFAULT
        raytest.CollidedRenderObj = this
        return true
      }
    }
    return false
  }
}
