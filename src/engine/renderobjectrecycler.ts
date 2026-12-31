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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/renderobjectrecycler.h. Take this line away when the file is translated.

import { Matrix3D, RenderObjClass, untranslated } from './all.ts'

export class RenderObjectRecyclerClass {
  InactiveModels: unknown = null
  Reset(): void { return untranslated('RenderObjectRecyclerClass::Reset') }
  Get_Render_Object(name: string | null, tm: Matrix3D): RenderObjClass | null { return untranslated('RenderObjectRecyclerClass::Get_Render_Object') }
  Return_Render_Object(obj: RenderObjClass | null): void { return untranslated('RenderObjectRecyclerClass::Return_Render_Object') }
  Insert_Inactive_Model(obj: RenderObjClass | null): void { return untranslated('RenderObjectRecyclerClass::Insert_Inactive_Model') }
  Reset_Model(model: RenderObjClass | null): void { return untranslated('RenderObjectRecyclerClass::Reset_Model') }
}
