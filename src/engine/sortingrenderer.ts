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

// Translated to TypeScript and changed: sortingrenderer.cpp and sortingrenderer.h.
//
// Triangles that one can see through come from everywhere (meshes, particles, lines) and are kept until Flush draws all of them together, the farthest first. So the original has the vertices
// of such objects in ordinary memory, and here too. As in the reference, nodes that are drawn in the same way share their draws.
//
// Changed: the triangles are sorted by the bits of their depth, in three rounds, and not by comparing them, and those at the same depth stay in the order in which they came. The objects
// themselves are not sorted before, since the triangles are. The original then draws triangles together that follow each other and come from one object. Here a triangle also joins an earlier
// draw with the same state if nothing that was drawn since touches its part of the screen, which gives the same picture with far fewer draws.

import {
  BUFFER_TYPE_DYNAMIC_DX8, BUFFER_TYPE_DYNAMIC_SORTING, BUFFER_TYPE_SORTING, D3D8, D3DTS_PROJECTION, D3DTS_VIEW, D3DTS_WORLD, DX8Wrapper, DynamicIBAccessClass, DynamicIBAccessClass_WriteLockClass,
  DynamicVBAccessClass, DynamicVBAccessClass_WriteLockClass, Matrix4x4, RenderStateStruct, SortingIndexBufferClass, SortingVertexBufferClass, VertexFormatXYZNDUV2, WW3D, dynamic_fvf_type,
  type SphereClass,
} from './all.ts'

const SIZE = VertexFormatXYZNDUV2.SIZE
/** Indices have 16 bits. */
const MAX_VERTICES = 65535

/** What is to be drawn in one go: some triangles and the state they are drawn with. */
class SortingNodeStruct {
  readonly sorting_state = new RenderStateStruct()
  start_index = 0
  polygon_count = 0
  min_vertex_index = 0
  vertex_count = 0
  /** Of the first node of a kind: the numbers of the draws of this kind, in their order. */
  readonly own_draws: number[] = []
  /** Whose it is, for D3D8.Moves. */
  number = 0
}

const Same_Matrix = (a: Float32Array, b: Float32Array): boolean => {
  for (let i = 0; i < 16; i++) if (a[i] !== b[i]) return false
  return true
}
function Same_Render_State(a: RenderStateStruct, b: RenderStateStruct): boolean {
  if (a.shader.ShaderBits !== b.shader.ShaderBits || a.material !== b.material) return false
  for (let i = 0; i < a.Textures.length; i++) if (a.Textures[i] !== b.Textures[i]) return false
  return Same_Matrix(a.world.Row, b.world.Row) && Same_Matrix(a.view.Row, b.view.Row)
}

const nodes: SortingNodeStruct[] = []
/** The nodes of a flush that differ in how they are drawn, but for those that are lit. */
const kinds: number[] = []
/** The first node that is drawn in the same way as this one. */
function Drawn_As(node_id: number): number {
  const { sorting_state } = nodes[node_id]!
  if (sorting_state.material?.Get_Lighting()) return node_id // lights are not compared
  for (let i = 0; i < kinds.length; i++) if (Same_Render_State(nodes[kinds[i]!]!.sorting_state, sorting_state)) return kinds[i]!
  kinds.push(node_id)
  return node_id
}
const clean_list: SortingNodeStruct[] = []

/** Three numbers of vertices for each triangle, the node it comes from, its depth, and the triangles in the order in which they are to be drawn. */
const tis = {
  size: 0, tri: new Uint16Array(0), idx: new Uint16Array(0), z: new Float32Array(0), z_bits: new Uint32Array(0), order: new Uint32Array(0), temp: new Uint32Array(0),
  /** The draw that each belongs to. */
  draw: new Uint32Array(0),
}
function Reserve(count: number): void {
  if (count <= tis.size) return
  tis.size = Math.max(count, 2 * tis.size)
  tis.tri = new Uint16Array(3 * tis.size)
  tis.idx = new Uint16Array(tis.size)
  tis.z = new Float32Array(tis.size)
  tis.z_bits = new Uint32Array(tis.z.buffer)
  tis.order = new Uint32Array(tis.size)
  tis.temp = new Uint32Array(tis.size)
  tis.draw = new Uint32Array(tis.size)
}

