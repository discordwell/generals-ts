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

// Translated to TypeScript and changed: vertmaterial.cpp and vertmaterial.h. How a surface reflects light, and where its textures lie.
//
// Left out: Load_W3D, whose chunk src/formats/w3d.ts reads, and Save_W3D.

import {
  D3DMATERIAL8, D3DMCS_MATERIAL, D3DRS_AMBIENTMATERIALSOURCE, D3DRS_DIFFUSEMATERIALSOURCE, D3DRS_EMISSIVEMATERIALSOURCE, D3DRS_LIGHTING,
  D3DTSS_TCI_PASSTHRU, D3DTSS_TEXCOORDINDEX, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTTFF_DISABLE,
} from './d3d8.ts'
import {
  BumpEnvTextureMapperClass, ClassicEnvironmentMapperClass, DX8Wrapper, EdgeMapperClass, EnvironmentMapperClass, GridClassicEnvironmentMapperClass, GridEnvironmentMapperClass,
  GridTextureMapperClass, GridWSClassicEnvironmentMapperClass, GridWSEnvironmentMapperClass, INIClass, LinearOffsetTextureMapperClass, RandomTextureMapperClass, RotateTextureMapperClass,
  ScaleTextureMapperClass, ScreenMapperClass, SineLinearOffsetTextureMapperClass, StepLinearOffsetTextureMapperClass, type TextureMapperClass, WSClassicEnvironmentMapperClass,
  WSEnvironmentMapperClass, WW3D, ZigZagLinearOffsetTextureMapperClass,
} from './all.ts'
import { RefCountClass } from './refcount.ts'
import type { Vector3 } from './vector3.ts'
import type { W3dVertexMaterial } from '../formats/w3d.ts'
import { W3DVERTMAT_COPY_SPECULAR_TO_DIFFUSE, W3DVERTMAT_USE_DEPTH_CUE, type W3dMaterial3Struct, type W3dRGBStruct, type W3dVertexMaterialStruct } from '../formats/w3d_file.ts'

const fround = Math.fround

export const VertexMaterialClass_FlagsType = { DEPTH_CUE: 0, DEPTH_CUE_TO_ALPHA: 1, COPY_SPECULAR_TO_DIFFUSE: 2 } as const
export type VertexMaterialClass_FlagsType = (typeof VertexMaterialClass_FlagsType)[keyof typeof VertexMaterialClass_FlagsType]
/** Where a colour comes from: from the material, or from the first or second colour of each vertex. The numbers are those of D3DMATERIALCOLORSOURCE. */
export const VertexMaterialClass_ColorSourceType = { MATERIAL: 0, COLOR1: 1, COLOR2: 2 } as const
export type VertexMaterialClass_ColorSourceType = (typeof VertexMaterialClass_ColorSourceType)[keyof typeof VertexMaterialClass_ColorSourceType]
export const VertexMaterialClass_PresetType = { PRELIT_DIFFUSE: 0, PRELIT_NODIFFUSE: 1, PRESET_COUNT: 2 } as const
export type VertexMaterialClass_PresetType = (typeof VertexMaterialClass_PresetType)[keyof typeof VertexMaterialClass_PresetType]

const VertexMaterialFile = { unique: 1 }

/** MeshBuilderClass::MAX_STAGES */
const MAX_STAGES = 8

/** By the number in W3DVERTMAT_STAGE0_MAPPING_MASK. null: the coordinates in the model are used as they are. */
const MapperClasses = (): (new (ini: INIClass, stage: number) => TextureMapperClass)[] => {
  const None = null as unknown as typeof ScaleTextureMapperClass
  return [
    None, EnvironmentMapperClass, ClassicEnvironmentMapperClass, ScreenMapperClass, LinearOffsetTextureMapperClass, None, ScaleTextureMapperClass, GridTextureMapperClass,
    RotateTextureMapperClass, SineLinearOffsetTextureMapperClass, StepLinearOffsetTextureMapperClass, ZigZagLinearOffsetTextureMapperClass, WSClassicEnvironmentMapperClass,
    WSEnvironmentMapperClass, GridClassicEnvironmentMapperClass, GridEnvironmentMapperClass, RandomTextureMapperClass, EdgeMapperClass, BumpEnvTextureMapperClass,
    GridWSClassicEnvironmentMapperClass, GridWSEnvironmentMapperClass,
  ]
}

