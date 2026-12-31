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

// Translated to TypeScript and changed: W3DBufferManager.cpp and W3DBufferManager.h. TheW3DBufferManager is in G.
//
// As in the reference there are twice as many slots and buffers, and a slot is refused that is too large or beyond the last one, where the original writes behind its
// arrays. Slots and buffers are made when they are first needed.

import {
  D3DFVF_DIFFUSE, D3DFVF_NORMAL, D3DFVF_TEX1, D3DFVF_TEX2, D3DFVF_XYZ, D3DFVF_XYZRHW, DX8IndexBufferClass, DX8IndexBufferClass_UsageType, DX8VertexBufferClass,
  DX8VertexBufferClass_UsageType, type Int,
} from './all.ts'

/** number of different sized VB slots allowed. */
const MAX_VB_SIZES = 128
/** minimum number of vertices allocated per slot (power of 2). See also MIN_SLOT_SIZE_SHIFT. */
const MIN_SLOT_SIZE = 32
/** used for division by MIN_SLOT_SIZE */
const MIN_SLOT_SIZE_SHIFT = 5
/** maximum number of D3D vertex buffers allowed to create per vertex type. */
const MAX_VERTEX_BUFFERS_CREATED = 64
/** this size ends up generating VB's of about 256Kbytes */
const DEFAULT_VERTEX_BUFFER_SIZE = 8192
/** maximum number of slots that can be allocated. */
const MAX_NUMBER_SLOTS = 8192
/** number of different sized IB slots allowed */
const MAX_IB_SIZES = 128
const MAX_INDEX_BUFFERS_CREATED = 64
const DEFAULT_INDEX_BUFFER_SIZE = 32768

/** List of all possible vertex formats available to the game. */
export const W3DBufferManager_VBM_FVF_TYPES = {
  VBM_FVF_XYZ: 0, VBM_FVF_XYZD: 1, VBM_FVF_XYZUV: 2, VBM_FVF_XYZDUV: 3, VBM_FVF_XYZUV2: 4, VBM_FVF_XYZDUV2: 5, VBM_FVF_XYZN: 6, VBM_FVF_XYZND: 7, VBM_FVF_XYZNUV: 8,
  VBM_FVF_XYZNDUV: 9, VBM_FVF_XYZNUV2: 10, VBM_FVF_XYZNDUV2: 11, VBM_FVF_XYZRHW: 12, VBM_FVF_XYZRHWD: 13, VBM_FVF_XYZRHWUV: 14, VBM_FVF_XYZRHWDUV: 15, VBM_FVF_XYZRHWUV2: 16,
  VBM_FVF_XYZRHWDUV2: 17, MAX_FVF: 18,
} as const
export type W3DBufferManager_VBM_FVF_TYPES = (typeof W3DBufferManager_VBM_FVF_TYPES)[keyof typeof W3DBufferManager_VBM_FVF_TYPES]
const { MAX_FVF } = W3DBufferManager_VBM_FVF_TYPES

const FVFTypeIndexList: readonly Int[] = [
  D3DFVF_XYZ,
  D3DFVF_XYZ | D3DFVF_DIFFUSE,
  D3DFVF_XYZ | D3DFVF_TEX1,
  D3DFVF_XYZ | D3DFVF_DIFFUSE | D3DFVF_TEX1,
  D3DFVF_XYZ | D3DFVF_TEX2,
  D3DFVF_XYZ | D3DFVF_DIFFUSE | D3DFVF_TEX2,
  D3DFVF_XYZ | D3DFVF_NORMAL,
  D3DFVF_XYZ | D3DFVF_NORMAL | D3DFVF_DIFFUSE,
  D3DFVF_XYZ | D3DFVF_NORMAL | D3DFVF_TEX1,
  D3DFVF_XYZ | D3DFVF_NORMAL | D3DFVF_DIFFUSE | D3DFVF_TEX1,
  D3DFVF_XYZ | D3DFVF_NORMAL | D3DFVF_TEX2,
  D3DFVF_XYZ | D3DFVF_NORMAL | D3DFVF_DIFFUSE | D3DFVF_TEX2,
  D3DFVF_XYZRHW,
  D3DFVF_XYZRHW | D3DFVF_DIFFUSE,
  D3DFVF_XYZRHW | D3DFVF_TEX1,
  D3DFVF_XYZRHW | D3DFVF_DIFFUSE | D3DFVF_TEX1,
  D3DFVF_XYZRHW | D3DFVF_TEX2,
  D3DFVF_XYZRHW | D3DFVF_DIFFUSE | D3DFVF_TEX2,
]

