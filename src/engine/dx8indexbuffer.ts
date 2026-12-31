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

// Translated to TypeScript and changed: dx8indexbuffer.cpp and dx8indexbuffer.h. Left out: Copy, which nobody calls, and IndexBufferExceptionFunc, which only kept a compiler from removing a try.
//
// How indices are written, with the locks as in dx8vertexbuffer.ts:
//
//     const lock = new IndexBufferClass_WriteLockClass(ib)
//     const { u16, offset } = lock.Get_Index_Array()
//     let index = offset >> 1
//     for (...) { u16[index++] = a; u16[index++] = b; u16[index++] = c }
//     lock.destroy()

import {
  BUFFER_TYPE_DX8, BUFFER_TYPE_DYNAMIC_DX8, BUFFER_TYPE_SORTING, D3DFMT_INDEX16, D3DLOCK_DISCARD, D3DLOCK_NOOVERWRITE, D3DPOINTER, D3DPOOL_DEFAULT, D3DPOOL_MANAGED, D3DUSAGE_DYNAMIC,
  D3DUSAGE_NPATCHES, D3DUSAGE_SOFTWAREPROCESSING, D3DUSAGE_WRITEONLY, DX8Wrapper, DX8_ErrorCode, type IDirect3DIndexBuffer8, RefCountClass, SUCCEEDED, TextureBaseClass, WW3D, ref,
} from './all.ts'

const DEFAULT_IB_SIZE = 5000
/** See SORTING_VERTEX_ARRAY_SIZE. */
const SORTING_INDEX_ARRAY_SIZE = 65535
const MAX_RETIRED_SORTING_INDEX_ARRAYS = 16

let _DynamicSortingIndexArray: SortingIndexBufferClass | null = null
let _DynamicSortingIndexArrayOffset = 0
const _RetiredSortingIndexArrays: SortingIndexBufferClass[] = []

let _DynamicDX8IndexBuffer: DX8IndexBufferClass | null = null
let _DynamicDX8IndexBufferSize = DEFAULT_IB_SIZE
let _DynamicDX8IndexBufferOffset = 0

/** The base of DX8IndexBufferClass and SortingIndexBufferClass. */
export abstract class IndexBufferClass extends RefCountClass {
  private engine_refs = 0
  /** number of indices */
  protected declare readonly index_count: number
  protected declare readonly type: number
  /** What a lock gives out. One is enough, since a buffer is locked once at a time. */
  readonly Locked = new D3DPOINTER()

  constructor(type: number, index_count: number) {
    super()
    this.type = type
    this.index_count = index_count
  }

  Get_Index_Count(): number { return this.index_count }
  Type(): number { return this.type }

  Add_Engine_Ref(): void { this.engine_refs++ }
  Release_Engine_Ref(): void { this.engine_refs-- }
}

abstract class IndexBufferLockClass {
  protected declare readonly index_buffer: IndexBufferClass
  protected declare readonly indices: D3DPOINTER

  constructor(index_buffer: IndexBufferClass) {
    this.index_buffer = index_buffer
    this.indices = index_buffer.Locked
    index_buffer.Add_Ref()
  }
  /** Of 16 bits each. */
  Get_Index_Array(): D3DPOINTER { return this.indices }

  destroy(): void {
    if (this.index_buffer instanceof DX8IndexBufferClass) DX8_ErrorCode(this.index_buffer.Get_DX8_Index_Buffer().Unlock())
    this.index_buffer.Release_Ref()
  }
}

export class IndexBufferClass_WriteLockClass extends IndexBufferLockClass {
  constructor(index_buffer: IndexBufferClass, flags = 0) {
    super(index_buffer)
    if (index_buffer instanceof DX8IndexBufferClass) DX8_ErrorCode(index_buffer.Get_DX8_Index_Buffer().Lock(0, index_buffer.Get_Index_Count() * 2, this.indices, flags))
    else if (index_buffer instanceof SortingIndexBufferClass) this.indices.set(index_buffer.index_buffer)
  }
}

export class IndexBufferClass_AppendLockClass extends IndexBufferLockClass {
  constructor(index_buffer: IndexBufferClass, start_index: number, index_range: number) {
    super(index_buffer)
    if (index_buffer instanceof DX8IndexBufferClass) DX8_ErrorCode(index_buffer.Get_DX8_Index_Buffer().Lock(start_index * 2, index_range * 2, this.indices, 0))
    else if (index_buffer instanceof SortingIndexBufferClass) this.indices.set(index_buffer.index_buffer, start_index * 2)
  }
}

