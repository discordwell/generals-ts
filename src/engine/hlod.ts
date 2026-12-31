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

// Translated to TypeScript and changed: hlod.cpp and hlod.h.
//
// src/formats/w3d.ts reads the chunk of an HLodDefClass. Not here is what only the tools call: making a definition from an object, and writing it.

import { HTreeClass, type Ref, untranslated } from './all.ts'
import type { ChunkLoadClass } from '../formats/chunkio.ts'
import { Load_HLod, type SubObjectArray, type W3dHLod } from '../formats/w3d.ts'
import { W3D_CHUNK_HLOD } from '../formats/w3d_file.ts'
import {
  AABoxClass, Animatable3DObjClass, MinMaxAABoxClass, OBBoxRenderObjClass, PredictiveLODOptimizerClass, PrototypeClass, PrototypeLoaderClass, RENDER_SHADOW, RenderObjClass,
  RenderObjClass_AnimMode, RenderObjClass_CLASSID_HLOD, RenderObjClass_CLASSID_HMODEL, RenderObjClass_CLASSID_NULL, RenderObjClass_CLASSID_OBBOX,
  RenderObjClass_CLASSID_PARTICLEEMITTER, Matrix3D, SphereClass, WW3DAssetManager, WWMATH_FLOAT_MAX, toLower,
  type AABoxCollisionTestClass, type AABoxIntersectionTestClass, type CameraClass, type DecalGeneratorClass, type HAnimClass, type HAnimComboClass, type HModelDefClass,
  type OBBoxCollisionTestClass, type OBBoxIntersectionTestClass, type ProxyClass, type RayCollisionTestClass, type RenderInfoClass, type SceneClass, type SpecialRenderInfoClass,
  type Vector3,
} from './all.ts'

const fround = Math.fround
const NO_MAX_SCREEN_SIZE = WWMATH_FLOAT_MAX
const IDENTITY = new Matrix3D(true)
const box_tm = new Matrix3D()
const world_to_hlod_tm = new Matrix3D()
const box_to_hlod_tm = new Matrix3D()
const sphere_box = new AABoxClass()
const obj_sphere = new SphereClass()
const obj_box = new AABoxClass()

/** What an HLod is made from. */
export class HLodDefClass {
  Name = ''
  HierarchyTreeName: string | null = null
  Lod: SubObjectArray[] = []
  Aggregates: SubObjectArray = { MaxScreenSize: NO_MAX_SCREEN_SIZE, ModelName: [], BoneIndex: [] }
  /** Names at bones, for the application. All objects share the array. */
  ProxyArray: W3dHLod['ProxyArray'] = null

  /** false for WW3D_ERROR_LOAD_FAILED */
  Load_W3D(cload: ChunkLoadClass): boolean {
    const hlod = Load_HLod(cload)
    if (!hlod) return false
    this.Name = hlod.Name
    this.HierarchyTreeName = hlod.HierarchyTreeName
    this.Lod = hlod.Lod
    this.Aggregates = hlod.Aggregates
    this.ProxyArray = hlod.ProxyArray
    return true
  }
  Get_Name(): string { return this.Name }

  // Not translated yet.
  LodCount: number = 0
  glueEnforcer(): number { return untranslated('HLodDefClass::glueEnforcer') }
  destroy(): void { return untranslated('HLodDefClass::~HLodDefClass') }
  Save(csave: Ref<unknown>): unknown { return untranslated('HLodDefClass::Save') }
  Initialize(src_lod: HLodClass): void { return untranslated('HLodDefClass::Initialize') }
  Save_Header(csave: Ref<unknown>): unknown { return untranslated('HLodDefClass::Save_Header') }
  Save_Lod_Array(csave: Ref<unknown>): unknown { return untranslated('HLodDefClass::Save_Lod_Array') }
  Save_Aggregate_Array(csave: Ref<unknown>): unknown { return untranslated('HLodDefClass::Save_Aggregate_Array') }
  Free(): void { return untranslated('HLodDefClass::Free') }
  read_header(cload: Ref<unknown>): boolean { return untranslated('HLodDefClass::read_header') }
  read_proxy_array(cload: Ref<unknown>): boolean { return untranslated('HLodDefClass::read_proxy_array') }
}

export class HLodPrototypeClass extends PrototypeClass {
  private readonly Definition: HLodDefClass
  constructor(def: HLodDefClass) {
    super()
    this.Definition = def
  }
  Get_Name(): string { return this.Definition.Get_Name() }
  Get_Class_ID(): number { return RenderObjClass_CLASSID_HLOD }
  Create(): RenderObjClass { return new HLodClass(this.Definition) }
  Get_Definition(): HLodDefClass { return this.Definition }

  // Not translated yet.
  glueEnforcer(): number { return untranslated('HLodPrototypeClass::glueEnforcer') }
  override DeleteSelf(): void { return untranslated('HLodPrototypeClass::DeleteSelf') }
  override destroy(): void { return untranslated('HLodPrototypeClass::~HLodPrototypeClass') }
}