const RADIX = 11
const BUCKETS = 1 << RADIX
const starts = new Uint32Array(3 * BUCKETS)
/** Puts the triangles into order, the smallest z first. */
function Sort(count: number): void {
  const { z_bits } = tis
  let from = tis.order
  let to = tis.temp
  starts.fill(0)
  for (let i = 0; i < count; i++) {
    // The bits of a float, changed so that they are in the order of the numbers
    const key = z_bits[i]! & 0x80000000 ? ~z_bits[i]! : z_bits[i]! | 0x80000000
    z_bits[i] = key
    from[i] = i
    for (let round = 0; round < 3; round++) starts[round * BUCKETS + ((key >>> (round * RADIX)) & (BUCKETS - 1))]!++
  }
  for (let round = 0; round < 3; round++) {
    const first = round * BUCKETS
    let sum = 0
    for (let bucket = first; bucket < first + BUCKETS; bucket++) {
      const n = starts[bucket]!
      starts[bucket] = sum
      sum += n
    }
    for (let i = 0; i < count; i++) {
      const triangle = from[i]!
      to[starts[first + ((z_bits[triangle]! >>> (round * RADIX)) & (BUCKETS - 1))]!++] = triangle
    }
    [from, to] = [to, from]
  }
  tis.order = from
  tis.temp = to
}

/** The screen in squares, each with the number of the last draw that touches it. */
const ACROSS = 64
const DOWN = 36
/** How far a triangle may reach over its corners: more than a pixel. */
const MARGIN = 0.1
const touched = new Int32Array(ACROSS * DOWN)
/** Where the vertices are on the screen, in squares. NaN = behind the camera or too near to say. */
const places = { x: new Float32Array(MAX_VERTICES), y: new Float32Array(MAX_VERTICES) }
/** For each draw a node with its state, the number of its triangles, and where the next one goes. */
const draws = { nodes: [] as SortingNodeStruct[], counts: [] as number[], next: [] as number[] }

const projection = new Matrix4x4()
const world_view = new Matrix4x4()
const on_screen = new Matrix4x4()
/** out = a * b as Direct3D has them, for vertices that are rows. */
function multiply(out: Matrix4x4, { Row: a }: Matrix4x4, { Row: b }: Matrix4x4): void {
  for (let i = 0; i < 16; i += 4) for (let k = 0; k < 4; k++) out.Row[i + k] = a[i]! * b[k]! + a[i + 1]! * b[4 + k]! + a[i + 2]! * b[8 + k]! + a[i + 3]! * b[12 + k]!
}

/** The triangle that Find_Draw got before, and its squares. */
const before = { node: null as SortingNodeStruct | null, draw: 0, left: 0, right: 0, top: 0, bottom: 0 }

/** Gives the triangle with these corners to a draw of its kind behind which nothing was drawn at its place, or to a new one. Returns the number of the draw. */
function Find_Draw(node: SortingNodeStruct, v1: number, v2: number, v3: number): number {
  const { x, y } = places
  // Where a corner is NaN all of this is NaN, and the triangle can be everywhere.
  let left = Math.floor(Math.min(x[v1]!, x[v2]!, x[v3]!) - MARGIN), right = Math.floor(Math.max(x[v1]!, x[v2]!, x[v3]!) + MARGIN)
  let top = Math.floor(Math.min(y[v1]!, y[v2]!, y[v3]!) - MARGIN), bottom = Math.floor(Math.max(y[v1]!, y[v2]!, y[v3]!) + MARGIN)
  if (!(left > 0)) left = 0
  if (!(top > 0)) top = 0
  if (!(right < ACROSS)) right = ACROSS - 1
  if (!(bottom < DOWN)) bottom = DOWN - 1

  // The second triangle of a quad lies where the first one lies.
  if (node === before.node && left >= before.left && right <= before.right && top >= before.top && bottom <= before.bottom) {
    draws.counts[before.draw]!++
    return before.draw
  }
  before.node = node
  before.left = left
  before.right = right
  before.top = top
  before.bottom = bottom

  let last = -1
  for (let row = top * ACROSS; row <= bottom * ACROSS; row += ACROSS) for (let at = row + left; at <= row + right; at++) if (touched[at]! > last) last = touched[at]!
  // The first draw of its kind that is not before that one: the lower the numbers on the screen stay, the more triangles find a draw later.
  const { own_draws } = node
  let low = 0
  for (let high = own_draws.length; low < high;) {
    const middle = (low + high) >> 1
    if (own_draws[middle]! < last) low = middle + 1
    else high = middle
  }
  if (low === own_draws.length) {
    own_draws.push(draws.nodes.push(node) - 1)
    draws.counts.push(0)
  }
  const draw = (before.draw = own_draws[low]!)
  for (let row = top * ACROSS; row <= bottom * ACROSS; row += ACROSS) for (let at = row + left; at <= row + right; at++) touched[at] = draw
  draws.counts[draw]!++
  return draw
}

