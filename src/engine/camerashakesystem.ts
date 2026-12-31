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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/camerashakesystem.h. Take this line away when the file is translated.

import { Vector3, blank, untranslated } from './all.ts'

export class CameraShakeSystemClass {
  CameraShakerList: unknown = null
  constructor() {  }
  destroy(): void { return untranslated('CameraShakeSystemClass::~CameraShakeSystemClass') }
  Add_Camera_Shake(position: Vector3, radius?: number, duration?: number, power?: number): void { return untranslated('CameraShakeSystemClass::Add_Camera_Shake') }
  Timestep(dt: number): void { return untranslated('CameraShakeSystemClass::Timestep') }
  IsCameraShaking(): boolean { return untranslated('CameraShakeSystemClass::IsCameraShaking') }
  Update_Camera_Shaker(camera_position: Vector3, shaker_angles: Vector3 | null): void { return untranslated('CameraShakeSystemClass::Update_Camera_Shaker') }
}

export class CameraShakeSystemClass_CameraShakerClass {
  Position: Vector3 = blank(() => new Vector3())
  Radius: number = 0
  Duration: number = 0
  Intensity: number = 0
  ElapsedTime: number = 0
  Omega: Vector3 = blank(() => new Vector3())
  Phi: Vector3 = blank(() => new Vector3())
  constructor(position: Vector3, radius: number, duration: number, power: number) { untranslated('CameraShakeSystemClass::CameraShakerClass::CameraShakeSystemClass::CameraShakerClass') }
  destroy(): void { return untranslated('CameraShakeSystemClass::CameraShakerClass::~CameraShakerClass') }
  Timestep(dt: number): void { return untranslated('CameraShakeSystemClass::CameraShakerClass::Timestep') }
  Is_Expired(): boolean { return untranslated('CameraShakeSystemClass::CameraShakerClass::Is_Expired') }
  Compute_Rotations(pos: Vector3, set_angles: Vector3 | null): void { return untranslated('CameraShakeSystemClass::CameraShakerClass::Compute_Rotations') }
}
