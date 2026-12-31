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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/GameMemory.h. Take this line away when the file is translated.

import { type Ref, untranslated } from './all.ts'

export class PoolInitRec {
  poolName: string | null = null
  allocationSize: number = 0
  initialAllocationCount: number = 0
  overflowAllocationCount: number = 0
}

export class DynamicMemoryAllocator {
  m_factory: unknown = null
  m_nextDmaInFactory: DynamicMemoryAllocator | null = null
  m_numPools: number = 0
  m_usedBlocksInDma: number = 0
  m_pools: (unknown)[] = Array.from({ length: 8 }, () => null)
  m_rawBlocks: unknown = null
  constructor() {  }
  findPoolForSize(allocSize: number): unknown { return untranslated('DynamicMemoryAllocator::findPoolForSize') }
  getNextDmaInList(): DynamicMemoryAllocator | null { return untranslated('DynamicMemoryAllocator::getNextDmaInList') }
  addToList(pHead: DynamicMemoryAllocator | null): void { return untranslated('DynamicMemoryAllocator::addToList') }
  removeFromList(pHead: DynamicMemoryAllocator | null): void { return untranslated('DynamicMemoryAllocator::removeFromList') }
  init(factory: unknown, numSubPools: number, pParms: PoolInitRec | null): void { return untranslated('DynamicMemoryAllocator::init') }
  destroy(): void { return untranslated('DynamicMemoryAllocator::~DynamicMemoryAllocator') }
  allocateBytesImplementation(numBytes: number): void | null { return untranslated('DynamicMemoryAllocator::allocateBytesImplementation') }
  allocateBytesDoNotZeroImplementation(numBytes: number): void | null { return untranslated('DynamicMemoryAllocator::allocateBytesDoNotZeroImplementation') }
  freeBytes(pMem: void | null): void { return untranslated('DynamicMemoryAllocator::freeBytes') }
  getActualAllocationSize(numBytes: number): number { return untranslated('DynamicMemoryAllocator::getActualAllocationSize') }
  reset(): void { return untranslated('DynamicMemoryAllocator::reset') }
  getDmaMemoryPoolCount(): number { return untranslated('DynamicMemoryAllocator::getDmaMemoryPoolCount') }
  getNthDmaMemoryPool(i: number): unknown { return untranslated('DynamicMemoryAllocator::getNthDmaMemoryPool') }
}

export class STLSpecialAlloc {
  static allocate(__n: number): void | null { return untranslated('STLSpecialAlloc::allocate') }
  static deallocate(__p: void | null, arg1: number): void { return untranslated('STLSpecialAlloc::deallocate') }
}

export function initMemoryManager(): void { return untranslated('initMemoryManager') }

export function isMemoryManagerOfficiallyInited(): boolean { return untranslated('isMemoryManagerOfficiallyInited') }

export function shutdownMemoryManager(): void { return untranslated('shutdownMemoryManager') }

export function userMemoryManagerGetDmaParms(numSubPools: Ref<number> | null, pParms: PoolInitRec | null): void { return untranslated('userMemoryManagerGetDmaParms') }

export function userMemoryManagerInitPools(): void { return untranslated('userMemoryManagerInitPools') }

export function userMemoryAdjustPoolSize(poolName: string | null, initialAllocationCount: Ref<number>, overflowAllocationCount: Ref<number>): void { return untranslated('userMemoryAdjustPoolSize') }
