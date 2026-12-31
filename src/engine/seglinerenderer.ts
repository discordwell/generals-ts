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

// Translated to TypeScript and changed: seglinerenderer.h and seglinerenderer.cpp.
//
// streakRender.cpp has the same algorithm a second time, with a width for each segment and other colours. Here it stands once: SegLine is the work space and the steps,
// streakrender.ts uses it too. The arrays that the C++ has on the stack are made once.

import {
  BUFFER_TYPE_DYNAMIC_DX8, BUFFER_TYPE_DYNAMIC_SORTING, D3DTS_VIEW, D3DTS_WORLD, DX8Wrapper, DynamicIBAccessClass, DynamicIBAccessClass_WriteLockClass, DynamicVBAccessClass,
  DynamicVBAccessClass_WriteLockClass, Matrix3D, Matrix4x4, ShaderClass, ShaderClass_AlphaTestType, ShaderClass_CullModeType, ShaderClass_DstBlendFuncType,
  ShaderClass_PriGradientType, ShaderClass_TexturingType, SortingRendererClass, Vector2, Vector3, Vector4, VertexFormatXYZNDUV2, VertexMaterialClass, VertexMaterialClass_PresetType, WW3D, dynamic_fvf_type,
  type RenderInfoClass, type SphereClass, type TextureClass,
} from './all.ts'
import { Random3Class } from './random.ts'
import { Vector3SolidBoxRandomizer } from './v3_rnd.ts'

const fround = Math.fround

/** The upper limit on how many times a line may be subdivided. */
export const MAX_SEGLINE_SUBDIV_LEVELS = 7
const SEGLINE_CHUNK_SIZE = 128
const MAX_SEGLINE_POINT_BUFFER_SIZE = 1 + SEGLINE_CHUNK_SIZE
/** Each line segment is two polys. */
const MAX_SEGLINE_POLY_BUFFER_SIZE = SEGLINE_CHUNK_SIZE * 2

export const SegLineRendererClass_TextureMapMode = {
  /** Entire line uses one row of texture (constant V) */
  UNIFORM_WIDTH_TEXTURE_MAP: 0,
  /** Entire line uses one row of texture stretched length-wise */
  UNIFORM_LENGTH_TEXTURE_MAP: 1,
  /** Tiled continuously over line */
  TILED_TEXTURE_MAP: 2,
} as const
export type SegLineRendererClass_TextureMapMode = (typeof SegLineRendererClass_TextureMapMode)[keyof typeof SegLineRendererClass_TextureMapMode]
const { UNIFORM_WIDTH_TEXTURE_MAP, UNIFORM_LENGTH_TEXTURE_MAP } = SegLineRendererClass_TextureMapMode

const TEXTURE_MAP_MODE_OFFSET = 24
/** Merge intersections */
const MERGE_INTERSECTIONS = 1
/** Freeze random (note: offsets are in camera space) */
const FREEZE_RANDOM = 2
/** Disable sorting (even if shader has alpha-blending) */
const DISABLE_SORTING = 4
/** Draw end caps on the line */
const END_CAPS = 8
const TEXTURE_MAP_MODE_MASK = 0xff000000
const DEFAULT_BITS = MERGE_INTERSECTIONS | (UNIFORM_WIDTH_TEXTURE_MAP << TEXTURE_MAP_MODE_OFFSET)

const TOP_EDGE = 0
const BOTTOM_EDGE = 1
/** This has been tweaked to produce empirically good results. */
const parallel_factor = fround(0.9)

/**
 * An edge plane is a normal only: all of them go through the origin, which is the eye.
 * Before the first point and after the last one stand dummy segments, whose top and bottom edge are the same: the plane through the end that stands across the line.
 */
class LineSegment {
  readonly StartPlane = new Vector3()
  readonly EdgePlane = [new Vector3(), new Vector3()] as const
}

/** Two edges (top or bottom) that meet. */
class LineSegmentIntersection {
  /** How many points does this intersection represent */
  PointCount = 0
  /** ID of segment after this intersection */
  NextSegmentID = 0
  /** Calculated intersection direction line */
  readonly Direction = new Vector3()
  /** Averaged 3D point on the line which this represents */
  readonly Point = new Vector3()
  /** Averaged texture V coordinate of points */
  TexV = 0
  readonly RGBA = new Vector4()
  /** Does the line fold over at this intersection? */
  Fold = false
  /** Edges at this intersection are parallel (or almost-) */
  Parallel = false
}

const make = <T>(length: number, one: () => T): T[] => Array.from({ length }, one)
const segment = make(MAX_SEGLINE_POINT_BUFFER_SIZE + 1, () => new LineSegment())
/** Those of the top edge and those of the bottom edge. Number 0 stands before the first point, and only its NextSegmentID counts. */
const intersection = make(2, () => make(MAX_SEGLINE_POINT_BUFFER_SIZE + 1, () => new LineSegmentIntersection()))
/** Without the one before the first point */
const num_intersections = [0, 0]

const segdir = new Vector3(), nearest = new Vector3(), offset = new Vector3(), top = new Vector3(), bottom = new Vector3(), top_normal = new Vector3(), bottom_normal = new Vector3()
const prev_plane = new Vector3(), curr_plane = new Vector3(), plane = new Vector3(), new_point = new Vector3(), new_direction = new Vector3(), across = new Vector3()

