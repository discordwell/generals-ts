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

export class MultiListObjectClass implements MultiListObject {
  ListNode: MultiListNodeClass | null = null

  destroy(): void { Remove_From_All_Lists(this) }
  Get_List_Node(): MultiListNodeClass | null { return this.ListNode }
  Set_List_Node(node: MultiListNodeClass | null): void { this.ListNode = node }
}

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

  Is_In_List(obj: MultiListObject): boolean { return this.Contains(obj) }
  Contains(obj: MultiListObject): boolean {
    for (let lnode = obj.ListNode; lnode; lnode = lnode.NextList) if (lnode.List === this) return true
    return false
  }
  Is_Empty(): boolean { return this.Head.Next === this.Head }
  Count(): number {
    let counter = 0
    for (let node = this.Head.Next; node !== this.Head; node = node.Next) counter++
    return counter
  }

  Internal_Add(obj: MultiListObject, onlyonce = true): boolean { return this.link(obj, this.Head, onlyonce) }
  Internal_Add_Tail(obj: MultiListObject, onlyonce = true): boolean { return this.link(obj, this.Head.Prev, onlyonce) }
  Internal_Add_After(obj: MultiListObject, existing_list_member: MultiListObject, onlyonce = true): boolean {
    let existing_node = existing_list_member.ListNode
    while (existing_node && existing_node.List !== this) existing_node = existing_node.NextList
    return existing_node !== null && this.link(obj, existing_node, onlyonce)
  }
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

  Internal_Get_List_Head(): MultiListObject | null { return this.Head.Next.Object }
  Internal_Remove_List_Head(): MultiListObject | null {
    const obj = this.Head.Next.Object
    if (obj) this.Internal_Remove(obj)
    return obj
  }
}

export class GenericMultiListIterator {
  List: GenericMultiListClass
  CurNode: MultiListNodeClass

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
  Prev(): void { this.CurNode = this.CurNode.Prev }
  Is_Done(): boolean { return this.CurNode === this.List.Head }
  Current_Object(): MultiListObject | null { return this.CurNode.Object }
}

export class MultiListClass<T extends MultiListObject> extends GenericMultiListClass {
  destroy(): void { this.Reset_List() }
  Add(obj: T, onlyonce = true): boolean { return this.Internal_Add(obj, onlyonce) }
  Add_Tail(obj: T, onlyonce = true): boolean { return this.Internal_Add_Tail(obj, onlyonce) }
  Add_After(obj: T, existing_list_member: T, onlyonce = true): boolean { return this.Internal_Add_After(obj, existing_list_member, onlyonce) }
  Remove(obj: T): boolean { return this.Internal_Remove(obj) }
  Get_Head(): T | null { return this.Internal_Get_List_Head() as T | null }
  Peek_Head(): T | null { return this.Internal_Get_List_Head() as T | null }
  Remove_Head(): T | null { return this.Internal_Remove_List_Head() as T | null }
  Reset_List(): void { while (this.Remove_Head() !== null) { /* until it is empty */ } }
}

export class MultiListIterator<T extends MultiListObject> extends GenericMultiListIterator {
  /** Null at the end of the list. */
  Get_Obj(): T { return this.CurNode.Object as T }
  Peek_Obj(): T { return this.CurNode.Object as T }
  Remove_Current_Object(): void {
    const obj = this.Peek_Obj()
    if (obj !== null) {
      this.Next()
      ;(this.List as MultiListClass<T>).Remove(obj)
    }
  }
}

/** A list that counts as one who keeps a pointer to each of its objects. */
export class RefMultiListClass<T extends MultiListObject & { Add_Ref(): void; Release_Ref(): void }> extends GenericMultiListClass {
  destroy(): void { this.Reset_List() }
  Add(obj: T, onlyonce = true): boolean {
    const result = this.Internal_Add(obj, onlyonce)
    if (result) obj.Add_Ref()
    return result
  }
  Add_Tail(obj: T, onlyonce = true): boolean {
    const result = this.Internal_Add_Tail(obj, onlyonce)
    if (result) obj.Add_Ref()
    return result
  }
  Add_After(obj: T, existing_list_member: T, onlyonce = true): boolean {
    const result = this.Internal_Add_After(obj, existing_list_member, onlyonce)
    if (result) obj.Add_Ref()
    return result
  }
  Remove(obj: T): boolean {
    const result = this.Internal_Remove(obj)
    if (result) obj.Release_Ref()
    return result
  }
  Release_Head(): boolean {
    const obj = this.Internal_Remove_List_Head() as T | null
    obj?.Release_Ref()
    return obj !== null
  }
  Get_Head(): T | null {
    const obj = this.Internal_Get_List_Head() as T | null
    obj?.Add_Ref()
    return obj
  }
  Peek_Head(): T | null { return this.Internal_Get_List_Head() as T | null }
  /** Our reference is the caller's now. */
  Remove_Head(): T | null { return this.Internal_Remove_List_Head() as T | null }
  Reset_List(): void { while (this.Release_Head()) { /* until it is empty */ } }
}

export class RefMultiListIterator<T extends MultiListObject & { Add_Ref(): void; Release_Ref(): void }> extends GenericMultiListIterator {
  Get_Obj(): T {
    const obj = this.CurNode.Object as T
    obj?.Add_Ref()
    return obj
  }
  Peek_Obj(): T { return this.CurNode.Object as T }
  Remove_Current_Object(): void {
    const obj = this.Peek_Obj()
    if (obj !== null) {
      this.Next()
      ;(this.List as RefMultiListClass<T>).Remove(obj)
    }
  }
}