export class HLodLoaderClass extends PrototypeLoaderClass {
  Chunk_Type(): number { return W3D_CHUNK_HLOD }
  Load_W3D(cload: ChunkLoadClass): PrototypeClass | null {
    const def = new HLodDefClass()
    return def.Load_W3D(cload) ? new HLodPrototypeClass(def) : null
  }
}
export const _HLodLoader = new HLodLoaderClass()

interface ModelNodeClass {
  Model: RenderObjClass
  BoneIndex: number
}

/** The models of one level of detail. The C++ inherits from a vector of ModelNodeClass: that is `Nodes`. */
class ModelArrayClass {
  Nodes: ModelNodeClass[] = []
  /** Maximum screen size for this LOD */
  MaxScreenSize = NO_MAX_SCREEN_SIZE
  // PixelCostPerArea * area(normalized) + NonPixelCost = total Cost
  NonPixelCost = 0
  PixelCostPerArea = 0
  /** BenefitFactor * area(normalized) = Benefit */
  BenefitFactor = 0
}

/**
 * This is an hierarchical, animatable level-of-detail model. One of its levels is drawn, each made of models that hang on bones, and with it always the additional models.
 *
 * `new HLodClass(def)` makes one from an HLodDefClass or an HModelDefClass, `new HLodClass(src)` is the copy, and `new HLodClass(name, lods)` takes the models out of the given objects,
 * one for each level.
 */
export class HLodClass extends Animatable3DObjClass {
  protected CurLod = 0
  protected Lod: ModelArrayClass[] = []
  /** An animating hierarchy can use a hidden CLASSID_OBBOX mesh to represent its bounding box as it animates. This is the sub object index of that mesh (if it exists). */
  protected BoundingBoxIndex = -1
  protected Cost = new Float32Array(0)
  /** One more than there are levels, so Get_Post_Increment_Value can always use Value[CurLod + 1]. */
  protected Value = new Float32Array(0)
  /** They have been linked to one of the bones, and are all always rendered. */
  protected AdditionalModels = new ModelArrayClass()
  /** Nobody sets them. */
  protected SnapPoints: Vector3[] | null = null
  protected ProxyArray: W3dHLod['ProxyArray'] = null
  protected LODBias = 1

  constructor(src: HLodClass | HLodDefClass | HModelDefClass)
  constructor(name: string, lods: readonly RenderObjClass[])
  constructor(src: HLodClass | HLodDefClass | HModelDefClass | string, lods: readonly RenderObjClass[] = []) {
    super(typeof src === 'string' ? '' : src instanceof HLodClass ? src : src instanceof HLodDefClass ? src.HierarchyTreeName : src.BasePoseName)
    if (src instanceof HLodClass) {
      this.set(src)
      return
    }
    if (typeof src === 'string') this.take(src, lods)
    else if (src instanceof HLodDefClass) this.build(src)
    else {
      // This is a "simple" HLod, only one LOD
      this.Set_Name(src.Name)
      this.Allocate(1)
      for (const { RenderObjName, PivotID } of src.SubObjects) {
        const robj = WW3DAssetManager.Get_Instance()!.Create_Render_Obj(RenderObjName)
        if (robj) this.Add_Lod_Model(0, robj, PivotID)
      }
      this.Recalculate_Static_LOD_Factors()
    }
    this.Complete()
  }
  /** HLodClass::HLodClass(const char * name,RenderObjClass ** lods,int count) */
  private take(name: string, lods: readonly RenderObjClass[]): void {
    this.Set_Name(name)
    this.Allocate(lods.length)
    // Create our HTree from the highest LOD if it is an HModel. Otherwise, create a single node tree
    const tree = lods.at(-1)!.Get_HTree()
    if (tree !== null) this.HTree = tree.clone()

    // Ok, now suck the sub-objects out of each LOD model and place them into this HLOD.
    for (const [lod_index, lod_obj] of lods.entries()) {
      if (lod_obj.Class_ID() === RenderObjClass_CLASSID_HMODEL || lod_obj.Class_ID() === RenderObjClass_CLASSID_HLOD || lod_obj.Get_Num_Sub_Objects() > 1) {
        while (lod_obj.Get_Num_Sub_Objects() > 0) {
          const sub_obj = lod_obj.Get_Sub_Object(0)!
          const boneindex = lod_obj.Get_Sub_Object_Bone_Index(sub_obj)
          lod_obj.Remove_Sub_Object(sub_obj)
          this.Add_Lod_Model(lod_index, sub_obj, boneindex)
        }
      } else {
        // just insert the render object as the sole member of the current LOD array, if this level of detail is a simple object such as a mesh or NullRenderObj
        this.Add_Lod_Model(lod_index, lod_obj, 0)
      }
    }
    this.Recalculate_Static_LOD_Factors()
  }
  /** HLodClass::HLodClass(const HLodDefClass & def) */
  private build(def: HLodDefClass): void {
    const manager = WW3DAssetManager.Get_Instance()!
    this.Set_Name(def.Get_Name())
    this.Allocate(def.Lod.length)
    // Add Models to the ModelArrays
    for (const [ilod, { MaxScreenSize, ModelName, BoneIndex }] of def.Lod.entries()) {
      this.Lod[ilod]!.MaxScreenSize = MaxScreenSize
      for (const [imodel, name] of ModelName.entries()) {
        const robj = manager.Create_Render_Obj(name)
        if (robj !== null) this.Add_Lod_Model(ilod, robj, BoneIndex[imodel]!)
      }
    }
    this.Recalculate_Static_LOD_Factors()
    // Add aggregates to this model
    for (const [iagg, name] of def.Aggregates.ModelName.entries()) {
      const robj = manager.Create_Render_Obj(name)
      if (robj !== null) this.Add_Sub_Object_To_Bone(robj, def.Aggregates.BoneIndex[iagg]!)
    }
    this.ProxyArray = def.ProxyArray
  }
  private Allocate(LodCount: number): void {
    this.Lod = Array.from({ length: LodCount }, () => new ModelArrayClass())
    this.Cost = new Float32Array(LodCount)
    this.Value = new Float32Array(LodCount + 1)
  }
  /** What the constructors do at their end, so that the object is ready for use. */
  private Complete(): void {
    this.Choose_Lowest_Lod()
    // Flag our sub-objects as having dirty transforms
    this.Set_Sub_Object_Transforms_Dirty(true)
    // Normal render object processing whenever sub-objects are added or removed:
    this.Update_Sub_Object_Bits()
    this.Update_Obj_Space_Bounding_Volumes()
  }
  /** Initializes the cost and value arrays according to a screen area of 1 pixel, and ensures that lod is no less than minimum allowed. */
  private Choose_Lowest_Lod(): void {
    const minlod = this.Calculate_Cost_Value_Arrays(1, this.Value, this.Cost)
    if (this.CurLod < minlod) this.Set_LOD_Level(minlod)
  }

