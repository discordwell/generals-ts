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

// Translated to TypeScript and changed: assetmgr.cpp and assetmgr.h.
//
// References are counted for textures only. What the game calls nowhere is left out: Font3D, the metal maps with Load_Procedural_Textures, and the lists of textures for the log.

import { MetalMapManagerClass, untranslated } from './all.ts'
import { WW3DFormat } from '../formats/dds.ts'
import { ChunkLoadClass, MemoryFile } from '../formats/chunkio.ts'
import { Load_3D_Assets } from '../formats/w3d.ts'
import {
  FileFactoryFile, FontCharsClass, HAnimManagerClass, HTreeManagerClass, MIP_LEVELS_1, MIP_LEVELS_ALL, MeshClass, NullPrototypeClass, PrimitivePrototypeClass,
  TEX_REGULAR, TextureClass, W3DExclusionListClass, _AggregateLoader, _BoxLoader, _CollectionLoader, _DazzleLoader, _DistLODLoader,
  _HLodLoader, _HModelLoader, _MeshLoader, _NullLoader, _RingLoader, _SphereLoader, toLower,
  type FileClass, type HAnimClass, type HTreeClass, type PrototypeClass, type PrototypeLoaderClass, type RenderObjClass,
} from './all.ts'

/** This render object is special cased to always be available... */
const _NullPrototype = new NullPrototypeClass()

/** Goes through the names of all assets of one kind. */
export abstract class AssetIterator {
  protected Index = 0
  First(): void { this.Index = 0 }
  Next(): void { this.Index++ }
  abstract Is_Done(): boolean
  abstract Current_Item_Name(): string | null

  // Not translated yet.
  destroy(): void { return untranslated('AssetIterator::~AssetIterator') }
}
export abstract class RenderObjIterator extends AssetIterator {
  abstract Current_Item_Class_ID(): number
}
class RObjIterator extends RenderObjIterator {
  private readonly Prototypes: readonly PrototypeClass[]
  constructor(prototypes: readonly PrototypeClass[]) {
    super()
    this.Prototypes = prototypes
  }
  Is_Done(): boolean { return !(this.Index < this.Prototypes.length) }
  Current_Item_Name(): string | null { return this.Prototypes[this.Index]?.Get_Name() ?? null }
  Current_Item_Class_ID(): number { return this.Prototypes[this.Index]?.Get_Class_ID() ?? -1 }
}
class HAnimIterator extends AssetIterator {
  private readonly Anims: readonly HAnimClass[]
  constructor(manager: HAnimManagerClass) {
    super()
    this.Anims = manager.Anims()
  }
  Is_Done(): boolean { return this.Index >= this.Anims.length }
  Current_Item_Name(): string { return this.Anims[this.Index]!.Get_Name() }
}
class HTreeIterator extends AssetIterator {
  private readonly HTreeManager: HTreeManagerClass
  constructor(manager: HTreeManagerClass) {
    super()
    this.HTreeManager = manager
  }
  Is_Done(): boolean { return !(this.Index < this.HTreeManager.Num_Trees()) }
  Current_Item_Name(): string { return this.HTreeManager.Get_Tree_int(this.Index)!.Get_Name() }
}

/** x.y belongs to the file x.w3d, and so does x. */
export const Filename_Of = (name: string): string => `${name.split('.')[0]}.w3d`

/** All of the 3D data: models, their trees of bones, animations and textures, by their names. What is not there yet is loaded from the file of that name, if WW3D_Load_On_Demand is set. */
export class WW3DAssetManager {
  private static TheInstance: WW3DAssetManager | null = null
  static Get_Instance(): WW3DAssetManager | null { return WW3DAssetManager.TheInstance }
  static Delete_This(): void {
    WW3DAssetManager.TheInstance?.destroy()
    WW3DAssetManager.TheInstance = null
  }

  /** They import certain W3D chunk types and turn them into prototypes. */
  protected readonly PrototypeLoaders: PrototypeLoaderClass[] = []
  /** Factories for named render objects. */
  protected Prototypes: PrototypeClass[] = []
  /** By name in lower case. Prototypes of the same name are linked with each other, the newest first. The C++ goes by a hash of the name. */
  protected readonly PrototypeHashTable = new Map<string, PrototypeClass>()
  protected readonly HTreeManager = new HTreeManagerClass()
  protected readonly HAnimManager = new HAnimManagerClass()
  protected FontCharsList: FontCharsClass[] = []
  /** Should .W3D be loaded if not in memory */
  protected WW3D_Load_On_Demand = false
  /** Should we activate fog on objects while loading them */
  protected Activate_Fog_On_Load = false
  protected readonly TextureHash = new Map<string, TextureClass>()

