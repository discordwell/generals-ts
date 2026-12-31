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

// Translated to TypeScript and changed: dx8vertexbuffer.cpp and dx8vertexbuffer.h. Left out: the constructors that copy vertices, and Copy, which nobody calls.
//
// How vertices are written. A buffer is one piece of memory, and a lock gives a D3DPOINTER: views of all of it as f32 and u32, and offset, the byte where the locked part begins.
// No object is made for a vertex. The numbers in the formats of dx8fvf.ts (VertexFormatXYZDUV1 and so on) are the places of the fields.
//
// 1. A buffer of one's own. `{ VertexBufferClass::WriteLockClass lock(vb); VertexFormatXYZDUV1 *verts = (VertexFormatXYZDUV1*)lock.Get_Vertex_Array(); ... }` of the C++ is
//
//     const vb = new DX8VertexBufferClass(DX8_FVF_XYZDUV1, count, DX8VertexBufferClass_UsageType.USAGE_DYNAMIC)
//     const lock = new VertexBufferClass_WriteLockClass(vb)
//     const { f32, u32, offset } = lock.Get_Vertex_Array()
//     for (let i = 0, v = offset >> 2; i < count; i++, v += VertexFormatXYZDUV1.SIZE) {
//       f32[v] = x
//       f32[v + 1] = y
//       f32[v + 2] = z
//       u32[v + VertexFormatXYZDUV1.diffuse] = 0xff000000 | (red << 16) | (green << 8) | blue
//       f32[v + VertexFormatXYZDUV1.u1] = u
//       f32[v + VertexFormatXYZDUV1.v1] = w
//     }
//     lock.destroy() // the } of the C++: without it nothing reaches the graphics card
//
//    new VertexBufferClass_AppendLockClass(vb, first, count) locks a part. The views are the same as before, offset is where the part begins.
//
// 2. The buffer that everybody shares, for vertices that are drawn once. They are XYZNDUV2.
//
//     const vb_access = new DynamicVBAccessClass(BUFFER_TYPE_DYNAMIC_DX8, dynamic_fvf_type, count)
//     const lock = new DynamicVBAccessClass_WriteLockClass(vb_access)
//     const { f32, u32, offset } = lock.Get_Formatted_Vertex_Array()
//     ... v += VertexFormatXYZNDUV2.SIZE, as above
//     lock.destroy()
//     DX8Wrapper.Set_Vertex_Buffer_DynamicVBAccessClass(vb_access)
//     ... draw
//     vb_access.destroy() // gives the vertices back: the next one writes behind them
//
// Indices are the same with u16: see dx8indexbuffer.ts.

import {
  BUFFER_TYPE_DX8, BUFFER_TYPE_DYNAMIC_DX8, BUFFER_TYPE_SORTING, D3DFVF_DIFFUSE, D3DFVF_NORMAL, D3DFVF_TEX2, D3DFVF_XYZ, D3DLOCK_DISCARD, D3DLOCK_NOOVERWRITE, D3DLOCK_NOSYSLOCK,
  D3DPOINTER, D3DPOOL_DEFAULT, D3DPOOL_MANAGED, D3DUSAGE_DYNAMIC, D3DUSAGE_NPATCHES, D3DUSAGE_SOFTWAREPROCESSING, D3DUSAGE_WRITEONLY, DX8Wrapper, DX8_ErrorCode, FVFInfoClass,
  type IDirect3DVertexBuffer8, RefCountClass, SUCCEEDED, TextureBaseClass, WW3D, ref,
} from './all.ts'

export const dynamic_fvf_type = D3DFVF_XYZ | D3DFVF_NORMAL | D3DFVF_TEX2 | D3DFVF_DIFFUSE

const DEFAULT_VB_SIZE = 5000
/** The arrays for sorting are as large as they can get, and a full one is put aside until nobody draws from it any more. In the release a full array wrapped around: the reference repaired that. */
const SORTING_VERTEX_ARRAY_SIZE = 65535
const MAX_RETIRED_SORTING_VERTEX_ARRAYS = 16

let _DynamicSortingVertexArray: SortingVertexBufferClass | null = null
let _DynamicSortingVertexArrayOffset = 0
const _RetiredSortingVertexArrays: SortingVertexBufferClass[] = []

let _DynamicDX8VertexBuffer: DX8VertexBufferClass | null = null
let _DynamicDX8VertexBufferSize = DEFAULT_VB_SIZE
let _DynamicDX8VertexBufferOffset = 0

