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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/textureloader.h. Take this line away when the file is translated.

import { State, TextureBaseClass, Vector3, blank, untranslated } from './all.ts'

export class TextureLoadTaskListNodeClass {
  Next: TextureLoadTaskListNodeClass | null = null
  Prev: TextureLoadTaskListNodeClass | null = null
  List: TextureLoadTaskListClass | null = null
  constructor() {  }
  Get_List(): TextureLoadTaskListClass | null { return untranslated('TextureLoadTaskListNodeClass::Get_List') }
}

export class TextureLoadTaskListClass {
  Root: TextureLoadTaskListNodeClass = blank(() => new TextureLoadTaskListNodeClass())
  constructor() {  }
  Is_Empty(): boolean { return untranslated('TextureLoadTaskListClass::Is_Empty') }
  Push_Front(task: TextureLoadTaskClass | null): void { return untranslated('TextureLoadTaskListClass::Push_Front') }
  Push_Back(task: TextureLoadTaskClass | null): void { return untranslated('TextureLoadTaskListClass::Push_Back') }
  Pop_Front(): TextureLoadTaskClass | null { return untranslated('TextureLoadTaskListClass::Pop_Front') }
  Pop_Back(): TextureLoadTaskClass | null { return untranslated('TextureLoadTaskListClass::Pop_Back') }
  Remove(task: TextureLoadTaskClass | null): void { return untranslated('TextureLoadTaskListClass::Remove') }
}

export class SynchronizedTextureLoadTaskListClass extends TextureLoadTaskListClass {
  CriticalSection: unknown = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof TextureLoadTaskListClass>));  }
  override Push_Front(task: TextureLoadTaskClass | null): void { return untranslated('SynchronizedTextureLoadTaskListClass::Push_Front') }
  override Push_Back(task: TextureLoadTaskClass | null): void { return untranslated('SynchronizedTextureLoadTaskListClass::Push_Back') }
  override Pop_Front(): TextureLoadTaskClass | null { return untranslated('SynchronizedTextureLoadTaskListClass::Pop_Front') }
  override Pop_Back(): TextureLoadTaskClass | null { return untranslated('SynchronizedTextureLoadTaskListClass::Pop_Back') }
  override Remove(task: TextureLoadTaskClass | null): void { return untranslated('SynchronizedTextureLoadTaskListClass::Remove') }
}

export class TextureLoadTaskClass extends TextureLoadTaskListNodeClass {
  Texture: TextureBaseClass | null = null
  D3DTexture: unknown = null
  Format: unknown = null
  Width: number = 0
  Height: number = 0
  MipLevelCount: number = 0
  Reduction: number = 0
  HSVShift: Vector3 = blank(() => new Vector3())
  LockedSurfacePtr: (number | null)[] = Array.from({ length: 12 }, () => null)
  LockedSurfacePitch: (number)[] = Array.from({ length: 12 }, () => 0)
  Type: unknown = null
  Priority: unknown = null
  State: unknown = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof TextureLoadTaskListNodeClass>));  }
  destroy(): void { return untranslated('TextureLoadTaskClass::~TextureLoadTaskClass') }
  static Create(tc: TextureBaseClass | null, type: unknown, priority: unknown): TextureLoadTaskClass | null { return untranslated('TextureLoadTaskClass::Create') }
  static Delete_Free_Pool(): void { return untranslated('TextureLoadTaskClass::Delete_Free_Pool') }
  Destroy(): void { return untranslated('TextureLoadTaskClass::Destroy') }
  Init(tc: TextureBaseClass | null, type: unknown, priority: unknown): void { return untranslated('TextureLoadTaskClass::Init') }
  Deinit(): void { return untranslated('TextureLoadTaskClass::Deinit') }
  Get_Type(): unknown { return untranslated('TextureLoadTaskClass::Get_Type') }
  Get_Priority(): unknown { return untranslated('TextureLoadTaskClass::Get_Priority') }
  Get_State(): unknown { return untranslated('TextureLoadTaskClass::Get_State') }
  Get_Format(): unknown { return untranslated('TextureLoadTaskClass::Get_Format') }
  Get_Width(): number { return untranslated('TextureLoadTaskClass::Get_Width') }
  Get_Height(): number { return untranslated('TextureLoadTaskClass::Get_Height') }
  Get_Mip_Level_Count(): number { return untranslated('TextureLoadTaskClass::Get_Mip_Level_Count') }
  Get_Reduction(): number { return untranslated('TextureLoadTaskClass::Get_Reduction') }
  Get_Locked_Surface_Ptr(level: number): number | null { return untranslated('TextureLoadTaskClass::Get_Locked_Surface_Ptr') }
  Get_Locked_Surface_Pitch(level: number): number { return untranslated('TextureLoadTaskClass::Get_Locked_Surface_Pitch') }
  Peek_Texture(): TextureBaseClass | null { return untranslated('TextureLoadTaskClass::Peek_Texture') }
  Peek_D3D_Texture(): unknown { return untranslated('TextureLoadTaskClass::Peek_D3D_Texture') }
  Set_Type(t: unknown): void { return untranslated('TextureLoadTaskClass::Set_Type') }
  Set_Priority(p: unknown): void { return untranslated('TextureLoadTaskClass::Set_Priority') }
  Set_State(s: unknown): void { return untranslated('TextureLoadTaskClass::Set_State') }
  Begin_Load(): boolean { return untranslated('TextureLoadTaskClass::Begin_Load') }
  Load(): boolean { return untranslated('TextureLoadTaskClass::Load') }
  End_Load(): void { return untranslated('TextureLoadTaskClass::End_Load') }
  Finish_Load(): void { return untranslated('TextureLoadTaskClass::Finish_Load') }
  Apply_Missing_Texture(): void { return untranslated('TextureLoadTaskClass::Apply_Missing_Texture') }
  Begin_Compressed_Load(): boolean { return untranslated('TextureLoadTaskClass::Begin_Compressed_Load') }
  Begin_Uncompressed_Load(): boolean { return untranslated('TextureLoadTaskClass::Begin_Uncompressed_Load') }
  Load_Compressed_Mipmap(): boolean { return untranslated('TextureLoadTaskClass::Load_Compressed_Mipmap') }
  Load_Uncompressed_Mipmap(): boolean { return untranslated('TextureLoadTaskClass::Load_Uncompressed_Mipmap') }
  Lock_Surfaces(): void { return untranslated('TextureLoadTaskClass::Lock_Surfaces') }
  Unlock_Surfaces(): void { return untranslated('TextureLoadTaskClass::Unlock_Surfaces') }
  Apply(initialize: boolean): void { return untranslated('TextureLoadTaskClass::Apply') }
}