  constructor() {
    WW3DAssetManager.TheInstance = this
    // install the default loaders
    for (const loader of [
      _MeshLoader, _HModelLoader, _CollectionLoader, _BoxLoader, _HLodLoader, _DistLODLoader, _AggregateLoader, _NullLoader, _DazzleLoader, _RingLoader, _SphereLoader,
    ]) WW3DAssetManager.prototype.Register_Prototype_Loader.call(this, loader)
  }
  destroy(): void {
    WW3DAssetManager.prototype.Free_Assets.call(this)
    WW3DAssetManager.TheInstance = null
  }

  /** Get rid of all of the currently loaded assets */
  Free_Assets(): void {
    // delete all of the prototypes, the last first
    for (let proto = this.Prototypes.pop(); proto; proto = this.Prototypes.pop()) proto.DeleteSelf()
    this.PrototypeHashTable.clear()
    // delete all of the anims and trees
    this.HAnimManager.Free_All_Anims()
    this.HTreeManager.Free_All_Trees()
    this.Release_All_Textures()
    this.Release_All_FontChars()
  }
  Release_Unused_Assets(): void { this.Release_Unused_Textures() }
  /** Release assets not in the given exclusion list. */
  Free_Assets_With_Exclusion_List(exclusion_names: readonly string[]): void {
    const exclusion_list = new W3DExclusionListClass(exclusion_names)
    // iterate the array of prototypes saving each one that should be excluded from deletion
    const exclude_array: PrototypeClass[] = []
    for (const proto of this.Prototypes) {
      if (exclusion_list.Is_Excluded(proto)) exclude_array.push(proto)
      else proto.DeleteSelf()
    }
    // reset the array now that we've gotten rid of everything, and re-add the prototypes that we saved
    this.Prototypes = []
    this.PrototypeHashTable.clear()
    for (const proto of exclude_array) this.Add_Prototype(proto)

    this.HAnimManager.Free_All_Anims_With_Exclusion_List(exclusion_list)
    this.HTreeManager.Free_All_Trees_With_Exclusion_List(exclusion_list)
    // release references to textures that are not used
    this.Release_Unused_Textures()
  }
  /** The names of all loaded W3D files. */
  Create_Asset_List(model_list: string[]): void {
    for (const proto of this.Prototypes) {
      // sub objects have a '.' in their name, and munged objects a #
      const name = proto.Get_Name()
      if (!name.includes('#') && !name.includes('.')) model_list.push(name)
    }
    // Add in the w3d files for all of the animations
    this.HAnimManager.Create_Asset_List(model_list)
  }

  Load_3D_Assets(filename: string): boolean {
    let result = false
    const file = FileFactoryFile._TheFileFactory!.Get_File(filename)
    if (file) {
      if (file.Is_Available()) result = WW3DAssetManager.prototype.Load_3D_Assets_FileClass.call(this, file)
      FileFactoryFile._TheFileFactory!.Return_File(file)
    }
    return result
  }
  Load_3D_Assets_FileClass(w3dfile: FileClass): boolean {
    if (!w3dfile.Open()) return false
    const bytes = new Uint8Array(w3dfile.Size())
    w3dfile.Read(bytes, bytes.length)
    Load_3D_Assets(new ChunkLoadClass(new MemoryFile(bytes)), {
      Load_Tree: cload => { this.HTreeManager.Load_Tree(cload) },
      Load_Anim: cload => { this.HAnimManager.Load_Anim(cload) },
      Load_Prototype: cload => { this.Load_Prototype(cload) },
    })
    w3dfile.Close()
    return true
  }
  protected Load_Prototype(cload: ChunkLoadClass): boolean {
    // Find a loader that handles that type of chunk, and ask it to create a prototype from the contents of the chunk.
    const newproto = this.Find_Prototype_Loader(cload.Cur_Chunk_ID())?.Load_W3D(cload)
    if (!newproto) return false
    // Now, see if the prototype that we loaded has a duplicate name with any of our currently loaded prototypes (can't have that!)
    if (this.Render_Obj_Exists(newproto.Get_Name())) {
      newproto.DeleteSelf()
      return false
    }
    this.Add_Prototype(newproto)
    return true
  }