export const DX8IndexBufferClass_UsageType = { USAGE_DEFAULT: 0, USAGE_DYNAMIC: 1, USAGE_SOFTWAREPROCESSING: 2, USAGE_NPATCHES: 4 } as const
/** The usages together. */
export type DX8IndexBufferClass_UsageType = number
const { USAGE_DEFAULT, USAGE_DYNAMIC, USAGE_SOFTWAREPROCESSING, USAGE_NPATCHES } = DX8IndexBufferClass_UsageType

/** This class wraps a DX8 index buffer. */
export class DX8IndexBufferClass extends IndexBufferClass {
  /** actual dx8 index buffer */
  private declare readonly index_buffer: IDirect3DIndexBuffer8

  constructor(index_count: number, usage: DX8IndexBufferClass_UsageType = USAGE_DEFAULT) {
    super(BUFFER_TYPE_DX8, index_count)
    let usage_flags =
      D3DUSAGE_WRITEONLY |
      (usage & USAGE_DYNAMIC ? D3DUSAGE_DYNAMIC : 0) |
      (usage & USAGE_NPATCHES ? D3DUSAGE_NPATCHES : 0) |
      (usage & USAGE_SOFTWAREPROCESSING ? D3DUSAGE_SOFTWAREPROCESSING : 0)
    if (!DX8Wrapper.Get_Current_Caps().Support_TnL()) usage_flags |= D3DUSAGE_SOFTWAREPROCESSING

    const index_buffer = ref<IDirect3DIndexBuffer8 | null>(null)
    const create = (): number =>
      DX8Wrapper._Get_D3D_Device8().CreateIndexBuffer(2 * index_count, usage_flags, D3DFMT_INDEX16, usage & USAGE_DYNAMIC ? D3DPOOL_DEFAULT : D3DPOOL_MANAGED, index_buffer)
    let result = create()
    if (!SUCCEEDED(result)) {
      // Index buffer creation failed, so try releasing least used textures and flushing the mesh cache.

      // Free all textures that haven't been used in the last 5 seconds
      TextureBaseClass.Invalidate_Old_Unused_Textures(5000)

      // Invalidate the mesh cache
      WW3D._Invalidate_Mesh_Cache()

      result = create()
      // If it still fails it is fatal
      DX8_ErrorCode(result)
    }
    this.index_buffer = index_buffer.value!
  }
  override destroy(): void { this.index_buffer.Release() }

  Get_DX8_Index_Buffer(): IDirect3DIndexBuffer8 { return this.index_buffer }
}

export class SortingIndexBufferClass extends IndexBufferClass {
  declare readonly index_buffer: D3DPOINTER

  constructor(index_count: number) {
    super(BUFFER_TYPE_SORTING, index_count)
    this.index_buffer = new D3DPOINTER().alloc(index_count * 2)
  }
}

export class DynamicIBAccessClass {
  private declare readonly Type: number
  private declare readonly IndexCount: number
  /** in indices */
  IndexBufferOffset = 0
  declare IndexBuffer: IndexBufferClass

  /** type is BUFFER_TYPE_DYNAMIC_DX8 or BUFFER_TYPE_DYNAMIC_SORTING. */
  constructor(type: number, index_count: number) {
    this.Type = type
    this.IndexCount = index_count
    this.IndexBuffer = type === BUFFER_TYPE_DYNAMIC_DX8 ? this.Allocate_DX8_Dynamic_Buffer() : this.Allocate_Sorting_Dynamic_Buffer()
    this.IndexBuffer.Add_Ref()
  }

  destroy(): void {
    this.IndexBuffer.Release_Ref()
    if (this.Type === BUFFER_TYPE_DYNAMIC_DX8) _DynamicDX8IndexBufferOffset += this.IndexCount
    else _DynamicSortingIndexArrayOffset += this.IndexCount
  }

  Get_Type(): number { return this.Type }
  Get_Index_Count(): number { return this.IndexCount }

  /** Call at the end of the execution, or at whatever time you wish to release the recycled dynamic index buffer. */
  static _Deinit(): void {
    _DynamicDX8IndexBuffer?.Release_Ref()
    _DynamicDX8IndexBuffer = null
    _DynamicDX8IndexBufferSize = DEFAULT_IB_SIZE
    _DynamicDX8IndexBufferOffset = 0

    _DynamicSortingIndexArray?.Release_Ref()
    _DynamicSortingIndexArray = null
    for (const array of _RetiredSortingIndexArrays) array.Release_Ref()
    _RetiredSortingIndexArrays.length = 0
    _DynamicSortingIndexArrayOffset = 0
  }

