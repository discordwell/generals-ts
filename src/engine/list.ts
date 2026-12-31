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

// Translated to TypeScript and changed: List.cpp and List.h.

import { LList_SortMode } from './all.ts'

/** Link list node abstraction for WSYS. */
export class LListNode {
  m_next: LListNode
  m_prev: LListNode
  /** Node's priority, used for sorting */
  m_pri: number
  /** Item we are referencing if any */
  m_item: unknown
  /** destroy() should call delete */
  m_autoDelete: boolean

  constructor() {
    this.m_pri = 0
    this.m_item = null
    this.m_autoDelete = false
    this.m_next = this.m_prev = this
  }

  /** Inserts new_node infront of itself */
  insert(new_node: LListNode): void {
    new_node.m_prev = this.m_prev
    new_node.m_next = this
    this.m_prev = new_node
    new_node.m_prev.m_next = new_node
  }

  /** Appends new node after itself */
  append(new_node: LListNode): void {
    new_node.m_prev = this
    new_node.m_next = this.m_next
    this.m_next = new_node
    new_node.m_next.m_prev = new_node
  }

  remove(): void {
    this.m_prev.m_next = this.m_next
    this.m_next.m_prev = this.m_prev
    this.m_prev = this.m_next = this // so we know that the node is not in a list
  }

  next(): LListNode | null {
    if (this.m_next.isHead()) {
      return null
    }

    return this.m_next
  }

  prev(): LListNode | null {
    if (this.m_prev.isHead()) {
      return null
    }

    return this.m_prev
  }

  /** Returns next node in list, warpping round to start of list if nessecary */
  loopNext(): LListNode | null {
    let next = this.m_next

    if (next.isHead()) {
      // skip head node
      next = next.m_next
      if (next.isHead()) {
        return null // it is an empty list
      }
    }

    return next
  }

  /** Returns previous node in list, wrapping round to end of list if nessecary */
  loopPrev(): LListNode | null {
    let prev = this.m_prev

    if (prev.isHead()) {
      // skip head node
      prev = prev.m_prev
      if (prev.isHead()) {
        return null // it is an empty list
      }
    }

    return prev
  }

  /** `delete this` if autoDelete() was called. There is no destructor, so nothing is left to do. */
  destroy(): void {}

  inList(): boolean { return this.m_prev !== this }
  /** The item of a head is the address of its own m_item in the C++. Here it is the node itself. */
  isHead(): boolean { return this.m_item === this }
  priority(): number { return this.m_pri }
  setPriority(new_pri: number): void { this.m_pri = new_pri }
  autoDelete(): void { this.m_autoDelete = true }
  item(): unknown { return this.m_item }
  setItem(item: unknown): void { this.m_item = item }
}

export class LList {
  m_head: LListNode = new LListNode()
  /** What sorting method to use for this list's Add() operation */
  m_sortMode: LList_SortMode
  /** Add nodes to end of group of nodes with same priority */
  m_addToEndOfGroup: boolean = false

  constructor() {
    this.m_sortMode = LList_SortMode.DESCENDING
    this.m_head.setItem(this.m_head)
  }

  /** Adds new node to list sorted by priority. DESCENDING puts the lower numbers in front and ASCENDING the higher ones: the C++ has it the wrong way round. */
  add(new_node: LListNode): void {
    let node: LListNode | null
    let pri: number

    if (this.m_addToEndOfGroup) {
      pri = new_node.priority()
      node = this.m_head
      while ((node = node.prev())) {
        if ((this.m_sortMode === LList_SortMode.ASCENDING && node.priority() >= pri) || (this.m_sortMode === LList_SortMode.DESCENDING && node.priority() <= pri)) {
          node.append(new_node)
          return
        }
      }
      this.m_head.append(new_node)
    } else {
      pri = new_node.priority()
      node = this.m_head
      while ((node = node.next())) {
        if ((this.m_sortMode === LList_SortMode.ASCENDING && node.priority() <= pri) || (this.m_sortMode === LList_SortMode.DESCENDING && node.priority() >= pri)) {
          node.insert(new_node)
          return
        }
      }
      this.m_head.insert(new_node)
    }
  }

  addItem(pri: number, item: unknown): void {
    const node = new LListNode()

    node.setPriority(pri)
    node.setItem(item)
    node.autoDelete()
    this.add(node)
  }

  addItemToHead(item: unknown): void {
    const node = new LListNode()

    node.setItem(item)
    node.autoDelete()
    this.addToHead(node)
  }

  addItemToTail(item: unknown): void {
    const node = new LListNode()

    node.setItem(item)
    node.autoDelete()
    this.addToTail(node)
  }

  /** Deletes all items in the list. Use with care!! */
  clear(): void {
    let node: LListNode | null

    while ((node = this.firstNode()) !== null) {
      node.remove()
      node.destroy()
    }
  }

  nodeCount(): number {
    let count = 0

    let node = this.firstNode()

    while (node) {
      count++
      node = node.next()
    }

    return count
  }

  /** Returns node in list addressed by the zero-based index passed */
  getNode(index: number): LListNode | null {
    let node = this.firstNode()

    while (node && index >= 0) {
      if (index-- === 0) {
        return node
      }
      node = node.next()
    }

    return null
  }

  /** Move the contents of the specified list in to this list */
  merge(list: LList | null): void {
    if (list === null || list.isEmpty()) {
      return
    }

    this.m_head.m_prev.m_next = list.m_head.m_next
    list.m_head.m_next.m_prev = this.m_head.m_prev
    list.m_head.m_prev.m_next = this.m_head
    this.m_head.m_prev = list.m_head.m_prev
    list.m_head.m_next = list.m_head
    list.m_head.m_prev = list.m_head
  }

  hasItem(item: unknown): boolean {
    return this.findItem(item) !== null
  }

  /** Returns the LListNode that references item */
  findItem(item: unknown): LListNode | null {
    let node = this.firstNode()

    while (node) {
      if (node.item() === item) {
        return node
      }
      node = node.next()
    }

    return null
  }

  /** Add node to end or start of group with same priority */
  addToEndOfGroup(yes: boolean = true): void {
    this.m_addToEndOfGroup = yes
  }

  addToHead(new_node: LListNode): void { this.m_head.append(new_node) }
  addToTail(new_node: LListNode): void { this.m_head.insert(new_node) }
  firstNode(): LListNode | null { return this.m_head.next() }
  lastNode(): LListNode | null { return this.m_head.prev() }
  setSortMode(new_mode: LList_SortMode): void { this.m_sortMode = new_mode }
  isEmpty(): boolean { return !this.m_head.inList() }
  /** Free up the list items */
  destroy(): void { this.clear() }
}