/** out = a + b * k */
function Add_Scaled(a: Vector3, b: Vector3, k: number, out: Vector3): void {
  out.X = fround(a.X + fround(b.X * k))
  out.Y = fround(a.Y + fround(b.Y * k))
  out.Z = fround(a.Z + fround(b.Z * k))
}
/** The point of a plane through the origin that is nearest to a point */
const Project_To_Plane = (point: Vector3, normal: Vector3, out: Vector3): void => Add_Scaled(point, normal, -Vector3.Dot_Product(normal, point), out)
function Set_Negated(out: Vector3, v: Vector3): void { out.Set(-v.X, -v.Y, -v.Z) }

/** The average of two planes that are almost parallel, numerically stable */
function Average_Plane(a: Vector3, b: Vector3, vdp: number): void {
  if (vdp > 0) Vector3.Add(a, b, plane)
  else Vector3.Subtract(a, b, plane)
  plane.Normalize()
}

/** The first or the last point as an "intersection", and the plane of the dummy segment beyond it */
function Set_End(points: readonly Vector3[], tex_v: Float32Array, diffuse: readonly Vector4[] | null, iidx: number, next: number, near: LineSegment, dummy: LineSegment, from: number): void {
  const point = points[iidx - 1]!
  for (let edge = TOP_EDGE; edge <= BOTTOM_EDGE; edge++) {
    const isec = intersection[edge]![iidx]!
    Set_Intersection(isec, next, point, tex_v[iidx - 1]!, diffuse && diffuse[iidx - 1]!)
    isec.Fold = true
    isec.Parallel = false
    // Find closest point to top/bottom segment edge plane, and convert to direction vector
    Project_To_Plane(point, near.EdgePlane[edge as 0 | 1], isec.Direction)
    isec.Direction.Normalize()
  }
  Vector3.Subtract(points[from + 1]!, points[from]!, segdir)
  segdir.Normalize()
  Vector3.Cross_Product(intersection[TOP_EDGE]![iidx]!.Direction, intersection[BOTTOM_EDGE]![iidx]!.Direction, across)
  across.Normalize()
  if (Vector3.Dot_Product(segdir, across) > 0) dummy.StartPlane.set(across)
  else Set_Negated(dummy.StartPlane, across)
  dummy.EdgePlane[TOP_EDGE].set(dummy.StartPlane)
  dummy.EdgePlane[BOTTOM_EDGE].set(dummy.StartPlane)
}

function Set_Intersection(isec: LineSegmentIntersection, next: number, point: Vector3, tex_v: number, diffuse: Vector4 | null): void {
  isec.PointCount = 1
  isec.NextSegmentID = next
  isec.Point.set(point)
  isec.TexV = tex_v
  if (diffuse) isec.RGBA.set(diffuse)
  else isec.RGBA.Set(0, 0, 0, 0)
}

