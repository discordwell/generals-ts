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

// Translated to TypeScript and changed: htreemgr.cpp and htreemgr.h.

import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { toLower } from './asciistring.ts'
import { HTreeClass } from './htree.ts'
import type { W3DExclusionListClass } from './w3dexclusionlist.ts'

/** Keeps track of all of the hierarchy trees. A hierarchy tree is the base pose for a hierarchy model. Upper and lower case are the same in the names. */
export class HTreeManagerClass {
  private TreePtr: HTreeClass[] = []
  private readonly TreeHash = new Map<string, HTreeClass>()

  Free_All_Trees(): void {
    this.TreeHash.clear()
    this.TreePtr = []
  }
  /** The C++ leaves a tree that moves up in its old place too, and deletes it twice the next time. */
  Free_All_Trees_With_Exclusion_List(exclusion_list: W3DExclusionListClass): void {
    this.TreePtr = this.TreePtr.filter(tree => exclusion_list.Is_Excluded_HTreeClass(tree))
    this.TreeHash.clear()
    // Add back any trees that were not deleted
    for (const tree of this.TreePtr) this.TreeHash.set(toLower(tree.Get_Name()), tree)
  }

  /** 0, or 1 for an error. */
  Load_Tree(cload: ChunkLoadClass): number {
    const newtree = new HTreeClass()
    if (newtree.Load_W3D(cload) !== HTreeClass.OK) return 1
    // tree with this name already exists, reject it!
    if (this.Get_Tree_ID(newtree.Get_Name()) !== -1) return 1
    this.TreePtr.push(newtree)
    this.TreeHash.set(toLower(newtree.Get_Name()), newtree)
    return 0
  }
  Num_Trees(): number { return this.TreePtr.length }
  Get_Tree_ID(name: string): number {
    const tree = this.Get_Tree(name)
    return tree ? this.TreePtr.indexOf(tree) : -1
  }
  Get_Tree_Name(idx: number): string | null { return this.Get_Tree_int(idx)?.Get_Name() ?? null }
  Get_Tree(name: string): HTreeClass | null { return this.TreeHash.get(toLower(name)) ?? null }
  Get_Tree_int(id: number): HTreeClass | null { return this.TreePtr[id] ?? null }
}