export class W3DBufferManager_W3DRenderTask {
  /** next rendering task */
  m_nextTask: W3DBufferManager_W3DRenderTask | null = null
}

export class W3DBufferManager_W3DVertexBufferSlot {
  /** number of vertices in slot */
  m_size: Int = 0
  /** index of first vertex within VB */
  m_start: Int = 0
  /** vertex buffer holding this slot. */
  m_VB: W3DBufferManager_W3DVertexBuffer | null = null
  m_prevSameSize: W3DBufferManager_W3DVertexBufferSlot | null = null
  m_nextSameSize: W3DBufferManager_W3DVertexBufferSlot | null = null
  m_prevSameVB: W3DBufferManager_W3DVertexBufferSlot | null = null
  m_nextSameVB: W3DBufferManager_W3DVertexBufferSlot | null = null
}

export class W3DBufferManager_W3DVertexBuffer {
  /** format of vertices in this VB. */
  m_format: W3DBufferManager_VBM_FVF_TYPES = 0
  /** slots inside this vertex buffer being used. */
  m_usedSlots: W3DBufferManager_W3DVertexBufferSlot | null = null
  /** index of vertex at start of unallocated memory. */
  m_startFreeIndex: Int = 0
  /** number of vertices allowed in VB. */
  m_size: Int = 0
  /** next vertex buffer of same type. */
  m_nextVB: W3DBufferManager_W3DVertexBuffer | null = null
  /** actual DX8 vertex buffer interface */
  m_DX8VertexBuffer: DX8VertexBufferClass | null = null
  /** used to help app sort its D3D access by VB. */
  m_renderTaskList: W3DBufferManager_W3DRenderTask | null = null
}

export class W3DBufferManager_W3DIndexBufferSlot {
  /** number of indices in slot */
  m_size: Int = 0
  /** index of first index within IB */
  m_start: Int = 0
  /** index buffer holding this slot. */
  m_IB: W3DBufferManager_W3DIndexBuffer | null = null
  m_prevSameSize: W3DBufferManager_W3DIndexBufferSlot | null = null
  m_nextSameSize: W3DBufferManager_W3DIndexBufferSlot | null = null
  m_prevSameIB: W3DBufferManager_W3DIndexBufferSlot | null = null
  m_nextSameIB: W3DBufferManager_W3DIndexBufferSlot | null = null
}

export class W3DBufferManager_W3DIndexBuffer {
  /** slots inside this index buffer being used. */
  m_usedSlots: W3DBufferManager_W3DIndexBufferSlot | null = null
  /** index of index at start of unallocated memory. */
  m_startFreeIndex: Int = 0
  /** number of indices allowed in IB. */
  m_size: Int = 0
  /** next index buffer. */
  m_nextIB: W3DBufferManager_W3DIndexBuffer | null = null
  /** actual DX8 index buffer interface */
  m_DX8IndexBuffer: DX8IndexBufferClass | null = null
}

