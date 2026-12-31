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

// Translated to TypeScript and changed: pointgr.h and pointgr.cpp.
//
// Here is what the game asks for: points as quads. Left out are points as triangles and those that cover certain pixels of a 2D screen. The C++ goes through arrays of
// vertices, colours and texture coordinates; here each quad goes straight into the vertex buffer.
// The arrays are plain ones and not shared buffers: Float32Array with three numbers for each location, four for each colour and one for each size.

import {
  BUFFER_TYPE_DYNAMIC_DX8, BUFFER_TYPE_DYNAMIC_SORTING, D3DTS_VIEW, D3DTS_WORLD, DX8IndexBufferClass, DX8Wrapper, DynamicVBAccessClass, DynamicVBAccessClass_WriteLockClass, type IndexBufferClass,
  IndexBufferClass_WriteLockClass, Matrix4x4, type RenderInfoClass, ShaderClass, ShaderClass_AlphaTestType, ShaderClass_CullModeType, ShaderClass_DstBlendFuncType, ShaderClass_PriGradientType,
  ShaderClass_TexturingType, SortingIndexBufferClass, SortingRendererClass, type TextureClass, Vector3, Vector4, VertexFormatXYZNDUV2, VertexMaterialClass, VertexMaterialClass_PresetType,
  WWMATH_PI, WWMath, WW3D, dynamic_fvf_type,
} from './all.ts'

const fround = Math.fround

export const PointGroupClass_PointModeEnum = { TRIS: 0, QUADS: 1, SCREENSPACE: 2 } as const
export type PointGroupClass_PointModeEnum = (typeof PointGroupClass_PointModeEnum)[keyof typeof PointGroupClass_PointModeEnum]
/** transform points w. modelview matrix (worldspace points) */
export const PointGroupClass_FlagsType = { TRANSFORM: 0 } as const
export type PointGroupClass_FlagsType = (typeof PointGroupClass_FlagsType)[keyof typeof PointGroupClass_FlagsType]

const MAX_VB_SIZE = 2048
const MAX_QUAD_POINTS = MAX_VB_SIZE / 4
const MAX_QUAD_IB_SIZE = 6 * MAX_QUAD_POINTS
const MAX_VOLUME_PARTICLE_DEPTH = 16

/** For each of the 256 orientations the offsets x and y of the four corners of a quad of size 1 */
const _QuadVertexLocationOrientationTable = new Float32Array(256 * 8)
/** The same for quads that lie on the ground: they are twice as large, and turn the other way */
const _GroundVertexLocationOrientationTable = new Float32Array(256 * 8)
/** With 1x1, 2x2, 4x4, 8x8 and 16x16 frames: u and v of the four corners of each frame */
const _QuadVertexUVFrameTable: Float32Array[] = []
const Static = {
  Quads: null as DX8IndexBufferClass | null,
  SortingQuads: null as SortingIndexBufferClass | null,
  PointMaterial: null as VertexMaterialClass | null,
}

const view = new Matrix4x4()
const identity = new Matrix4x4(true)
const color = new Vector4()
const camera_position = new Vector3()
const Clamp = (x: number): number => (x > 0 ? (x < 1 ? x * 255 : 255) : 0)

function Fill_Quads(ib: IndexBufferClass): void {
  const lock = new IndexBufferClass_WriteLockClass(ib)
  const { u16, offset } = lock.Get_Index_Array()
  for (let i = 0, at = offset >> 1, vert = 0; i < MAX_QUAD_IB_SIZE; i += 6, at += 6, vert += 4) {
    u16[at] = vert
    u16[at + 1] = vert + 1
    u16[at + 2] = vert + 2
    u16[at + 3] = vert + 2
    u16[at + 4] = vert + 3
    u16[at + 5] = vert
  }
  lock.destroy()
}

/** Draws many small pictures at once, each around one point. */
export class PointGroupClass {
  /** World/cameraspace point locs */
  PointLoc: Float32Array | null = null
  /** (null if not used) RGBA values */
  PointDiffuse: Float32Array | null = null
  /** (null if not used) active point table: the numbers of the points that are to be drawn */
  APT: Uint32Array | null = null
  PointSize: Float32Array | null = null
  /** Orientation: the 2D rotation of the point about its center, 256 for the whole circle */
  PointOrientation: Uint8Array | null = null
  /** Frame: the texture is divided into a square grid, and each point uses one grid square instead of the whole texture. */
  PointFrame: Uint8Array | null = null
  PointCount = 0
  /** The rows of frames as their logarithm: up to 4, which is 16 x 16. */
  FrameRowColumnCountLog2 = 0
  Texture: TextureClass | null = null
  readonly Shader: ShaderClass = ShaderClass._PresetAdditiveSpriteShader.clone()
  PointMode: PointGroupClass_PointModeEnum = PointGroupClass_PointModeEnum.QUADS
  Flags = 0
  // For points without an array of their own
  DefaultPointSize = 0
  readonly DefaultPointColor = new Vector3(1, 1, 1)
  DefaultPointAlpha = 1
  DefaultPointOrientation = 0
  DefaultPointFrame = 0
  /**
   * Turn to the camera, or lie on the ground. The C++ forgets it in the constructor, and its memory is filled with zeros. So the points of an emitter do not turn to the camera, and if they
   * have no sizes or no orientations of their own they stand somewhere behind it: the original does not show them, nor does the reference.
   */
  Billboard = false

