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

// Translated to TypeScript and changed: W3DAssetManager.cpp and W3DAssetManager.h.
//
// Without a screen (m_headless) nothing is coloured, as in the reference: it needs the pictures of the textures. Not here are the functions Report_Used_..., which only write into the log.

import { type Bool, HAnimClass, untranslated } from './all.ts'
import { WW3DFormat } from '../formats/dds.ts'
import {
  Convert_Pixel, Filename_Of, HSV_To_RGB, MIP_LEVELS_ALL, MeshClass, PixelSize, PrimitivePrototypeClass, RGB_To_HSV, RenderObjClass_CLASSID_HLOD, RenderObjClass_CLASSID_MESH,
  TEX_REGULAR, TextureClass, TextureLoader, Vector3, WW3DAssetManager, WWMath, format, toLower,
  type RenderObjClass, type SurfaceClass, type VertexMaterialClass,
} from './all.ts'
import { G } from './globals.ts'

const fround = Math.fround
const ident_scale = 1
const scale_epsilon = fround(0.01)
const v_color = new Vector3()
const rgb = new Vector3()
const hsv = new Vector3()
const hsv_color = new Vector3()

const startsWithNoCase = (s: string, start: string): boolean => toLower(s.slice(0, start.length)) === toLower(start)

/** An object that was scaled or coloured, under a name that says how. */
class W3DPrototypeClass extends PrimitivePrototypeClass {
  private readonly Name: string
  constructor(proto: RenderObjClass, name: string) {
    super(proto)
    this.Name = name
  }
  override Get_Name(): string { return this.Name }
}

/** 'Generals' specific munging to encode team color and scale in model name */
const Munge_Render_Obj_Name = (oldname: string, scale: number, color: number, textureName: string | null): string =>
  format('#%d!%g!%s#%s', color, scale, textureName ?? '', toLower(oldname))
const Munge_Texture_Name = (oldname: string, color: number): string => format('#%d#%s', color, toLower(oldname))

/** Whether the mesh is called HOUSECOLOR... Meshes which are part of another model have names in the form "name.name" while isolated meshes are just "name". */
function isHouseColorMesh(mesh: RenderObjClass): boolean {
  const name = mesh.Get_Name()
  return startsWithNoCase(name.slice(name.indexOf('.') + 1), 'HOUSECOLOR')
}

/** Determine what method is used to apply house color to this mesh (if any) */
function getMeshColorMethods(mesh: MeshClass): { vertexColor: boolean; textureColor: boolean } {
  const material = mesh.Get_Material_Info()
  let textureColor = false
  for (let j = 0; j < material.Texture_Count() && !textureColor; j++) textureColor = startsWithNoCase(material.Peek_Texture(j).Get_Texture_Name(), 'ZHC')
  return { vertexColor: isHouseColorMesh(mesh), textureColor }
}

const TEAM_COLOR_PALETTE_SIZE = 16
const houseColorScale = [255, 239, 223, 211, 195, 174, 167, 151, 135, 123, 107, 91, 79, 63, 47, 35]

/** Pixels of 16 or 32 bits. */
type Pixels = Uint16Array | Uint32Array

/** (float)((color>>16)&0xff)/255.0f and so on */
function unitColor(color: number, set: Vector3): void {
  set.Set(fround(((color >> 16) & 0xff) / 255), fround(((color >> 8) & 0xff) / 255), fround((color & 0xff) / 255))
}

/** Generate a new color gradient palette based on reference color */
function makePalette(Format: WW3DFormat, white: number, color: number): number[] {
  unitColor(color, v_color)
  v_color.Set(fround(v_color.X / 255), fround(v_color.Y / 255), fround(v_color.Z / 255))
  return houseColorScale.map(scale => {
    rgb.Set(fround(scale * v_color.X), fround(scale * v_color.Y), fround(scale * v_color.Z))
    return Convert_Pixel(white, Format, rgb) // preset alpha to known value
  })
}
/** remapPalette16Bit and remapPalette32Bit */
function remapPalette(Format: WW3DFormat, palette: Pixels, white: number, color: number): void {
  palette.set(makePalette(Format, white, color))
}
/** remapTexture16Bit and remapTexture32Bit: replaces the colors of the palette, wherever they are, with house color */
function remapTexture(Format: WW3DFormat, palette: Pixels, data: Pixels, white: number, color: number): void {
  const pal = makePalette(Format, white, color)
  const from = Array.from(palette.subarray(0, TEAM_COLOR_PALETTE_SIZE))
  for (let x = 0; x < data.length; x++) {
    const p = from.indexOf(data[x]!)
    if (p >= 0) data[x] = pal[p]!
  }
}
/** remapAlphaTexture16Bit (4 bits for each color) and remapAlphaTexture32Bit (8 bits): where the texture can be seen through, its color takes the hue of the house color */
function remapAlphaTexture(data: Pixels, bits: 4 | 8, color: number): void {
  const full = (1 << bits) - 1
  unitColor(color, v_color)
  RGB_To_HSV(hsv_color, v_color)
  for (let x = 0; x < data.length; x++) {
    const pixel = data[x]!
    if (full - (pixel >>> (3 * bits))) {
      // some house color needs to show through
      rgb.Set(fround(((pixel >>> (2 * bits)) & full) / full), fround(((pixel >>> bits) & full) / full), fround((pixel & full) / full))
      RGB_To_HSV(hsv, rgb)
      hsv.X = hsv_color.X
      hsv.Y = fround(hsv.Y * hsv_color.Y)
      HSV_To_RGB(rgb, hsv)
      data[x] = (Math.trunc(fround(rgb.X * full)) << (2 * bits)) | (Math.trunc(fround(rgb.Y * full)) << bits) | Math.trunc(fround(rgb.Z * full))
    }
    data[x]! |= full << (3 * bits) // force alpha to opaque.
  }
}