const default_settings = new D3DMATERIAL8()
default_settings.Diffuse.init(1, 1, 1, 1)
default_settings.Ambient.init(1, 1, 1, 1)
default_settings.Power = 1

export class VertexMaterialClass extends RefCountClass {
  private readonly Material = new D3DMATERIAL8()
  private Flags = 0
  private AmbientColorSource: number = D3DMCS_MATERIAL
  private EmissiveColorSource: number = D3DMCS_MATERIAL
  private DiffuseColorSource: number = D3DMCS_MATERIAL
  private Name = ''
  private readonly Mapper: (TextureMapperClass | null)[] = [null, null, null, null, null, null, null, null]
  private readonly UVSource = [0, 1, 2, 3, 4, 5, 6, 7]
  /** Materials with other numbers are never drawn as one, even if they look the same. */
  private UniqueID = 0
  private CRC = 0
  private CRCDirty = true
  private UseLighting = false

  private static readonly Presets: (VertexMaterialClass | null)[] = [null, null]

  /** With what a file says of the material it is as after Load_W3D. */
  constructor(vmat: W3dVertexMaterial | null = null) {
    super()
    this.Set_Ambient_float_float_float(1, 1, 1)
    this.Set_Diffuse_float_float_float(1, 1, 1)
    this.Set_Opacity(1)
    if (vmat) {
      this.Set_Name(vmat.Name ?? '')
      this.Parse_W3dVertexMaterialStruct(vmat.Info)
      this.Parse_Mapping_Args(vmat.Info, vmat.MapperArgs[0], vmat.MapperArgs[1])
    }
  }
  override destroy(): void { for (const mapper of this.Mapper) mapper?.Release_Ref() }

  /** With mappers of its own, which start from the beginning. */
  set(src: VertexMaterialClass): this {
    if (this === src) return this
    this.Name = src.Name
    this.Flags = src.Flags
    this.AmbientColorSource = src.AmbientColorSource
    this.EmissiveColorSource = src.EmissiveColorSource
    this.DiffuseColorSource = src.DiffuseColorSource
    this.UseLighting = src.UseLighting
    this.UniqueID = src.UniqueID
    this.CRCDirty = true
    for (let stage = 0; stage < MAX_STAGES; ++stage) {
      this.Mapper[stage]?.Release_Ref()
      this.Mapper[stage] = src.Mapper[stage]?.Clone() ?? null
      this.UVSource[stage] = src.UVSource[stage]!
    }
    this.Material.set(src.Material)
    return this
  }
  /** The copy constructor */
  clone(): VertexMaterialClass { return new VertexMaterialClass().set(this) }
  Clone(): VertexMaterialClass { return this.clone() }

  Set_Name(name: string): void { this.Name = name }
  Get_Name(): string { return this.Name }

  Set_Flag(flag: VertexMaterialClass_FlagsType, onoff: boolean): void {
    this.CRCDirty = true
    if (onoff) this.Flags |= 1 << flag
    else this.Flags &= ~(1 << flag)
  }
  Get_Flag(flag: VertexMaterialClass_FlagsType): number { return (this.Flags >> flag) & 1 }