const old_view = new Matrix4x4()
const old_world = new Matrix4x4()
const is_sorting = (type: number): boolean => type === BUFFER_TYPE_SORTING || type === BUFFER_TYPE_DYNAMIC_SORTING

export class SortingRendererClass {
  static _EnableTriangleDraw = true
  /** The buffers for a flush are at least this large. */
  private static DEFAULT_SORTING_POLY_COUNT = 16384
  private static DEFAULT_SORTING_VERTEX_COUNT = 32768

  static SetMinVertexBufferSize(val: number): void {
    SortingRendererClass.DEFAULT_SORTING_VERTEX_COUNT = val
    SortingRendererClass.DEFAULT_SORTING_POLY_COUNT = Math.trunc(val / 2) // typically have 2:1 vertex:triangle ratio.
  }

  /** Where the object is does not matter: see above. */
  static Insert_Triangles(_bounding_sphere: SphereClass | null, start_index: number, polygon_count: number, min_vertex_index: number, vertex_count: number): void {
    if (!WW3D.Is_Sorting_Enabled()) {
      DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(start_index, polygon_count, min_vertex_index, vertex_count)
      return
    }
    const state = clean_list.pop() ?? new SortingNodeStruct()
    DX8Wrapper.Get_Render_State(state.sorting_state)
    state.start_index = start_index
    state.polygon_count = polygon_count
    state.min_vertex_index = min_vertex_index
    state.vertex_count = vertex_count
    state.number = D3D8.Who
    nodes.push(state)
  }
  static Insert_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(start_index: number, polygon_count: number, min_vertex_index: number, vertex_count: number): void {
    SortingRendererClass.Insert_Triangles(null, start_index, polygon_count, min_vertex_index, vertex_count)
  }

  static Flush(): void {
    DX8Wrapper.Get_Transform(D3DTS_VIEW, old_view)
    DX8Wrapper.Get_Transform(D3DTS_WORLD, old_world)
    const old_enable = DX8Wrapper._Is_Triangle_Draw_Enabled()
    DX8Wrapper._Enable_Triangle_Draw(SortingRendererClass._EnableTriangleDraw)
    for (let first = 0; first < nodes.length;) first = SortingRendererClass.Flush_Sorting_Pool(first)
    DX8Wrapper._Enable_Triangle_Draw(old_enable)

    for (const state of nodes) {
      state.sorting_state.destroy()
      clean_list.push(state)
    }
    nodes.length = 0

    DX8Wrapper.Set_Index_Buffer(null, 0)
    DX8Wrapper.Set_Vertex_Buffer(null)
    DynamicIBAccessClass._Reset(false)
    DynamicVBAccessClass._Reset(false)
    DX8Wrapper.Set_Transform(D3DTS_VIEW, old_view)
    DX8Wrapper.Set_Transform(D3DTS_WORLD, old_world)
  }

  static Deinit(): void {
    for (const state of nodes) state.sorting_state.destroy()
    nodes.length = clean_list.length = 0
  }