  /** A copy has no proxies: the C++ does not take them. */
  override set(that: HLodClass): this {
    if (this !== that) {
      this.Free()
      super.set(that)
      this.BoundingBoxIndex = that.BoundingBoxIndex
      this.Allocate(that.Lod.length)
      const copy = (from: ModelArrayClass, to: ModelArrayClass): void => {
        for (const { Model, BoneIndex } of from.Nodes) {
          const newnode = { Model: Model.Clone(), BoneIndex }
          newnode.Model.Set_Container(this)
          if (this.Is_In_Scene()) newnode.Model.Notify_Added(this.Scene)
          to.Nodes.push(newnode)
        }
      }
      for (const [lod, from] of that.Lod.entries()) {
        this.Lod[lod]!.MaxScreenSize = from.MaxScreenSize
        copy(from, this.Lod[lod]!)
      }
      copy(that.AdditionalModels, this.AdditionalModels)
      this.LODBias = that.LODBias
    }
    this.Recalculate_Static_LOD_Factors()
    this.Complete()
    return this
  }
  override destroy(): void {
    this.Free()
    super.destroy()
  }
  private Free(): void {
    for (const lod of this.Lod) for (const { Model } of lod.Nodes) Model.Set_Container(null)
    this.Allocate(0)
    for (const { Model } of this.AdditionalModels.Nodes) Model.Set_Container(null)
    this.AdditionalModels.Nodes = []
    this.SnapPoints = null
    this.ProxyArray = null
  }

  Clone(): RenderObjClass { return new HLodClass(this) }
  override Class_ID(): number { return RenderObjClass_CLASSID_HLOD }

  override Get_Obj_Space_Bounding_Box(box: AABoxClass): void {
    // Do we have a bounding box mesh?
    const high_lod = this.Lod.at(-1)!.Nodes
    if (this.BoundingBoxIndex >= 0 && this.BoundingBoxIndex < high_lod.length) {
      const { Model: mesh, BoneIndex } = high_lod[this.BoundingBoxIndex]!
      if (mesh instanceof OBBoxRenderObjClass) {
        // Determine what the box's transform 'should' be this frame.
        // Note: We do this because some animation types don't update unless they are visible.
        this.Simple_Evaluate_Bone(BoneIndex, box_tm)
        // Convert the OBBox from its coordinate system to the coordinate system of the HLOD.
        this.Get_Transform().Get_Orthogonal_Inverse(world_to_hlod_tm)
        Matrix3D.Multiply(world_to_hlod_tm, box_tm, box_to_hlod_tm)
        box_to_hlod_tm.Transform_Center_Extent_AABox(mesh.Get_Local_Center(), mesh.Get_Local_Extent(), box.Center, box.Extent)
      }
    } else super.Get_Obj_Space_Bounding_Box(box)
  }
  override Get_Obj_Space_Bounding_Sphere(sphere: SphereClass): void {
    this.Get_Obj_Space_Bounding_Box(sphere_box)
    sphere.Center.set(sphere_box.Center)
    sphere.Radius = sphere_box.Extent.Length()
  }
  override Get_Bounding_Sphere(): SphereClass {
    if (this.BoundingBoxIndex >= 0) {
      this.Get_Obj_Space_Bounding_Sphere(obj_sphere)
      this.Get_Transform().mulVector3(obj_sphere.Center, this.CachedBoundingSphere.Center)
      this.CachedBoundingSphere.Radius = obj_sphere.Radius
    } else super.Get_Bounding_Sphere()
    return this.CachedBoundingSphere
  }
  override Get_Bounding_Box(): AABoxClass {
    if (this.BoundingBoxIndex >= 0) {
      this.Get_Obj_Space_Bounding_Box(obj_box)
      this.Get_Transform().Transform_Center_Extent_AABox(obj_box.Center, obj_box.Extent, this.CachedBoundingBox.Center, this.CachedBoundingBox.Extent)
    } else super.Get_Bounding_Box()
    return this.CachedBoundingBox
  }

