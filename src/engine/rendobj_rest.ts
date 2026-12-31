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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/rendobj.h. Take this line away when the file is translated.

import { RenderInfoClass, RenderObjClass, untranslated } from './all.ts'

export class RenderHookClass {
  /** The C++ has others: (const RenderHookClass &) */
  constructor() {  }
  destroy(): void { return untranslated('RenderHookClass::~RenderHookClass') }
  Pre_Render(robj: RenderObjClass | null, rinfo: RenderInfoClass): boolean { return untranslated('RenderHookClass::Pre_Render = 0') }
  Post_Render(robj: RenderObjClass | null, rinfo: RenderInfoClass): void { return untranslated('RenderHookClass::Post_Render = 0') }
  set(src: RenderHookClass): RenderHookClass { return untranslated('RenderHookClass::operator=') }
}