  destroy(): void {
    this.Set_Texture(null)
  }

  Set_Arrays(
    locs: Float32Array, diffuse: Float32Array | null = null, apt: Uint32Array | null = null, sizes: Float32Array | null = null, orientations: Uint8Array | null = null,
    frames: Uint8Array | null = null, active_point_count = -1,
  ): void {
    this.PointLoc = locs
    this.PointDiffuse = diffuse
    this.APT = apt
    this.PointSize = sizes
    this.PointOrientation = orientations
    this.PointFrame = frames
    this.PointCount = active_point_count >= 0 ? active_point_count : locs.length / 3
  }

  Set_Point_Size(size: number): void { this.DefaultPointSize = size }
  Get_Point_Size(): number { return this.DefaultPointSize }
  Set_Point_Color(color: Vector3): void { this.DefaultPointColor.set(color) }
  Get_Point_Color(): Vector3 { return this.DefaultPointColor }
  Set_Point_Alpha(alpha: number): void { this.DefaultPointAlpha = alpha }
  Get_Point_Alpha(): number { return this.DefaultPointAlpha }
  Set_Point_Orientation(orientation: number): void { this.DefaultPointOrientation = orientation }
  Get_Point_Orientation(): number { return this.DefaultPointOrientation }
  Set_Point_Frame(frame: number): void { this.DefaultPointFrame = frame }
  Get_Point_Frame(): number { return this.DefaultPointFrame }
  Set_Point_Mode(mode: PointGroupClass_PointModeEnum): void { this.PointMode = mode }
  Get_Point_Mode(): PointGroupClass_PointModeEnum { return this.PointMode }
  Set_Flag(flag: PointGroupClass_FlagsType, onoff: boolean): void { this.Flags = onoff ? this.Flags | (1 << flag) : this.Flags & ~(1 << flag) }
  Get_Flag(flag: PointGroupClass_FlagsType): number { return (this.Flags >> flag) & 1 }
  Set_Texture(texture: TextureClass | null): void {
    texture?.Add_Ref()
    this.Texture?.Release_Ref()
    this.Texture = texture
  }
  Get_Texture(): TextureClass | null {
    this.Texture?.Add_Ref()
    return this.Texture
  }
  Peek_Texture(): TextureClass | null { return this.Texture }
  Set_Shader(shader: ShaderClass): void { this.Shader.set(shader) }
  Get_Shader(): ShaderClass { return this.Shader }
  Set_Billboard(shouldBillboard: boolean): void { this.Billboard = shouldBillboard }
  Get_Billboard(): boolean { return this.Billboard }
  Get_Frame_Row_Column_Count_Log2(): number { return this.FrameRowColumnCountLog2 }
  Set_Frame_Row_Column_Count_Log2(frccl2: number): void { this.FrameRowColumnCountLog2 = Math.min(frccl2, 4) }

  Get_Polygon_Count(): number { return this.PointCount * 2 }

  Render(rinfo: RenderInfoClass): void { this.RenderVolumeParticle(rinfo, 1) }

