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

// Translated to TypeScript and changed: meshmatdesc.cpp and meshmatdesc.h, with what read_... of meshmdlio.cpp puts into the class.
//
// MatBufferClass, TexBufferClass and UVBufferClass are arrays here. Coordinates of textures that are the same are kept once, as in the C++, which compares checksums of them. Not here:
// the count of references to the arrays, Make_UV_Array_Unique, and the other set of materials that a file can hold (Init_Alternate): nobody asks for them. No file fills the second array of
// colours or another colour than the diffuse one of a pass (DIG).

import type { W3dMatDesc } from '../formats/w3d.ts'
import {
  REF_PTR_SET, ShaderClass, ShaderClass_CullModeType, Vector3, VertexMaterialClass, VertexMaterialClass_ColorSourceType, type TextureClass,
} from './all.ts'

const fround = Math.fround
const { MATERIAL, COLOR1 } = VertexMaterialClass_ColorSourceType

export const MeshMatDescClass_MAX_PASSES = 4
export const MeshMatDescClass_MAX_TEX_STAGES = 2
export const MeshMatDescClass_MAX_COLOR_ARRAYS = 2
export const MeshMatDescClass_MAX_UV_ARRAYS = MeshMatDescClass_MAX_PASSES * MeshMatDescClass_MAX_TEX_STAGES

const diffuse = new Vector3()
const ambient = new Vector3()
const emissive = new Vector3()

const passes = <T>(make: () => T): T[] => Array.from({ length: MeshMatDescClass_MAX_PASSES }, make)
const stages = <T>(value: T): T[] => Array.from({ length: MeshMatDescClass_MAX_TEX_STAGES }, () => value)
const same = (a: Float32Array, b: Float32Array): boolean => a === b || (a.length === b.length && a.every((value, i) => value === b[i]))

/** Convert_Color of DX8Wrapper there and back, with a factor for each part. */
function scale_color(color: number, scale: Vector3, opacity: number): number {
  const part = (shift: number, factor: number): number => (fround(fround(fround(((color >>> shift) & 0xff) / 255) * factor) * 255) & 0xff) << shift
  return (part(24, opacity) | part(16, scale.X) | part(8, scale.Y) | part(0, scale.Z)) >>> 0
}

/** What a mesh looks like: for each pass a shader, a material and textures, either one for the whole mesh or one for each triangle or vertex. */
export class MeshMatDescClass {
  PassCount = 1
  VertexCount = 0
  PolyCount = 0

  /** U and V of each vertex. */
  UV: (Float32Array | null)[] = Array.from({ length: MeshMatDescClass_MAX_UV_ARRAYS }, () => null)
  UVSource: number[][] = passes(() => stages(-1))

  /** Colours of the vertices: alpha, red, green and blue in one number. */
  ColorArray: (Uint32Array | null)[] = [null, null]
  DCGSource: VertexMaterialClass_ColorSourceType[] = passes(() => MATERIAL)

  Texture: (TextureClass | null)[][] = passes(() => stages(null))
  Shader: ShaderClass[] = passes(() => new ShaderClass(0))
  Material: (VertexMaterialClass | null)[] = passes(() => null)

  /** One for each triangle. */
  TextureArray: ((TextureClass | null)[] | null)[][] = passes(() => stages(null))
  /** One for each vertex. */
  MaterialArray: ((VertexMaterialClass | null)[] | null)[] = passes(() => null)
  /** One for each triangle. */
  ShaderArray: (ShaderClass[] | null)[] = passes(() => null)

