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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/ddsfile.h. Take this line away when the file is translated.

import { Vector3, blank, format, untranslated } from './all.ts'

export class LegacyDDCOLORKEY {
  ColorSpaceLowValue: number = 0
  ColorSpaceHighValue: number = 0
}

export class LegacyDDSCAPS2 {
  Caps: number = 0
  Caps2: number = 0
  Caps3: number = 0
  Caps4: number = 0
}

export class LegacyDDPIXELFORMAT {
  Size: number = 0
  Flags: number = 0
  FourCC: number = 0
}

export class LegacyDDSURFACEDESC2 {
  Size: number = 0
  Flags: number = 0
  Height: number = 0
  Width: number = 0
  AlphaBitDepth: number = 0
  Reserved: number = 0
  Surface: void | null = null
  CKDestBlt: LegacyDDCOLORKEY = blank(() => new LegacyDDCOLORKEY())
  CKSrcOverlay: LegacyDDCOLORKEY = blank(() => new LegacyDDCOLORKEY())
  CKSrcBlt: LegacyDDCOLORKEY = blank(() => new LegacyDDCOLORKEY())
  PixelFormat: LegacyDDPIXELFORMAT = blank(() => new LegacyDDPIXELFORMAT())
  Caps: LegacyDDSCAPS2 = blank(() => new LegacyDDSCAPS2())
  TextureStage: number = 0
}

export class DDSFileClass {
  Width: number = 0
  Height: number = 0
  Depth: number = 0
  FullWidth: number = 0
  FullHeight: number = 0
  FullDepth: number = 0
  MipLevels: number = 0
  DateTime: number = 0
  ReductionFactor: number = 0
  DDSMemory: number | null = null
  Format: unknown = null
  Type: unknown = null
  LevelSizes: number | null = null
  LevelOffsets: number | null = null
  CubeFaceSize: number = 0
  SurfaceDesc: LegacyDDSURFACEDESC2 = blank(() => new LegacyDDSURFACEDESC2())
  Name: string = ''
  constructor(name: string | null, reduction_factor: number) { untranslated('DDSFileClass::DDSFileClass') }
  static Calculate_DXTC_Surface_Size(width: number, height: number, format: unknown): number { return untranslated('DDSFileClass::Calculate_DXTC_Surface_Size') }
  destroy(): void { return untranslated('DDSFileClass::~DDSFileClass') }
  Get_Width(level: number): number { return untranslated('DDSFileClass::Get_Width') }
  Get_Height(level: number): number { return untranslated('DDSFileClass::Get_Height') }
  Get_Depth(level: number): number { return untranslated('DDSFileClass::Get_Depth') }
  Get_Full_Width(): number { return untranslated('DDSFileClass::Get_Full_Width') }
  Get_Full_Height(): number { return untranslated('DDSFileClass::Get_Full_Height') }
  Get_Full_Depth(): number { return untranslated('DDSFileClass::Get_Full_Depth') }
  Get_Date_Time(): number { return untranslated('DDSFileClass::Get_Date_Time') }
  Get_Mip_Level_Count(): number { return untranslated('DDSFileClass::Get_Mip_Level_Count') }
  Get_Memory_Pointer(level: number): number | null { return untranslated('DDSFileClass::Get_Memory_Pointer') }
  Get_Level_Size(level: number): number { return untranslated('DDSFileClass::Get_Level_Size') }
  Get_Format(): unknown { return untranslated('DDSFileClass::Get_Format') }
  Get_Type(): unknown { return untranslated('DDSFileClass::Get_Type') }
  Copy_Level_To_Surface(level: number, d3d_surface: unknown, hsv_shift?: Vector3): void { return untranslated('DDSFileClass::Copy_Level_To_Surface') }
  Copy_Level_To_Surface_unsignedint_WW3DFormat_unsignedint_unsignedint_unsignedchar_unsignedint_Vector3(level: number, dest_format: unknown, dest_width: number, dest_height: number, dest_surface: number | null, dest_pitch: number, hsv_shift?: Vector3): void { return untranslated('DDSFileClass::Copy_Level_To_Surface(unsigned int, WW3DFormat, unsigned int, unsigned int, unsigned char *, unsigned int, const Vector3 &)') }
  Get_CubeMap_Memory_Pointer(face: number, level: number): number | null { return untranslated('DDSFileClass::Get_CubeMap_Memory_Pointer') }
  Copy_CubeMap_Level_To_Surface(face: number, level: number, dest_format: unknown, width: number, height: number, surf: number | null, pitch: number, hsv_shift?: Vector3): void { return untranslated('DDSFileClass::Copy_CubeMap_Level_To_Surface') }
  Get_Volume_Memory_Pointer(level: number): number | null { return untranslated('DDSFileClass::Get_Volume_Memory_Pointer') }
  Copy_Volume_Level_To_Surface(level: number, depth: number, dest_format: unknown, width: number, height: number, vol: number | null, row_pitch: number, slice_pitch: number, hsv_shift?: Vector3): void { return untranslated('DDSFileClass::Copy_Volume_Level_To_Surface') }
  Get_Pixel(level: number, x: number, y: number): number { return untranslated('DDSFileClass::Get_Pixel') }
  Get_4x4_Block(dest_ptr: number | null, dest_pitch: number, dest_format: unknown, level: number, source_x: number, source_y: number, hsv_shift?: Vector3): boolean { return untranslated('DDSFileClass::Get_4x4_Block') }
  Load(): boolean { return untranslated('DDSFileClass::Load') }
  Is_Available(): boolean { return untranslated('DDSFileClass::Is_Available') }
}
