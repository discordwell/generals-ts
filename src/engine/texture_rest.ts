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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/texture.h. Take this line away when the file is translated.

import { CubeTextureClass, RefCountClass, TextureClass, TextureLoadTaskClass, Vector3, VolumeTextureClass, blank, untranslated } from './all.ts'

export class TextureBaseClass extends RefCountClass {
  MipLevelCount: unknown = null
  Initialized: boolean = false
  IsLightmap: boolean = false
  IsCompressionAllowed: boolean = false
  IsProcedural: boolean = false
  IsReducible: boolean = false
  InactivationTime: number = 0
  ExtendedInactivationTime: number = 0
  LastInactivationSyncTime: number = 0
  LastAccessed: number = 0
  HSVShift: Vector3 = blank(() => new Vector3())
  Width: number = 0
  Height: number = 0
  D3DTexture: unknown = null
  Name: unknown = null
  FullPath: unknown = null
  texture_id: number = 0
  Pool: unknown = null
  Dirty: boolean = false
  TextureLoadTask: TextureLoadTaskClass | null = null
  ThumbnailLoadTask: TextureLoadTaskClass | null = null
  constructor(width: number, height: number, mip_level_count?: unknown, pool?: unknown, rendertarget?: boolean, reducible?: boolean) { super(...([] as unknown as ConstructorParameters<typeof RefCountClass>)); untranslated('TextureBaseClass::TextureBaseClass') }
  override destroy(): void { return untranslated('TextureBaseClass::~TextureBaseClass') }
  Get_Asset_Type(): unknown { return untranslated('TextureBaseClass::Get_Asset_Type = 0') }
  Set_Texture_Name(name: string | null): void { return untranslated('TextureBaseClass::Set_Texture_Name') }
  Set_Full_Path(path: string | null): void { return untranslated('TextureBaseClass::Set_Full_Path') }
  Get_Texture_Name(): unknown { return untranslated('TextureBaseClass::Get_Texture_Name') }
  Get_Full_Path(): unknown { return untranslated('TextureBaseClass::Get_Full_Path') }
  Get_ID(): number { return untranslated('TextureBaseClass::Get_ID') }
  Get_Mip_Level_Count(): number { return untranslated('TextureBaseClass::Get_Mip_Level_Count') }
  Get_Width(): number { return untranslated('TextureBaseClass::Get_Width') }
  Get_Height(): number { return untranslated('TextureBaseClass::Get_Height') }
  Set_Inactivation_Time(time: number): void { return untranslated('TextureBaseClass::Set_Inactivation_Time') }
  Get_Inactivation_Time(): number { return untranslated('TextureBaseClass::Get_Inactivation_Time') }
  Get_Priority(): number { return untranslated('TextureBaseClass::Get_Priority') }
  Set_Priority(priority: number): number { return untranslated('TextureBaseClass::Set_Priority') }
  Get_Texture_Memory_Usage(): number { return untranslated('TextureBaseClass::Get_Texture_Memory_Usage = 0') }
  Is_Initialized(): boolean { return untranslated('TextureBaseClass::Is_Initialized') }
  Is_Lightmap(): boolean { return untranslated('TextureBaseClass::Is_Lightmap') }
  Is_Procedural(): boolean { return untranslated('TextureBaseClass::Is_Procedural') }
  Is_Reducible(): boolean { return untranslated('TextureBaseClass::Is_Reducible') }
  static _Get_Total_Locked_Surface_Size(): number { return untranslated('TextureBaseClass::_Get_Total_Locked_Surface_Size') }
  static _Get_Total_Texture_Size(): number { return untranslated('TextureBaseClass::_Get_Total_Texture_Size') }
  static _Get_Total_Lightmap_Texture_Size(): number { return untranslated('TextureBaseClass::_Get_Total_Lightmap_Texture_Size') }
  static _Get_Total_Procedural_Texture_Size(): number { return untranslated('TextureBaseClass::_Get_Total_Procedural_Texture_Size') }
  static _Get_Total_Locked_Surface_Count(): number { return untranslated('TextureBaseClass::_Get_Total_Locked_Surface_Count') }
  static _Get_Total_Texture_Count(): number { return untranslated('TextureBaseClass::_Get_Total_Texture_Count') }
  static _Get_Total_Lightmap_Texture_Count(): number { return untranslated('TextureBaseClass::_Get_Total_Lightmap_Texture_Count') }
  static _Get_Total_Procedural_Texture_Count(): number { return untranslated('TextureBaseClass::_Get_Total_Procedural_Texture_Count') }
  Init(): void { return untranslated('TextureBaseClass::Init = 0') }
  Invalidate(): void { return untranslated('TextureBaseClass::Invalidate') }
  Peek_D3D_Base_Texture(): unknown { return untranslated('TextureBaseClass::Peek_D3D_Base_Texture') }
  Set_D3D_Base_Texture(tex: unknown): void { return untranslated('TextureBaseClass::Set_D3D_Base_Texture') }
  Get_Pool(): unknown { return untranslated('TextureBaseClass::Get_Pool') }
  Is_Missing_Texture(): boolean { return untranslated('TextureBaseClass::Is_Missing_Texture') }
  Is_Dirty(): boolean { return untranslated('TextureBaseClass::Is_Dirty') }
  Set_Dirty(): void { return untranslated('TextureBaseClass::Set_Dirty') }
  Clean(): void { return untranslated('TextureBaseClass::Clean') }
  Set_HSV_Shift(hsv_shift: Vector3): void { return untranslated('TextureBaseClass::Set_HSV_Shift') }
  Get_HSV_Shift(): Vector3 { return untranslated('TextureBaseClass::Get_HSV_Shift') }
  Is_Compression_Allowed(): boolean { return untranslated('TextureBaseClass::Is_Compression_Allowed') }
  Get_Reduction(): number { return untranslated('TextureBaseClass::Get_Reduction') }
  Apply_New_Surface(tex: unknown, initialized: boolean, disable_auto_invalidation?: boolean): void { return untranslated('TextureBaseClass::Apply_New_Surface = 0') }
  static Invalidate_Old_Unused_Textures(inactive_time_override: number): void { return untranslated('TextureBaseClass::Invalidate_Old_Unused_Textures') }
  Apply(stage: number): void { return untranslated('TextureBaseClass::Apply = 0') }
  static Apply_Null(stage: number): void { return untranslated('TextureBaseClass::Apply_Null') }
  As_TextureClass(): TextureClass | null { return untranslated('TextureBaseClass::As_TextureClass') }
  As_CubeTextureClass(): CubeTextureClass | null { return untranslated('TextureBaseClass::As_CubeTextureClass') }
  As_VolumeTextureClass(): VolumeTextureClass | null { return untranslated('TextureBaseClass::As_VolumeTextureClass') }
  Peek_D3D_Texture(): unknown { return untranslated('TextureBaseClass::Peek_D3D_Texture') }
  Peek_D3D_VolumeTexture(): unknown { return untranslated('TextureBaseClass::Peek_D3D_VolumeTexture') }
  Peek_D3D_CubeTexture(): unknown { return untranslated('TextureBaseClass::Peek_D3D_CubeTexture') }
  Load_Locked_Surface(): void { return untranslated('TextureBaseClass::Load_Locked_Surface') }
  Poke_Texture(tex: unknown): void { return untranslated('TextureBaseClass::Poke_Texture') }
}

export class ZTextureClass extends TextureBaseClass {
  DepthStencilTextureFormat: unknown = null
  constructor(width: number, height: number, zformat: unknown, mip_level_count?: unknown, pool?: unknown) { super(...([] as unknown as ConstructorParameters<typeof TextureBaseClass>)); untranslated('ZTextureClass::ZTextureClass') }
  Get_Texture_Format(): unknown { return untranslated('ZTextureClass::Get_Texture_Format') }
  override Get_Asset_Type(): unknown { return untranslated('ZTextureClass::Get_Asset_Type') }
  override Init(): void { return untranslated('ZTextureClass::Init') }
  override Apply_New_Surface(tex: unknown, initialized: boolean, disable_auto_invalidation?: boolean): void { return untranslated('ZTextureClass::Apply_New_Surface') }
  override Apply(stage: number): void { return untranslated('ZTextureClass::Apply') }
  Get_D3D_Surface_Level(level?: number): unknown { return untranslated('ZTextureClass::Get_D3D_Surface_Level') }
  override Get_Texture_Memory_Usage(): number { return untranslated('ZTextureClass::Get_Texture_Memory_Usage') }
}