  /** Colours and coordinates are shared with the copy. */
  clone(): MeshMatDescClass { return new MeshMatDescClass().set(this) }
  set(that: MeshMatDescClass): this {
    if (this === that) return this
    this.PassCount = that.PassCount
    this.VertexCount = that.VertexCount
    this.PolyCount = that.PolyCount
    this.ColorArray = [...that.ColorArray]
    this.UV = [...that.UV]
    this.UVSource = that.UVSource.map(sources => [...sources])
    for (let pass = 0; pass < MeshMatDescClass_MAX_PASSES; pass++) {
      for (let stage = 0; stage < MeshMatDescClass_MAX_TEX_STAGES; stage++) {
        this.Set_Single_Texture(that.Texture[pass]![stage]!, pass, stage)
        this.Install_Texture_Array(that.TextureArray[pass]![stage] ?? null, pass, stage)
      }
      this.DCGSource[pass] = that.DCGSource[pass]!
      this.Shader[pass]!.set(that.Shader[pass]!)
      this.Material[pass] = that.Material[pass]!
      this.MaterialArray[pass] = that.MaterialArray[pass]?.slice() ?? null
      this.ShaderArray[pass] = that.ShaderArray[pass]?.map(shader => shader.clone()) ?? null
    }
    return this
  }
  destroy(): void {
    for (let pass = 0; pass < MeshMatDescClass_MAX_PASSES; pass++) {
      for (let stage = 0; stage < MeshMatDescClass_MAX_TEX_STAGES; stage++) {
        this.Set_Single_Texture(null, pass, stage)
        this.Install_Texture_Array(null, pass, stage)
      }
    }
  }

  /** What the file says of the materials. The numbers in it count the three lists. */
  Load(
    desc: W3dMatDesc, polycount: number, vertcount: number, passcount: number,
    shaders: readonly ShaderClass[], materials: readonly VertexMaterialClass[], textures: readonly (TextureClass | null)[],
  ): this {
    this.PolyCount = polycount
    this.VertexCount = vertcount
    this.PassCount = passcount
    this.ColorArray[0] = desc.ColorArray
    desc.Passes.forEach(({ VertexMaterialIds, ShaderIds, DCGSource, Stages }, pass) => {
      if (pass >= MeshMatDescClass_MAX_PASSES) return
      if (DCGSource) this.DCGSource[pass] = COLOR1
      if (VertexMaterialIds?.length === 1) this.Material[pass] = materials[VertexMaterialIds[0]!] ?? null
      else if (VertexMaterialIds) this.MaterialArray[pass] = Array.from(VertexMaterialIds, id => materials[id] ?? null)
      if (ShaderIds?.length === 1) this.Shader[pass]!.set(shaders[ShaderIds[0]!] ?? new ShaderClass(0))
      else if (ShaderIds) this.ShaderArray[pass] = Array.from(ShaderIds, id => (shaders[id] ?? new ShaderClass(0)).clone())
      Stages.forEach(({ TextureIds, UV }, stage) => {
        if (stage >= MeshMatDescClass_MAX_TEX_STAGES) return
        if (TextureIds?.length === 1) this.Set_Single_Texture(textures[TextureIds[0]!] ?? null, pass, stage)
        else if (TextureIds) this.Install_Texture_Array(Array.from(TextureIds, id => textures[id] ?? null), pass, stage)
        if (UV) this.Install_UV_Array(pass, stage, UV)
      })
    })
    return this
  }

  Get_Pass_Count(): number { return this.PassCount }
  Get_Vertex_Count(): number { return this.VertexCount }
  Get_Polygon_Count(): number { return this.PolyCount }

  Get_UV_Array(pass: number, stage: number): Float32Array | null { return this.UV[this.UVSource[pass]![stage]!] ?? null }
  Install_UV_Array(pass: number, stage: number, uvs: Float32Array): void {
    // See if there is an existing uv-array that matches the one just loaded. If not, find the first empty slot.
    const index = this.UV.findIndex(array => array === null || same(array, uvs))
    if (index < 0) return
    this.UV[index] ??= uvs
    this.UVSource[pass]![stage] = index
  }
  Get_UV_Array_Count(): number {
    let count = 0
    while (count < MeshMatDescClass_MAX_UV_ARRAYS && this.UV[count]) count++
    return count
  }
  Get_UV_Array_By_Index(index: number, create: boolean = true): Float32Array | null {
    if (create) this.UV[index] ??= new Float32Array(2 * this.VertexCount)
    return this.UV[index]!
  }

  Get_DCG_Array(pass: number): Uint32Array | null { return this.DCGSource[pass] === MATERIAL ? null : this.ColorArray[this.DCGSource[pass] === COLOR1 ? 0 : 1]! }
  Get_Color_Array(index: number, create: boolean = true): Uint32Array | null {
    if (create) this.ColorArray[index] ??= new Uint32Array(this.VertexCount)
    return this.ColorArray[index]!
  }
  Make_Color_Array_Unique(array: number): void { this.ColorArray[array] = this.ColorArray[array]?.slice() ?? null }