  /** create me an instance of one of the prototype render objects */
  Create_Render_Obj(name: string): RenderObjClass | null {
    // Try to find a prototype
    let proto = this.Find_Prototype(name)
    if (this.WW3D_Load_On_Demand && proto === null) {
      this.Load_On_Demand(Filename_Of(name))
      proto = this.Find_Prototype(name) // try again
    }
    return proto && proto.Create()
  }
  /** If we can't find it, try the parent directory */
  protected Load_On_Demand(filename: string): void {
    if (!this.Load_3D_Assets(filename)) this.Load_3D_Assets(`..\\${filename}`)
  }
  Render_Obj_Exists(name: string): boolean { return this.Find_Prototype(name) !== null }

  Create_Render_Obj_Iterator(): RenderObjIterator { return new RObjIterator(this.Prototypes) }
  Release_Render_Obj_Iterator(_it: RenderObjIterator): void {}
  Create_HAnim_Iterator(): AssetIterator { return new HAnimIterator(this.HAnimManager) }
  Create_HTree_Iterator(): AssetIterator { return new HTreeIterator(this.HTreeManager) }

  /** Animations are named <skeleton>.<animname>, and lie in <animname>.w3d. */
  Get_HAnim(name: string): HAnimClass | null {
    // Try to find the hanim
    let anim = this.HAnimManager.Get_Anim(name)
    if (this.WW3D_Load_On_Demand && anim === null && !this.HAnimManager.Is_Missing(name)) {
      const animname = name.indexOf('.')
      if (animname < 0) return null
      this.Load_On_Demand(`${name.slice(animname + 1)}.w3d`)
      anim = this.HAnimManager.Get_Anim(name) // Try again
      if (anim === null) this.HAnimManager.Register_Missing(name) // This is now a KNOWN missing anim
    }
    return anim
  }
  Add_Anim(new_anim: HAnimClass): boolean { return this.HAnimManager.Add_Anim(new_anim) }
  /** The tree is owned by the asset manager. */
  Get_HTree(name: string): HTreeClass | null {
    let htree = this.HTreeManager.Get_Tree(name)
    if (this.WW3D_Load_On_Demand && htree === null) {
      this.Load_On_Demand(`${name}.w3d`)
      htree = this.HTreeManager.Get_Tree(name) // Try again
    }
    return htree
  }

  Texture_Hash(): Map<string, TextureClass> { return this.TextureHash }
  Get_Texture(
    filename: string | null, mip_level_count: number = MIP_LEVELS_ALL, texture_format: WW3DFormat = WW3DFormat.WW3D_FORMAT_UNKNOWN, allow_compression: boolean = true,
    _type: number = TEX_REGULAR, allow_reduction: boolean = true,
  ): TextureClass | null {
    // We cannot currently mip-map bumpmaps
    if (texture_format === WW3DFormat.WW3D_FORMAT_U8V8) mip_level_count = MIP_LEVELS_1
    // Bail if the user isn't really asking for anything
    if (!filename) return null
    const lower_case_name = toLower(filename)
    // See if the texture has already been loaded.
    let tex = this.TextureHash.get(lower_case_name)
    if (!tex) {
      // Didn't have it so we have to create a new texture
      tex = new TextureClass(lower_case_name, null, mip_level_count, texture_format, allow_compression, allow_reduction)
      this.TextureHash.set(tex.Get_Texture_Name(), tex)
    }
    tex.Add_Ref()
    return tex
  }
  Release_All_Textures(): void {
    for (const tex of this.TextureHash.values()) tex.Release_Ref()
    this.TextureHash.clear()
  }
  /**
   * Of the textures that no loaded model has, those that nobody else has either are taken out. The others let their pictures go and are loaded again when somebody draws them: not everybody who
   * lets go of a texture says so.
   */
  Release_Unused_Textures(): void {
    const used = new Set<TextureClass | null>()
    const collect = (robj: RenderObjClass): void => {
      if (robj instanceof MeshClass) for (const tex of robj.Get_Model().Textures) used.add(tex)
      for (let i = 0; i < robj.Get_Num_Sub_Objects(); i++) collect(robj.Get_Sub_Object(i)!)
    }
    for (const proto of this.Prototypes) if (proto instanceof PrimitivePrototypeClass) collect(proto.Proto)
    for (const tex of this.TextureHash.values()) {
      if (used.has(tex)) continue
      if (tex.Num_Refs() === 1) this.Release_Texture(tex)
      else tex.Invalidate()
    }
  }
  Release_Texture(tex: TextureClass): void {
    this.TextureHash.delete(tex.Get_Texture_Name())
    tex.Release_Ref()
  }