export class CubeTextureLoadTaskClass extends TextureLoadTaskClass {
  LockedCubeSurfacePtr: ((number | null)[])[] = Array.from({ length: 6 }, () => Array.from({ length: 12 }, () => null))
  LockedCubeSurfacePitch: ((number)[])[] = Array.from({ length: 6 }, () => Array.from({ length: 12 }, () => 0))
  constructor() { super(...([] as unknown as ConstructorParameters<typeof TextureLoadTaskClass>));  }
  override Destroy(): void { return untranslated('CubeTextureLoadTaskClass::Destroy') }
  override Init(tc: TextureBaseClass | null, type: unknown, priority: unknown): void { return untranslated('CubeTextureLoadTaskClass::Init') }
  override Deinit(): void { return untranslated('CubeTextureLoadTaskClass::Deinit') }
  override Begin_Compressed_Load(): boolean { return untranslated('CubeTextureLoadTaskClass::Begin_Compressed_Load') }
  override Begin_Uncompressed_Load(): boolean { return untranslated('CubeTextureLoadTaskClass::Begin_Uncompressed_Load') }
  override Load_Compressed_Mipmap(): boolean { return untranslated('CubeTextureLoadTaskClass::Load_Compressed_Mipmap') }
  override Lock_Surfaces(): void { return untranslated('CubeTextureLoadTaskClass::Lock_Surfaces') }
  override Unlock_Surfaces(): void { return untranslated('CubeTextureLoadTaskClass::Unlock_Surfaces') }
  Get_Locked_CubeMap_Surface_Pointer(face: number, level: number): number | null { return untranslated('CubeTextureLoadTaskClass::Get_Locked_CubeMap_Surface_Pointer') }
  Get_Locked_CubeMap_Surface_Pitch(face: number, level: number): number { return untranslated('CubeTextureLoadTaskClass::Get_Locked_CubeMap_Surface_Pitch') }
  Peek_D3D_Cube_Texture(): unknown { return untranslated('CubeTextureLoadTaskClass::Peek_D3D_Cube_Texture') }
}

export class VolumeTextureLoadTaskClass extends TextureLoadTaskClass {
  LockedSurfaceSlicePitch: (number)[] = Array.from({ length: 12 }, () => 0)
  Depth: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof TextureLoadTaskClass>));  }
  override Destroy(): void { return untranslated('VolumeTextureLoadTaskClass::Destroy') }
  override Init(tc: TextureBaseClass | null, type: unknown, priority: unknown): void { return untranslated('VolumeTextureLoadTaskClass::Init') }
  override Begin_Compressed_Load(): boolean { return untranslated('VolumeTextureLoadTaskClass::Begin_Compressed_Load') }
  override Begin_Uncompressed_Load(): boolean { return untranslated('VolumeTextureLoadTaskClass::Begin_Uncompressed_Load') }
  override Load_Compressed_Mipmap(): boolean { return untranslated('VolumeTextureLoadTaskClass::Load_Compressed_Mipmap') }
  override Lock_Surfaces(): void { return untranslated('VolumeTextureLoadTaskClass::Lock_Surfaces') }
  override Unlock_Surfaces(): void { return untranslated('VolumeTextureLoadTaskClass::Unlock_Surfaces') }
  Get_Locked_Volume_Pointer(level: number): number | null { return untranslated('VolumeTextureLoadTaskClass::Get_Locked_Volume_Pointer') }
  Get_Locked_Volume_Row_Pitch(level: number): number { return untranslated('VolumeTextureLoadTaskClass::Get_Locked_Volume_Row_Pitch') }
  Get_Locked_Volume_Slice_Pitch(level: number): number { return untranslated('VolumeTextureLoadTaskClass::Get_Locked_Volume_Slice_Pitch') }
  Peek_D3D_Volume_Texture(): unknown { return untranslated('VolumeTextureLoadTaskClass::Peek_D3D_Volume_Texture') }
}