/** The base of DX8VertexBufferClass and SortingVertexBufferClass. */
export abstract class VertexBufferClass extends RefCountClass {
  protected declare readonly type: number
  protected declare readonly VertexCount: number
  private engine_refs = 0
  protected declare readonly fvf_info: FVFInfoClass
  /** What a lock gives out. One is enough, since a buffer is locked once at a time. */
  readonly Locked = new D3DPOINTER()

  constructor(type: number, FVF: number, vertex_count: number, vertex_size = 0) {
    super()
    this.type = type
    this.VertexCount = vertex_count
    this.fvf_info = new FVFInfoClass(FVF, vertex_size)
  }

  FVF_Info(): FVFInfoClass { return this.fvf_info }
  Get_Vertex_Count(): number { return this.VertexCount }
  Type(): number { return this.type }

  Add_Engine_Ref(): void { this.engine_refs++ }
  Release_Engine_Ref(): void { this.engine_refs-- }
}

export abstract class VertexBufferLockClass {
  protected declare readonly VertexBuffer: VertexBufferClass
  protected declare readonly Vertices: D3DPOINTER

  constructor(vertex_buffer: VertexBufferClass) {
    this.VertexBuffer = vertex_buffer
    this.Vertices = vertex_buffer.Locked
    vertex_buffer.Add_Ref()
  }
  Get_Vertex_Array(): D3DPOINTER { return this.Vertices }

  destroy(): void {
    if (this.VertexBuffer instanceof DX8VertexBufferClass) DX8_ErrorCode(this.VertexBuffer.Get_DX8_Vertex_Buffer().Unlock())
    this.VertexBuffer.Release_Ref()
  }
}

export class VertexBufferClass_WriteLockClass extends VertexBufferLockClass {
  constructor(vertex_buffer: VertexBufferClass, flags = 0) {
    super(vertex_buffer)
    if (vertex_buffer instanceof DX8VertexBufferClass) DX8_ErrorCode(vertex_buffer.Get_DX8_Vertex_Buffer().Lock(0, 0, this.Vertices, flags))
    else if (vertex_buffer instanceof SortingVertexBufferClass) this.Vertices.set(vertex_buffer.VertexBuffer)
  }
}

export class VertexBufferClass_AppendLockClass extends VertexBufferLockClass {
  constructor(vertex_buffer: VertexBufferClass, start_index: number, index_range: number) {
    super(vertex_buffer)
    const size = vertex_buffer.FVF_Info().Get_FVF_Size()
    if (vertex_buffer instanceof DX8VertexBufferClass) DX8_ErrorCode(vertex_buffer.Get_DX8_Vertex_Buffer().Lock(start_index * size, index_range * size, this.Vertices, 0))
    else if (vertex_buffer instanceof SortingVertexBufferClass) this.Vertices.set(vertex_buffer.VertexBuffer, start_index * size)
  }
}

export const DX8VertexBufferClass_UsageType = { USAGE_DEFAULT: 0, USAGE_DYNAMIC: 1, USAGE_SOFTWAREPROCESSING: 2, USAGE_NPATCHES: 4 } as const
/** The usages together. */
export type DX8VertexBufferClass_UsageType = number
const { USAGE_DEFAULT, USAGE_DYNAMIC, USAGE_SOFTWAREPROCESSING, USAGE_NPATCHES } = DX8VertexBufferClass_UsageType

/** This class wraps a DX8 vertex buffer. Use the lock objects to modify or append to the vertex buffer. */
export class DX8VertexBufferClass extends VertexBufferClass {
  protected declare readonly VertexBuffer: IDirect3DVertexBuffer8

  /** Vertex size not used with FVF formats */
  constructor(FVF: number, VertexCount: number, usage: DX8VertexBufferClass_UsageType = USAGE_DEFAULT, vertex_size = 0) {
    super(BUFFER_TYPE_DX8, FVF, VertexCount, vertex_size)
    this.VertexBuffer = this.Create_Vertex_Buffer(usage)
  }
  override destroy(): void { this.VertexBuffer.Release() }

  Get_DX8_Vertex_Buffer(): IDirect3DVertexBuffer8 { return this.VertexBuffer }