  // Editing and information
  Set_Max_Screen_Size(lod_index: number, size: number): void {
    const lod = this.Lod[lod_index]
    if (!lod) return
    lod.MaxScreenSize = size
    this.Recalculate_Static_LOD_Factors()
    this.Choose_Lowest_Lod()
  }
  Get_Max_Screen_Size(lod_index: number): number { return this.Lod[lod_index]?.MaxScreenSize ?? NO_MAX_SCREEN_SIZE }
  Get_Lod_Count(): number { return this.Lod.length }
  override Set_LOD_Bias(bias: number): void {
    bias = Math.max(bias, 0)
    this.LODBias = bias
    for (const { Model } of this.AdditionalModels.Nodes) Model.Set_LOD_Bias(bias)
  }
  Get_Lod_Model_Count(lod_index: number): number { return this.Lod[lod_index]?.Nodes.length ?? 0 }
  Peek_Lod_Model(lod_index: number, model_index: number): RenderObjClass | null { return this.Lod[lod_index]?.Nodes[model_index]?.Model ?? null }
  Get_Lod_Model(lod_index: number, model_index: number): RenderObjClass | null { return this.Peek_Lod_Model(lod_index, model_index) }
  Get_Lod_Model_Bone(lod_index: number, model_index: number): number { return this.Lod[lod_index]?.Nodes[model_index]?.BoneIndex ?? 0 }
  Get_Additional_Model_Count(): number { return this.AdditionalModels.Nodes.length }
  Peek_Additional_Model(model_index: number): RenderObjClass | null { return this.AdditionalModels.Nodes[model_index]?.Model ?? null }
  Get_Additional_Model(model_index: number): RenderObjClass | null { return this.Peek_Additional_Model(model_index) }
  Get_Additional_Model_Bone(model_index: number): number { return this.AdditionalModels.Nodes[model_index]?.BoneIndex ?? 0 }

  /** Determine if the lowest-level LOD is the null render object or not... */
  Is_NULL_Lod_Included(): boolean { return this.Lod.length > 0 && this.Lod[0]!.Nodes[0]?.Model.Class_ID() === RenderObjClass_CLASSID_NULL }
  Include_NULL_Lod(include: boolean = true): void {
    if (!include && this.Is_NULL_Lod_Included()) {
      // Free the 'NULL' object's stored information
      for (const { Model } of this.Lod[0]!.Nodes) Model.Set_Container(null)
      this.Lod.shift()
      this.Value = this.Value.slice(1)
      this.Cost = this.Cost.slice(1)
      this.CurLod = this.CurLod >= this.Lod.length ? this.Lod.length - 1 : this.CurLod
    } else if (include && !this.Is_NULL_Lod_Included()) {
      const null_object = WW3DAssetManager.Get_Instance()!.Create_Render_Obj('NULL')
      if (null_object !== null) {
        // Add this NULL object to the start of the lod list. Both arrays are filled anew below.
        this.Lod.unshift(new ModelArrayClass())
        this.Cost = new Float32Array(this.Lod.length)
        this.Value = new Float32Array(this.Lod.length + 1)
        this.Add_Lod_Model(0, null_object, 0)
      }
    }
    this.Choose_Lowest_Lod()
  }

  Get_Proxy_Count(): number { return this.ProxyArray?.length ?? 0 }
  Get_Proxy(index: number, proxy: ProxyClass): boolean {
    if (this.ProxyArray !== null) {
      // Lookup the proxy's transform
      this.HTree!.Base_Update(this.Get_Transform())
      proxy.Set_Transform(this.HTree!.Get_Transform(this.ProxyArray[index]!.BoneIndex))
      this.Set_Hierarchy_Valid(false)
      proxy.Set_Name(this.ProxyArray[index]!.Name)
      return true
    }
    proxy.Set_Name('')
    proxy.Set_Transform(IDENTITY)
    return false
  }

  override Get_Num_Polys(): number {
    let polycount = 0
    for (const { Model } of this.Lod[this.CurLod]!.Nodes) if (Model.Is_Not_Hidden_At_All()) polycount += Model.Get_Num_Polys()
    for (const { Model } of this.AdditionalModels.Nodes) if (Model.Is_Not_Hidden_At_All()) polycount += Model.Get_Num_Polys()
    return polycount
  }