export class W3DAssetManager extends WW3DAssetManager {
  override Get_Texture(
    filename: string | null, mip_level_count: number = MIP_LEVELS_ALL, texture_format: WW3DFormat = WW3DFormat.WW3D_FORMAT_UNKNOWN, allow_compression: boolean = true,
    type: number = TEX_REGULAR, allow_reduction: boolean = true,
  ): TextureClass | null {
    // Just call the base implementation after adjusting reduction to deal with our special types.
    if (filename && startsWithNoCase(filename, 'ZHC')) allow_reduction = false // don't allow reduction on our infantry textures.
    return super.Get_Texture(filename, mip_level_count, texture_format, allow_compression, type, allow_reduction)
  }

  private replaceAssetTexture(robj: RenderObjClass, oldTex: TextureClass, newTex: TextureClass): number {
    switch (robj.Class_ID()) {
      case RenderObjClass_CLASSID_MESH: return this.replaceMeshTexture(robj as MeshClass, oldTex, newTex)
      case RenderObjClass_CLASSID_HLOD: return this.replaceHLODTexture(robj, oldTex, newTex)
    }
    return 0
  }
  private replaceHLODTexture(robj: RenderObjClass, oldTex: TextureClass, newTex: TextureClass): number {
    let didReplace = 0
    const num_sub = robj.Get_Num_Sub_Objects()
    for (let i = 0; i < num_sub; i++) didReplace |= this.replaceAssetTexture(robj.Get_Sub_Object(i)!, oldTex, newTex)
    return didReplace
  }
  private replaceMeshTexture(mesh: MeshClass, oldTex: TextureClass, newTex: TextureClass): number {
    const model = mesh.Get_Model()
    const material = mesh.Get_Material_Info()
    let didReplace = 0
    for (let i = 0; i < material.Texture_Count(); i++) {
      if (material.Peek_Texture(i) !== oldTex) continue
      model.Replace_Texture(oldTex, newTex)
      material.Replace_Texture(i, newTex)
      didReplace = 1
    }
    return didReplace
  }
  /**
   * Replaces all references to old texture with new texture. Operation is performed on asset prototype so it will affect most instances of this object. Objects which have been customized
   * with house color will not be affected unless they are created after this function is called.
   */
  replacePrototypeTexture(robj: RenderObjClass, oldname: string, newname: string): number {
    return this.replaceAssetTexture(robj, this.Get_Texture(oldname)!, this.Get_Texture(newname)!)
  }