export const SegLine = {
  /** The points of one chunk in camera space, their V coordinates and colours: before and after the subdivision */
  xformed_pts: make(MAX_SEGLINE_POINT_BUFFER_SIZE, () => new Vector3()),
  base_tex_v: new Float32Array(MAX_SEGLINE_POINT_BUFFER_SIZE),
  xformed_subdiv_pts: make(MAX_SEGLINE_POINT_BUFFER_SIZE, () => new Vector3()),
  subdiv_tex_v: new Float32Array(MAX_SEGLINE_POINT_BUFFER_SIZE),
  subdiv_rgbas: make(MAX_SEGLINE_POINT_BUFFER_SIZE, () => new Vector4()),

  /** Six numbers for each vertex: x y z diffuse u v, the diffuse as a 32 bit colour in `colors` */
  vertices: new Float32Array(2 * MAX_SEGLINE_POINT_BUFFER_SIZE * 6),
  colors: new Uint32Array(0),
  vnum: 0,
  indices: new Uint16Array(MAX_SEGLINE_POLY_BUFFER_SIZE * 3),
  tidx: 0,
  shader: new ShaderClass(),

  /**
   * For each line segment find the two silhouette planes from eyepoint to the line segment cylinder. To simplify we do not find the tangent planes but intersect the
   * cylinder with a plane passing through its axis and perpendicular to the eye vector, find the edges of the resulting rectangle, and create planes through these edges
   * and the eyepoint. 'Top' and 'bottom' have nothing to do with the screen and remain consistent throughout the segmented line.
   * With widths each segment has a radius of its own. The radius of the last one is the result.
   */
  Find_Edge_Planes(points: readonly Vector3[], point_cnt: number, radius: number, widths: Float32Array | null): number {
    let switch_edges = false
    // #segments = #points - 1 (+ 2 dummy segments)
    for (let sidx = 1; sidx < point_cnt; sidx++) {
      if (widths) radius = widths[sidx]!
      const curr_point = points[sidx - 1]!
      const next_point = points[sidx]!
      // We move the point a little if they are the same
      const e = fround(0.0001)
      if (Math.abs(fround(curr_point.X - next_point.X)) < e && Math.abs(fround(curr_point.Y - next_point.Y)) < e && Math.abs(fround(curr_point.Z - next_point.Z)) < e) {
        next_point.X = fround(next_point.X + fround(0.001))
      }
      Vector3.Subtract(next_point, curr_point, segdir)
      segdir.Normalize()

      // Find nearest point on infinite line to eye (origin)
      Add_Scaled(curr_point, segdir, -Vector3.Dot_Product(segdir, curr_point), nearest)
      // Find top and bottom points on cylinder
      Vector3.Cross_Product(segdir, nearest, offset)
      offset.Normalize()
      Add_Scaled(curr_point, offset, radius, top)
      Add_Scaled(curr_point, offset, -radius, bottom)

      // Find planes through top/bottom points and eyepoint. In addition to the two points, we know that the planes are parallel to the line segment.
      Vector3.Normalized_Cross_Product(top, segdir, top_normal)
      Vector3.Normalized_Cross_Product(segdir, bottom, bottom_normal)

      // If the visual angle between the previous and current line segments (we use the angle between the planes defined by each line segment and the eyepoint) is less
      // than 90 degrees, switch the top and bottom edges for the current and subsequent segments and mark the intersection as having a fold
      if (sidx > 1) {
        Vector3.Normalized_Cross_Product(points[sidx - 2]!, curr_point, prev_plane)
        Vector3.Normalized_Cross_Product(curr_point, next_point, curr_plane)
        const fold = Vector3.Dot_Product(prev_plane, curr_plane) < 0
        if (fold) switch_edges = !switch_edges
        intersection[TOP_EDGE]![sidx]!.Fold = fold
        intersection[BOTTOM_EDGE]![sidx]!.Fold = fold
      }

      const { EdgePlane } = segment[sidx]!
      if (switch_edges) {
        // We switch signs so the normals will always point inwards
        Set_Negated(EdgePlane[TOP_EDGE], bottom_normal)
        Set_Negated(EdgePlane[BOTTOM_EDGE], top_normal)
      } else {
        EdgePlane[TOP_EDGE].set(top_normal)
        EdgePlane[BOTTOM_EDGE].set(bottom_normal)
      }
      segment[sidx]!.StartPlane.set(segdir)
    }
    return radius
  },

  /**
   * There are 2 intersections for each point: top and bottom. Since each segment edge is a plane through the eyepoint, two of them meet in a line through the eyepoint,
   * which is a normalized direction vector. Both intersections define the start plane of the segment which begins there.
   */
  Find_Intersections(points: readonly Vector3[], point_cnt: number, tex_v: Float32Array, diffuse: readonly Vector4[] | null): void {
    const numsegs = point_cnt - 1 // Doesn't include the two dummy segments
    num_intersections[TOP_EDGE] = point_cnt
    num_intersections[BOTTOM_EDGE] = point_cnt
    for (let edge = TOP_EDGE; edge <= BOTTOM_EDGE; edge++) {
      const isec = intersection[edge]![0]!
      isec.PointCount = 0
      isec.NextSegmentID = 0
      isec.Fold = true
    }

    Set_End(points, tex_v, diffuse, 1, 1, segment[1]!, segment[0]!, 0)
    // Initialize StartPlane for the first "real" segment
    segment[1]!.StartPlane.set(segment[0]!.StartPlane)
    Set_End(points, tex_v, diffuse, point_cnt, numsegs + 1, segment[numsegs]!, segment[numsegs + 1]!, point_cnt - 2)

    for (let iidx = 2; iidx < point_cnt; iidx++) {
      const midpoint = points[iidx - 1]!
      const prev_seg = segment[iidx - 1]!
      const next_seg = segment[iidx]!
      for (let edge: 0 | 1 = TOP_EDGE; ; edge = BOTTOM_EDGE) {
        const isec = intersection[edge]![iidx]!
        Set_Intersection(isec, iidx, midpoint, tex_v[iidx - 1]!, diffuse && diffuse[iidx - 1]!)

        // If the planes of both adjoining segments are not very close to being parallel, intersect them to get the line. If they are almost parallel, find the point on
        // the average plane closest to the midpoint, and convert that point to a line direction vector.
        const a = prev_seg.EdgePlane[edge]
        const b = next_seg.EdgePlane[edge]
        const vdp = Vector3.Dot_Product(a, b)
        isec.Parallel = !(Math.abs(vdp) < parallel_factor)
        if (!isec.Parallel) {
          Vector3.Normalized_Cross_Product(a, b, isec.Direction)
          // ensure it is pointing towards the midpoint
          if (Vector3.Dot_Product(isec.Direction, midpoint) < 0) Set_Negated(isec.Direction, isec.Direction)
        } else {
          Average_Plane(a, b, vdp)
          Project_To_Plane(midpoint, plane, isec.Direction)
          isec.Direction.Normalize()
        }
        if (edge === BOTTOM_EDGE) break
      }

      Vector3.Normalized_Cross_Product(intersection[TOP_EDGE]![iidx]!.Direction, intersection[BOTTOM_EDGE]![iidx]!.Direction, across)
      if (Vector3.Dot_Product(next_seg.StartPlane, across) > 0) next_seg.StartPlane.set(across)
      else Set_Negated(next_seg.StartPlane, across)
    }
  },

  /** Merges the intersections of each edge that lie across each other, in place, in as many passes as it takes: one merge may cause the need for another. */
  Merge_Intersections(radius: number, MergeAbortFactor: number): void {
    const abort_dist = fround(radius * MergeAbortFactor)
    const abort_dist2 = fround(abort_dist * abort_dist)
    let merged = true
    while (merged) {
      merged = false
      for (let edge: 0 | 1 = TOP_EDGE; ; edge = BOTTOM_EDGE) {
        const isecs = intersection[edge]!
        // iidx_r is used for anything at or after the current position, iidx_w for anything before it, which has potentially already been merged.
        const num_isects = num_intersections[edge]! // Capture here because will change inside loop
        let iidx_r = 1
        let iidx_w = 1
        for (; iidx_r < num_isects; iidx_r++, iidx_w++) {
          const curr_int = isecs[iidx_r]!
          const curr_seg = segment[curr_int.NextSegmentID]!
          const prev_seg = segment[isecs[iidx_w - 1]!.NextSegmentID]!
          let next_int = isecs[iidx_r + 1]!
          let next_seg = segment[next_int.NextSegmentID]!

          // Merge this intersection with the next one if the segment on the far side of the next one overlaps this intersection, or the previous segment overlaps the
          // next intersection. We do not merge across a fold.
          while (
            (!next_int.Fold && Vector3.Dot_Product(curr_int.Direction, next_seg.StartPlane) > 0 && Vector3.Dot_Product(curr_int.Direction, next_seg.EdgePlane[edge]) > 0) ||
            (!curr_int.Fold && Vector3.Dot_Product(next_int.Direction, curr_seg.StartPlane) < 0 && Vector3.Dot_Product(next_int.Direction, prev_seg.EdgePlane[edge]) > 0)
          ) {
            // First calculate location of merged intersection - this is so we can abort the merge if it yields funky results. The mean point is meant to give all points
            // the same weight, but the C++ takes the count of the current intersection for both.
            const new_count = curr_int.PointCount + next_int.PointCount
            const factor = fround(fround(1 / new_count) * curr_int.PointCount)
            new_point.Set(
              fround(fround(curr_int.Point.X * factor) + fround(next_int.Point.X * factor)), fround(fround(curr_int.Point.Y * factor) + fround(next_int.Point.Y * factor)),
              fround(fround(curr_int.Point.Z * factor) + fround(next_int.Point.Z * factor)))

            // Calculate new intersection direction by intersecting prev_seg with next_seg
            const a = prev_seg.EdgePlane[edge]
            const b = next_seg.EdgePlane[edge]
            const vdp = Vector3.Dot_Product(a, b)
            const new_parallel = !(Math.abs(vdp) < parallel_factor)
            if (!new_parallel) {
              Vector3.Normalized_Cross_Product(a, b, new_direction)
              if (Vector3.Dot_Product(new_direction, new_point) < 0) Set_Negated(new_direction, new_direction)
            } else {
              // If the current intersection is not parallel, take the average plane and intersect it with the skipped plane. If it is, find the direction vector on the
              // average plane that is closest to the current one. (The C++ reads new_direction there before it has a value.)
              Average_Plane(a, b, vdp)
              if (curr_int.Parallel) {
                Project_To_Plane(curr_int.Direction, plane, new_direction)
                new_direction.Normalize()
              } else {
                Vector3.Normalized_Cross_Product(curr_seg.EdgePlane[edge], plane, new_direction)
              }
            }

            // Abort if the distance of the direction from one of the two points is larger than the radius times the merge_abort factor.
            if (MergeAbortFactor > 0) {
              Project_To_Plane(curr_int.Point, new_direction, across)
              if (across.Length2() > abort_dist2) break
              Project_To_Plane(next_int.Point, new_direction, across)
              if (across.Length2() > abort_dist2) break
            }

            // Merge edge intersections (curr_int and next_int) into curr_int
            merged = true
            curr_int.Direction.set(new_direction)
            curr_int.Parallel = new_parallel
            curr_int.Point.set(new_point)
            curr_int.TexV = fround(fround(curr_int.TexV * factor) + fround(next_int.TexV * factor))
            curr_int.RGBA.plusEquals(next_int.RGBA).timesEquals(factor)
            curr_int.PointCount = new_count
            curr_int.NextSegmentID = next_int.NextSegmentID
            curr_int.Fold = curr_int.Fold || next_int.Fold
            num_intersections[edge]!--

            // Advance iidx_r to shift subsequent entries backwards in result.
            iidx_r++
            if (iidx_r === num_isects) break
            next_int = isecs[iidx_r + 1]!
            next_seg = segment[next_int.NextSegmentID]!
          }
          Copy_Intersection(isecs[iidx_w]!, curr_int)
        }
        // If iidx_r is exactly equal to num_isects (rather than being larger by one) at this point, the last intersection was not merged with the previous one.
        if (iidx_r === num_isects) Copy_Intersection(isecs[iidx_w]!, isecs[iidx_r]!)
        if (edge === BOTTOM_EDGE) break
      }
    }
  },

  /** Writes vertices and indices. */
  Make_Triangles(points: readonly Vector3[], u_top: number, u_bottom: number, v_offset: number): void {
    const { indices } = SegLine
    const tops = intersection[TOP_EDGE]!
    const bottoms = intersection[BOTTOM_EDGE]!
    SegLine.vnum = 0
    let i = 0

    // "Prime the pump" with two vertices (pick nearest point on each direction line):
    let last_top_vidx = Add_Vertex(points[0]!, tops[1]!, u_top, v_offset)
    let last_bottom_vidx = Add_Vertex(points[0]!, bottoms[1]!, u_bottom, v_offset)

    // Loop over intersections, create new vertices and triangles.
    let top_int_idx = 1 // Skip "pre-first-point" dummy intersection
    let bottom_int_idx = 1
    let pidx = 0
    let residual_top_points = tops[1]!.PointCount
    let residual_bottom_points = bottoms[1]!.PointCount
    for (;;) {
      // Reduce both pointcounts by the same amount so the smaller one is 1 (skip points)
      const delta = Math.min(residual_top_points, residual_bottom_points) - 1
      residual_top_points -= delta
      residual_bottom_points -= delta
      pidx += delta

      // Exit conditions
      if ((top_int_idx >= num_intersections[TOP_EDGE]! && residual_top_points === 1) || (bottom_int_idx >= num_intersections[BOTTOM_EDGE]! && residual_bottom_points === 1)) break

      pidx++
      indices[i] = last_top_vidx
      indices[i + 1] = last_bottom_vidx
      indices[i + 2] = SegLine.vnum
      i += 3
      if (residual_top_points === 1 && residual_bottom_points === 1) {
        // Advance both intersections, creating a tristrip segment
        indices[i] = last_bottom_vidx
        indices[i + 1] = SegLine.vnum + 1
        indices[i + 2] = SegLine.vnum
        i += 3
        const top_int = tops[++top_int_idx]!
        const bottom_int = bottoms[++bottom_int_idx]!
        residual_top_points = top_int.PointCount
        residual_bottom_points = bottom_int.PointCount
        last_top_vidx = Add_Vertex(points[pidx]!, top_int, u_top, v_offset)
        last_bottom_vidx = Add_Vertex(points[pidx]!, bottom_int, u_bottom, v_offset)
      } else if (residual_top_points > 1) {
        // Exactly one of the pointcounts is greater than one - advance the other and draw one triangle (fan segment)
        residual_top_points--
        const bottom_int = bottoms[++bottom_int_idx]!
        residual_bottom_points = bottom_int.PointCount
        last_bottom_vidx = Add_Vertex(points[pidx]!, bottom_int, u_bottom, v_offset)
      } else {
        residual_bottom_points--
        const top_int = tops[++top_int_idx]!
        residual_top_points = top_int.PointCount
        last_top_vidx = Add_Vertex(points[pidx]!, top_int, u_top, v_offset)
      }
    }
    SegLine.tidx = i / 3
  },

  /** Hands the triangles over. */
  Draw(shader_of_line: ShaderClass, texture: TextureClass | null, sorting_disabled: boolean, obj_sphere: SphereClass): void {
    const { vnum, tidx, vertices, colors, indices, shader } = SegLine
    shader.set(shader_of_line)

    // Enable sorting if sorting has not been disabled and line is translucent and alpha testing is not enabled.
    const sorting = !sorting_disabled && shader.Get_Dst_Blend_Func() !== ShaderClass_DstBlendFuncType.DSTBLEND_ZERO &&
      shader.Get_Alpha_Test() === ShaderClass_AlphaTestType.ALPHATEST_DISABLE
    shader.Set_Cull_Mode(ShaderClass_CullModeType.CULL_MODE_DISABLE)
    shader.Set_Primary_Gradient(ShaderClass_PriGradientType.GRADIENT_MODULATE)
    shader.Set_Texturing(texture ? ShaderClass_TexturingType.TEXTURING_ENABLE : ShaderClass_TexturingType.TEXTURING_DISABLE)

    const Verts = new DynamicVBAccessClass(sorting ? BUFFER_TYPE_DYNAMIC_SORTING : BUFFER_TYPE_DYNAMIC_DX8, dynamic_fvf_type, vnum)
    const Lock = new DynamicVBAccessClass_WriteLockClass(Verts)
    const { f32, u32, offset } = Lock.Get_Formatted_Vertex_Array()
    for (let i = 0, from = 0, to = offset >> 2; i < vnum; i++, from += 6, to += VertexFormatXYZNDUV2.SIZE) {
      f32[to] = vertices[from]!
      f32[to + 1] = vertices[from + 1]!
      f32[to + 2] = vertices[from + 2]!
      u32[to + VertexFormatXYZNDUV2.diffuse] = colors[from + 3]!
      f32[to + VertexFormatXYZNDUV2.u1] = vertices[from + 4]!
      f32[to + VertexFormatXYZNDUV2.v1] = vertices[from + 5]!
    }
    Lock.destroy()

    const ib_access = new DynamicIBAccessClass(sorting ? BUFFER_TYPE_DYNAMIC_SORTING : BUFFER_TYPE_DYNAMIC_DX8, tidx * 3)
    const lock = new DynamicIBAccessClass_WriteLockClass(ib_access)
    const inds = lock.Get_Index_Array()
    for (let i = 0, to = inds.offset >> 1; i < tidx * 3; i++, to++) inds.u16[to] = indices[i]!
    lock.destroy()

    DX8Wrapper.Set_Index_Buffer_DynamicIBAccessClass_unsignedshort(ib_access, 0)
    DX8Wrapper.Set_Vertex_Buffer_DynamicVBAccessClass(Verts)
    DX8Wrapper.Set_Material(VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE))
    DX8Wrapper.Set_Texture(0, texture)
    DX8Wrapper.Set_Shader(shader)

    if (sorting) SortingRendererClass.Insert_Triangles(obj_sphere, 0, tidx, 0, vnum)
    else DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, tidx, 0, vnum)
    ib_access.destroy()
    Verts.destroy()
  },
}
SegLine.colors = new Uint32Array(SegLine.vertices.buffer)