  override Render(rinfo: RenderInfoClass): void {
    if (!this.Is_Not_Hidden_At_All()) return
    super.Render(rinfo)
    // We have no use for the boxes - MW
    for (const { Model } of this.Lod[this.CurLod]!.Nodes) if (Model.Class_ID() !== RenderObjClass_CLASSID_OBBOX) Model.Render(rinfo)
    for (const { Model } of this.AdditionalModels.Nodes) {
      if (this.Is_Sub_Objects_Match_LOD_Enabled()) Model.Set_LOD_Level(this.Get_LOD_Level())
      Model.Render(rinfo)
    }
  }
  override Special_Render(rinfo: SpecialRenderInfoClass): void {
    if (!this.Is_Not_Hidden_At_All()) return
    super.Special_Render(rinfo)
    const lod_index = rinfo.RenderType === RENDER_SHADOW ? this.Lod.length - 1 : this.CurLod
    for (const { Model } of this.Lod[lod_index]!.Nodes) Model.Special_Render(rinfo)
    for (const { Model } of this.AdditionalModels.Nodes) Model.Special_Render(rinfo)
  }

  override Set_Transform(m: Matrix3D): void {
    super.Set_Transform(m)
    this.Set_Sub_Object_Transforms_Dirty(true)
  }
  override Set_Position(v: Vector3): void {
    super.Set_Position(v)
    this.Set_Sub_Object_Transforms_Dirty(true)
  }
  /** Only the models of the current level come into the scene. */
  override Notify_Added(scene: SceneClass | null): void {
    RenderObjClass.prototype.Notify_Added.call(this, scene)
    for (const { Model } of this.Lod[this.CurLod]!.Nodes) Model.Notify_Added(scene)
    for (const { Model } of this.AdditionalModels.Nodes) Model.Notify_Added(scene)
  }
  override Notify_Removed(scene: SceneClass | null): void {
    for (const { Model } of this.Lod[this.CurLod]!.Nodes) Model.Notify_Removed(scene)
    for (const { Model } of this.AdditionalModels.Nodes) Model.Notify_Removed(scene)
    RenderObjClass.prototype.Notify_Removed.call(this, scene)
  }

  override Get_Num_Sub_Objects(): number {
    let count = 0
    for (const lod of this.Lod) count += lod.Nodes.length
    return count + this.AdditionalModels.Nodes.length
  }
  override Get_Sub_Object(index: number): RenderObjClass {
    for (const lod of this.Lod) {
      if (index < lod.Nodes.length) return lod.Nodes[index]!.Model
      index -= lod.Nodes.length
    }
    return this.AdditionalModels.Nodes[index]!.Model
  }
  override Add_Sub_Object(subobj: RenderObjClass): number { return this.Add_Sub_Object_To_Bone(subobj, 0) }
  override Remove_Sub_Object(removeme: RenderObjClass | null): number {
    if (removeme === null) return 0
    // find the sub-object and remove the model from the array.
    let found = false
    let iscurrent = false
    for (let lod = 0; lod <= this.Lod.length && !found; lod++) {
      const { Nodes } = this.Lod[lod] ?? this.AdditionalModels
      const model = Nodes.findIndex(node => node.Model === removeme)
      if (model < 0) continue
      Nodes.splice(model, 1)
      found = true
      iscurrent = lod === this.CurLod || lod === this.Lod.length
    }
    if (!found) return 0

    removeme.Set_Container(null)
    // let him know in case he is removed from the scene as a result of this
    if (iscurrent && this.Is_In_Scene()) removeme.Notify_Removed(this.Scene)
    this.Update_Sub_Object_Bits()
    this.Update_Obj_Space_Bounding_Volumes()
    return 1
  }

  override Get_Num_Sub_Objects_On_Bone(boneindex: number): number {
    let count = 0
    for (const lod of this.Lod) for (const node of lod.Nodes) if (node.BoneIndex === boneindex) count++
    for (const node of this.AdditionalModels.Nodes) if (node.BoneIndex === boneindex) count++
    return count
  }
  override Get_Sub_Object_On_Bone(index: number, boneindex: number): RenderObjClass | null {
    let count = 0
    for (const lod of this.Lod) for (const node of lod.Nodes) if (node.BoneIndex === boneindex && count++ === index) return node.Model
    for (const node of this.AdditionalModels.Nodes) if (node.BoneIndex === boneindex && count++ === index) return node.Model
    return null
  }
  override Get_Sub_Object_Bone_Index(subobj: RenderObjClass): number {
    for (const lod of this.Lod) for (const node of lod.Nodes) if (node.Model === subobj) return node.BoneIndex
    for (const node of this.AdditionalModels.Nodes) if (node.Model === subobj) return node.BoneIndex
    return 0
  }
  /** Custom version of above function for cases where we know the lod/model index. -MW */
  override Get_Sub_Object_Bone_Index_int_int(LodIndex: number, ModelIndex: number): number { return this.Lod[LodIndex]!.Nodes[ModelIndex]!.BoneIndex }
  override Add_Sub_Object_To_Bone(subobj: RenderObjClass, boneindex: number): number {
    if (boneindex < 0 || boneindex >= this.HTree!.Num_Pivots()) return 0
    subobj.Set_LOD_Bias(this.LODBias)
    subobj.Set_Container(this)
    subobj.Set_Animation_Hidden(!this.HTree!.Get_Visibility(boneindex))
    this.AdditionalModels.Nodes.push({ Model: subobj, BoneIndex: boneindex })

    this.Update_Sub_Object_Bits()
    this.Update_Obj_Space_Bounding_Volumes()
    this.Set_Hierarchy_Valid(false)
    this.Set_Sub_Object_Transforms_Dirty(true)
    if (this.Is_In_Scene()) subobj.Notify_Added(this.Scene)
    return 1
  }