  private Create_Vertex_Buffer(usage: DX8VertexBufferClass_UsageType): IDirect3DVertexBuffer8 {
    let usage_flags =
      D3DUSAGE_WRITEONLY |
      (usage & USAGE_DYNAMIC ? D3DUSAGE_DYNAMIC : 0) |
      (usage & USAGE_NPATCHES ? D3DUSAGE_NPATCHES : 0) |
      (usage & USAGE_SOFTWAREPROCESSING ? D3DUSAGE_SOFTWAREPROCESSING : 0)
    if (!DX8Wrapper.Get_Current_Caps().Support_TnL()) usage_flags |= D3DUSAGE_SOFTWAREPROCESSING

    const device = DX8Wrapper._Get_D3D_Device8()
    const VertexBuffer = ref<IDirect3DVertexBuffer8 | null>(null)
    const create = (): number =>
      device.CreateVertexBuffer(
        this.FVF_Info().Get_FVF_Size() * this.VertexCount, usage_flags, this.FVF_Info().Get_FVF(), usage & USAGE_DYNAMIC ? D3DPOOL_DEFAULT : D3DPOOL_MANAGED, VertexBuffer,
      )
    let result = create()
    if (!SUCCEEDED(result)) {
      // Vertex buffer creation failed, so try releasing least used textures and flushing the mesh cache.

      // Free all textures that haven't been used in the last 5 seconds
      TextureBaseClass.Invalidate_Old_Unused_Textures(5000)

      // Invalidate the mesh cache
      WW3D._Invalidate_Mesh_Cache()
      device.ResourceManagerDiscardBytes(0)

      result = create()
      // If it still fails it is fatal
      DX8_ErrorCode(result)
    }
    return VertexBuffer.value!
  }
}

/** This class acts as a vertex buffer for the vertices that need to be passed to alpha renderer. */
export class SortingVertexBufferClass extends VertexBufferClass {
  /** VertexFormatXYZNDUV2 */
  declare readonly VertexBuffer: D3DPOINTER

  constructor(VertexCount: number) {
    super(BUFFER_TYPE_SORTING, dynamic_fvf_type, VertexCount)
    this.VertexBuffer = new D3DPOINTER().alloc(this.fvf_info.Get_FVF_Size() * VertexCount)
  }
}

const _DynamicFVFInfo = new FVFInfoClass(dynamic_fvf_type)

/**
 * Dynamic vertex buffer access is a wrapper to a single cycled dynamic vertex buffer.
 * DynamicVBAccess gains an access to the dynamic vertex buffer and only one of these is allowed at any one time.
 */
export class DynamicVBAccessClass {
  private declare readonly Type: number
  private declare readonly VertexCount: number
  /** in vertices */
  VertexBufferOffset = 0
  declare VertexBuffer: VertexBufferClass

  /** Type is BUFFER_TYPE_DYNAMIC_DX8 or BUFFER_TYPE_DYNAMIC_SORTING, fvf only dynamic_fvf_type. */
  constructor(type: number, _fvf: number, vertex_count: number) {
    this.Type = type
    this.VertexCount = vertex_count
    this.VertexBuffer = type === BUFFER_TYPE_DYNAMIC_DX8 ? this.Allocate_DX8_Dynamic_Buffer() : this.Allocate_Sorting_Dynamic_Buffer()
    this.VertexBuffer.Add_Ref()
  }

  destroy(): void {
    if (this.Type === BUFFER_TYPE_DYNAMIC_DX8) _DynamicDX8VertexBufferOffset += this.VertexCount
    else _DynamicSortingVertexArrayOffset += this.VertexCount
    this.VertexBuffer.Release_Ref()
  }

  FVF_Info(): FVFInfoClass { return _DynamicFVFInfo }
  Get_Type(): number { return this.Type }
  Get_Vertex_Count(): number { return this.VertexCount }

  /** Call at the end of the execution, or at whatever time you wish to release the recycled dynamic vertex buffer. */
  static _Deinit(): void {
    _DynamicDX8VertexBuffer?.Release_Ref()
    _DynamicDX8VertexBuffer = null
    _DynamicDX8VertexBufferSize = DEFAULT_VB_SIZE
    _DynamicDX8VertexBufferOffset = 0

    _DynamicSortingVertexArray?.Release_Ref()
    _DynamicSortingVertexArray = null
    for (const array of _RetiredSortingVertexArrays) array.Release_Ref()
    _RetiredSortingVertexArrays.length = 0
    _DynamicSortingVertexArrayOffset = 0
  }