function Copy_Intersection(write_int: LineSegmentIntersection, curr_int: LineSegmentIntersection): void {
  if (write_int === curr_int) return
  write_int.PointCount = curr_int.PointCount
  write_int.NextSegmentID = curr_int.NextSegmentID
  write_int.Point.set(curr_int.Point)
  write_int.TexV = curr_int.TexV
  write_int.RGBA.set(curr_int.RGBA)
  write_int.Direction.set(curr_int.Direction)
  write_int.Fold = curr_int.Fold
}

/** The nearest point on a direction line. The result is the number of the vertex. */
function Add_Vertex(point: Vector3, isec: LineSegmentIntersection, u: number, v_offset: number): number {
  const { vertices, colors } = SegLine
  const { Direction } = isec
  const dp = Vector3.Dot_Product(point, Direction)
  const o = SegLine.vnum * 6
  vertices[o] = Direction.X * dp
  vertices[o + 1] = Direction.Y * dp
  vertices[o + 2] = Direction.Z * dp
  colors[o + 3] = DX8Wrapper.Convert_Color_Vector4(isec.RGBA)
  vertices[o + 4] = u
  vertices[o + 5] = isec.TexV + v_offset
  return SegLine.vnum++
}

const view = new Matrix4x4()
const identity = new Matrix4x4(true)
const view2 = new Matrix3D()
const modelview = new Matrix3D()