  /** Draws the points several times, each time a little nearer to the camera: smoke seems to have a volume. */
  RenderVolumeParticle(rinfo: RenderInfoClass, depth: number): void {
    // NB: the winding for pointgroups is wrong, but we are disabling culling for particles anyway
    const { Shader } = this
    Shader.Set_Cull_Mode(ShaderClass_CullModeType.CULL_MODE_DISABLE)
    if (this.PointCount === 0) return
    depth = Math.min(depth, MAX_VOLUME_PARTICLE_DEPTH)

    // If there is a color or alpha array enable gradient in shader - otherwise disable.
    const value_255 = fround(0.9961) // 254 / 255
    const { X, Y, Z } = this.DefaultPointColor
    const default_white_opaque = X > value_255 && Y > value_255 && Z > value_255 && this.DefaultPointAlpha > value_255
    Shader.Set_Primary_Gradient(this.PointDiffuse || !default_white_opaque || !this.Texture ? ShaderClass_PriGradientType.GRADIENT_MODULATE : ShaderClass_PriGradientType.GRADIENT_DISABLE)
    Shader.Set_Texturing(this.Texture ? ShaderClass_TexturingType.TEXTURING_ENABLE : ShaderClass_TexturingType.TEXTURING_DISABLE)

    // Enable sorting if the primitives are translucent and alpha testing is not enabled.
    const sort = Shader.Get_Dst_Blend_Func() !== ShaderClass_DstBlendFuncType.DSTBLEND_ZERO && Shader.Get_Alpha_Test() === ShaderClass_AlphaTestType.ALPHATEST_DISABLE && WW3D.Is_Sorting_Enabled()

    DX8Wrapper.Get_Transform(D3DTS_VIEW, view)
    // The vertices are written in view space, so set world and view matrices to identity
    DX8Wrapper.Set_Transform(D3DTS_WORLD, identity)
    DX8Wrapper.Set_Transform(D3DTS_VIEW, identity)
    DX8Wrapper.Set_Material(Static.PointMaterial)
    DX8Wrapper.Set_Shader(Shader)
    DX8Wrapper.Set_Texture(0, this.Texture)

    if (depth > 1) rinfo.Camera.Get_Position(camera_position)
    const size_of_first = this.PointSize ? this.PointSize[this.APT ? this.APT[0]! : 0]! : this.DefaultPointSize
    for (let t = 0; t < depth; t++) {
      const shiftInc = depth > 1 ? (t * size_of_first * 0.1) / depth : 0
      for (let first = 0; first < this.PointCount; first += MAX_QUAD_POINTS) {
        const count = Math.min(this.PointCount - first, MAX_QUAD_POINTS)
        const PointVerts = new DynamicVBAccessClass(sort ? BUFFER_TYPE_DYNAMIC_SORTING : BUFFER_TYPE_DYNAMIC_DX8, dynamic_fvf_type, count * 4)
        const Lock = new DynamicVBAccessClass_WriteLockClass(PointVerts)
        const { f32, u32, offset } = Lock.Get_Formatted_Vertex_Array()
        this.Update_Arrays(f32, u32, offset >> 2, first, count, shiftInc)
        Lock.destroy()

        DX8Wrapper.Set_Index_Buffer(sort ? Static.SortingQuads : Static.Quads, 0)
        DX8Wrapper.Set_Vertex_Buffer_DynamicVBAccessClass(PointVerts)
        if (sort) SortingRendererClass.Insert_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, count * 2, 0, count * 4)
        else DX8Wrapper.Draw_Triangles_unsignedshort_unsignedshort_unsignedshort_unsignedshort(0, count * 2, 0, count * 4)
        PointVerts.destroy()
      }
    }