  Set_Single_Material(vmat: VertexMaterialClass | null, pass: number = 0): void { this.Material[pass] = vmat }
  Set_Single_Texture(tex: TextureClass | null, pass: number = 0, stage: number = 0): void {
    this.Texture[pass]![stage] = REF_PTR_SET(this.Texture[pass]![stage]!, tex)
  }
  Set_Single_Shader(shader: ShaderClass, pass: number = 0): void { this.Shader[pass]!.set(shader) }
  Peek_Single_Material(pass: number = 0): VertexMaterialClass | null { return this.Material[pass]! }
  Peek_Single_Texture(pass: number = 0, stage: number = 0): TextureClass | null { return this.Texture[pass]![stage]! }
  /** The shader is the description's own. */
  Get_Single_Shader(pass: number = 0): ShaderClass { return this.Shader[pass]! }

  Set_Material(vidx: number, vmat: VertexMaterialClass | null, pass: number = 0): void { this.Get_Material_Array(pass)![vidx] = vmat }
  Set_Shader(pidx: number, shader: ShaderClass, pass: number = 0): void { this.Get_Shader_Array(pass)![pidx]!.set(shader) }
  Set_Texture(pidx: number, tex: TextureClass | null, pass: number = 0, stage: number = 0): void {
    const textures = this.Get_Texture_Array(pass, stage)!
    textures[pidx] = REF_PTR_SET(textures[pidx]!, tex)
  }

  Has_Material_Array(pass: number): boolean { return this.MaterialArray[pass] !== null }
  Has_Shader_Array(pass: number): boolean { return this.ShaderArray[pass] !== null }
  Has_Texture_Array(pass: number, stage: number): boolean { return this.TextureArray[pass]![stage] !== null }
  Has_Material_Data(pass: number): boolean { return this.Material[pass] !== null || this.MaterialArray[pass] !== null }

  Peek_Material(vidx: number, pass: number = 0): VertexMaterialClass | null {
    const materials = this.MaterialArray[pass]
    return materials ? materials[vidx]! : this.Material[pass]!
  }
  Peek_Texture(pidx: number, pass: number = 0, stage: number = 0): TextureClass | null {
    const textures = this.TextureArray[pass]![stage]
    return textures ? textures[pidx]! : this.Texture[pass]![stage]!
  }
  Get_Shader(pidx: number, pass: number = 0): ShaderClass {
    const shaders = this.ShaderArray[pass]
    return shaders ? shaders[pidx]! : this.Shader[pass]!
  }

  private Install_Texture_Array(textures: readonly (TextureClass | null)[] | null, pass: number, stage: number): void {
    for (const tex of textures ?? []) tex?.Add_Ref()
    for (const tex of this.TextureArray[pass]![stage] ?? []) tex?.Release_Ref()
    this.TextureArray[pass]![stage] = textures && [...textures]
  }
  Get_Texture_Array(pass: number, stage: number, create: boolean = true): (TextureClass | null)[] | null {
    if (create) this.TextureArray[pass]![stage] ??= Array.from({ length: this.PolyCount }, () => null)
    return this.TextureArray[pass]![stage]!
  }
  Get_Material_Array(pass: number, create: boolean = true): (VertexMaterialClass | null)[] | null {
    if (create) this.MaterialArray[pass] ??= Array.from({ length: this.VertexCount }, () => null)
    return this.MaterialArray[pass]!
  }
  Get_Shader_Array(pass: number, create: boolean = true): ShaderClass[] | null {
    if (create) this.ShaderArray[pass] ??= Array.from({ length: this.PolyCount }, () => new ShaderClass(0))
    return this.ShaderArray[pass]!
  }

  /** Calls it with each material of the pass that differs from that of the vertex before. */
  private Each_Material(pass: number, call: (mtl: VertexMaterialClass) => void): void {
    const materials = this.MaterialArray[pass]
    if (!materials) {
      if (this.Material[pass]) call(this.Material[pass])
      return
    }
    let prev_mtl: VertexMaterialClass | null = null
    for (const mtl of materials) {
      if (mtl && mtl !== prev_mtl) call(mtl)
      prev_mtl = mtl
    }
  }

