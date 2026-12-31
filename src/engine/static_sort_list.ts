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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/static_sort_list.h. Take this line away when the file is translated.

import { RenderInfoClass, RenderObjClass, untranslated } from './all.ts'

export class StaticSortListClass {
  constructor() {  }
  destroy(): void { return untranslated('StaticSortListClass::~StaticSortListClass') }
  Add_To_List(robj: RenderObjClass | null, sort_level: number): void { return untranslated('StaticSortListClass::Add_To_List = 0') }
  Render_And_Clear(rinfo: RenderInfoClass): void { return untranslated('StaticSortListClass::Render_And_Clear = 0') }
}

export class DefaultStaticSortListClass extends StaticSortListClass {
  MinSort: number = 0
  MaxSort: number = 0
  SortLists: (unknown)[] = Array.from({ length: 33 }, () => null)
  constructor() { super(...([] as unknown as ConstructorParameters<typeof StaticSortListClass>));  }
  override destroy(): void { return untranslated('DefaultStaticSortListClass::~DefaultStaticSortListClass') }
  override Add_To_List(robj: RenderObjClass | null, sort_level: number): void { return untranslated('DefaultStaticSortListClass::Add_To_List') }
  override Render_And_Clear(rinfo: RenderInfoClass): void { return untranslated('DefaultStaticSortListClass::Render_And_Clear') }
  Get_Min_Sort(): number { return untranslated('DefaultStaticSortListClass::Get_Min_Sort') }
  Get_Max_Sort(): number { return untranslated('DefaultStaticSortListClass::Get_Max_Sort') }
  Set_Min_Sort(value: number): void { return untranslated('DefaultStaticSortListClass::Set_Min_Sort') }
  Set_Max_Sort(value: number): void { return untranslated('DefaultStaticSortListClass::Set_Max_Sort') }
}