  override Set_Animation(): void {
    super.Set_Animation()
    this.Set_Sub_Object_Transforms_Dirty(true)
  }
  override Set_Animation_HAnimClass_float_int(motion: HAnimClass | null, frame: number, mode: number = RenderObjClass_AnimMode.ANIM_MODE_MANUAL): void {
    super.Set_Animation_HAnimClass_float_int(motion, frame, mode)
    this.Set_Sub_Object_Transforms_Dirty(true)
  }
  override Set_Animation_HAnimClass_float_HAnimClass_float_float(
    motion0: HAnimClass | null, frame0: number, motion1: HAnimClass | null, frame1: number, percentage: number,
  ): void {
    super.Set_Animation_HAnimClass_float_HAnimClass_float_float(motion0, frame0, motion1, frame1, percentage)
    this.Set_Sub_Object_Transforms_Dirty(true)
  }
  override Set_Animation_HAnimComboClass(anim_combo: HAnimComboClass | null): void {
    super.Set_Animation_HAnimComboClass(anim_combo)
    this.Set_Sub_Object_Transforms_Dirty(true)
  }

  // Collide against the top LOD.
  override Cast_Ray(raytest: RayCollisionTestClass): boolean {
    if (this.Are_Sub_Object_Transforms_Dirty()) this.Update_Sub_Object_Transforms()
    let res = false
    for (const { Model } of this.Lod.at(-1)!.Nodes) res = Model.Cast_Ray(raytest) || res
    for (const { Model } of this.AdditionalModels.Nodes) res = Model.Cast_Ray(raytest) || res
    return res
  }
  override Cast_AABox(boxtest: AABoxCollisionTestClass): boolean {
    if (this.Are_Sub_Object_Transforms_Dirty()) this.Update_Sub_Object_Transforms()
    let res = false
    for (const { Model } of this.Lod.at(-1)!.Nodes) res = Model.Cast_AABox(boxtest) || res
    for (const { Model } of this.AdditionalModels.Nodes) res = Model.Cast_AABox(boxtest) || res
    return res
  }
  override Cast_OBBox(boxtest: OBBoxCollisionTestClass): boolean {
    if (this.Are_Sub_Object_Transforms_Dirty()) this.Update_Sub_Object_Transforms()
    let res = false
    for (const { Model } of this.Lod.at(-1)!.Nodes) res = Model.Cast_OBBox(boxtest) || res
    for (const { Model } of this.AdditionalModels.Nodes) res = Model.Cast_OBBox(boxtest) || res
    return res
  }
  override Intersect_AABox(boxtest: AABoxIntersectionTestClass): boolean {
    if (this.Are_Sub_Object_Transforms_Dirty()) this.Update_Sub_Object_Transforms()
    let res = false
    for (const { Model } of this.Lod.at(-1)!.Nodes) res = Model.Intersect_AABox(boxtest) || res
    for (const { Model } of this.AdditionalModels.Nodes) res = Model.Intersect_AABox(boxtest) || res
    return res
  }
  override Intersect_OBBox(boxtest: OBBoxIntersectionTestClass): boolean {
    if (this.Are_Sub_Object_Transforms_Dirty()) this.Update_Sub_Object_Transforms()
    let res = false
    for (const { Model } of this.Lod.at(-1)!.Nodes) res = Model.Intersect_OBBox(boxtest) || res
    for (const { Model } of this.AdditionalModels.Nodes) res = Model.Intersect_OBBox(boxtest) || res
    return res
  }

