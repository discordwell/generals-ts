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

// Translated to TypeScript and changed: dx8caps.cpp and dx8caps.h. What the graphics card can do is what src/browser/d3d8.ts says of itself, and that is true: so the lists of cards of 2003, what
// their drivers got wrong and the report for a log are left out.

import {
  D3DCAPS2_FULLSCREENGAMMA, D3DCAPS8, D3DDEVCAPS_HWTRANSFORMANDLIGHT, D3DDEVCAPS_NPATCHES, D3DPRASTERCAPS_ZBIAS, D3DPTEXTURECAPS_CUBEMAP, D3DPTFILTERCAPS_MAGFANISOTROPIC,
  D3DPTFILTERCAPS_MINFANISOTROPIC, D3DRTYPE_TEXTURE, D3DTEXOPCAPS_BUMPENVMAP, D3DTEXOPCAPS_BUMPENVMAPLUMINANCE, D3DTEXOPCAPS_DOTPRODUCT3, D3DTEXOPCAPS_MODULATEALPHA_ADDCOLOR,
  D3DUSAGE_DEPTHSTENCIL, D3DUSAGE_RENDERTARGET, type D3DFORMAT, type IDirect3D8, type IDirect3DDevice8, SUCCEEDED, WW3DFormat, WW3DFormat_To_D3DFormat, WW3DZFormat, WW3DZFormat_To_D3DFormat,
} from './all.ts'

export class DX8Caps {
  private readonly Caps = new D3DCAPS8()
  private readonly SupportTextureFormat: boolean[] = []
  private readonly SupportRenderToTextureFormat: boolean[] = []
  private readonly SupportDepthStencilFormat: boolean[] = []
  private readonly SupportDXTC: boolean

  constructor(direct3d: IDirect3D8, D3DDevice: IDirect3DDevice8, display_format: WW3DFormat) {
    const caps = this.Caps
    D3DDevice.GetDeviceCaps(caps)

    const d3d_display_format = WW3DFormat_To_D3DFormat(display_format)
    const check = (usage: number, format: D3DFORMAT): boolean =>
      SUCCEEDED(direct3d.CheckDeviceFormat(caps.AdapterOrdinal, caps.DeviceType, d3d_display_format, usage, D3DRTYPE_TEXTURE, format))
    for (let i = 0; i < WW3DFormat.WW3D_FORMAT_COUNT; ++i) {
      const format = WW3DFormat_To_D3DFormat(i as WW3DFormat)
      const known = i !== WW3DFormat.WW3D_FORMAT_UNKNOWN
      this.SupportTextureFormat[i] = known && check(0, format)
      this.SupportRenderToTextureFormat[i] = known && check(D3DUSAGE_RENDERTARGET, format)
    }
    for (let i = 0; i < WW3DZFormat.WW3D_ZFORMAT_COUNT; ++i) {
      this.SupportDepthStencilFormat[i] = i !== WW3DZFormat.WW3D_ZFORMAT_UNKNOWN && check(D3DUSAGE_DEPTHSTENCIL, WW3DZFormat_To_D3DFormat(i as WW3DZFormat))
    }
    this.SupportDXTC = this.SupportTextureFormat.slice(WW3DFormat.WW3D_FORMAT_DXT1, WW3DFormat.WW3D_FORMAT_DXT5 + 1).includes(true)
  }

  Support_TnL(): boolean { return (this.Caps.DevCaps & D3DDEVCAPS_HWTRANSFORMANDLIGHT) !== 0 }
  Support_DXTC(): boolean { return this.SupportDXTC }
  Support_Gamma(): boolean { return (this.Caps.Caps2 & D3DCAPS2_FULLSCREENGAMMA) !== 0 }
  Support_NPatches(): boolean { return (this.Caps.DevCaps & D3DDEVCAPS_NPATCHES) !== 0 }
  Support_Bump_Envmap(): boolean { return (this.Caps.TextureOpCaps & D3DTEXOPCAPS_BUMPENVMAP) !== 0 }
  Support_Bump_Envmap_Luminance(): boolean { return (this.Caps.TextureOpCaps & D3DTEXOPCAPS_BUMPENVMAPLUMINANCE) !== 0 }
  Support_ZBias(): boolean { return (this.Caps.RasterCaps & D3DPRASTERCAPS_ZBIAS) !== 0 }
  Support_Anisotropic_Filtering(): boolean {
    const both = D3DPTFILTERCAPS_MAGFANISOTROPIC | D3DPTFILTERCAPS_MINFANISOTROPIC
    return (this.Caps.TextureFilterCaps & both) === both
  }
  Support_ModAlphaAddClr(): boolean { return (this.Caps.TextureOpCaps & D3DTEXOPCAPS_MODULATEALPHA_ADDCOLOR) !== 0 }
  Support_Dot3(): boolean { return (this.Caps.TextureOpCaps & D3DTEXOPCAPS_DOTPRODUCT3) !== 0 }
  Support_PointSprites(): boolean { return this.Caps.MaxPointSize > 1 }
  Support_Cubemaps(): boolean { return (this.Caps.TextureCaps & D3DPTEXTURECAPS_CUBEMAP) !== 0 }
  Can_Do_Multi_Pass(): boolean { return true }
  Is_Fog_Allowed(): boolean { return true }

  Get_Max_Textures_Per_Pass(): number { return this.Caps.MaxSimultaneousTextures }
  Get_Max_Simultaneous_Textures(): number { return this.Caps.MaxSimultaneousTextures }

  // Vertex shader support. Version number is split in major and minor, such that 1.0 would
  // have 1 as major and 0 as minor version number.
  Get_Vertex_Shader_Major_Version(): number { return 0xff & (this.Caps.VertexShaderVersion >> 8) }
  Get_Vertex_Shader_Minor_Version(): number { return 0xff & this.Caps.VertexShaderVersion }
  Get_Pixel_Shader_Major_Version(): number { return 0xff & (this.Caps.PixelShaderVersion >> 8) }
  Get_Pixel_Shader_Minor_Version(): number { return 0xff & this.Caps.PixelShaderVersion }

  Support_Texture_Format(format: WW3DFormat): boolean { return this.SupportTextureFormat[format]! }
  Support_Render_To_Texture_Format(format: WW3DFormat): boolean { return this.SupportRenderToTextureFormat[format]! }
  Support_Depth_Stencil_Format(format: WW3DZFormat): boolean { return this.SupportDepthStencilFormat[format]! }

  Get_DX8_Caps(): D3DCAPS8 { return this.Caps }
}