/** Hands out parts of vertex and index buffers, and takes them back for others of the same size. */
export class W3DBufferManager {
  /** holds previously allocated slots that are free to fill again. */
  readonly m_W3DVertexBufferSlots: (W3DBufferManager_W3DVertexBufferSlot | null)[][] = Array.from({ length: MAX_FVF }, () => Array.from({ length: MAX_VB_SIZES }, () => null))
  /** holds allocated vertex buffers of each type. */
  readonly m_W3DVertexBuffers: (W3DBufferManager_W3DVertexBuffer | null)[] = Array.from({ length: MAX_FVF }, () => null)
  /** holds slot wrappers, from m_numEmptySlotsAllocated on unallocated ones */
  readonly m_W3DVertexBufferEmptySlots: W3DBufferManager_W3DVertexBufferSlot[] = []
  m_numEmptySlotsAllocated: Int = 0
  /** holds vertex buffer wrappers, from m_numEmptyVertexBuffersAllocated on unallocated ones */
  readonly m_W3DEmptyVertexBuffers: W3DBufferManager_W3DVertexBuffer[] = []
  m_numEmptyVertexBuffersAllocated: Int = 0

  /** holds previously allocated slots that are free to fill again. */
  readonly m_W3DIndexBufferSlots: (W3DBufferManager_W3DIndexBufferSlot | null)[] = Array.from({ length: MAX_IB_SIZES }, () => null)
  /** holds allocated index buffers. */
  m_W3DIndexBuffers: W3DBufferManager_W3DIndexBuffer | null = null
  readonly m_W3DIndexBufferEmptySlots: W3DBufferManager_W3DIndexBufferSlot[] = []
  m_numEmptyIndexSlotsAllocated: Int = 0
  readonly m_W3DEmptyIndexBuffers: W3DBufferManager_W3DIndexBuffer[] = []
  m_numEmptyIndexBuffersAllocated: Int = 0

  destroy(): void {
    this.freeAllSlots()
    this.freeAllBuffers()
  }

  /** translates our vertex format into D3D equivalent */
  static getDX8Format(format: W3DBufferManager_VBM_FVF_TYPES): Int { return FVFTypeIndexList[format]! }

  /** allows iterating over vertex buffers used by manager.  Input of null to get first. */
  getNextVertexBuffer(pVb: W3DBufferManager_W3DVertexBuffer | null, type: W3DBufferManager_VBM_FVF_TYPES): W3DBufferManager_W3DVertexBuffer | null {
    if (pVb === null) return this.m_W3DVertexBuffers[type]!
    return pVb.m_nextVB
  }

  /** release all slots to pool. */
  freeAllSlots(): void {
    for (let i = 0; i < MAX_FVF; i++) {
      for (let j = 0; j < MAX_VB_SIZES; j++) {
        // Release all slots allocated for each size
        let vbSlot = this.m_W3DVertexBufferSlots[i]![j]!
        while (vbSlot) {
          if (vbSlot.m_prevSameVB) vbSlot.m_prevSameVB.m_nextSameVB = vbSlot.m_nextSameVB
          else vbSlot.m_VB!.m_usedSlots = null

          if (vbSlot.m_nextSameVB) vbSlot.m_nextSameVB.m_prevSameVB = vbSlot.m_prevSameVB
          vbSlot = vbSlot.m_nextSameSize!
          this.m_numEmptySlotsAllocated--
        }
        this.m_W3DVertexBufferSlots[i]![j] = null
      }
    }

    for (let j = 0; j < MAX_IB_SIZES; j++) {
      // Release all slots allocated for each size
      let ibSlot = this.m_W3DIndexBufferSlots[j]!
      while (ibSlot) {
        if (ibSlot.m_prevSameIB) ibSlot.m_prevSameIB.m_nextSameIB = ibSlot.m_nextSameIB
        else ibSlot.m_IB!.m_usedSlots = null

        if (ibSlot.m_nextSameIB) ibSlot.m_nextSameIB.m_prevSameIB = ibSlot.m_prevSameIB
        ibSlot = ibSlot.m_nextSameSize!
        this.m_numEmptyIndexSlotsAllocated--
      }
      this.m_W3DIndexBufferSlots[j] = null
    }
  }