  override Prepare_LOD(camera: CameraClass): void {
    if (!this.Is_Not_Hidden_At_All()) return
    // Find the maximum screen dimension of the object in pixels
    const norm_area = this.Get_Screen_Size(camera)
    // Prepare LOD processing if this object has more than one LOD:
    if (this.Lod.length > 1) {
      // Prepare cost and value arrays (and ensure current LOD doesn't violate clamping):
      const minlod = this.Calculate_Cost_Value_Arrays(norm_area, this.Value, this.Cost)
      if (this.CurLod < minlod) this.Set_LOD_Level(minlod)
      PredictiveLODOptimizerClass.Add_Object(this)
    } else {
      // Not added to optimizer, need to add cost
      PredictiveLODOptimizerClass.Add_Cost(this.Get_Cost())
    }
    // Recursively call for the additional objects:
    for (const { Model } of this.AdditionalModels.Nodes) if (Model.Is_Not_Hidden_At_All()) Model.Prepare_LOD(camera)
  }
  /** The Cost metric is simply the number of polygons, and the Benefit Metric is 1 - 0.5 / #polygons^2. */
  override Recalculate_Static_LOD_Factors(): void {
    for (const lod of this.Lod) {
      // Currently there are no pixel-related costs taken into account
      lod.PixelCostPerArea = 0
      // Sum polycount over all non-hidden models in array
      let polycount = 0
      for (const { Model } of lod.Nodes) if (Model.Is_Not_Hidden_At_All()) polycount += Model.Get_Num_Polys()
      // If polycount is zero set Cost to a small nonzero amount to avoid divisions by zero.
      lod.NonPixelCost = fround(polycount !== 0 ? polycount : 0.000001)
      // A polycount of zero yields a benefit factor of zero: otherwise apply formula.
      lod.BenefitFactor = polycount !== 0 ? fround(1 - fround(0.5 / fround(Math.imul(polycount, polycount)))) : 0
    }
  }
  override Increment_LOD(): void {
    if (this.CurLod < this.Lod.length - 1) this.Change_LOD(this.CurLod + 1)
  }
  override Decrement_LOD(): void {
    if (this.CurLod >= 1) this.Change_LOD(this.CurLod - 1)
  }
  override Get_Cost(): number { return this.Cost[this.CurLod]! }
  override Get_Value(): number { return this.Value[this.CurLod]! }
  override Get_Post_Increment_Value(): number { return this.Value[this.CurLod + 1]! }
  override Set_LOD_Level(lod: number): void {
    lod = Math.min(Math.max(0, lod), this.Lod.length - 1)
    if (lod !== this.CurLod) this.Change_LOD(lod)
  }
  private Change_LOD(lod: number): void {
    if (this.Is_In_Scene()) for (const { Model } of this.Lod[this.CurLod]!.Nodes) Model.Notify_Removed(this.Scene)
    this.CurLod = lod
    if (this.Is_In_Scene()) for (const { Model } of this.Lod[this.CurLod]!.Nodes) Model.Notify_Added(this.Scene)
  }
  override Get_LOD_Level(): number { return this.CurLod }
  override Get_LOD_Count(): number { return this.Lod.length }
  override Calculate_Cost_Value_Arrays(screen_area: number, values: Float32Array, costs: Float32Array): number {
    const LodCount = this.Lod.length
    // Calculate Cost heuristic for each LOD based on normalized screen area:
    for (const [lod, { NonPixelCost, PixelCostPerArea }] of this.Lod.entries()) costs[lod] = NonPixelCost + fround(PixelCostPerArea * screen_area)

    // Calculate Value heuristic. First, all LOD levels for which MaxScreenSize is smaller than screen_area have their Value set to AT_MIN_LOD, as well as the first LOD after that
    // (unless there are no other LODs):
    let lod = 0
    for (; lod < LodCount && this.Lod[lod]!.MaxScreenSize < screen_area; lod++) values[lod] = RenderObjClass.AT_MIN_LOD
    if (lod >= LodCount) lod = LodCount - 1
    else values[lod] = RenderObjClass.AT_MIN_LOD

    // Now lod is the lowest allowed - return this value.
    const minlod = lod
    // Calculate Value heuristic for any remaining LODs based on normalized screen area:
    for (lod++; lod < LodCount; lod++) values[lod] = fround(fround(this.Lod[lod]!.BenefitFactor * screen_area) * this.LODBias) / costs[lod]!
    values[LodCount] = RenderObjClass.AT_MAX_LOD // Post-inc value will flag max LOD.
    return minlod
  }
  override Get_Current_LOD(): RenderObjClass | null { return this.Get_Lod_Model(this.CurLod, 0) }

  override Scale(scale: number): void {
    if (scale === 1) return
    for (const lod of this.Lod) for (const { Model } of lod.Nodes) Model.Scale(scale)
    for (const { Model } of this.AdditionalModels.Nodes) Model.Scale(scale)
    this.HTree!.Scale(scale)
    this.Set_Hierarchy_Valid(false)
    // Now update the object space bounding volumes of this object's container:
    this.Get_Container()?.Update_Obj_Space_Bounding_Volumes()
  }

  override Get_Num_Snap_Points(): number { return this.SnapPoints?.length ?? 0 }
  override Get_Snap_Point(index: number, set: Vector3): void {
    if (this.SnapPoints) set.set(this.SnapPoints[index]!)
    else set.Set(0, 0, 0)
  }

  override Update_Sub_Object_Transforms(): void {
    // Update the animation transforms, recurse up to the top of the tree...
    super.Update_Sub_Object_Transforms()
    // Put the computed transforms into our sub objects.
    for (const lod of this.Lod) for (const node of lod.Nodes) this.Place(node)
    for (const node of this.AdditionalModels.Nodes) this.Place(node)
    this.Set_Sub_Object_Transforms_Dirty(false)
  }
  private Place({ Model, BoneIndex }: ModelNodeClass): void {
    Model.Set_Transform(this.HTree!.Get_Transform(BoneIndex))
    Model.Set_Animation_Hidden(!this.HTree!.Get_Visibility(BoneIndex))
    Model.Update_Sub_Object_Transforms()
  }