  Get_Shininess(): number { return this.Material.Power }
  Set_Shininess(shin: number): void {
    this.CRCDirty = true
    this.Material.Power = shin
  }
  Get_Opacity(): number { return this.Material.Diffuse.a }
  Set_Opacity(o: number): void {
    this.CRCDirty = true
    this.Material.Diffuse.a = o
  }
  Get_Ambient(set_color: Vector3): void { set_color.Set(this.Material.Ambient.r, this.Material.Ambient.g, this.Material.Ambient.b) }
  Set_Ambient(color: Vector3): void { this.Set_Ambient_float_float_float(color.X, color.Y, color.Z) }
  Set_Ambient_float_float_float(r: number, g: number, b: number): void {
    this.CRCDirty = true
    this.Material.Ambient.r = r
    this.Material.Ambient.g = g
    this.Material.Ambient.b = b
  }
  Get_Diffuse(set_color: Vector3): void { set_color.Set(this.Material.Diffuse.r, this.Material.Diffuse.g, this.Material.Diffuse.b) }
  Set_Diffuse(color: Vector3): void { this.Set_Diffuse_float_float_float(color.X, color.Y, color.Z) }
  Set_Diffuse_float_float_float(r: number, g: number, b: number): void {
    this.CRCDirty = true
    this.Material.Diffuse.r = r
    this.Material.Diffuse.g = g
    this.Material.Diffuse.b = b
  }
  Get_Specular(set_color: Vector3): void { set_color.Set(this.Material.Specular.r, this.Material.Specular.g, this.Material.Specular.b) }
  Set_Specular(color: Vector3): void { this.Set_Specular_float_float_float(color.X, color.Y, color.Z) }
  Set_Specular_float_float_float(r: number, g: number, b: number): void {
    this.CRCDirty = true
    this.Material.Specular.r = r
    this.Material.Specular.g = g
    this.Material.Specular.b = b
  }
  Get_Emissive(set_color: Vector3): void { set_color.Set(this.Material.Emissive.r, this.Material.Emissive.g, this.Material.Emissive.b) }
  Set_Emissive(color: Vector3): void { this.Set_Emissive_float_float_float(color.X, color.Y, color.Z) }
  Set_Emissive_float_float_float(r: number, g: number, b: number): void {
    this.CRCDirty = true
    this.Material.Emissive.r = r
    this.Material.Emissive.g = g
    this.Material.Emissive.b = b
  }

  Set_Lighting(lighting: boolean): void {
    this.CRCDirty = true
    this.UseLighting = lighting
  }
  Get_Lighting(): boolean { return this.UseLighting }

  Set_Ambient_Color_Source(src: VertexMaterialClass_ColorSourceType): void {
    this.CRCDirty = true
    this.AmbientColorSource = src
  }
  Get_Ambient_Color_Source(): VertexMaterialClass_ColorSourceType { return this.AmbientColorSource as VertexMaterialClass_ColorSourceType }
  Set_Emissive_Color_Source(src: VertexMaterialClass_ColorSourceType): void {
    this.CRCDirty = true
    this.EmissiveColorSource = src
  }
  Get_Emissive_Color_Source(): VertexMaterialClass_ColorSourceType { return this.EmissiveColorSource as VertexMaterialClass_ColorSourceType }
  Set_Diffuse_Color_Source(src: VertexMaterialClass_ColorSourceType): void {
    this.CRCDirty = true
    this.DiffuseColorSource = src
  }
  Get_Diffuse_Color_Source(): VertexMaterialClass_ColorSourceType { return this.DiffuseColorSource as VertexMaterialClass_ColorSourceType }

  Set_UV_Source(stage: number, array_index: number): void {
    this.CRCDirty = true
    this.UVSource[stage] = array_index
  }
  Get_UV_Source(stage: number): number { return this.UVSource[stage]! }

