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

// Translated to TypeScript and changed: hanimmgr.cpp and hanimmgr.h.

import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { W3D_CHUNK_ANIMATION, W3D_CHUNK_COMPRESSED_ANIMATION, W3D_CHUNK_MORPH_ANIMATION } from '../formats/w3d_file.ts'
import { HCompressedAnimClass, HMorphAnimClass, HRawAnimClass, WW3DAssetManager, toLower, type HAnimClass, type W3DExclusionListClass } from './all.ts'

const Get_HTree = (name: string): ReturnType<WW3DAssetManager['Get_HTree']> => WW3DAssetManager.Get_Instance()!.Get_HTree(name)
const Get_HAnim = (name: string): HAnimClass | null => WW3DAssetManager.Get_Instance()!.Get_HAnim(name)

/** Keeps track of all of the motion data. Upper and lower case are the same in the names. */
export class HAnimManagerClass {
  private readonly AnimPtrTable = new Map<string, HAnimClass>()
  /** Animations that no file has, so that nobody searches for them again. */
  private readonly MissingAnimTable = new Set<string>()

  /** 0, or 1 for an error. */
  Load_Anim(cload: ChunkLoadClass): number {
    switch (cload.Cur_Chunk_ID()) {
      case W3D_CHUNK_ANIMATION:
        return this.Load_Raw_Anim(cload)
      case W3D_CHUNK_COMPRESSED_ANIMATION:
        return this.Load_Compressed_Anim(cload)
      case W3D_CHUNK_MORPH_ANIMATION:
        return this.Load_Morph_Anim(cload)
    }
    return 0
  }
  private Load_Morph_Anim(cload: ChunkLoadClass): number {
    const newanim = new HMorphAnimClass()
    return newanim.Load_W3D(cload, Get_HTree, Get_HAnim) === HMorphAnimClass.OK ? this.Add_New_Anim(newanim) : 1
  }
  private Load_Raw_Anim(cload: ChunkLoadClass): number {
    const newanim = new HRawAnimClass()
    return newanim.Load_W3D(cload, Get_HTree) === HRawAnimClass.OK ? this.Add_New_Anim(newanim) : 1
  }
  private Load_Compressed_Anim(cload: ChunkLoadClass): number {
    const newanim = new HCompressedAnimClass()
    return newanim.Load_W3D(cload, Get_HTree) === HCompressedAnimClass.OK ? this.Add_New_Anim(newanim) : 1
  }
  private Add_New_Anim(newanim: HAnimClass): number {
    if (this.Peek_Anim(newanim.Get_Name()) !== null) return 1 // duplicate exists!
    this.Add_Anim(newanim)
    return 0
  }

  Peek_Anim(name: string): HAnimClass | null { return this.AnimPtrTable.get(toLower(name)) ?? null }
  Get_Anim(name: string): HAnimClass | null { return this.Peek_Anim(name) }
  Add_Anim(new_anim: HAnimClass): boolean {
    this.AnimPtrTable.set(toLower(new_anim.Get_Key()), new_anim)
    return true
  }

  Free_All_Anims(): void { this.AnimPtrTable.clear() }
  /**
   * The C++ also keeps what somebody still plays (Num_Refs), which is not known here. This is called when a map begins, before there is anything on it. Whoever still has an animation
   * goes on with it, and the next Get_Anim gives another one, read anew from the same file.
   */
  Free_All_Anims_With_Exclusion_List(exclusion_list: W3DExclusionListClass): void {
    for (const [key, anim] of this.AnimPtrTable) if (!exclusion_list.Is_Excluded_HAnimClass(anim)) this.AnimPtrTable.delete(key)
  }
  /** File that this anim came from should be the name after the '.'. Anims are named in the format: <skeleton>.<animname> */
  Create_Asset_List(exclusion_list: string[]): void {
    for (const anim of this.AnimPtrTable.values()) {
      const anim_name = anim.Get_Name()
      const filename = anim_name.indexOf('.')
      if (filename >= 0) exclusion_list.push(anim_name.slice(filename + 1))
    }
  }

  Register_Missing(name: string): void { this.MissingAnimTable.add(toLower(name)) }
  Is_Missing(name: string): boolean { return this.MissingAnimTable.has(toLower(name)) }
  Reset_Missing(): void { this.MissingAnimTable.clear() }

  /** For HAnimManagerIterator. The C++ goes by the hash of the names; nobody in the game asks for them all. */
  Anims(): HAnimClass[] { return [...this.AnimPtrTable.values()] }
}
