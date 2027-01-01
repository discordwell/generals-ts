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
// Without a screen (m_headless) nothing is coloured, as in the reference: it needs the pictures of the textures. Not here are the functions Report_Used_..., which only write into the log, and
// Granny's models and animations.

import { WW3DFormat } from '../formats/dds.ts'
import {
  Convert_Pixel, Filename_Of, HSV_To_RGB, MIP_LEVELS_ALL, MeshClass, PixelSize, PrimitivePrototypeClass, RGB_To_HSV, RenderObjClass_CLASSID_HLOD, RenderObjClass_CLASSID_MESH,
  SurfaceClass, SurfaceClass_SurfaceDescription, TEX_REGULAR, TextureClass, TextureLoader, Vector3, WW3DAssetManager, WWMath, format, startsWithNoCase, toLower,
  type RenderObjClass, type VertexMaterialClass,
} from './all.ts'
import { Crate } from './crate.ts'
import { D3D8 } from './d3d8.ts'
import { G } from './globals.ts'

const fround = Math.fround
const ident_scale = 1
const scale_epsilon = fround(0.01)
const v_color = new Vector3()
const rgb = new Vector3()
const hsv = new Vector3()
const hsv_color = new Vector3()
const sd = new SurfaceClass_SurfaceDescription()

/** An object that was scaled or coloured, under a name that says how. */
class W3DPrototypeClass extends PrimitivePrototypeClass {
  private declare readonly Name: string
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

const houseColorScale = [255, 239, 223, 211, 195, 174, 167, 151, 135, 123, 107, 91, 79, 63, 47, 35]

/** Pixels of 16 or 32 bits. */
type Pixels = Uint16Array | Uint32Array

/** (float)((color>>16)&0xff)/255.0f and so on */
function unitColor(color: number, set: Vector3): void {
  set.Set(fround(((color >> 16) & 0xff) / 255), fround(((color >> 8) & 0xff) / 255), fround((color & 0xff) / 255))
}

/** remapPalette16Bit and remapPalette32Bit: generate a new color gradient palette based on reference color, and replace the first 16 pixels with it */
function remapPalette(Format: WW3DFormat, palette: Pixels, at: number, white: number, color: number): void {
  unitColor(color, v_color)
  v_color.Set(fround(v_color.X / 255), fround(v_color.Y / 255), fround(v_color.Z / 255))
  for (const [y, scale] of houseColorScale.entries()) {
    rgb.Set(fround(scale * v_color.X), fround(scale * v_color.Y), fround(scale * v_color.Z))
    palette[at + y] = Convert_Pixel(white, Format, rgb) // preset alpha to known value
  }
}
/** remapAlphaTexture16Bit (4 bits for each color) and remapAlphaTexture32Bit (8 bits): where the texture can be seen through, its color takes the hue of the house color */
function remapAlphaTexture(dx: number, dy: number, pitch: number, data: Pixels, at: number, bits: 4 | 8, color: number): void {
  const full = (1 << bits) - 1
  unitColor(color, v_color)
  RGB_To_HSV(hsv_color, v_color)
  for (let y = 0; y < dy; y++) {
    for (let x = at + y * pitch, end = x + dx; x < end; x++) {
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
}

/**
 * Not in the C++: the two pictures between which a picture lies in all colours that a player can have. The graphics card puts the colour in, so there need not be one for each player (PAINTED in rust/draw/src/store.rs). Where the
 * colour goes, one has the brightest of a point's three parts in all three, and the other one the darkest. These numbers stand where a colour stands.
 */
export const COLOUR_MOST = 1 << 24, COLOUR_LEAST = 2 << 24
/** 32 bits for each point. What can be seen through says in the first picture whether the point takes the colour, and in the second whether the colour's own brightness counts. False if no point takes it. */
function remapBetween(points: Uint32Array, color: number, hasPalette: boolean): boolean {
  const isMost = color === COLOUR_MOST
  let takes = false
  for (const [i, point] of points.entries()) {
    const r = (point >>> 16) & 0xff, g = (point >>> 8) & 0xff, b = point & 0xff, ramp = hasPalette ? houseColorScale[i] : undefined
    let [same, mark] = isMost ? [Math.max(r, g, b), 0xff] : [Math.min(r, g, b), 0]
    if (ramp !== undefined) [same, mark] = [isMost ? ramp : 0, 0xff]
    else if (hasPalette || point >>> 24 === 0xff) {
      points[i] = point & 0xffffff
      continue
    }
    takes = true
    points[i] = ((mark << 24) | (same * 0x10101)) >>> 0
  }
  return takes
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
    // search model for old texture
    const oldTex = this.Get_Texture(oldname)!
    const newTex = this.Get_Texture(newname)!
    const retCode = this.replaceAssetTexture(robj, oldTex, newTex)
    oldTex.Release_Ref()
    newTex.Release_Ref()
    return retCode
  }

  /** Looks for a texture which has been house-color tinted. For normal textures, use Get_Texture(). */
  private Find_Texture(name: string, color: number): TextureClass | null {
    const newtex = this.TextureHash.get(Munge_Texture_Name(name, color)) ?? null
    newtex?.Add_Ref()
    return newtex
  }
  private Recolor_Texture(texture: TextureClass, color: number): TextureClass | null {
    return this.Find_Texture(texture.Get_Texture_Name(), color) ?? this.Recolor_Texture_One_Time(texture, color)
  }
  /** The first row holds the 16 colours of the palette, or all of the picture is coloured where it can be seen through. */
  private Remap_Palette(surface: SurfaceClass, color: number, doPaletteOnly: boolean): void {
    surface.Get_Description(sd)
    const size = PixelSize(sd.Format)
    const bits = surface.Lock()
    if (size === 2) {
      if (doPaletteOnly) remapPalette(sd.Format, bits.u16, bits.offset >> 1, 0xffff, color)
      else remapAlphaTexture(sd.Width, sd.Height, bits.Pitch >> 1, bits.u16, bits.offset >> 1, 4, color)
    } else if (size === 4) {
      if (doPaletteOnly) remapPalette(sd.Format, bits.u32, bits.offset >> 2, 0xffffffff, color)
      else remapAlphaTexture(sd.Width, sd.Height, bits.Pitch >> 2, bits.u32, bits.offset >> 2, 8, color)
    }
    surface.Unlock()
  }
  /** Not in the C++: this picture, and those of COLOUR_MOST and COLOUR_LEAST, all with 32 bits for each point. It alone if no point of it takes a colour. */
  Colour_Layers(texture: TextureClass): TextureClass[] {
    const Format = WW3DFormat.WW3D_FORMAT_A8R8G8B8, hasPalette = toLower(texture.Get_Texture_Name().charAt(3)) === 'd'
    const copy = (color: number): TextureClass | null => this.Find_Texture(texture.Get_Texture_Name(), color) ?? this.Copy_Texture(texture, color, Format, surface => {
      const { u32, offset } = surface.Lock(), takes = color === 0 || remapBetween(u32.subarray(offset >> 2, (offset >> 2) + sd.Width * sd.Height), color, hasPalette)
      surface.Unlock()
      return takes
    })
    const most = copy(COLOUR_MOST), least = most && copy(COLOUR_LEAST)
    if (!least) return [texture]
    texture.Get_Level_Description(sd)
    return [sd.Format === Format ? texture : copy(0)!, most, least]
  }
  private Recolor_Texture_One_Time(texture: TextureClass, color: number): TextureClass | null {
    const kind = toLower(texture.Get_Texture_Name().charAt(3))
    return this.Copy_Texture(texture, color, null, surface => {
      if (kind === 'd') this.Remap_Palette(surface, color, true) // only recolor the palette which is stored in top row. Model only references these pixels.
      else if (kind === 'a') this.Remap_Palette(surface, color, false)
      return true
    })
  }
  /** With the same format if none is said. Null if `remap` finds that it is for nothing. */
  private Copy_Texture(texture: TextureClass, color: number, format: WW3DFormat | null, remap: (surface: SurfaceClass) => boolean): TextureClass | null {
    const name = texture.Get_Texture_Name()
    // if texture is procedural return NULL
    if (name[0] === '!') return null
    // make sure texture is loaded
    if (!texture.Is_Initialized()) TextureLoader.Request_Foreground_Loading(texture)
    const oldsurf = texture.Get_Surface_Level()
    if (!oldsurf) return null
    oldsurf.Get_Description(sd)
    const { Width, Height, Format } = sd
    const newsurf = new SurfaceClass(Width, Height, format ?? Format)
    newsurf.Copy(0, 0, 0, 0, Width, Height, oldsurf)

    if (!remap(newsurf)) {
      oldsurf.Release_Ref()
      newsurf.Release_Ref()
      return null
    }
    const newtex = new TextureClass(newsurf, texture.Get_Mip_Level_Count())
    newtex.Get_Filter().Set_Mag_Filter(texture.Get_Filter().Get_Mag_Filter())
    newtex.Get_Filter().Set_Min_Filter(texture.Get_Filter().Get_Min_Filter())
    newtex.Get_Filter().Set_Mip_Mapping(texture.Get_Filter().Get_Mip_Mapping())
    newtex.Get_Filter().Set_U_Addr_Mode(texture.Get_Filter().Get_U_Addr_Mode())
    newtex.Get_Filter().Set_V_Addr_Mode(texture.Get_Filter().Get_V_Addr_Mode())
    newtex.Set_Texture_Name(Munge_Texture_Name(name, color))
    D3D8.Shows?.(newtex.Peek_D3D_Texture()!, texture.Peek_D3D_Texture()!, color)
    this.TextureHash.set(newtex.Get_Texture_Name(), newtex)
    newtex.Add_Ref()
    oldsurf.Release_Ref()
    newsurf.Release_Ref()
    return newtex
  }

  /** The next model is drawn by the engine and not by the crate, so the color has to be in its pictures. */
  m_isForEngine = false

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

    // Not in the C++: with the crate that draws only the object knows its color.
    if (reallycolor && !reallytexture && Crate.rows && !this.m_isForEngine) {
      const plain = this.Create_Render_Obj_char_float_int_char_char(name, scale, 0)
      if (!plain) return null
      if (Crate.rows.putsColorIn(plain)) {
        plain.Set_ObjectColor(color)
        return plain
      }
    }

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
    if (reallytexture) this.replacePrototypeTexture(rendobj, oldTexture, newTexture)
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
        newtex.Release_Ref()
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
}