    // restore the matrices
    DX8Wrapper.Set_Transform(D3DTS_VIEW, view)
  }

  /** Writes the quads of `count` points into a vertex buffer. */
  private Update_Arrays(f32: Float32Array, u32: Uint32Array, at: number, first: number, count: number, shiftInc: number): void {
    const { APT, Billboard, PointDiffuse, PointFrame, PointOrientation, PointSize } = this
    const PointLoc = this.PointLoc!
    const { SIZE, diffuse: DIFFUSE, u1: U1, v1: V1 } = VertexFormatXYZNDUV2
    const v = view.Row
    const v00 = v[0]!, v01 = v[1]!, v02 = v[2]!, v03 = v[3]!, v10 = v[4]!, v11 = v[5]!, v12 = v[6]!, v13 = v[7]!, v20 = v[8]!, v21 = v[9]!, v22 = v[10]!, v23 = v[11]!
    const to_camera = this.Get_Flag(PointGroupClass_FlagsType.TRANSFORM) && Billboard
    const { X: camera_x, Y: camera_y, Z: camera_z } = camera_position
    const is_flat = !Billboard && PointSize !== null && PointOrientation !== null
    const offsets = is_flat ? _GroundVertexLocationOrientationTable : _QuadVertexLocationOrientationTable
    const uvs = _QuadVertexUVFrameTable[this.FrameRowColumnCountLog2]!
    const frame_mask = uvs.length / 8 - 1 // To ensure frames in range
    color.Set(this.DefaultPointColor.X, this.DefaultPointColor.Y, this.DefaultPointColor.Z, this.DefaultPointAlpha)
    let diffuse = DX8Wrapper.Convert_Color_Clamp(color) | 0

    for (let n = first; n < first + count; n++) {
      const i = APT ? APT[n]! : n
      let x = PointLoc[i * 3]!
      let y = PointLoc[i * 3 + 1]!
      let z = PointLoc[i * 3 + 2]!
      if (to_camera) {
        if (shiftInc !== 0) {
          const dx = camera_x - x
          const dy = camera_y - y
          const dz = camera_z - z
          const length = Math.sqrt(dx * dx + dy * dy + dz * dz)
          const shift = length === 0 ? 0 : shiftInc / length
          x += dx * shift
          y += dy * shift
          z += dz * shift
        }
        const wx = x
        const wy = y
        x = v00 * wx + v01 * wy + v02 * z + v03
        y = v10 * wx + v11 * wy + v12 * z + v13
        z = v20 * wx + v21 * wy + v22 * z + v23
      }

      if (PointDiffuse) {
        // DX8Wrapper::Convert_Color_Clamp, as a number of 32 bits with a sign, which needs no memory
        diffuse = (Clamp(PointDiffuse[i * 4 + 3]!) << 24) | (Clamp(PointDiffuse[i * 4]!) << 16) | (Clamp(PointDiffuse[i * 4 + 1]!) << 8) | Clamp(PointDiffuse[i * 4 + 2]!)
      }
      const size = PointSize ? PointSize[i]! : this.DefaultPointSize
      const corners = (PointOrientation ? PointOrientation[i]! : this.DefaultPointOrientation) * 8
      const frame = ((PointFrame ? PointFrame[i]! : this.DefaultPointFrame) & frame_mask) * 8
      for (let corner = 0; corner < 8; corner += 2, at += SIZE) {
        const cx = x + offsets[corners + corner]! * size
        const cy = y + offsets[corners + corner + 1]! * size
        if (!is_flat) {
          f32[at] = cx
          f32[at + 1] = cy
          f32[at + 2] = z
        } else {
          // It lies flat on the ground: the corners go through the view transform, not the point.
          f32[at] = v00 * cx + v01 * cy + v02 * z + v03
          f32[at + 1] = v10 * cx + v11 * cy + v12 * z + v13
          f32[at + 2] = v20 * cx + v21 * cy + v22 * z + v23
        }
        u32[at + DIFFUSE] = diffuse
        f32[at + U1] = uvs[frame + corner]!
        f32[at + V1] = uvs[frame + corner + 1]!
      }
    }
  }

  /** Called by WW3D::Init. */
  static _Init(): void {
    const quad_locs = [-0.5, 0.5, -0.5, -0.5, 0.5, -0.5, 0.5, 0.5]
    const quad_uvs = [0, 0, 0, 1, 1, 1, 1, 0]

    let angle = 0 // In radians
    const angle_step = fround(fround(WWMATH_PI * 2) / 256)
    for (let i = 0; i < 256; i++) {
      const c = WWMath.Fast_Cos(angle)
      const s = WWMath.Fast_Sin(angle)
      const ground_angle = fround((i / 255) * 2 * WWMATH_PI)
      const gc = WWMath.Cosf(ground_angle)
      const gs = WWMath.Sinf(ground_angle)
      for (let j = 0; j < 4; j++) {
        const x = quad_locs[j * 2]!
        const y = quad_locs[j * 2 + 1]!
        _QuadVertexLocationOrientationTable[i * 8 + j * 2] = x * c - y * s
        _QuadVertexLocationOrientationTable[i * 8 + j * 2 + 1] = x * s + y * c
        // The corners stand at X + Y, X - Y, -X - Y and -X + Y of the axes X = (c, -s) and Y = (s, c).
        const along = j < 2 ? 1 : -1
        const across = j === 0 || j === 3 ? 1 : -1
        _GroundVertexLocationOrientationTable[i * 8 + j * 2] = along * gc + across * gs
        _GroundVertexLocationOrientationTable[i * 8 + j * 2 + 1] = -along * gs + across * gc
      }
      angle = fround(angle + angle_step)
    }

    for (let i = 0; i < 5; i++) {
      const rows = 1 << i
      const table = (_QuadVertexUVFrameTable[i] = new Float32Array(rows * rows * 8))
      let at = 0
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < rows; column++) {
          for (let j = 0; j < 8; j += 2) {
            table[at++] = (column + quad_uvs[j]!) / rows
            table[at++] = (row + quad_uvs[j + 1]!) / rows
          }
        }
      }
    }

    Static.Quads = new DX8IndexBufferClass(MAX_QUAD_IB_SIZE)
    Static.SortingQuads = new SortingIndexBufferClass(MAX_QUAD_IB_SIZE)
    Fill_Quads(Static.Quads)
    Fill_Quads(Static.SortingQuads)
    Static.PointMaterial = VertexMaterialClass.Get_Preset(VertexMaterialClass_PresetType.PRELIT_DIFFUSE)
  }

  /** Called by WW3D::Shutdown. */
  static _Shutdown(): void {
    Static.Quads?.Release_Ref()
    Static.SortingQuads?.Release_Ref()
    Static.Quads = null
    Static.SortingQuads = null
    Static.PointMaterial = null
  }
}
