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

// Translated to TypeScript and changed: GameEngine/Include/Common/GameMemory.h and GameEngine/Source/Common/System/GameMemory.cpp, of which only the order is left in which a pool gives
// its blocks away. The pathfinder goes on with paths that somebody has deleted meanwhile, and reads there what the next path has written.

class MemoryPoolBlob<T> {
  /** The blocks given back, the last one on top. */
  readonly m_freeBlocks: T[] = []
  /** How many blocks nobody has had yet. */
  declare m_newBlocks: number
  constructor(totalBlocksInBlob: number) { this.m_newBlocks = totalBlocksInBlob }
  hasAnyFreeBlocks(): boolean { return this.m_freeBlocks.length > 0 || this.m_newBlocks > 0 }
}

export interface MemoryPoolObject { m_owningBlob: MemoryPoolBlob<unknown> | null }

/** A block keeps what lies in it after freeBlock; whoever gets it next has to set every field. */
export class MemoryPool<T extends MemoryPoolObject> {
  private declare readonly m_blobs: MemoryPoolBlob<T>[]
  private declare m_firstBlobWithFreeBlocks: MemoryPoolBlob<T> | null
  private declare readonly m_create: () => T
  private declare readonly m_overflowAllocationCount: number

  constructor(create: () => T, initialAllocationCount: number, overflowAllocationCount: number) {
    this.m_create = create
    this.m_overflowAllocationCount = overflowAllocationCount
    this.m_firstBlobWithFreeBlocks = new MemoryPoolBlob<T>(initialAllocationCount)
    this.m_blobs = [this.m_firstBlobWithFreeBlocks]
  }

  allocateBlock(): T {
    let blob = this.m_firstBlobWithFreeBlocks
    if (blob !== null && !blob.hasAnyFreeBlocks()) blob = this.m_blobs.find(b => b.hasAnyFreeBlocks()) ?? null
    if (blob === null) {
      blob = new MemoryPoolBlob<T>(this.m_overflowAllocationCount)
      this.m_blobs.push(blob)
    }
    this.m_firstBlobWithFreeBlocks = blob
    if (blob.m_freeBlocks.length > 0) return blob.m_freeBlocks.pop()!
    blob.m_newBlocks--
    const block = this.m_create()
    block.m_owningBlob = blob
    return block
  }

  freeBlock(block: T): void { block.m_owningBlob!.m_freeBlocks.push(block) }
}
