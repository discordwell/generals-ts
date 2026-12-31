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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/projector.h. Take this line away when the file is translated.

import { AABoxClass, Matrix3D, Matrix4x4, MatrixMapperClass, OBBoxClass, Vector3, blank, untranslated } from './all.ts'

export class ProjectorClass {
  Transform: Matrix3D = blank(() => new Matrix3D())
  Projection: Matrix4x4 = blank(() => new Matrix4x4())
  LocalBoundingVolume: AABoxClass = blank(() => new AABoxClass())
  WorldBoundingVolume: OBBoxClass = blank(() => new OBBoxClass())
  Mapper: MatrixMapperClass | null = null
  constructor() {  }
  destroy(): void { return untranslated('ProjectorClass::~ProjectorClass') }
  Set_Transform(tm: Matrix3D): void { return untranslated('ProjectorClass::Set_Transform') }
  Get_Transform(): Matrix3D { return untranslated('ProjectorClass::Get_Transform') }
  Set_Perspective_Projection(hfov: number, vfov: number, znear: number, zfar: number): void { return untranslated('ProjectorClass::Set_Perspective_Projection') }
  Set_Ortho_Projection(xmin: number, xmax: number, ymin: number, ymax: number, znear: number, zfar: number): void { return untranslated('ProjectorClass::Set_Ortho_Projection') }
  Get_Bounding_Volume(): OBBoxClass { return untranslated('ProjectorClass::Get_Bounding_Volume') }
  Compute_Texture_Coordinate(point: Vector3, set_stq: Vector3 | null): void { return untranslated('ProjectorClass::Compute_Texture_Coordinate') }
  Peek_Mapper(): MatrixMapperClass | null { return untranslated('ProjectorClass::Peek_Mapper') }
  Update_WS_Bounding_Volume(): void { return untranslated('ProjectorClass::Update_WS_Bounding_Volume') }
}
