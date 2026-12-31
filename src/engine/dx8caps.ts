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

// Skeleton written by tools/skeletons.ts from Libraries/Source/WWVegas/WW3D2/dx8caps.h. Take this line away when the file is translated.

import { format, untranslated } from './all.ts'

export class DX8Caps {
  MaxDisplayWidth: number = 0
  MaxDisplayHeight: number = 0
  Caps: unknown = null
  SupportTnL: boolean = false
  SupportDXTC: boolean = false
  supportGamma: boolean = false
  SupportNPatches: boolean = false
  SupportBumpEnvmap: boolean = false
  SupportBumpEnvmapLuminance: boolean = false
  SupportTextureFormat: (boolean)[] = Array.from({ length: 25 }, () => false)
  SupportRenderToTextureFormat: (boolean)[] = Array.from({ length: 25 }, () => false)
  SupportDepthStencilFormat: (boolean)[] = Array.from({ length: 8 }, () => false)
  SupportZBias: boolean = false
  SupportAnisotropicFiltering: boolean = false
  SupportModAlphaAddClr: boolean = false
  SupportDot3: boolean = false
  SupportPointSprites: boolean = false
  SupportCubemaps: boolean = false
  CanDoMultiPass: boolean = false
  IsFogAllowed: boolean = false
  MaxTexturesPerPass: number = 0
  VertexShaderVersion: number = 0
  PixelShaderVersion: number = 0
  MaxSimultaneousTextures: number = 0
  DeviceId: number = 0
  DriverBuildVersion: number = 0
  DriverVersionStatus: unknown = null
  VendorId: unknown = null
  DriverDLL: unknown = null
  Direct3D: unknown = null
  CapsLog: unknown = null
  CompactLog: unknown = null
  /** The C++ has others: (IDirect3D8 *, IDirect3DDevice8 *, WW3DFormat, const D3DADAPTER_IDENTIFIER8 &) */
  constructor(direct3d: unknown, caps: unknown, display_format: unknown, adapter_id: unknown) { untranslated('DX8Caps::DX8Caps') }
  static Shutdown(): void { return untranslated('DX8Caps::Shutdown') }
  Compute_Caps(display_format: unknown, adapter_id: unknown): void { return untranslated('DX8Caps::Compute_Caps') }
  Support_TnL(): boolean { return untranslated('DX8Caps::Support_TnL') }
  Support_DXTC(): boolean { return untranslated('DX8Caps::Support_DXTC') }
  Support_Gamma(): boolean { return untranslated('DX8Caps::Support_Gamma') }
  Support_NPatches(): boolean { return untranslated('DX8Caps::Support_NPatches') }
  Support_Bump_Envmap(): boolean { return untranslated('DX8Caps::Support_Bump_Envmap') }
  Support_Bump_Envmap_Luminance(): boolean { return untranslated('DX8Caps::Support_Bump_Envmap_Luminance') }
  Support_ZBias(): boolean { return untranslated('DX8Caps::Support_ZBias') }
  Support_Anisotropic_Filtering(): boolean { return untranslated('DX8Caps::Support_Anisotropic_Filtering') }
  Support_ModAlphaAddClr(): boolean { return untranslated('DX8Caps::Support_ModAlphaAddClr') }
  Support_Dot3(): boolean { return untranslated('DX8Caps::Support_Dot3') }
  Support_PointSprites(): boolean { return untranslated('DX8Caps::Support_PointSprites') }
  Support_Cubemaps(): boolean { return untranslated('DX8Caps::Support_Cubemaps') }
  Can_Do_Multi_Pass(): boolean { return untranslated('DX8Caps::Can_Do_Multi_Pass') }
  Is_Fog_Allowed(): boolean { return untranslated('DX8Caps::Is_Fog_Allowed') }
  Is_Valid_Display_Format(width: number, height: number, format: unknown): boolean { return untranslated('DX8Caps::Is_Valid_Display_Format') }
  Get_Max_Textures_Per_Pass(): number { return untranslated('DX8Caps::Get_Max_Textures_Per_Pass') }
  Get_Vertex_Shader_Major_Version(): number { return untranslated('DX8Caps::Get_Vertex_Shader_Major_Version') }
  Get_Vertex_Shader_Minor_Version(): number { return untranslated('DX8Caps::Get_Vertex_Shader_Minor_Version') }
  Get_Pixel_Shader_Major_Version(): number { return untranslated('DX8Caps::Get_Pixel_Shader_Major_Version') }
  Get_Pixel_Shader_Minor_Version(): number { return untranslated('DX8Caps::Get_Pixel_Shader_Minor_Version') }
  Get_Max_Simultaneous_Textures(): number { return untranslated('DX8Caps::Get_Max_Simultaneous_Textures') }
  Support_Texture_Format(format: unknown): boolean { return untranslated('DX8Caps::Support_Texture_Format') }
  Support_Render_To_Texture_Format(format: unknown): boolean { return untranslated('DX8Caps::Support_Render_To_Texture_Format') }
  Support_Depth_Stencil_Format(format: unknown): boolean { return untranslated('DX8Caps::Support_Depth_Stencil_Format') }
  Get_DX8_Caps(): unknown { return untranslated('DX8Caps::Get_DX8_Caps') }
  Get_Log(): unknown { return untranslated('DX8Caps::Get_Log') }
  Get_Compact_Log(): unknown { return untranslated('DX8Caps::Get_Compact_Log') }
  Get_Vendor(): number { return untranslated('DX8Caps::Get_Vendor') }
  Get_Device(): number { return untranslated('DX8Caps::Get_Device') }
  Get_Driver_Name(): unknown { return untranslated('DX8Caps::Get_Driver_Name') }
  Get_Driver_Build_Version(): number { return untranslated('DX8Caps::Get_Driver_Build_Version') }
  Get_Driver_Version_Status(): unknown { return untranslated('DX8Caps::Get_Driver_Version_Status') }
  static Define_Vendor(vendor_id: number): unknown { return untranslated('DX8Caps::Define_Vendor') }
  static Get_ATI_Device(device_id: number): unknown { return untranslated('DX8Caps::Get_ATI_Device') }
  static Get_3DLabs_Device(device_id: number): unknown { return untranslated('DX8Caps::Get_3DLabs_Device') }
  static Get_NVidia_Device(device_id: number): unknown { return untranslated('DX8Caps::Get_NVidia_Device') }
  static Get_3Dfx_Device(device_id: number): unknown { return untranslated('DX8Caps::Get_3Dfx_Device') }
  static Get_Matrox_Device(device_id: number): unknown { return untranslated('DX8Caps::Get_Matrox_Device') }
  static Get_PowerVR_Device(device_id: number): unknown { return untranslated('DX8Caps::Get_PowerVR_Device') }
  static Get_S3_Device(device_id: number): unknown { return untranslated('DX8Caps::Get_S3_Device') }
  static Get_Intel_Device(device_id: number): unknown { return untranslated('DX8Caps::Get_Intel_Device') }
  Init_Caps(D3DDevice: unknown): void { return untranslated('DX8Caps::Init_Caps') }
  Check_Texture_Format_Support(display_format: unknown, caps: unknown): void { return untranslated('DX8Caps::Check_Texture_Format_Support') }
  Check_Render_To_Texture_Support(display_format: unknown, caps: unknown): void { return untranslated('DX8Caps::Check_Render_To_Texture_Support') }
  Check_Depth_Stencil_Support(display_format: unknown, caps: unknown): void { return untranslated('DX8Caps::Check_Depth_Stencil_Support') }
  Check_Texture_Compression_Support(caps: unknown): void { return untranslated('DX8Caps::Check_Texture_Compression_Support') }
  Check_Bumpmap_Support(caps: unknown): void { return untranslated('DX8Caps::Check_Bumpmap_Support') }
  Check_Shader_Support(caps: unknown): void { return untranslated('DX8Caps::Check_Shader_Support') }
  Check_Maximum_Texture_Support(caps: unknown): void { return untranslated('DX8Caps::Check_Maximum_Texture_Support') }
  Check_Driver_Version_Status(): void { return untranslated('DX8Caps::Check_Driver_Version_Status') }
  Vendor_Specific_Hacks(adapter_id: unknown): void { return untranslated('DX8Caps::Vendor_Specific_Hacks') }
}