  /** Looks for a texture which has been house-color tinted. For normal textures, use Get_Texture(). */
  private Find_Texture(name: string, color: number): TextureClass | null { return this.TextureHash.get(Munge_Texture_Name(name, color)) ?? null }
  private Recolor_Texture(texture: TextureClass, color: number): TextureClass | null {
    return this.Find_Texture(texture.Get_Texture_Name(), color) ?? this.Recolor_Texture_One_Time(texture, color)
  }
  /** The 16 first pixels are the palette. */
  private Remap_Palette(surface: SurfaceClass, color: number, doPaletteOnly: boolean, useAlpha: boolean): void {
    const size = PixelSize(surface.Format)
    if (size !== 2 && size !== 4) return
    const { buffer, byteOffset, byteLength } = surface.bits
    const bits: Pixels = size === 2 ? new Uint16Array(buffer, byteOffset, byteLength / 2) : new Uint32Array(buffer, byteOffset, byteLength / 4)
    const white = size === 2 ? 0xffff : 0xffffffff
    if (doPaletteOnly) remapPalette(surface.Format, bits, white, color) // only recolor the palette which is stored in top row. Model only references these pixels.
    else if (useAlpha) remapAlphaTexture(bits, size === 2 ? 4 : 8, color)
    else remapTexture(surface.Format, bits, bits.subarray(surface.Width), white, color) // Recolor the image using the palette stored in top row
  }
  private Recolor_Texture_One_Time(texture: TextureClass, color: number): TextureClass | null {
    const name = texture.Get_Texture_Name()
    // if texture is procedural return NULL
    if (name[0] === '!') return null
    // make sure texture is loaded
    if (!texture.Is_Initialized()) TextureLoader.Request_Foreground_Loading(texture)
    const newsurf = texture.Get_Surface_Level()?.clone()
    if (!newsurf) return null

    const kind = name[3]
    if (kind === 'D' || kind === 'd') this.Remap_Palette(newsurf, color, true, false) // texture only contains a palette stored in top row.
    else if (kind === 'A' || kind === 'a') this.Remap_Palette(newsurf, color, false, true)

    const newtex = TextureClass.of_SurfaceClass(newsurf, texture.Get_Mip_Level_Count())
    newtex.Get_Filter().Set_Mag_Filter(texture.Get_Filter().Get_Mag_Filter())
    newtex.Get_Filter().Set_Min_Filter(texture.Get_Filter().Get_Min_Filter())
    newtex.Get_Filter().Set_Mip_Mapping(texture.Get_Filter().Get_Mip_Mapping())
    newtex.Get_Filter().Set_U_Addr_Mode(texture.Get_Filter().Get_U_Addr_Mode())
    newtex.Get_Filter().Set_V_Addr_Mode(texture.Get_Filter().Get_V_Addr_Mode())
    newtex.Set_Texture_Name(Munge_Texture_Name(name, color))
    this.TextureHash.set(newtex.Get_Texture_Name(), newtex)
    return newtex
  }

  /**
   * Generals specific code to generate customized render objects for each team color. Scale==1.0, color==0x00000000, and oldTexure==NULL are defaults that do nothing. From here on
   * models are loaded on demand, whatever was set before.
   */
  Create_Render_Obj_char_float_int_char_char(name: string, scale: number, color: number, oldTexture: string | null = null, newTexture: string | null = null): RenderObjClass | null {
    const reallyscale = WWMath.Fabsf_Legacy(fround(scale - ident_scale)) > scale_epsilon
    const reallycolor = (color & 0xffffff) !== 0 // black is not a valid color and assumes no custom coloring.
    const reallytexture = oldTexture !== null && newTexture !== null

    // base case, no scale or color
    if (!reallyscale && !reallycolor && !reallytexture) return super.Create_Render_Obj(name)

    // see if we got a cached version
    const newname = Munge_Render_Obj_Name(name, scale, color, newTexture)
    this.Set_WW3D_Load_On_Demand(false) // munged name will never be found in a file.
    let rendobj = super.Create_Render_Obj(newname)
    this.Set_WW3D_Load_On_Demand(true) // Auto Load.
    if (rendobj) {
      // store the color that we used to create asset so we can read it back out when we need to save this render object to a file. Used during saving of fog of war ghost objects.
      rendobj.Set_ObjectColor(color)
      return rendobj
    }

    // create a new one based on existing prototype
    let proto = this.Find_Prototype(name)
    if (proto === null) {
      this.Load_On_Demand(Filename_Of(name))
      proto = this.Find_Prototype(name) // try again
    }
    rendobj = proto && proto.Create()
    if (!rendobj) return null

    if (reallyscale) rendobj.Scale(scale) // this also makes it unique
    this.Make_Unique(rendobj, reallyscale, reallycolor)
    if (reallytexture) this.replaceAssetTexture(rendobj, this.Get_Texture(oldTexture)!, this.Get_Texture(newTexture)!)
    if (reallycolor) this.Recolor_Asset(rendobj, color)

    const w3dproto = new W3DPrototypeClass(rendobj, newname)
    this.Add_Prototype(w3dproto)
    rendobj = w3dproto.Create()
    rendobj.Set_ObjectColor(color)
    return rendobj
  }