/** The states around the drawing: points are transformed here, so world and view are set to nothing until End_Line. Gives the way from the object to the camera. */
export function Begin_Line(transform: Matrix3D): Matrix3D {
  DX8Wrapper.Get_Transform(D3DTS_VIEW, view)
  DX8Wrapper.Set_Transform(D3DTS_WORLD, identity)
  DX8Wrapper.Set_Transform(D3DTS_VIEW, identity)
  for (let i = 0; i < 12; i++) view2.Row[i] = view.Row[i]!
  modelview.mul(view2, transform)
  return modelview
}
export function End_Line(): void { DX8Wrapper.Set_Transform(D3DTS_VIEW, view) }

/** `points` has three numbers for each point. The result stands in SegLine.xformed_pts. */
export function Transform_Points(points: Float32Array, first: number, count: number, tm: Matrix3D): void {
  for (let i = 0, from = first * 3; i < count; i++, from += 3) {
    const out = SegLine.xformed_pts[i]!
    out.Set(points[from]!, points[from + 1]!, points[from + 2]!)
    tm.mulVector3(out)
  }
}

/** One entry of the stack of subdivision_util */
class SegLineSubdivision {
  readonly StartPos = new Vector3()
  readonly EndPos = new Vector3()
  /** V texture coordinates of start and end point */
  StartTexV = 0
  EndTexV = 0
  readonly StartDiffuse = new Vector4()
  readonly EndDiffuse = new Vector4()
  Rand = 0
  /** Subdivision level */
  Level = 0
}
const stack = make(2 * MAX_SEGLINE_SUBDIV_LEVELS, () => new SegLineSubdivision()) // Maximum number needed
const oo_int_max = fround(1 / fround(0x7fffffff))
const randomizer = new Vector3SolidBoxRandomizer(new Vector3(1, 1, 1))
const randvec = new Vector3()