  /** release all vertex buffers to pool. */
  freeAllBuffers(): void {
    // Make sure all slots are free
    this.freeAllSlots()

    for (let i = 0; i < MAX_FVF; i++) {
      for (let vb = this.m_W3DVertexBuffers[i]!; vb; vb = vb.m_nextVB!) {
        vb.m_DX8VertexBuffer?.Release_Ref()
        vb.m_DX8VertexBuffer = null
        this.m_numEmptyVertexBuffersAllocated--
      }
      this.m_W3DVertexBuffers[i] = null
    }

    for (let ib = this.m_W3DIndexBuffers; ib; ib = ib.m_nextIB) {
      ib.m_DX8IndexBuffer?.Release_Ref()
      ib.m_DX8IndexBuffer = null
      this.m_numEmptyIndexBuffersAllocated--
    }
    this.m_W3DIndexBuffers = null
  }

  /** release D3D/W3D resources. */
  ReleaseResources(): void {
    for (let i = 0; i < MAX_FVF; i++) {
      for (let vb = this.m_W3DVertexBuffers[i]!; vb; vb = vb.m_nextVB!) {
        vb.m_DX8VertexBuffer?.Release_Ref()
        vb.m_DX8VertexBuffer = null
      }
    }

    for (let ib = this.m_W3DIndexBuffers; ib; ib = ib.m_nextIB) {
      ib.m_DX8IndexBuffer?.Release_Ref()
      ib.m_DX8IndexBuffer = null
    }
  }

  /** reaquire D3D/W3D resources. */
  ReAcquireResources(): boolean {
    for (let i = 0; i < MAX_FVF; i++) {
      for (let vb = this.m_W3DVertexBuffers[i]!; vb; vb = vb.m_nextVB!) {
        vb.m_DX8VertexBuffer = new DX8VertexBufferClass(FVFTypeIndexList[vb.m_format]!, vb.m_size, DX8VertexBufferClass_UsageType.USAGE_DEFAULT)
      }
    }

    for (let ib = this.m_W3DIndexBuffers; ib; ib = ib.m_nextIB) {
      ib.m_DX8IndexBuffer = new DX8IndexBufferClass(ib.m_size, DX8IndexBufferClass_UsageType.USAGE_DEFAULT)
    }

    return true
  }

  /**
   * Searches through previously allocated vertex buffer slots and returns a matching type.  If none found, creates a new slot and adds it to the pool.
   * Returns null in case of failure.
   */
  getSlot(fvfType: W3DBufferManager_VBM_FVF_TYPES, size: Int): W3DBufferManager_W3DVertexBufferSlot | null {
    // round size to next multiple of minimum slot size.
    // should help avoid fragmentation.
    size = (size + (MIN_SLOT_SIZE - 1)) & ~(MIN_SLOT_SIZE - 1)
    const sizeIndex = (size >> MIN_SLOT_SIZE_SHIFT) - 1

    if (sizeIndex >= MAX_VB_SIZES || size <= 0) return null

    const vbSlot = this.m_W3DVertexBufferSlots[fvfType]![sizeIndex]!
    if (vbSlot) {
      // found a previously allocated slot matching required size
      this.m_W3DVertexBufferSlots[fvfType]![sizeIndex] = vbSlot.m_nextSameSize
      if (vbSlot.m_nextSameSize) vbSlot.m_nextSameSize.m_prevSameSize = null
      return vbSlot
    }
    // need to allocate a new slot
    return this.allocateSlotStorage(fvfType, size)
  }

  /** Returns vertex buffer space back to pool so it can be reused later */
  releaseSlot(vbSlot: W3DBufferManager_W3DVertexBufferSlot): void {
    const sizeIndex = (vbSlot.m_size >> MIN_SLOT_SIZE_SHIFT) - 1
    const slots = this.m_W3DVertexBufferSlots[vbSlot.m_VB!.m_format]!

    vbSlot.m_nextSameSize = slots[sizeIndex]!
    if (slots[sizeIndex]) slots[sizeIndex].m_prevSameSize = vbSlot

    slots[sizeIndex] = vbSlot
  }

