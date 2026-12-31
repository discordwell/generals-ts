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


// Translated to TypeScript and changed: refcount.h of WWLib. Left out: TotalRefs and the list of the active references, which only a debug build counts.

/** An object that counts who keeps a pointer to it, and goes when nobody does any more. Whoever keeps one calls Add_Ref, and Release_Ref at the end. */
export abstract class RefCountClass {
  private NumRefs = 1

  Add_Ref(): void { this.NumRefs++ }
  Release_Ref(): void {
    this.NumRefs--
    if (this.NumRefs === 0) this.Delete_This()
  }
  Num_Refs(): number { return this.NumRefs }

  Delete_This(): void { this.destroy() }
  destroy(): void {}
}

/** `field = REF_PTR_SET(field, src)`: src gets one more reference, and what stood there before one less. REF_PTR_RELEASE is the same with null. */
export function REF_PTR_SET<T extends RefCountClass>(dst: T | null, src: T | null): T | null {
  src?.Add_Ref()
  dst?.Release_Ref()
  return src
}
