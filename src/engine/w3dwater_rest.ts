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

// Skeleton written by tools/skeletons.ts from GameEngineDevice/Include/W3DDevice/GameClient/W3DWater.h. Take this line away when the file is translated.

import { TextureClass } from './all.ts'

export class WaterRenderObjClass_SEA_PATCH_VERTEX {
  x: number = 0
  y: number = 0
  z: number = 0
  c: number = 0
  tu: number = 0
  tv: number = 0
}

export class WaterRenderObjClass_WaterMeshData {
  height: number = 0
  velocity: number = 0
  status: number = 0
  preferredHeight: number = 0
}

export class WaterRenderObjClass_Setting {
  skyTexture: TextureClass | null = null
  waterTexture: TextureClass | null = null
  waterRepeatCount: number = 0
  skyTexelsPerUnit: number = 0
  vertex00Diffuse: number = 0
  vertex10Diffuse: number = 0
  vertex11Diffuse: number = 0
  vertex01Diffuse: number = 0
  waterDiffuse: number = 0
  transparentWaterDiffuse: number = 0
  uScrollPerMs: number = 0
  vScrollPerMs: number = 0
}