  /** Reserves space inside existing vertex buffer or allocates a new one to fit the required size. */
  allocateSlotStorage(fvfType: W3DBufferManager_VBM_FVF_TYPES, size: Int): W3DBufferManager_W3DVertexBufferSlot | null {
    if (this.m_numEmptySlotsAllocated >= MAX_NUMBER_SLOTS) return null

    let pVB = this.m_W3DVertexBuffers[fvfType]!
    while (pVB) {
      if (pVB.m_size - pVB.m_startFreeIndex >= size) {
        // found enough free space in this vertex buffer
        const vbSlot = (this.m_W3DVertexBufferEmptySlots[this.m_numEmptySlotsAllocated] ??= new W3DBufferManager_W3DVertexBufferSlot())
        vbSlot.m_size = size
        vbSlot.m_start = pVB.m_startFreeIndex
        vbSlot.m_VB = pVB
        // Link to VB list of slots
        vbSlot.m_nextSameVB = pVB.m_usedSlots
        vbSlot.m_prevSameVB = null // this will be the new head
        if (pVB.m_usedSlots) pVB.m_usedSlots.m_prevSameVB = vbSlot
        vbSlot.m_prevSameSize = vbSlot.m_nextSameSize = null
        pVB.m_usedSlots = vbSlot
        pVB.m_startFreeIndex += size
        this.m_numEmptySlotsAllocated++
        return vbSlot
      }
      pVB = pVB.m_nextVB!
    }

    // Didn't find any vertex buffers with room, create a new one
    if (this.m_numEmptyVertexBuffersAllocated < MAX_VERTEX_BUFFERS_CREATED) {
      const oldHead = this.m_W3DVertexBuffers[fvfType]!
      pVB = this.m_W3DEmptyVertexBuffers[this.m_numEmptyVertexBuffersAllocated] ??= new W3DBufferManager_W3DVertexBuffer()
      this.m_W3DVertexBuffers[fvfType] = pVB
      pVB.m_nextVB = oldHead // link to list
      this.m_numEmptyVertexBuffersAllocated++

      const vbSize = Math.max(DEFAULT_VERTEX_BUFFER_SIZE, size)

      pVB.m_DX8VertexBuffer = new DX8VertexBufferClass(FVFTypeIndexList[fvfType]!, vbSize, DX8VertexBufferClass_UsageType.USAGE_DEFAULT)
      pVB.m_format = fvfType
      pVB.m_startFreeIndex = size
      pVB.m_size = vbSize
      const vbSlot = (this.m_W3DVertexBufferEmptySlots[this.m_numEmptySlotsAllocated] ??= new W3DBufferManager_W3DVertexBufferSlot())
      this.m_numEmptySlotsAllocated++
      pVB.m_usedSlots = vbSlot
      vbSlot.m_size = size
      vbSlot.m_start = 0
      vbSlot.m_VB = pVB
      vbSlot.m_prevSameVB = vbSlot.m_nextSameVB = null
      vbSlot.m_prevSameSize = vbSlot.m_nextSameSize = null
      return vbSlot
    }

    return null
  }

  // ******************************** Index Buffer code ******************************************************

  /** As getSlot, for indices. */
  getSlot_Int(size: Int): W3DBufferManager_W3DIndexBufferSlot | null {
    size = (size + (MIN_SLOT_SIZE - 1)) & ~(MIN_SLOT_SIZE - 1)
    const sizeIndex = (size >> MIN_SLOT_SIZE_SHIFT) - 1

    if (sizeIndex >= MAX_IB_SIZES || size <= 0) return null

    const ibSlot = this.m_W3DIndexBufferSlots[sizeIndex]!
    if (ibSlot) {
      // found a previously allocated slot matching required size
      this.m_W3DIndexBufferSlots[sizeIndex] = ibSlot.m_nextSameSize
      if (ibSlot.m_nextSameSize) ibSlot.m_nextSameSize.m_prevSameSize = null
      return ibSlot
    }
    // need to allocate a new slot
    return this.allocateSlotStorage_Int(size)
  }