  private Recolor_Asset(robj: RenderObjClass, color: number): number {
    if (G.TheWritableGlobalData!.m_headless) return 0
    switch (robj.Class_ID()) {
      case RenderObjClass_CLASSID_MESH: return this.Recolor_Mesh(robj as MeshClass, color)
      case RenderObjClass_CLASSID_HLOD: return this.Recolor_HLOD(robj, color)
    }
    return 0
  }
  private Recolor_Mesh(mesh: MeshClass, color: number): number {
    let didRecolor = 0
    const model = mesh.Get_Model()
    const material = mesh.Get_Material_Info()

    // recolor vertex material (assuming mesh is housecolor)
    if (isHouseColorMesh(mesh)) {
      for (let i = 0; i < material.Vertex_Material_Count(); i++) this.Recolor_Vertex_Material(material.Peek_Vertex_Material(i), color)
      didRecolor = 1
    }
    // recolor textures
    for (let i = 0; i < material.Texture_Count(); i++) {
      const oldtex = material.Peek_Texture(i)
      if (!startsWithNoCase(oldtex.Get_Texture_Name(), 'ZHC')) continue
      // This texture needs to be adjusted for housecolor
      const newtex = this.Recolor_Texture(oldtex, color)
      if (newtex) {
        model.Replace_Texture(oldtex, newtex)
        material.Replace_Texture(i, newtex)
        didRecolor = 1
      }
    }
    return didRecolor
  }
  private Recolor_HLOD(robj: RenderObjClass, color: number): number {
    let didRecolor = 0
    const num_sub = robj.Get_Num_Sub_Objects()
    for (let i = 0; i < num_sub; i++) didRecolor |= this.Recolor_Asset(robj.Get_Sub_Object(i)!, color)
    return didRecolor
  }
  /** We ignore the existing ambient/diffuse and assume they were 1.0. */
  private Recolor_Vertex_Material(vmat: VertexMaterialClass, color: number): void {
    unitColor(color, rgb)
    vmat.Set_Ambient(rgb)
    vmat.Set_Diffuse(rgb)
  }

  override Load_3D_Assets(filename: string): boolean {
    // Try to find an existing prototype, by the name without the file extension
    const pext = filename.lastIndexOf('.')
    if (this.Find_Prototype(pext < 0 ? filename : filename.slice(0, pext))) return true // this file has already been loaded.
    return super.Load_3D_Assets(filename)
  }

  private Make_HLOD_Unique(robj: RenderObjClass, geometry: boolean, colors: boolean): void {
    const num_sub = robj.Get_Num_Sub_Objects()
    for (let i = 0; i < num_sub; i++) this.Make_Unique(robj.Get_Sub_Object(i)!, geometry, colors)
  }
  private Make_Unique(robj: RenderObjClass, geometry: boolean, colors: boolean): void {
    switch (robj.Class_ID()) {
      case RenderObjClass_CLASSID_MESH:
        this.Make_Mesh_Unique(robj as MeshClass, geometry, colors)
        break
      case RenderObjClass_CLASSID_HLOD:
        this.Make_HLOD_Unique(robj, geometry, colors)
        break
    }
  }
  /** If the mesh has some house color applied, makes those components unique to mesh. */
  private Make_Mesh_Unique(mesh: MeshClass, geometry: boolean, colors: boolean): void {
    if (!colors) return // scaling geometry automatically makes it unique so not needed here.
    const { vertexColor, textureColor } = getMeshColorMethods(mesh)
    if (!geometry && (vertexColor || textureColor)) mesh.Make_Unique()
    if (vertexColor) {
      const material = mesh.Get_Material_Info()
      for (let i = 0; i < material.Vertex_Material_Count(); i++) material.Peek_Vertex_Material(i).Make_Unique()
    }
  }

  // Not translated yet.
  m_GrannyAnimManager: unknown = null
  override destroy(): void { return untranslated('W3DAssetManager::~W3DAssetManager') }
  override Create_Render_Obj(name: string | null): RenderObjClass | null { return untranslated('W3DAssetManager::Create_Render_Obj') }
  override Get_HAnim(name: string | null): HAnimClass | null { return untranslated('W3DAssetManager::Get_HAnim') }
  Report_Used_Assets(): void { return untranslated('W3DAssetManager::Report_Used_Assets') }
  Report_Used_Prototypes(): void { return untranslated('W3DAssetManager::Report_Used_Prototypes') }
  Report_Used_Textures(): void { return untranslated('W3DAssetManager::Report_Used_Textures') }
  Report_Used_Font3DDatas(): void { return untranslated('W3DAssetManager::Report_Used_Font3DDatas') }
  Report_Used_FontChars(): void { return untranslated('W3DAssetManager::Report_Used_FontChars') }
  Make_Mesh_Unique_RenderObjClass_Bool(robj: RenderObjClass | null, colors: boolean): void { return untranslated('W3DAssetManager::Make_Mesh_Unique(RenderObjClass *, Bool)') }
  Make_HLOD_Unique_RenderObjClass_Bool(robj: RenderObjClass | null, colors: boolean): void { return untranslated('W3DAssetManager::Make_HLOD_Unique(RenderObjClass *, Bool)') }
}