  Set_Mapper(mapper: TextureMapperClass | null, stage: number = 0): void {
    this.CRCDirty = true
    mapper?.Add_Ref()
    this.Mapper[stage]?.Release_Ref()
    this.Mapper[stage] = mapper
  }
  Get_Mapper(stage: number = 0): TextureMapperClass | null {
    this.Mapper[stage]?.Add_Ref()
    return this.Mapper[stage]!
  }
  Peek_Mapper(stage: number = 0): TextureMapperClass | null { return this.Mapper[stage]! }
  Reset_Mappers(): void { for (const mapper of this.Mapper) mapper?.Reset() }
  /** Test whether this material is using any mappers which require vertex normals */
  Do_Mappers_Need_Normals(): boolean { return this.Mapper.some(mapper => mapper?.Needs_Normals()) }
  /** Test whether this material is using any mappers which are time-variant */
  Are_Mappers_Time_Variant(): boolean { return this.Mapper.some(mapper => mapper?.Is_Time_Variant()) }

  Init_From_Material3(mat3: W3dMaterial3Struct): void {
    const Coefficient = (color: number, coefficient: number): number => fround(fround(color / 255) * fround(coefficient / 255))
    const { DiffuseColor, DiffuseCoefficients, SpecularColor, SpecularCoefficients } = mat3
    this.Set_Diffuse_float_float_float(
      Coefficient(DiffuseColor.R, DiffuseCoefficients.R), Coefficient(DiffuseColor.G, DiffuseCoefficients.G), Coefficient(DiffuseColor.B, DiffuseCoefficients.B),
    )
    this.Set_Specular_float_float_float(
      Coefficient(SpecularColor.R, SpecularCoefficients.R), Coefficient(SpecularColor.G, SpecularCoefficients.G), Coefficient(SpecularColor.B, SpecularCoefficients.B),
    )
    this.Set_Color('Emissive', mat3.EmissiveCoefficients)
    this.Set_Color('Ambient', mat3.AmbientCoefficients)
    this.Set_Shininess(mat3.Shininess)
    this.Set_Opacity(mat3.Opacity)
  }
  /** Set_... with W3dUtilityClass::Convert_Color */
  private Set_Color(name: 'Ambient' | 'Diffuse' | 'Specular' | 'Emissive', { R, G, B }: W3dRGBStruct): void {
    this[`Set_${name}_float_float_float`](fround(R / 255), fround(G / 255), fround(B / 255))
  }
  private Parse_W3dVertexMaterialStruct(vmat: W3dVertexMaterialStruct): void {
    this.Set_Color('Ambient', vmat.Ambient)
    this.Set_Color('Diffuse', vmat.Diffuse)
    this.Set_Color('Specular', vmat.Specular)
    this.Set_Color('Emissive', vmat.Emissive)
    this.Set_Shininess(vmat.Shininess)
    this.Set_Opacity(vmat.Opacity)
    if (vmat.Attributes & W3DVERTMAT_USE_DEPTH_CUE) this.Set_Flag(VertexMaterialClass_FlagsType.DEPTH_CUE, true)
    if (vmat.Attributes & W3DVERTMAT_COPY_SPECULAR_TO_DIFFUSE) this.Set_Flag(VertexMaterialClass_FlagsType.COPY_SPECULAR_TO_DIFFUSE, true)
  }
  private Parse_Mapping_Args(vmat: W3dVertexMaterialStruct, mapping0_arg_buffer: string | null, mapping1_arg_buffer: string | null): void {
    const classes = MapperClasses()
    const Mapper0 = classes[(vmat.Attributes >> 16) & 0xff]
    if (Mapper0) this.Mapper[0] = new Mapper0(new INIClass(mapping0_arg_buffer), 0)
    const Mapper1 = classes[(vmat.Attributes >> 8) & 0xff]
    if (Mapper1) this.Mapper[1] = new Mapper1(new INIClass(mapping1_arg_buffer), 1)
  }

  Make_Unique(): void {
    this.CRCDirty = true
    this.UniqueID = VertexMaterialFile.unique++
  }
  Get_Unique_ID(): number { return this.UniqueID }

