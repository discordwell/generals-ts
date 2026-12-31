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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DBufferManager.h. Take this line away when the file is translated.

import { DX8IndexBufferClass, DX8VertexBufferClass, type Int, blank, format, untranslated } from './all.ts'

export class W3DBufferManager {
  m_W3DVertexBufferSlots: ((W3DBufferManager_W3DVertexBufferSlot | null)[])[] = Array.from({ length: 18 }, () => Array.from({ length: 128 }, () => null))
  m_W3DVertexBuffers: (W3DBufferManager_W3DVertexBuffer | null)[] = Array.from({ length: 18 }, () => null)
  m_W3DVertexBufferEmptySlots: (W3DBufferManager_W3DVertexBufferSlot)[] = Array.from({ length: 4096 }, () => blank(() => new W3DBufferManager_W3DVertexBufferSlot()))
  m_numEmptySlotsAllocated: number = 0
  m_W3DEmptyVertexBuffers: (W3DBufferManager_W3DVertexBuffer)[] = Array.from({ length: 32 }, () => blank(() => new W3DBufferManager_W3DVertexBuffer()))
  m_numEmptyVertexBuffersAllocated: number = 0
  m_W3DIndexBufferSlots: (W3DBufferManager_W3DIndexBufferSlot | null)[] = Array.from({ length: 128 }, () => null)
  m_W3DIndexBuffers: W3DBufferManager_W3DIndexBuffer | null = null
  m_W3DIndexBufferEmptySlots: (W3DBufferManager_W3DIndexBufferSlot)[] = Array.from({ length: 4096 }, () => blank(() => new W3DBufferManager_W3DIndexBufferSlot()))
  m_numEmptyIndexSlotsAllocated: number = 0
  m_W3DEmptyIndexBuffers: (W3DBufferManager_W3DIndexBuffer)[] = Array.from({ length: 32 }, () => blank(() => new W3DBufferManager_W3DIndexBuffer()))
  m_numEmptyIndexBuffersAllocated: number = 0
  constructor() {  }
  destroy(): void { return untranslated('W3DBufferManager::~W3DBufferManager') }
  getSlot(fvfType: unknown, size: number): W3DBufferManager_W3DVertexBufferSlot | null { return untranslated('W3DBufferManager::getSlot') }
  getSlot_Int(size: number): W3DBufferManager_W3DIndexBufferSlot | null { return untranslated('W3DBufferManager::getSlot(Int)') }
  releaseSlot(vbSlot: W3DBufferManager_W3DVertexBufferSlot | null): void { return untranslated('W3DBufferManager::releaseSlot') }
  releaseSlot_W3DIndexBufferSlot(vbSlot: W3DBufferManager_W3DIndexBufferSlot | null): void { return untranslated('W3DBufferManager::releaseSlot(W3DIndexBufferSlot *)') }
  freeAllSlots(): void { return untranslated('W3DBufferManager::freeAllSlots') }
  freeAllBuffers(): void { return untranslated('W3DBufferManager::freeAllBuffers') }
  ReleaseResources(): void { return untranslated('W3DBufferManager::ReleaseResources') }
  ReAcquireResources(): boolean { return untranslated('W3DBufferManager::ReAcquireResources') }
  getNextVertexBuffer(pVb: W3DBufferManager_W3DVertexBuffer | null, type: unknown): W3DBufferManager_W3DVertexBuffer | null { return untranslated('W3DBufferManager::getNextVertexBuffer') }
  static getDX8Format(format: unknown): number { return untranslated('W3DBufferManager::getDX8Format') }
  allocateSlotStorage(fvfType: unknown, size: number): W3DBufferManager_W3DVertexBufferSlot | null { return untranslated('W3DBufferManager::allocateSlotStorage') }
  allocateSlotStorage_Int(size: number): W3DBufferManager_W3DIndexBufferSlot | null { return untranslated('W3DBufferManager::allocateSlotStorage(Int)') }
}

export class W3DBufferManager_W3DRenderTask {
  m_nextTask: W3DBufferManager_W3DRenderTask | null = null
}

export class W3DBufferManager_W3DVertexBufferSlot {
  m_size: number = 0
  m_start: number = 0
  m_VB: W3DBufferManager_W3DVertexBuffer | null = null
  m_prevSameSize: W3DBufferManager_W3DVertexBufferSlot | null = null
  m_nextSameSize: W3DBufferManager_W3DVertexBufferSlot | null = null
  m_prevSameVB: W3DBufferManager_W3DVertexBufferSlot | null = null
  m_nextSameVB: W3DBufferManager_W3DVertexBufferSlot | null = null
}

export class W3DBufferManager_W3DVertexBuffer {
  m_format: unknown = null
  m_usedSlots: W3DBufferManager_W3DVertexBufferSlot | null = null
  m_startFreeIndex: number = 0
  m_size: number = 0
  m_nextVB: W3DBufferManager_W3DVertexBuffer | null = null
  m_DX8VertexBuffer: DX8VertexBufferClass | null = null
  m_renderTaskList: W3DBufferManager_W3DRenderTask | null = null
}

export class W3DBufferManager_W3DIndexBufferSlot {
  m_size: number = 0
  m_start: number = 0
  m_IB: W3DBufferManager_W3DIndexBuffer | null = null
  m_prevSameSize: W3DBufferManager_W3DIndexBufferSlot | null = null
  m_nextSameSize: W3DBufferManager_W3DIndexBufferSlot | null = null
  m_prevSameIB: W3DBufferManager_W3DIndexBufferSlot | null = null
  m_nextSameIB: W3DBufferManager_W3DIndexBufferSlot | null = null
}

export class W3DBufferManager_W3DIndexBuffer {
  m_usedSlots: W3DBufferManager_W3DIndexBufferSlot | null = null
  m_startFreeIndex: number = 0
  m_size: number = 0
  m_nextIB: W3DBufferManager_W3DIndexBuffer | null = null
  m_DX8IndexBuffer: DX8IndexBufferClass | null = null
}
