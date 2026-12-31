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

// Translated to TypeScript and changed: multilist.h and multilist.cpp of WWLib. An object can be in several lists at once: it holds a chain of its nodes.

export interface MultiListObject { ListNode: MultiListNodeClass | null }

/** The destructor of MultiListObjectClass, for classes that have another base class here. */
export function Remove_From_All_Lists(obj: MultiListObject): void {
  while (obj.ListNode) obj.ListNode.List!.Internal_Remove(obj)
}

export class MultiListNodeClass {
  Prev: MultiListNodeClass = this
  Next: MultiListNodeClass = this
  /** next list this object is in */
  NextList: MultiListNodeClass | null = null
  Object: MultiListObject | null = null
  List: GenericMultiListClass | null = null
}

export class GenericMultiListClass {
  readonly Head = new MultiListNodeClass()

  Contains(obj: MultiListObject): boolean {
    for (let lnode = obj.ListNode; lnode; lnode = lnode.NextList) if (lnode.List === this) return true
    return false
  }
  Count(): number {
    let counter = 0
    for (let node = this.Head.Next; node !== this.Head; node = node.Next) counter++
    return counter
  }

  Internal_Add(obj: MultiListObject, onlyonce = true): boolean { return this.link(obj, this.Head, onlyonce) }
  private link(obj: MultiListObject, prev: MultiListNodeClass, onlyonce: boolean): boolean {
    if (onlyonce && this.Contains(obj)) return false
    const node = new MultiListNodeClass()
    node.Object = obj
    // link the list node into the list of list nodes for the object
    node.NextList = obj.ListNode
    obj.ListNode = node
    node.Prev = prev
    node.Next = prev.Next
    node.Next.Prev = node
    prev.Next = node
    node.List = this
    return true
  }

  Internal_Remove(obj: MultiListObject): boolean {
    // find the list node in this object that belongs to this list
    let lnode = obj.ListNode
    let prevlnode: MultiListNodeClass | null = null
    while (lnode && lnode.List !== this) {
      prevlnode = lnode
      lnode = lnode.NextList
    }
    if (!lnode) return false
    lnode.Prev.Next = lnode.Next
    lnode.Next.Prev = lnode.Prev
    // unlink from the list of list nodes
    if (prevlnode) prevlnode.NextList = lnode.NextList
    else obj.ListNode = lnode.NextList
    // It keeps its Next: an iterator may stand on it.
    return true
  }

  Internal_Remove_List_Head(): MultiListObject | null {
    const obj = this.Head.Next.Object
    if (obj) this.Internal_Remove(obj)
    return obj
  }
}

export class GenericMultiListIterator {
  declare List: GenericMultiListClass
  declare CurNode: MultiListNodeClass

  constructor(list: GenericMultiListClass) {
    this.List = list
    this.CurNode = list.Head.Next
  }
  First(list?: GenericMultiListClass): void {
    if (list) this.List = list
    this.CurNode = this.List.Head.Next
  }
  Last(list?: GenericMultiListClass): void {
    if (list) this.List = list
    this.CurNode = this.List.Head.Prev
  }
  Next(): void { this.CurNode = this.CurNode.Next }
  Is_Done(): boolean { return this.CurNode === this.List.Head }
}

export class MultiListClass<T extends MultiListObject> extends GenericMultiListClass {
  destroy(): void { this.Reset_List() }
  Add(obj: T, onlyonce = true): boolean { return this.Internal_Add(obj, onlyonce) }
  Remove(obj: T): boolean { return this.Internal_Remove(obj) }
  Remove_Head(): T | null { return this.Internal_Remove_List_Head() as T | null }
  Reset_List(): void { while (this.Remove_Head() !== null) { /* until it is empty */ } }
}

export class MultiListIterator<T extends MultiListObject> extends GenericMultiListIterator {
  Peek_Obj(): T { return this.CurNode.Object as T }
}
