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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DPoly.h. Take this line away when the file is translated.

import { PlaneClass, Vector3, untranslated } from './all.ts'

export class ClipPolyClass {
  Verts: unknown = null
  Reset(): void { return untranslated('ClipPolyClass::Reset') }
  Add_Vertex(point: Vector3): void { return untranslated('ClipPolyClass::Add_Vertex') }
  Clip(plane: PlaneClass, dest: ClipPolyClass): void { return untranslated('ClipPolyClass::Clip') }
}
