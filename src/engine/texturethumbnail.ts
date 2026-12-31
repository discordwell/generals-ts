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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/texturethumbnail.h. Take this line away when the file is translated.

import { untranslated } from './all.ts'

export class ThumbnailClass {
  Name: unknown = null
  Bitmap: number | null = null
  Width: number = 0
  Height: number = 0
  OriginalTextureWidth: number = 0
  OriginalTextureHeight: number = 0
  OriginalTextureMipLevelCount: number = 0
  OriginalTextureFormat: unknown = null
  DateTime: number = 0
  Allocated: boolean = false
  Manager: ThumbnailManagerClass | null = null
  /** The C++ has others: (ThumbnailManagerClass *, const StringClass &) */
  constructor(manager: ThumbnailManagerClass | null, name: string | null, bitmap: number | null, w: number, h: number, original_w: number, original_h: number, original_mip_level_count: number, original_format: unknown, allocated: boolean, date_time: number) { untranslated('ThumbnailClass::ThumbnailClass') }
  destroy(): void { return untranslated('ThumbnailClass::~ThumbnailClass') }
  Peek_Bitmap(): number | null { return untranslated('ThumbnailClass::Peek_Bitmap') }
  Get_Format(): unknown { return untranslated('ThumbnailClass::Get_Format') }
  Get_Width(): number { return untranslated('ThumbnailClass::Get_Width') }
  Get_Height(): number { return untranslated('ThumbnailClass::Get_Height') }
  Get_Original_Texture_Width(): number { return untranslated('ThumbnailClass::Get_Original_Texture_Width') }
  Get_Original_Texture_Height(): number { return untranslated('ThumbnailClass::Get_Original_Texture_Height') }
  Get_Original_Texture_Mip_Level_Count(): number { return untranslated('ThumbnailClass::Get_Original_Texture_Mip_Level_Count') }
  Get_Original_Texture_Format(): unknown { return untranslated('ThumbnailClass::Get_Original_Texture_Format') }
  Get_Date_Time(): number { return untranslated('ThumbnailClass::Get_Date_Time') }
  Get_Name(): unknown { return untranslated('ThumbnailClass::Get_Name') }
}

export class ThumbnailManagerClass {
  static CreateThumbnailIfNotFound: boolean = false
  PerTextureTimeStampUsed: boolean = false
  ThumbnailFileName: unknown = null
  MixFileName: unknown = null
  ThumbnailHash: unknown = null
  ThumbnailMemory: number | null = null
  Changed: boolean = false
  DateTime: number = 0
  constructor(thumbnail_filename: string | null, mix_file_name: string | null) { untranslated('ThumbnailManagerClass::ThumbnailManagerClass') }
  glueEnforcer(): number { return untranslated('ThumbnailManagerClass::glueEnforcer') }
  destroy(): void { return untranslated('ThumbnailManagerClass::~ThumbnailManagerClass') }
  Remove_From_Hash(thumb: ThumbnailClass | null): void { return untranslated('ThumbnailManagerClass::Remove_From_Hash') }
  Insert_To_Hash(thumb: ThumbnailClass | null): void { return untranslated('ThumbnailManagerClass::Insert_To_Hash') }
  Get_From_Hash(name: unknown): ThumbnailClass | null { return untranslated('ThumbnailManagerClass::Get_From_Hash') }
  Create_Thumbnails(): void { return untranslated('ThumbnailManagerClass::Create_Thumbnails') }
  static Update_Thumbnail_File(mix_file_name: string | null, display_message_box: boolean): void { return untranslated('ThumbnailManagerClass::Update_Thumbnail_File') }
  Load(): void { return untranslated('ThumbnailManagerClass::Load') }
  Save(force?: boolean): void { return untranslated('ThumbnailManagerClass::Save') }
  Peek_Thumbnail_Instance(name: unknown): ThumbnailClass | null { return untranslated('ThumbnailManagerClass::Peek_Thumbnail_Instance') }
  static Add_Thumbnail_Manager(thumbnail_filename: string | null, mix_file_name: string | null): void { return untranslated('ThumbnailManagerClass::Add_Thumbnail_Manager') }
  static Remove_Thumbnail_Manager(thumbnail_filename: string | null): void { return untranslated('ThumbnailManagerClass::Remove_Thumbnail_Manager') }
  static Peek_Thumbnail_Manager(thumbnail_filename: string | null): ThumbnailManagerClass | null { return untranslated('ThumbnailManagerClass::Peek_Thumbnail_Manager') }
  static Peek_Thumbnail_Instance_From_Any_Manager(name: unknown): ThumbnailClass | null { return untranslated('ThumbnailManagerClass::Peek_Thumbnail_Instance_From_Any_Manager') }
  static Is_Thumbnail_Created_If_Not_Found(): boolean { return untranslated('ThumbnailManagerClass::Is_Thumbnail_Created_If_Not_Found') }
  static Create_Thumbnail_If_Not_Found(create: boolean): void { return untranslated('ThumbnailManagerClass::Create_Thumbnail_If_Not_Found') }
  Is_Per_Texture_Time_Stamp_Used(): boolean { return untranslated('ThumbnailManagerClass::Is_Per_Texture_Time_Stamp_Used') }
  Enable_Per_Texture_Time_Stamp(enable: boolean): void { return untranslated('ThumbnailManagerClass::Enable_Per_Texture_Time_Stamp') }
  static Pre_Init(display_message_box: boolean): void { return untranslated('ThumbnailManagerClass::Pre_Init') }
  static Init(): void { return untranslated('ThumbnailManagerClass::Init') }
  static Deinit(): void { return untranslated('ThumbnailManagerClass::Deinit') }
}
