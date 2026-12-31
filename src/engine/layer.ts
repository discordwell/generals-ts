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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/layer.h. Take this line away when the file is translated.

import { CameraClass, SceneClass, Vector3, blank, untranslated } from './all.ts'

export class LayerClass {
  Clear: boolean = false
  ClearZ: boolean = false
  ClearColor: Vector3 = blank(() => new Vector3())
  Scene: SceneClass | null = null
  Camera: CameraClass | null = null
  /** The C++ has others: (SceneClass *, CameraClass *, bool, bool, const Vector3 &) and (const LayerClass &) */
  constructor() {  }
  destroy(): void { return untranslated('LayerClass::~LayerClass') }
  Set_Scene(scene: SceneClass | null): void { return untranslated('LayerClass::Set_Scene') }
  Get_Scene(): SceneClass | null { return untranslated('LayerClass::Get_Scene') }
  Peek_Scene(): SceneClass | null { return untranslated('LayerClass::Peek_Scene') }
  Set_Camera(cam: CameraClass | null): void { return untranslated('LayerClass::Set_Camera') }
  Get_Camera(): CameraClass | null { return untranslated('LayerClass::Get_Camera') }
  Peek_Camera(): CameraClass | null { return untranslated('LayerClass::Peek_Camera') }
  Set(layer: LayerClass): void { return untranslated('LayerClass::Set') }
}
