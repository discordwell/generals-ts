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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/ObjectIter.h. Take this line away when the file is translated.

import { IterOrderType, Object, type Ref, untranslated } from './all.ts'

export class ObjectIterator {
  destroy(): void { return untranslated('ObjectIterator::~ObjectIterator') }
  first(): Object | null { return untranslated('ObjectIterator::first = 0') }
  next(): Object | null { return untranslated('ObjectIterator::next = 0') }
}

export class SimpleObjectIterator extends ObjectIterator {
  static theClumpCompareProcs: (((...args: any[]) => any) | null)[] = Array.from({ length: 0 }, () => null)
  m_firstClump: SimpleObjectIterator_Clump | null = null
  m_curClump: SimpleObjectIterator_Clump | null = null
  m_clumpCount: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof ObjectIterator>));  }
  override destroy(): void { return untranslated('SimpleObjectIterator::~SimpleObjectIterator') }
  static sortNearToFar(a: SimpleObjectIterator_Clump | null, b: SimpleObjectIterator_Clump | null): number { return untranslated('SimpleObjectIterator::sortNearToFar') }
  static sortFarToNear(a: SimpleObjectIterator_Clump | null, b: SimpleObjectIterator_Clump | null): number { return untranslated('SimpleObjectIterator::sortFarToNear') }
  static sortCheapToExpensive(a: SimpleObjectIterator_Clump | null, b: SimpleObjectIterator_Clump | null): number { return untranslated('SimpleObjectIterator::sortCheapToExpensive') }
  static sortExpensiveToCheap(a: SimpleObjectIterator_Clump | null, b: SimpleObjectIterator_Clump | null): number { return untranslated('SimpleObjectIterator::sortExpensiveToCheap') }
  reset(): void { return untranslated('SimpleObjectIterator::reset') }
  override first(): Object | null { return untranslated('SimpleObjectIterator::first') }
  override next(): Object | null { return untranslated('SimpleObjectIterator::next') }
  firstWithNumeric(num?: Ref<number> | null): Object | null { return untranslated('SimpleObjectIterator::firstWithNumeric') }
  nextWithNumeric(num?: Ref<number> | null): Object | null { return untranslated('SimpleObjectIterator::nextWithNumeric') }
  makeEmpty(): void { return untranslated('SimpleObjectIterator::makeEmpty') }
  insert(obj: Object | null, numeric?: number): void { return untranslated('SimpleObjectIterator::insert') }
  sort(order: IterOrderType): void { return untranslated('SimpleObjectIterator::sort') }
  getCount(): number { return untranslated('SimpleObjectIterator::getCount') }
}

export class SimpleObjectIterator_Clump {
  m_nextClump: SimpleObjectIterator_Clump | null = null
  m_obj: Object | null = null
  m_numeric: number = 0
  constructor() {  }
  destroy(): void { return untranslated('SimpleObjectIterator::Clump::~Clump') }
}