  /** Used to build a list of the unique materials. The name does not count. The numbers are others than in the C++, which only compares them, too. */
  Get_CRC(): number {
    if (this.CRCDirty) {
      this.CRC = this.Compute_CRC()
      this.CRCDirty = false
    }
    return this.CRC
  }
  private Compute_CRC(): number {
    const { Diffuse, Ambient, Specular, Emissive, Power } = this.Material
    const numbers = [
      this.Flags, this.DiffuseColorSource, this.AmbientColorSource, this.EmissiveColorSource, ...this.UVSource, this.UseLighting ? 1 : 0, this.UniqueID,
      ...this.Mapper.map(mapper => mapper?.ID ?? 0),
    ]
    const floats = new Float32Array([Power, ...[Diffuse, Ambient, Specular, Emissive].flatMap(({ r, g, b, a }) => [r, g, b, a])])
    let crc = 0x811c9dc5
    for (const number of [...numbers, ...new Uint32Array(floats.buffer)]) crc = Math.imul(crc ^ number ^ (number >>> 15), 0x01000193)
    return crc >>> 0
  }

  static Init(): void {
    const { COLOR1 } = VertexMaterialClass_ColorSourceType
    const { PRELIT_DIFFUSE, PRELIT_NODIFFUSE, PRESET_COUNT } = VertexMaterialClass_PresetType
    const { Presets } = VertexMaterialClass
    for (let i = 0; i < PRESET_COUNT; i++) Presets[i] = new VertexMaterialClass()
    Presets[PRELIT_DIFFUSE]!.Set_Diffuse_Color_Source(COLOR1)
    Presets[PRELIT_DIFFUSE]!.Set_Lighting(false)
    Presets[PRELIT_NODIFFUSE]!.Set_Lighting(false)
  }
  static Shutdown(): void { VertexMaterialClass.Presets.fill(null) }
  static Get_Preset(type: VertexMaterialClass_PresetType): VertexMaterialClass {
    const preset = VertexMaterialClass.Presets[type]!
    preset.Add_Ref()
    return preset
  }

  /** Apply the render states to D3D. Only DX8Wrapper calls this. */
  Apply(): void {
    DX8Wrapper.Set_DX8_Material(this.Material)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_LIGHTING, this.UseLighting && !WW3D.Is_Coloring_Enabled() ? 1 : 0)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_AMBIENTMATERIALSOURCE, this.AmbientColorSource)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_DIFFUSEMATERIALSOURCE, this.DiffuseColorSource)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_EMISSIVEMATERIALSOURCE, this.EmissiveColorSource)
    // set to default values if no mappers
    for (let i = 0; i < MAX_STAGES; i++) {
      const mapper = this.Mapper[i]
      if (mapper) mapper.Apply(this.UVSource[i]!)
      else {
        DX8Wrapper.Set_DX8_Texture_Stage_State(i, D3DTSS_TEXCOORDINDEX, D3DTSS_TCI_PASSTHRU | this.UVSource[i]!)
        DX8Wrapper.Set_DX8_Texture_Stage_State(i, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTTFF_DISABLE)
      }
    }
  }
  /** Apply the render states corresponding to a NULL vetex material to D3D */
  static Apply_Null(): void {
    DX8Wrapper.Set_DX8_Render_State(D3DRS_LIGHTING, 0)
    DX8Wrapper.Set_DX8_Material(default_settings)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_AMBIENTMATERIALSOURCE, D3DMCS_MATERIAL)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_DIFFUSEMATERIALSOURCE, D3DMCS_MATERIAL)
    DX8Wrapper.Set_DX8_Render_State(D3DRS_EMISSIVEMATERIALSOURCE, D3DMCS_MATERIAL)
    for (let i = 0; i < MAX_STAGES; i++) {
      DX8Wrapper.Set_DX8_Texture_Stage_State(i, D3DTSS_TEXCOORDINDEX, D3DTSS_TCI_PASSTHRU | i)
      DX8Wrapper.Set_DX8_Texture_Stage_State(i, D3DTSS_TEXTURETRANSFORMFLAGS, D3DTTFF_DISABLE)
    }
  }
}