  /** Returns index buffer space back to pool so it can be reused later */
  releaseSlot_W3DIndexBufferSlot(ibSlot: W3DBufferManager_W3DIndexBufferSlot): void {
    const sizeIndex = (ibSlot.m_size >> MIN_SLOT_SIZE_SHIFT) - 1
    const slots = this.m_W3DIndexBufferSlots

    ibSlot.m_nextSameSize = slots[sizeIndex]!
    if (slots[sizeIndex]) slots[sizeIndex].m_prevSameSize = ibSlot

    slots[sizeIndex] = ibSlot
  }

  /** Reserves space inside existing index buffer or allocates a new one to fit the required size. */
  allocateSlotStorage_Int(size: Int): W3DBufferManager_W3DIndexBufferSlot | null {
    if (this.m_numEmptyIndexSlotsAllocated >= MAX_NUMBER_SLOTS) return null

    let pIB = this.m_W3DIndexBuffers
    while (pIB) {
      if (pIB.m_size - pIB.m_startFreeIndex >= size) {
        // found enough free space in this index buffer
        const ibSlot = (this.m_W3DIndexBufferEmptySlots[this.m_numEmptyIndexSlotsAllocated] ??= new W3DBufferManager_W3DIndexBufferSlot())
        ibSlot.m_size = size
        ibSlot.m_start = pIB.m_startFreeIndex
        ibSlot.m_IB = pIB
        // Link to IB list of slots
        ibSlot.m_nextSameIB = pIB.m_usedSlots
        ibSlot.m_prevSameIB = null // this will be the new head
        if (pIB.m_usedSlots) pIB.m_usedSlots.m_prevSameIB = ibSlot
        ibSlot.m_prevSameSize = ibSlot.m_nextSameSize = null
        pIB.m_usedSlots = ibSlot
        pIB.m_startFreeIndex += size
        this.m_numEmptyIndexSlotsAllocated++
        return ibSlot
      }
      pIB = pIB.m_nextIB
    }

    // Didn't find any index buffers with room, create a new one
    if (this.m_numEmptyIndexBuffersAllocated < MAX_INDEX_BUFFERS_CREATED) {
      const oldHead = this.m_W3DIndexBuffers
      pIB = this.m_W3DEmptyIndexBuffers[this.m_numEmptyIndexBuffersAllocated] ??= new W3DBufferManager_W3DIndexBuffer()
      this.m_W3DIndexBuffers = pIB
      pIB.m_nextIB = oldHead // link to list
      this.m_numEmptyIndexBuffersAllocated++

      const ibSize = Math.max(DEFAULT_INDEX_BUFFER_SIZE, size)

      pIB.m_DX8IndexBuffer = new DX8IndexBufferClass(ibSize, DX8IndexBufferClass_UsageType.USAGE_DEFAULT)
      pIB.m_startFreeIndex = size
      pIB.m_size = ibSize
      const ibSlot = (this.m_W3DIndexBufferEmptySlots[this.m_numEmptyIndexSlotsAllocated] ??= new W3DBufferManager_W3DIndexBufferSlot())
      this.m_numEmptyIndexSlotsAllocated++
      pIB.m_usedSlots = ibSlot
      ibSlot.m_size = size
      ibSlot.m_start = 0
      ibSlot.m_IB = pIB
      ibSlot.m_prevSameIB = ibSlot.m_nextSameIB = null
      ibSlot.m_prevSameSize = ibSlot.m_nextSameSize = null
      return ibSlot
    }

    return null
  }
}