  /** Draws the nodes from this one on, as many as 16 bits can count the vertices of. Returns the first of the rest. */
  private static Flush_Sorting_Pool(first: number): number {
    let vertices = 0
    let polygons = 0
    let last = first
    for (; last < nodes.length && (last === first || vertices + nodes[last]!.vertex_count <= MAX_VERTICES); last++) {
      const { sorting_state, vertex_count, polygon_count } = nodes[last]!
      if (!is_sorting(sorting_state.index_buffer_type) || !is_sorting(sorting_state.vertex_buffer_types[0]!)) continue
      vertices += vertex_count
      polygons += polygon_count
    }
    if (polygons === 0) return last
    Reserve(polygons)

    // Make sure that the dynamic buffers are as large as they will ever have to be.
    const { DEFAULT_SORTING_VERTEX_COUNT, DEFAULT_SORTING_POLY_COUNT } = SortingRendererClass
    const dyn_vb_access = new DynamicVBAccessClass(
      BUFFER_TYPE_DYNAMIC_DX8, dynamic_fvf_type, Math.max(vertices, DynamicVBAccessClass.Get_Default_Vertex_Count() < DEFAULT_SORTING_VERTEX_COUNT ? DEFAULT_SORTING_VERTEX_COUNT : 0),
    )
    const vertex_lock = new DynamicVBAccessClass_WriteLockClass(dyn_vb_access)
    const { u32, offset } = vertex_lock.Get_Formatted_Vertex_Array()
    let polygon_array_offset = 0
    let vertex_array_offset = 0
    kinds.length = 0
    DX8Wrapper._Get_DX8_Transform(D3DTS_PROJECTION, projection)
    for (let node_id = first; node_id < last; node_id++) {
      const state = nodes[node_id]!
      const { vertex_buffers, index_buffer } = state.sorting_state
      if (!(vertex_buffers[0] instanceof SortingVertexBufferClass && index_buffer instanceof SortingIndexBufferClass)) continue
      state.own_draws.length = 0
      SortingRendererClass.Copy_Node(state, Drawn_As(node_id) - first, vertex_buffers[0], index_buffer, u32, (offset >> 2) + vertex_array_offset * SIZE, vertex_array_offset, polygon_array_offset)
      polygon_array_offset += state.polygon_count
      vertex_array_offset += state.vertex_count
    }
    vertex_lock.destroy()

    Sort(polygons)

    const { draw, idx, order, tri } = tis
    draws.nodes.length = draws.counts.length = 0
    touched.fill(-1)
    before.node = null
    for (let a = 0; a < polygons; a++) {
      const triangle = order[a]!
      draw[triangle] = Find_Draw(nodes[first + idx[triangle]!]!, tri[3 * triangle]!, tri[3 * triangle + 1]!, tri[3 * triangle + 2]!)
    }

    const dyn_ib_access = new DynamicIBAccessClass(
      BUFFER_TYPE_DYNAMIC_DX8, 3 * Math.max(polygons, DynamicIBAccessClass.Get_Default_Index_Count() / 3 < DEFAULT_SORTING_POLY_COUNT ? DEFAULT_SORTING_POLY_COUNT : 0),
    )
    const index_lock = new DynamicIBAccessClass_WriteLockClass(dyn_ib_access)
    const { u16, offset: index_offset } = index_lock.Get_Index_Array()
    // Where the next triangle of each draw goes
    const { counts, next } = draws
    for (let i = 0, start = 0; i < counts.length; start += counts[i++]!) next[i] = start
    for (let a = 0; a < polygons; a++) {
      const from = 3 * order[a]!
      const to = (index_offset >> 1) + 3 * next[draw[order[a]!]!]!++
      u16[to] = tri[from]!
      u16[to + 1] = tri[from + 1]!
      u16[to + 2] = tri[from + 2]!
    }
    index_lock.destroy()

    // Set index buffer and render!
    DX8Wrapper.Set_Index_Buffer_DynamicIBAccessClass_unsignedshort(dyn_ib_access, 0) // Override with this buffer (do something to prevent need for this!)
    DX8Wrapper.Set_Vertex_Buffer_DynamicVBAccessClass(dyn_vb_access)
    DX8Wrapper.Apply_Render_State_Changes()

    for (let i = 0, start = 0; i < counts.length; start += counts[i++]!) {
      SortingRendererClass.Apply_Render_State(draws.nodes[i]!.sorting_state)
      D3D8.Moves?.(draws.nodes[i]!.number, null)
      DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(start * 3, counts[i]!, 0, vertices)
    }
    D3D8.Moves?.(0, null)
    dyn_ib_access.destroy()
    dyn_vb_access.destroy()
    return last
  }