  Get_FontChars(name: string, point_size: number, is_bold: boolean = false): FontCharsClass {
    // loop through and see if we already have the font chars and we can just return it.
    let font = this.FontCharsList.find(font => font.Is_Font(name, point_size, is_bold))
    if (!font) {
      font = new FontCharsClass()
      font.Initialize_GDI_Font(name, point_size, is_bold)
      this.FontCharsList.push(font)
    }
    return font
  }
  protected Release_All_FontChars(): void { this.FontCharsList = [] }

  Register_Prototype_Loader(loader: PrototypeLoaderClass): void { this.PrototypeLoaders.push(loader) }
  protected Find_Prototype_Loader(chunk_id: number): PrototypeLoaderClass | null { return this.PrototypeLoaders.find(loader => loader.Chunk_Type() === chunk_id) ?? null }
  /** Public so that we can add prototypes for procedurally generated objects to the asset manager. */
  Add_Prototype(newproto: PrototypeClass): void {
    const hash = toLower(newproto.Get_Name())
    newproto.friend_setNextHash(this.PrototypeHashTable.get(hash) ?? null)
    this.PrototypeHashTable.set(hash, newproto)
    this.Prototypes.push(newproto)
  }
  Remove_Prototype(proto: PrototypeClass | null): void {
    if (proto === null) return
    // Of several prototypes with the same name the newest leaves the table, whichever is asked for.
    const hash = toLower(proto.Get_Name())
    const test = this.PrototypeHashTable.get(hash)
    const next = test?.friend_getNextHash()
    if (next) this.PrototypeHashTable.set(hash, next)
    else this.PrototypeHashTable.delete(hash)
    // Now remove this from our vector-array of prototypes
    const index = this.Prototypes.indexOf(proto)
    if (index >= 0) this.Prototypes.splice(index, 1)
  }
  Remove_Prototype_char(name: string): void {
    const proto = this.Find_Prototype(name)
    if (proto === null) return
    this.Remove_Prototype(proto)
    proto.DeleteSelf()
  }
  Find_Prototype(name: string): PrototypeClass | null {
    const hash = toLower(name)
    // Special case Null render object. So we always have it...
    if (hash === 'null') return _NullPrototype
    return this.PrototypeHashTable.get(hash) ?? null
  }

  Get_WW3D_Load_On_Demand(): boolean { return this.WW3D_Load_On_Demand }
  Set_WW3D_Load_On_Demand(on_off: boolean): void { this.WW3D_Load_On_Demand = on_off }
  Get_Activate_Fog_On_Load(): boolean { return this.Activate_Fog_On_Load }
  Set_Activate_Fog_On_Load(on_off: boolean): void { this.Activate_Fog_On_Load = on_off }

  // Not translated yet.
  TextureCache: unknown = null
  Font3DDatas: unknown = null
  MetalManager: MetalMapManagerClass | null = null
  static Log_Texture_Statistics(): void { return untranslated('WW3DAssetManager::Log_Texture_Statistics') }
  Load_Procedural_Textures(): void { return untranslated('WW3DAssetManager::Load_Procedural_Textures') }
  Peek_Metal_Map_Manager(): MetalMapManagerClass | null { return untranslated('WW3DAssetManager::Peek_Metal_Map_Manager') }
  Get_Font3DInstance(name: string | null): unknown { return untranslated('WW3DAssetManager::Get_Font3DInstance') }
  Log_All_Textures(): void { return untranslated('WW3DAssetManager::Log_All_Textures') }
  Create_Font3DData_Iterator(): AssetIterator | null { return untranslated('WW3DAssetManager::Create_Font3DData_Iterator') }
  Add_Font3DData(font: unknown): void { return untranslated('WW3DAssetManager::Add_Font3DData') }
  Remove_Font3DData(font: unknown): void { return untranslated('WW3DAssetManager::Remove_Font3DData') }
  Get_Font3DData(name: string | null): unknown { return untranslated('WW3DAssetManager::Get_Font3DData') }
  Release_All_Font3DDatas(): void { return untranslated('WW3DAssetManager::Release_All_Font3DDatas') }
  Release_Unused_Font3DDatas(): void { return untranslated('WW3DAssetManager::Release_Unused_Font3DDatas') }
  Free(): void { return untranslated('WW3DAssetManager::Free') }
}
