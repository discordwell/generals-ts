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

// Translated to TypeScript and changed: w3dexclusionlist.cpp and w3dexclusionlist.h.

import { untranslated } from './all.ts'
import type { HAnimClass } from './hanim.ts'
import type { HTreeClass } from './htree.ts'
import type { PrototypeClass } from './proto.ts'

/** Names of models that stay when a new map is loaded. Upper and lower case are not the same here. */
export class W3DExclusionListClass {
  private readonly NameHash: Set<string>
  constructor(names: readonly string[]) {
    this.NameHash = new Set(names)
  }

  Is_Excluded(proto: PrototypeClass): boolean {
    const root_name = proto.Get_Name()
    // don't preserve munged prototypes
    if (root_name.includes('#')) return false
    // chop off the sub-object name if present
    return this.Is_Excluded_char(root_name.split('.')[0]!)
  }
  Is_Excluded_HTreeClass(htree: HTreeClass): boolean { return this.Is_Excluded_char(htree.Get_Name()) }
  /** For HAnims, the name to check is the one trailing the '.' */
  Is_Excluded_HAnimClass(hanim: HAnimClass): boolean {
    const name = hanim.Get_Name()
    const tmp = name.indexOf('.')
    return tmp >= 0 && this.Is_Excluded_char(name.slice(tmp + 1))
  }
  Is_Excluded_char(root_name: string): boolean { return this.NameHash.has(root_name) }

  // Not translated yet.
  Names: unknown = null
  destroy(): void { return untranslated('W3DExclusionListClass::~W3DExclusionListClass') }
}