/** Draws the lines of SegmentedLineClass, StreakLineClass and of particles. */
export class SegLineRendererClass {
  Texture: TextureClass | null = null
  readonly Shader: ShaderClass = ShaderClass._PresetAdditiveSpriteShader.clone()
  Width = 0
  readonly Color = new Vector3(1, 1, 1)
  Opacity = 1
  /** Subdivision properties */
  SubdivisionLevel = 0
  NoiseAmplitude = 0
  /** If >0, will abort a merge which causes an intersection to move farther away than this factor * line radius from the line point. */
  MergeAbortFactor = 1.5
  /** Affects tiled texture mapping mode only. */
  TextureTileFactor = 1
  /** Used for texture coordinate animation */
  LastUsedSyncTime = WW3D.Get_Sync_Time()
  readonly CurrentUVOffset = new Vector2(0, 0)
  /** Amount to increase offset each millisec */
  readonly UVOffsetDeltaPerMS = new Vector2(0, 0)
  Bits = DEFAULT_BITS

  constructor(that: SegLineRendererClass | null = null) {
    if (that) this.set(that)
  }
  set(that: SegLineRendererClass): this {
    if (this !== that) {
      this.Set_Texture(that.Texture)
      this.Shader.set(that.Shader)
      this.Width = that.Width
      this.Color.set(that.Color)
      this.Opacity = that.Opacity
      this.SubdivisionLevel = that.SubdivisionLevel
      this.NoiseAmplitude = that.NoiseAmplitude
      this.MergeAbortFactor = that.MergeAbortFactor
      this.TextureTileFactor = that.TextureTileFactor
      this.LastUsedSyncTime = that.LastUsedSyncTime
      this.CurrentUVOffset.set(that.CurrentUVOffset)
      this.UVOffsetDeltaPerMS.set(that.UVOffsetDeltaPerMS)
      this.Bits = that.Bits
    }
    return this
  }
  destroy(): void { this.Set_Texture(null) }