  /** Post-Load processing, configures all materials to use the correct passes and material color sources, etc. */
  Post_Load_Process(lighting_enabled: boolean = true): void {
    let set_lighting_to_false = true
    // The passes whose materials glow and do not reflect
    const only_emissive = passes(() => false)
    for (let pass = 0; pass < this.PassCount; pass++) {
      // If this pass doesn't have a vertex material, create one
      if (!this.Has_Material_Data(pass)) this.Material[pass] = new VertexMaterialClass()
      this.Each_Material(pass, mtl => { this.Configure_Material(mtl, pass, lighting_enabled) })

      let [diffuse_used, ambient_used, emissive_used] = [false, false, false]
      this.Each_Material(pass, mtl => {
        mtl.Get_Diffuse(diffuse)
        mtl.Get_Ambient(ambient)
        mtl.Get_Emissive(emissive)
        diffuse_used ||= diffuse.X !== 0 || diffuse.Y !== 0 || diffuse.Z !== 0
        ambient_used ||= ambient.X !== 0 || ambient.Y !== 0 || ambient.Z !== 0
        emissive_used ||= emissive.X !== 0 || emissive.Y !== 0 || emissive.Z !== 0
      })
      only_emissive[pass] = !diffuse_used && !ambient_used && emissive_used

      const colors = this.ColorArray[0]
      if (!colors || this.DCGSource[pass] === MATERIAL) continue

      // Apply the material's colour to the color channel, and take the colour from there. (this is not completely correct if diffuse and ambient are different but is probably the most
      // reasonable thing to do. Why set diffuse and ambient differently anyway?)
      if (!only_emissive[pass] && this.PassCount !== 1) set_lighting_to_false = false // Lighting can only be set to false if ALL passes and ALL materials are requesting it
      if (!(only_emissive[pass] || ((diffuse_used || ambient_used) && !emissive_used))) continue
      this.Each_Material(pass, mtl => {
        mtl.Set_Ambient_Color_Source(ambient_used ? COLOR1 : MATERIAL)
        mtl.Set_Diffuse_Color_Source(diffuse_used || only_emissive[pass] ? COLOR1 : MATERIAL)
        mtl.Set_Emissive_Color_Source(MATERIAL)
      })
      const used = diffuse_used ? diffuse : ambient_used ? ambient : emissive
      let prev_mtl: VertexMaterialClass | null = null
      for (let vidx = 0; vidx < this.VertexCount; vidx++) {
        const mtl = this.Peek_Material(vidx, pass)
        if (!mtl) continue
        if (mtl !== prev_mtl) {
          mtl.Get_Diffuse(diffuse)
          mtl.Get_Ambient(ambient)
          mtl.Get_Emissive(emissive)
          prev_mtl = mtl
        }
        colors[vidx] = scale_color(colors[vidx]!, used, mtl.Get_Opacity())
      }
    }

    // HACK: Set lighting to false on all passes if all passes are of type NO DIFFUSE, NO AMBIENT, YES EMISSIVE
    if (!set_lighting_to_false || !this.ColorArray[0]) return
    for (let pass = 0; pass < this.PassCount; pass++) {
      if (only_emissive[pass] && this.DCGSource[pass] !== MATERIAL) this.Each_Material(pass, mtl => { mtl.Set_Lighting(false) })
    }
  }
  private Configure_Material(mtl: VertexMaterialClass, pass: number, lighting_enabled: boolean): void {
    mtl.Set_Diffuse_Color_Source(this.DCGSource[pass]!)
    mtl.Set_Emissive_Color_Source(MATERIAL)
    mtl.Set_Lighting(lighting_enabled)
    for (let stage = 0; stage < MeshMatDescClass_MAX_TEX_STAGES; stage++) mtl.Set_UV_Source(stage, Math.max(this.UVSource[pass]![stage]!, 0))
  }

  /** Do any of the vertex materials require vertex normals? */
  Do_Mappers_Need_Normals(): boolean {
    let need = false
    for (let pass = 0; pass < this.PassCount; pass++) this.Each_Material(pass, mtl => { need ||= mtl.Do_Mappers_Need_Normals() })
    return need
  }
  Disable_Backface_Culling(): void {
    for (let pass = 0; pass < this.PassCount; pass++) {
      this.Shader[pass]!.Set_Cull_Mode(ShaderClass_CullModeType.CULL_MODE_DISABLE)
      for (const shader of this.ShaderArray[pass] ?? []) shader.Set_Cull_Mode(ShaderClass_CullModeType.CULL_MODE_DISABLE)
    }
  }
}