  override Update_Obj_Space_Bounding_Volumes(): void {
    // Do we still have a valid bounding box index?
    const high_lod = this.Lod.at(-1)!.Nodes
    if (high_lod[this.BoundingBoxIndex]?.Model.Class_ID() !== RenderObjClass_CLASSID_OBBOX) this.BoundingBoxIndex = -1
    // Attempt to find an OBBox mesh inside the hierarchy
    for (let index = high_lod.length - 1; index >= 0 && this.BoundingBoxIndex === -1; index--) {
      const model = high_lod[index]!.Model
      if (model.Class_ID() !== RenderObjClass_CLASSID_OBBOX) continue
      // Does the name match the designator we are looking for?
      const name = model.Get_Name()
      if (toLower(name.slice(name.indexOf('.') + 1)) === 'boundingbox') this.BoundingBoxIndex = index
    }

    // if we don't have any sub objects, just set default bounds
    if (this.Get_Num_Sub_Objects() <= 0) {
      this.Set_Default_Bounds()
      return
    }

    // loop through all sub-objects, combining their object-space bounding spheres and boxes.
    // Put our HTree in its base pose at the origin.
    const sphere = new SphereClass()
    const obj_aabox = new AABoxClass()
    const box = new MinMaxAABoxClass()
    this.HTree!.Base_Update(IDENTITY)
    let robj = this.Get_Sub_Object(0)
    let bonetm = this.HTree!.Get_Transform(this.Get_Sub_Object_Bone_Index(robj))
    robj.Get_Obj_Space_Bounding_Sphere(sphere)
    sphere.Transform(bonetm)
    robj.Get_Obj_Space_Bounding_Box(obj_aabox)
    box.Init_AABoxClass(obj_aabox)
    box.Transform(bonetm)
    const tmpsphere = new SphereClass()
    const tmpbox = new AABoxClass()
    for (let i = 1; i < this.Get_Num_Sub_Objects(); i++) {
      robj = this.Get_Sub_Object(i)
      bonetm = this.HTree!.Get_Transform(this.Get_Sub_Object_Bone_Index(robj))
      robj.Get_Obj_Space_Bounding_Sphere(tmpsphere)
      tmpsphere.Transform(bonetm)
      sphere.Add_Sphere(tmpsphere)
      robj.Get_Obj_Space_Bounding_Box(tmpbox)
      tmpbox.Transform(bonetm)
      box.Add_Box_AABoxClass(tmpbox)
    }
    this.ObjSphere.set(sphere)
    this.ObjBox.Init_MinMaxAABoxClass(box)

    this.Invalidate_Cached_Bounding_Volumes()
    this.Set_Hierarchy_Valid(false)
    // Now update the object space bounding volumes of this object's container:
    this.Get_Container()?.Update_Obj_Space_Bounding_Volumes()
  }

  Add_Lod_Model(lod: number, robj: RenderObjClass, boneindex: number): void {
    // (gth) survive the case where the skeleton for this object no longer has the bone that we're trying to use. This happens when a skeleton is re-exported but the models that depend
    // on it aren't re-exported...
    if (boneindex >= this.HTree!.Num_Pivots()) boneindex = 0
    robj.Set_Container(this)
    robj.Set_Transform(this.HTree!.Get_Transform(boneindex))
    if (this.Is_In_Scene() && lod === this.CurLod) robj.Notify_Added(this.Scene)
    this.Lod[lod]!.Nodes.push({ Model: robj, BoneIndex: boneindex })
  }

  override Create_Decal(generator: DecalGeneratorClass): void {
    for (const lod of this.Lod) for (const { Model } of lod.Nodes) Model.Create_Decal(generator)
    for (const { Model } of this.AdditionalModels.Nodes) Model.Create_Decal(generator)
  }
  override Delete_Decal(decal_id: number): void {
    for (const lod of this.Lod) for (const { Model } of lod.Nodes) Model.Delete_Decal(decal_id)
    for (const { Model } of this.AdditionalModels.Nodes) Model.Delete_Decal(decal_id)
  }

  /** Particle emitters hear of it too. */
  override Set_Hidden(onoff: boolean): void {
    for (const { Model } of this.AdditionalModels.Nodes) if (Model.Class_ID() === RenderObjClass_CLASSID_PARTICLEEMITTER) Model.Set_Hidden(onoff)
    super.Set_Hidden(onoff)
  }

  // Not translated yet.
  LodCount: number = 0
  glueEnforcer(): number { return untranslated('HLodClass::glueEnforcer') }
  set_HLodClass(arg0: HLodClass): HLodClass { return untranslated('HLodClass::operator=(const HLodClass &)') }
  override Scale_float_float_float(scalex: number, scaley: number, scalez: number): void { return untranslated('HLodClass::Scale(float, float, float)') }
  override Set_HTree(htree: HTreeClass | null): void { return untranslated('HLodClass::Set_HTree') }
}