  Get_Texture(): TextureClass | null {
    this.Texture?.Add_Ref()
    return this.Texture
  }
  Peek_Texture(): TextureClass | null { return this.Texture }
  Get_Shader(): ShaderClass { return this.Shader }
  Get_Width(): number { return this.Width }
  Get_Color(): Vector3 { return this.Color }
  Get_Opacity(): number { return this.Opacity }
  Get_Noise_Amplitude(): number { return this.NoiseAmplitude }
  Get_Merge_Abort_Factor(): number { return this.MergeAbortFactor }
  Get_Current_Subdivision_Level(): number { return this.SubdivisionLevel }
  Get_Texture_Mapping_Mode(): SegLineRendererClass_TextureMapMode { return ((this.Bits & TEXTURE_MAP_MODE_MASK) >>> TEXTURE_MAP_MODE_OFFSET) as SegLineRendererClass_TextureMapMode }
  Get_Texture_Tile_Factor(): number { return this.TextureTileFactor }
  Get_UV_Offset_Rate(): Vector2 { return this.UVOffsetDeltaPerMS.times(1000) }
  Is_Merge_Intersections(): number { return this.Bits & MERGE_INTERSECTIONS }
  Is_Freeze_Random(): number { return this.Bits & FREEZE_RANDOM }
  Is_Sorting_Disabled(): number { return this.Bits & DISABLE_SORTING }
  Are_End_Caps_Enabled(): number { return this.Bits & END_CAPS }

  Set_Texture(texture: TextureClass | null): void {
    texture?.Add_Ref()
    this.Texture?.Release_Ref()
    this.Texture = texture
  }
  Set_Shader(shader: ShaderClass): void { this.Shader.set(shader) }
  Set_Width(width: number): void { this.Width = width }
  Set_Color(color: Vector3): void { this.Color.set(color) }
  Set_Opacity(opacity: number): void { this.Opacity = opacity }
  Set_Noise_Amplitude(amplitude: number): void { this.NoiseAmplitude = amplitude }
  Set_Merge_Abort_Factor(factor: number): void { this.MergeAbortFactor = factor }
  Set_Current_Subdivision_Level(lv: number): void { this.SubdivisionLevel = lv }
  Set_Texture_Mapping_Mode(mode: SegLineRendererClass_TextureMapMode): void {
    this.Bits = (this.Bits & ~TEXTURE_MAP_MODE_MASK) | (mode << TEXTURE_MAP_MODE_OFFSET)
  }
  /** Tiling a texture too many times over a single polygon may be slow, so there is a limit. */
  Set_Texture_Tile_Factor(factor: number): void { this.TextureTileFactor = factor > 50 ? 50 : factor > 0 ? factor : 0 }
  Set_Current_UV_Offset(offset: Vector2): void { this.CurrentUVOffset.set(offset) }
  Set_UV_Offset_Rate(rate: Vector2): void {
    this.UVOffsetDeltaPerMS.X = fround(rate.X * fround(0.001))
    this.UVOffsetDeltaPerMS.Y = fround(rate.Y * fround(0.001))
  }
  private Set_Bit(bit: number, onoff: number): void { this.Bits = onoff ? this.Bits | bit : this.Bits & ~bit }
  Set_Merge_Intersections(onoff: number): void { this.Set_Bit(MERGE_INTERSECTIONS, onoff) }
  Set_Freeze_Random(onoff: number): void { this.Set_Bit(FREEZE_RANDOM, onoff) }
  Set_Disable_Sorting(onoff: number): void { this.Set_Bit(DISABLE_SORTING, onoff) }
  Set_End_Caps(onoff: number): void { this.Set_Bit(END_CAPS, onoff) }

  Reset_Line(): void {
    this.LastUsedSyncTime = WW3D.Get_Sync_Time()
    this.CurrentUVOffset.Set(0, 0)
  }

  Scale(scale: number): void {
    this.Width = fround(this.Width * scale)
    this.NoiseAmplitude = fround(this.NoiseAmplitude * scale)
  }

  /** Three numbers for each point and, if there are colours of the points, four for each colour */
  Render(_rinfo: RenderInfoClass, transform: Matrix3D, num_points: number, points: Float32Array, obj_sphere: SphereClass, rgbas: Float32Array | null = null): void {
    const modelview = Begin_Line(transform)

    const now = WW3D.Get_Sync_Time()
    const del = (now - this.LastUsedSyncTime) >>> 0
    const uv_offset = this.CurrentUVOffset
    uv_offset.X = fround(uv_offset.X + fround(this.UVOffsetDeltaPerMS.X * fround(del)))
    uv_offset.Y = fround(uv_offset.Y + fround(this.UVOffsetDeltaPerMS.Y * fround(del)))
    // ensure offsets are in [0, 1] range:
    uv_offset.X = fround(uv_offset.X - Math.floor(uv_offset.X))
    uv_offset.Y = fround(uv_offset.Y - Math.floor(uv_offset.Y))
    this.LastUsedSyncTime = now

    const map_mode = this.Get_Texture_Mapping_Mode()
    // We reduce the chunk size to take account of subdivision levels (so that the # of points after subdivision will be no higher than the allowed maximum).
    // The plus 1 is because #points = #segments + 1.
    const chunk_size = Math.min((SEGLINE_CHUNK_SIZE >> this.SubdivisionLevel) + 1, num_points)

    // Chunk through the points (the last point of this chunk must be reused as the first point of the next chunk).
    for (let chidx = 0; chidx < num_points - 1; chidx += chunk_size - 1) {
      let point_cnt = Math.min(num_points - chidx, chunk_size)
      Transform_Points(points, chidx, point_cnt, modelview)
      for (let pidx = 0; pidx < point_cnt; pidx++) {
        SegLine.base_tex_v[pidx] = map_mode === UNIFORM_WIDTH_TEXTURE_MAP ? 0 : (pidx + chidx) * this.TextureTileFactor
      }
      point_cnt = this.subdivision_util(point_cnt, rgbas, chidx)

      // Start using subdivided points from now on
      const { xformed_subdiv_pts, subdiv_tex_v, subdiv_rgbas } = SegLine
      const radius = SegLine.Find_Edge_Planes(xformed_subdiv_pts, point_cnt, fround(this.Width * 0.5), null)
      SegLine.Find_Intersections(xformed_subdiv_pts, point_cnt, subdiv_tex_v, subdiv_rgbas)
      if (this.Is_Merge_Intersections()) SegLine.Merge_Intersections(radius, this.MergeAbortFactor)
      SegLine.Make_Triangles(xformed_subdiv_pts, uv_offset.X, fround((map_mode === UNIFORM_LENGTH_TEXTURE_MAP ? 0 : 1) + uv_offset.X), uv_offset.Y)

      // The C++ asks here for colours other than white, but its condition is true for all.
      SegLine.Draw(this.Shader, this.Texture, this.Is_Sorting_Disabled() !== 0, obj_sphere)
    }
    End_Line()
  }

