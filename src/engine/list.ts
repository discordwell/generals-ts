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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/List.h. Take this line away when the file is translated.

import { LList_SortMode, blank, untranslated } from './all.ts'

export class LListNode {
  m_next: LListNode | null = null
  m_prev: LListNode | null = null
  m_pri: number = 0
  m_item: void | null = null
  m_autoDelete: boolean = false
  constructor() {  }
  remove(): void { return untranslated('LListNode::remove') }
  insert(new_node: LListNode | null): void { return untranslated('LListNode::insert') }
  append(new_node: LListNode | null): void { return untranslated('LListNode::append') }
  next(): LListNode | null { return untranslated('LListNode::next') }
  prev(): LListNode | null { return untranslated('LListNode::prev') }
  loopNext(): LListNode | null { return untranslated('LListNode::loopNext') }
  loopPrev(): LListNode | null { return untranslated('LListNode::loopPrev') }
  inList(): boolean { return untranslated('LListNode::inList') }
  isHead(): boolean { return untranslated('LListNode::isHead') }
  priority(): number { return untranslated('LListNode::priority') }
  setPriority(new_pri: number): void { return untranslated('LListNode::setPriority') }
  item(): void | null { return untranslated('LListNode::item') }
  setItem(item: void | null): void { return untranslated('LListNode::setItem') }
  destroy(): void { return untranslated('LListNode::destroy') }
  autoDelete(): void { return untranslated('LListNode::autoDelete') }
}

export class LList {
  m_head: LListNode = blank(() => new LListNode())
  m_sortMode: LList_SortMode = 0 as LList_SortMode
  m_addToEndOfGroup: boolean = false
  constructor() {  }
  addToHead(new_node: LListNode | null): void { return untranslated('LList::addToHead') }
  addToTail(new_node: LListNode | null): void { return untranslated('LList::addToTail') }
  add(new_node: LListNode | null): void { return untranslated('LList::add') }
  addItemToHead(item: void | null): void { return untranslated('LList::addItemToHead') }
  addItemToTail(item: void | null): void { return untranslated('LList::addItemToTail') }
  addItem(pri: number, item: void | null): void { return untranslated('LList::addItem') }
  nodeCount(): number { return untranslated('LList::nodeCount') }
  firstNode(): LListNode | null { return untranslated('LList::firstNode') }
  lastNode(): LListNode | null { return untranslated('LList::lastNode') }
  getNode(index: number): LListNode | null { return untranslated('LList::getNode') }
  setSortMode(new_mode: LList_SortMode): void { return untranslated('LList::setSortMode') }
  addToEndOfGroup(yes?: boolean): void { return untranslated('LList::addToEndOfGroup') }
  isEmpty(): boolean { return untranslated('LList::isEmpty') }
  clear(): void { return untranslated('LList::clear') }
  merge(list: LList | null): void { return untranslated('LList::merge') }
  hasItem(item: void | null): boolean { return untranslated('LList::hasItem') }
  findItem(item: void | null): LListNode | null { return untranslated('LList::findItem') }
  destroy(): void { return untranslated('LList::destroy') }
}