  static _Reset(frame_changed: boolean): void {
    _DynamicSortingVertexArrayOffset = 0
    if (frame_changed) _DynamicDX8VertexBufferOffset = 0
  }

  /** current size of dynamic vertex buffer */
  static Get_Default_Vertex_Count(): number { return _DynamicDX8VertexBufferSize }

  private Allocate_DX8_Dynamic_Buffer(): VertexBufferClass {
    // If requesting more vertices than dynamic vertex buffer can fit, delete the vb
    // and adjust the size to the new count.
    if (this.VertexCount > _DynamicDX8VertexBufferSize) {
      _DynamicDX8VertexBuffer?.Release_Ref()
      _DynamicDX8VertexBuffer = null
      _DynamicDX8VertexBufferSize = this.VertexCount
    }

    // Create a new vb if one doesn't exist currently
    if (!_DynamicDX8VertexBuffer) {
      let usage: DX8VertexBufferClass_UsageType = USAGE_DYNAMIC
      if (DX8Wrapper.Get_Current_Caps().Support_NPatches()) usage |= USAGE_NPATCHES
      _DynamicDX8VertexBuffer = new DX8VertexBufferClass(dynamic_fvf_type, _DynamicDX8VertexBufferSize, usage)
      _DynamicDX8VertexBufferOffset = 0
    }

    // Any room at the end of the buffer?
    if (this.VertexCount + _DynamicDX8VertexBufferOffset > _DynamicDX8VertexBufferSize) _DynamicDX8VertexBufferOffset = 0

    this.VertexBufferOffset = _DynamicDX8VertexBufferOffset
    return _DynamicDX8VertexBuffer
  }

  private Allocate_Sorting_Dynamic_Buffer(): VertexBufferClass {
    if (_DynamicSortingVertexArray && _DynamicSortingVertexArrayOffset + this.VertexCount > SORTING_VERTEX_ARRAY_SIZE) {
      if (_RetiredSortingVertexArrays.length < MAX_RETIRED_SORTING_VERTEX_ARRAYS) _RetiredSortingVertexArrays.push(_DynamicSortingVertexArray)
      else _DynamicSortingVertexArray.Release_Ref()
      _DynamicSortingVertexArray = null
    }

    if (!_DynamicSortingVertexArray) {
      const free = _RetiredSortingVertexArrays.findIndex(array => array.Num_Refs() === 1)
      _DynamicSortingVertexArray = free >= 0 ? _RetiredSortingVertexArrays.splice(free, 1)[0]! : new SortingVertexBufferClass(SORTING_VERTEX_ARRAY_SIZE)
      _DynamicSortingVertexArrayOffset = 0
    }

    this.VertexBufferOffset = _DynamicSortingVertexArrayOffset
    return _DynamicSortingVertexArray
  }
}

/** To lock the vertex buffer, create an instance of this. destroy() unlocks. */
export class DynamicVBAccessClass_WriteLockClass {
  private declare readonly DynamicVBAccess: DynamicVBAccessClass
  private declare readonly Vertices: D3DPOINTER

  constructor(vb_access: DynamicVBAccessClass) {
    this.DynamicVBAccess = vb_access
    const { VertexBuffer, VertexBufferOffset } = vb_access
    this.Vertices = VertexBuffer.Locked
    const size = VertexBuffer.FVF_Info().Get_FVF_Size()
    if (VertexBuffer instanceof DX8VertexBufferClass) {
      // Lock with discard contents if the buffer offset is zero
      DX8_ErrorCode(VertexBuffer.Get_DX8_Vertex_Buffer().Lock(
        VertexBufferOffset * size, vb_access.Get_Vertex_Count() * size, this.Vertices, D3DLOCK_NOSYSLOCK | (!VertexBufferOffset ? D3DLOCK_DISCARD : D3DLOCK_NOOVERWRITE),
      ))
    } else if (VertexBuffer instanceof SortingVertexBufferClass) this.Vertices.set(VertexBuffer.VertexBuffer, VertexBufferOffset * size)
  }
  destroy(): void {
    const { VertexBuffer } = this.DynamicVBAccess
    if (VertexBuffer instanceof DX8VertexBufferClass) DX8_ErrorCode(VertexBuffer.Get_DX8_Vertex_Buffer().Unlock())
  }

  /** The first vertex you can write into: VertexFormatXYZNDUV2. */
  Get_Formatted_Vertex_Array(): D3DPOINTER { return this.Vertices }
}
