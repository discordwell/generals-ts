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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/metalmap.h. Take this line away when the file is translated.

import { type Ref, TextureClass, Vector3, blank, untranslated } from './all.ts'

export class MetalMapManagerClass {
  static _NormalTable: Vector3 | null = null
  MapCount: number = 0
  Textures: TextureClass | null = null
  MetalParameters: MetalMapManagerClass_MetalParams | null = null
  CurrentAmbient: Vector3 = blank(() => new Vector3())
  CurrentMainLightColor: Vector3 = blank(() => new Vector3())
  CurrentMainLightDir: Vector3 = blank(() => new Vector3())
  CurrentCameraDir: Vector3 = blank(() => new Vector3())
  Use16Bit: boolean = false
  constructor(ini: Ref<unknown>) { untranslated('MetalMapManagerClass::MetalMapManagerClass') }
  destroy(): void { return untranslated('MetalMapManagerClass::~MetalMapManagerClass') }
  Get_Metal_Map(id: number): TextureClass | null { return untranslated('MetalMapManagerClass::Get_Metal_Map') }
  Metal_Map_Count(): number { return untranslated('MetalMapManagerClass::Metal_Map_Count') }
  Update_Lighting(ambient: Vector3, main_light_color: Vector3, main_light_dir: Vector3, camera_dir: Vector3): void { return untranslated('MetalMapManagerClass::Update_Lighting') }
  Update_Textures(): void { return untranslated('MetalMapManagerClass::Update_Textures') }
  initialize_normal_table(): void { return untranslated('MetalMapManagerClass::initialize_normal_table') }
  initialize_metal_params(map_count: number, metal_params: MetalMapManagerClass_MetalParams | null): void { return untranslated('MetalMapManagerClass::initialize_metal_params') }
}

export class MetalMapManagerClass_MetalParams {
  AmbientColor: Vector3 = blank(() => new Vector3())
  DiffuseColor: Vector3 = blank(() => new Vector3())
  SpecularColor: Vector3 = blank(() => new Vector3())
  Shininess: number = 0
}