  private Set_Diffuse(out: Vector4, base_diffuse: Float32Array | null, pidx: number): void {
    const o = pidx * 4
    if (base_diffuse) out.Set(base_diffuse[o]!, base_diffuse[o + 1]!, base_diffuse[o + 2]!, base_diffuse[o + 3]!)
    else out.Set(this.Color.X, this.Color.Y, this.Color.Z, this.Opacity)
  }

  /**
   * Halves each segment SubdivisionLevel times and moves the new points about by chance. From xformed_pts to xformed_subdiv_pts; the result is the number of points.
   * CAUTION: freezing the random offsets will make it more readily apparent that the offsets are in camera space rather than worldspace.
   */
  subdivision_util(point_cnt: number, base_diffuse: Float32Array | null, first: number): number {
    const { xformed_pts, base_tex_v, xformed_subdiv_pts, subdiv_tex_v, subdiv_rgbas } = SegLine
    const freeze_random = this.Is_Freeze_Random() && this.SubdivisionLevel > 0 ? new Random3Class() : null
    let sub_pidx = 0
    for (let pidx = 0; pidx < point_cnt - 1; pidx++) {
      // Subdivide the (pidx, pidx + 1) segment. Produce pidx and all subdivided points up to (not including) pidx + 1.
      let tos = 0
      const whole = stack[0]!
      whole.StartPos.set(xformed_pts[pidx]!)
      whole.EndPos.set(xformed_pts[pidx + 1]!)
      whole.StartTexV = base_tex_v[pidx]!
      whole.EndTexV = base_tex_v[pidx + 1]!
      this.Set_Diffuse(whole.StartDiffuse, base_diffuse, first + pidx)
      this.Set_Diffuse(whole.EndDiffuse, base_diffuse, first + pidx + 1)
      whole.Rand = this.NoiseAmplitude
      whole.Level = 0
      while (tos >= 0) {
        const a = stack[tos]!
        if (a.Level === this.SubdivisionLevel) {
          // Generate point location and texture V coordinate
          xformed_subdiv_pts[sub_pidx]!.set(a.StartPos)
          subdiv_tex_v[sub_pidx] = a.StartTexV
          subdiv_rgbas[sub_pidx]!.set(a.StartDiffuse)
          sub_pidx++
          tos--
        } else {
          // Recurse down: pop existing entry and push two subdivided ones.
          if (freeze_random) {
            randvec.Set(fround(fround(freeze_random.Get()) * oo_int_max), fround(fround(freeze_random.Get()) * oo_int_max), fround(fround(freeze_random.Get()) * oo_int_max))
          } else {
            randomizer.Get_Vector(randvec)
          }
          const b = stack[tos + 1]!
          b.StartPos.set(a.StartPos)
          b.EndPos.set(a.StartPos).plusEquals(a.EndPos).timesEquals(0.5)
          Add_Scaled(b.EndPos, randvec, a.Rand, b.EndPos)
          b.StartTexV = a.StartTexV
          b.EndTexV = fround(fround(a.StartTexV + a.EndTexV) * 0.5)
          b.StartDiffuse.set(a.StartDiffuse)
          b.EndDiffuse.set(a.StartDiffuse).plusEquals(a.EndDiffuse).timesEquals(0.5)
          b.Rand = fround(a.Rand * 0.5)
          b.Level = a.Level + 1
          a.StartPos.set(b.EndPos)
          a.StartTexV = b.EndTexV
          a.Rand = b.Rand
          a.Level = b.Level
          tos++
        }
      }
    }
    // Last point
    xformed_subdiv_pts[sub_pidx]!.set(xformed_pts[point_cnt - 1]!)
    subdiv_tex_v[sub_pidx] = base_tex_v[point_cnt - 1]!
    this.Set_Diffuse(subdiv_rgbas[sub_pidx]!, base_diffuse, first + point_cnt - 1)
    return sub_pidx + 1
  }
}