  /** Copies the vertices of a node, and writes down its triangles with their depth. */
  private static Copy_Node(
    state: SortingNodeStruct, node_id: number, vertex_buffer: SortingVertexBufferClass, index_buffer: SortingIndexBufferClass, dest: Uint32Array, dest_first: number,
    vertex_array_offset: number, polygon_array_offset: number,
  ): void {
    const { sorting_state, min_vertex_index, polygon_count, start_index, vertex_count } = state
    const { u32, f32 } = vertex_buffer.VertexBuffer
    const src_verts = (sorting_state.vba_offset + sorting_state.index_base_offset + min_vertex_index) * SIZE
    if (vertex_count > 24) dest.set(u32.subarray(src_verts, src_verts + vertex_count * SIZE), dest_first)
    else for (let i = 0; i < vertex_count * SIZE; i++) dest[dest_first + i] = u32[src_verts + i]!

    multiply(world_view, sorting_state.world, sorting_state.view)
    multiply(on_screen, world_view, projection)
    const m = on_screen.Row
    const m0 = m[0]!, m1 = m[1]!, m3 = m[3]!, m4 = m[4]!, m5 = m[5]!, m7 = m[7]!, m8 = m[8]!, m9 = m[9]!, m11 = m[11]!, m12 = m[12]!, m13 = m[13]!, m15 = m[15]!
    for (let i = 0, from = src_verts; i < vertex_count; i++, from += SIZE) {
      const vx = f32[from]!, vy = f32[from + 1]!, vz = f32[from + 2]!
      const w = vx * m3 + vy * m7 + vz * m11 + m15
      const k = w > 0.01 ? 0.5 / w : NaN
      places.x[vertex_array_offset + i] = ACROSS * (0.5 + k * (vx * m0 + vy * m4 + vz * m8 + m12))
      places.y[vertex_array_offset + i] = DOWN * (0.5 + k * (vx * m1 + vy * m5 + vz * m9 + m13))
    }

    // The third column of world * view, which gives the depth. The rows of these matrices are Direct3D's.
    const world = sorting_state.world.Row
    const view = sorting_state.view.Row
    const depth = (row: number): number => world[row]! * view[2]! + world[row + 1]! * view[6]! + world[row + 2]! * view[10]! + world[row + 3]! * view[14]!
    const zx = depth(0), zy = depth(4), zz = depth(8), zw = depth(12)

    const { tri, idx, z } = tis
    const { u16 } = index_buffer.index_buffer
    const first_index = start_index + sorting_state.iba_offset
    for (let i = 0; i < polygon_count; i++) {
      const idx1 = u16[first_index + 3 * i]! - min_vertex_index
      const idx2 = u16[first_index + 3 * i + 1]! - min_vertex_index
      const idx3 = u16[first_index + 3 * i + 2]! - min_vertex_index
      const v1 = src_verts + idx1 * SIZE, v2 = src_verts + idx2 * SIZE, v3 = src_verts + idx3 * SIZE
      const array_index = polygon_array_offset + i
      tri[3 * array_index] = idx1 + vertex_array_offset
      tri[3 * array_index + 1] = idx2 + vertex_array_offset
      tri[3 * array_index + 2] = idx3 + vertex_array_offset
      idx[array_index] = node_id
      z[array_index] = (
        zx * (f32[v1]! + f32[v2]! + f32[v3]!) + zy * (f32[v1 + 1]! + f32[v2 + 1]! + f32[v3 + 1]!) + zz * (f32[v1 + 2]! + f32[v2 + 2]! + f32[v3 + 2]!)
      ) / 3 + zw
    }
  }

  private static Apply_Render_State(render_state: RenderStateStruct): void {
    DX8Wrapper.Set_Shader(render_state.shader)
    DX8Wrapper.Set_Material(render_state.material)
    for (let i = 0; i < DX8Wrapper.Get_Current_Caps()!.Get_Max_Textures_Per_Pass(); i++) DX8Wrapper.Set_Texture(i, render_state.Textures[i]!)
    DX8Wrapper._Set_DX8_Transform(D3DTS_WORLD, render_state.world)
    DX8Wrapper._Set_DX8_Transform(D3DTS_VIEW, render_state.view)
    if (!render_state.material?.Get_Lighting()) return
    // The lights, up to the first that is switched off
    for (let i = 0; i < 4; i++) {
      DX8Wrapper.Set_DX8_Light(i, render_state.LightEnable[i] ? render_state.Lights[i]! : null)
      if (!render_state.LightEnable[i]) break
    }
  }
}