  static _Reset(frame_changed: boolean): void {
    _DynamicSortingIndexArrayOffset = 0
    if (frame_changed) _DynamicDX8IndexBufferOffset = 0
  }

  /** current size of dynamic index buffer */
  static Get_Default_Index_Count(): number { return _DynamicDX8IndexBufferSize }

  private Allocate_DX8_Dynamic_Buffer(): IndexBufferClass {
    // If requesting more indices than dynamic index buffer can fit, delete the ib
    // and adjust the size to the new count.
    if (this.IndexCount > _DynamicDX8IndexBufferSize) {
      _DynamicDX8IndexBuffer?.Release_Ref()
      _DynamicDX8IndexBuffer = null
      _DynamicDX8IndexBufferSize = this.IndexCount
    }

    // Create a new ib if one doesn't exist currently
    if (!_DynamicDX8IndexBuffer) {
      let usage: DX8IndexBufferClass_UsageType = USAGE_DYNAMIC
      if (DX8Wrapper.Get_Current_Caps().Support_NPatches()) usage |= USAGE_NPATCHES
      _DynamicDX8IndexBuffer = new DX8IndexBufferClass(_DynamicDX8IndexBufferSize, usage)
      _DynamicDX8IndexBufferOffset = 0
    }

    // Any room at the end of the buffer?
    if (this.IndexCount + _DynamicDX8IndexBufferOffset > _DynamicDX8IndexBufferSize) _DynamicDX8IndexBufferOffset = 0

    this.IndexBufferOffset = _DynamicDX8IndexBufferOffset
    return _DynamicDX8IndexBuffer
  }

  private Allocate_Sorting_Dynamic_Buffer(): IndexBufferClass {
    if (_DynamicSortingIndexArray && _DynamicSortingIndexArrayOffset + this.IndexCount > SORTING_INDEX_ARRAY_SIZE) {
      if (_RetiredSortingIndexArrays.length < MAX_RETIRED_SORTING_INDEX_ARRAYS) _RetiredSortingIndexArrays.push(_DynamicSortingIndexArray)
      else _DynamicSortingIndexArray.Release_Ref()
      _DynamicSortingIndexArray = null
    }

    if (!_DynamicSortingIndexArray) {
      const free = _RetiredSortingIndexArrays.findIndex(array => array.Num_Refs() === 1)
      _DynamicSortingIndexArray = free >= 0 ? _RetiredSortingIndexArrays.splice(free, 1)[0]! : new SortingIndexBufferClass(SORTING_INDEX_ARRAY_SIZE)
      _DynamicSortingIndexArrayOffset = 0
    }

    this.IndexBufferOffset = _DynamicSortingIndexArrayOffset
    return _DynamicSortingIndexArray
  }
}

/** To lock the index buffer, create an instance of this. destroy() unlocks. */
export class DynamicIBAccessClass_WriteLockClass {
  private declare readonly DynamicIBAccess: DynamicIBAccessClass
  private declare readonly Indices: D3DPOINTER

  constructor(ib_access: DynamicIBAccessClass) {
    this.DynamicIBAccess = ib_access
    const { IndexBuffer, IndexBufferOffset } = ib_access
    IndexBuffer.Add_Ref()
    this.Indices = IndexBuffer.Locked
    if (IndexBuffer instanceof DX8IndexBufferClass) {
      DX8_ErrorCode(IndexBuffer.Get_DX8_Index_Buffer().Lock(IndexBufferOffset * 2, ib_access.Get_Index_Count() * 2, this.Indices, !IndexBufferOffset ? D3DLOCK_DISCARD : D3DLOCK_NOOVERWRITE))
    } else if (IndexBuffer instanceof SortingIndexBufferClass) this.Indices.set(IndexBuffer.index_buffer, IndexBufferOffset * 2)
  }
  destroy(): void {
    const { IndexBuffer } = this.DynamicIBAccess
    if (IndexBuffer instanceof DX8IndexBufferClass) DX8_ErrorCode(IndexBuffer.Get_DX8_Index_Buffer().Unlock())
    IndexBuffer.Release_Ref()
  }

  /** Of 16 bits each. */
  Get_Index_Array(): D3DPOINTER { return this.Indices }
}
