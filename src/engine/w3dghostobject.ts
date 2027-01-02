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

// Translated to TypeScript and changed: W3DGhostObject.h and W3DGhostObject.cpp. Left out: the memory of all players at once, for finding faults (DEBUG_FOG_MEMORY).
//
// Three repairs of the reference: a snapshot of a drawable with several models is taken anew for each of them and not for the first each time; what is remembered counts as fogged from
// that moment on, not two seconds later; an object without a drawable is no fault.

import {
  type Drawable, DrawableID, DrawableInfo, G, GhostObject, GhostObjectManager, HLodClass, looksOf, MAX_PLAYER_COUNT, Matrix3D, type Object, ObjectID, ObjectShroudStatus,
  type PartitionData, RenderObjClass_AnimMode, RenderObjClass_CLASSID_HLOD, RenderObjClass_CLASSID_MESH, RenderObjClass_Material_Override, type RenderObjClass, Snapshot,
  TextureMapperClass_MAPPER_ID_LINEAR_OFFSET, W3DDisplay, type W3DModelDraw, type Xfer, XferMode, XferType, ref, refTo,
} from './all.ts'

const SIZE_OF_Matrix3D = 48

/** Dummy material override which we assign to all ghost objects to disable their texture animation. */
let animationDisableOverride: RenderObjClass_Material_Override | null = null

/** No texture scrolls in the fog, and no muzzle flashes are seen there. */
function disableUVAnimations(robj: RenderObjClass | null): void {
  if (!robj || robj.Class_ID() !== RenderObjClass_CLASSID_HLOD) return
  for (let i = 0; i < robj.Get_Num_Sub_Objects(); i++) {
    const subObj = robj.Get_Sub_Object(i)
    if (!subObj || subObj.Class_ID() !== RenderObjClass_CLASSID_MESH) continue
    const mat = subObj.Get_Material_Info()
    if (mat) {
      for (let j = 0; j < mat.Vertex_Material_Count(); j++) {
        const mapper = mat.Peek_Vertex_Material(j).Peek_Mapper()
        if (mapper && mapper.Mapper_ID() === TextureMapperClass_MAPPER_ID_LINEAR_OFFSET) {
          animationDisableOverride ??= new RenderObjClass_Material_Override()
          subObj.Set_User_Data(animationDisableOverride) // tell W3D about custom material settings
        }
      }
    }
    if (subObj.Get_Name().includes('MUZZLEFX')) subObj.Set_Hidden(true)
  }
}

const frame = ref(0)
const numFrames = ref(0)
const mode = ref(0)
const mult = ref(0)

/** One model as it was when the player saw it last. */
class W3DRenderObjectSnapshot extends Snapshot {
  declare m_robj: RenderObjClass
  /** snapshot of next render object belonging to same drawable */
  m_next: W3DRenderObjectSnapshot | null = null

  constructor(robj: RenderObjClass, drawInfo: DrawableInfo, cloneParentRobj = true) {
    super()
    this.m_robj = robj
    if (cloneParentRobj) this.update(robj, drawInfo)
    else robj.Set_User_Data(drawInfo)
  }

  /** refresh the current snapshot with latest state */
  update(robj: RenderObjClass, drawInfo: DrawableInfo): void {
    const copy = robj.Clone()
    this.m_robj = copy
    copy.Set_ObjectColor(robj.Get_ObjectColor())
    copy.Set_Transform(robj.Get_Transform())
    if (robj.Class_ID() === RenderObjClass_CLASSID_HLOD) {
      const hanim = (robj as HLodClass).Peek_Animation_And_Info(frame, numFrames, mode, mult)
      copy.Set_Animation_HAnimClass_float_int(hanim, frame.value, RenderObjClass_AnimMode.ANIM_MODE_MANUAL)
      disableUVAnimations(copy)
    }
    copy.Set_User_Data(drawInfo)
  }
  addToScene(): void { W3DDisplay.m_3DScene!.Add_Render_Object(this.m_robj) }

  override crc(_xfer: Xfer): void {}
  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)
    const isLoading = xfer.getXferMode() === XferMode.XFER_LOAD

    // transform on the main render object
    const transform = new Matrix3D().set(this.m_robj.Get_Transform())
    xfer.xferUser(transform.Row, SIZE_OF_Matrix3D)
    if (isLoading) this.m_robj.Set_Transform(transform)

    // how many sub objects of data will follow
    const subObjectCount = ref(this.m_robj.Get_Num_Sub_Objects())
    xfer.xferInt(subObjectCount)

    const visible = ref(false)
    const subObjectName = ref('')
    for (let i = 0; i < subObjectCount.value; ++i) {
      // when saving we get sub objects by index and xfer their name, when loading we read the name and find that sub object
      let subObject: RenderObjClass | null
      if (isLoading) {
        xfer.xferAsciiString(subObjectName)
        subObject = this.m_robj.Get_Sub_Object_By_Name(subObjectName.value)
      } else {
        subObject = this.m_robj.Get_Sub_Object(i)
        subObjectName.value = subObject!.Get_Name()
        xfer.xferAsciiString(subObjectName)
      }

      // NOTE that the remainder of this xfer code works on a sub object only *if* it is present: later artwork can lack one that the saved game has.
      if (subObject) visible.value = subObject.Is_Not_Hidden_At_All()
      xfer.xferBool(visible)
      if (subObject && isLoading) subObject.Set_Hidden(!visible.value)

      if (subObject) transform.set(subObject.Get_Transform())
      xfer.xferUser(transform.Row, SIZE_OF_Matrix3D)
      if (subObject && isLoading) subObject.Set_Transform(transform)

      // need to tell W3D that this sub object transforms are ok
      if (subObject && subObject.Class_ID() === RenderObjClass_CLASSID_HLOD) (subObject as HLodClass).Friend_Set_Hierarchy_Valid(true)
    }

    // tell W3D that the transforms for our sub objects are all OK cause we've done them ourselves
    this.m_robj.Set_Sub_Object_Transforms_Dirty(false)
  }
  override loadPostProcess(): void {}
}

/** Calls what for each model of the drawable that there is. */
function forEachRenderObject(draw: Drawable, what: (robj: RenderObjClass) => void): void {
  for (const dm of draw.getDrawModules()) {
    const di = dm.getObjectDrawInterface()
    // robj may be null for modules which have no render objects such as for build-ups that are currently disabled.
    const robj = di ? (di as unknown as W3DModelDraw).getRenderObject() : null
    if (robj) what(robj)
  }
}

export class W3DGhostObject extends GhostObject {
  protected readonly m_parentSnapshots: (W3DRenderObjectSnapshot | null)[] = Array.from({ length: MAX_PLAYER_COUNT }, () => null)
  protected readonly m_drawableInfo = new DrawableInfo()
  /** Of the list of the manager, which walks them itself. */
  m_nextSystem: W3DGhostObject | null = null
  m_prevSystem: W3DGhostObject | null = null

  /** For the manager: takes over a new object. */
  attach(object: Object | null, pd: PartitionData | null): void {
    this.m_parentObject = object
    this.m_drawableInfo.m_drawable = null // these dummy render objects don't have drawables.
    this.m_partitionData = pd
  }
  hasSnapShot(playerIndex: number): boolean { return this.m_parentSnapshots[playerIndex] !== null }

  override snapShot(playerIndex: number): void {
    // we only snapshot things for the initial local player because local player can't change in non-debug game.
    if (playerIndex !== G.TheGhostObjectManager!.getLocalPlayerIndex()) return
    const parentObject = this.m_parentObject!
    const draw = parentObject.getDrawable()!
    if (draw.isDrawableEffectivelyHidden()) return // don't bother to snapshot things which nobody can see.

    draw.setFullyObscuredByShroud(true)
    draw.setShroudClearFrame(0)
    this.m_drawableInfo.m_looks = looksOf(parentObject)

    let snap = this.m_parentSnapshots[playerIndex]!
    let prevSnap: W3DRenderObjectSnapshot | null = null
    forEachRenderObject(draw, robj => {
      if (snap === null) {
        snap = new W3DRenderObjectSnapshot(robj, this.m_drawableInfo)
        if (prevSnap) prevSnap.m_next = snap
        else this.m_parentSnapshots[playerIndex] = snap
      } else {
        // The old copy must not stay behind in the scene.
        if (snap.m_robj.Is_In_Scene()) snap.m_robj.Remove()
        snap.update(robj, this.m_drawableInfo)
      }
      robj.Remove() // remove normal object from scene
      snap.addToScene()
      prevSnap = snap
      snap = snap.m_next!
    })

    // save off other info we may need in case the parent object is destroyed.
    if (this.m_parentSnapshots[playerIndex] !== null) {
      const geometry = parentObject.getGeometryInfo()
      this.m_parentGeometryType = geometry.getGeomType()
      this.m_parentGeometryIsSmall = geometry.getIsSmall()
      this.m_parentGeometryMajorRadius = geometry.getMajorRadius()
      this.m_parentGeometryminorRadius = geometry.getMinorRadius()
      this.m_parentPosition.set(parentObject.getPosition()!)
      this.m_parentAngle = parentObject.getOrientation()
    }
  }
  override updateParentObject(object: Object | null, mod: PartitionData | null): void {
    this.m_parentObject = object
    this.m_partitionData = mod
  }
  /** Takes the snapshot out of the scene, and puts the original object back if it still exists. */
  override freeSnapShot(playerIndex: number): void {
    if (playerIndex !== G.TheGhostObjectManager!.getLocalPlayerIndex() || this.m_parentSnapshots[playerIndex] === null) return
    this.removeFromScene(playerIndex)
    if (this.m_parentObject) this.restoreParentObject()
    this.m_parentSnapshots[playerIndex] = null
  }
  freeAllSnapShots(): void { this.freeSnapShot(G.TheGhostObjectManager!.getLocalPlayerIndex()) }

  removeParentObject(): void {
    const draw = this.m_parentObject ? this.m_parentObject.getDrawable() : null
    if (!draw) return
    // After we remove the unfogged object, we also disable anything that should be hidden inside fog - shadow, particles, etc.
    draw.setFullyObscuredByShroud(true)
    draw.setShroudClearFrame(0)
    forEachRenderObject(draw, robj => robj.Remove())
  }
  /** restore the original non-ghosted object to scene. */
  restoreParentObject(): void {
    const draw = this.m_parentObject!.getDrawable()
    if (!draw) return
    // Notify drawable that it's okay to render its render objects again.
    draw.setFullyObscuredByShroud(false)
    // A render object that's not in the scene must have been removed by us. One that is there was probably added because the model changed while the object was ghosted.
    forEachRenderObject(draw, robj => { if (robj.Peek_Scene() === null) W3DDisplay.m_3DScene!.Add_Render_Object(robj) })
  }
  addToScene(playerIndex: number): void {
    for (let snap = this.m_parentSnapshots[playerIndex]!; snap; snap = snap.m_next!) snap.addToScene()
  }
  removeFromScene(playerIndex: number): void {
    for (let snap = this.m_parentSnapshots[playerIndex]!; snap; snap = snap.m_next!) snap.m_robj.Remove()
  }
  /** used to get the partition manager to update ghost objects without parent objects. */
  getShroudStatus(playerIndex: number): void { this.m_partitionData!.getShroudedStatus(playerIndex) }

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)
    super.xfer(xfer)
    const isSaving = xfer.getXferMode() === XferMode.XFER_SAVE
    const isLoading = xfer.getXferMode() === XferMode.XFER_LOAD

    // xfer the drawable info object id, flags and drawable
    const info = this.m_drawableInfo
    xfer.xferObjectID(refTo(info, 'm_shroudStatusObjectID'))
    xfer.xferInt(refTo(info, 'm_flags'))
    const drawableID = ref<DrawableID>(info.m_drawable ? info.m_drawable.getID() : DrawableID.INVALID_DRAWABLE_ID)
    xfer.xferDrawableID(drawableID)
    if (isLoading) {
      info.m_drawable = G.TheGameClient!.findDrawableByID(drawableID.value)
      if (this.m_parentObject) info.m_looks = looksOf(this.m_parentObject)
    }

    // xfer snapshot array
    const snapshotCount = ref(0)
    const scale = ref(0)
    const color = ref(0)
    const name = ref('')
    for (let i = 0; i < xfer.m_players; ++i) {
      snapshotCount.value = 0
      for (let snap = this.m_parentSnapshots[i]!; snap; snap = snap.m_next!) snapshotCount.value++
      xfer.xferUnsignedByte(snapshotCount)

      // sanity, this catches when we read from the file a count of zero, but our data structure already has something allocated in this snapshot index
      if (snapshotCount.value === 0 && this.m_parentSnapshots[i] !== null) throw new Error('INI_INVALID_DATA: W3DGhostObject::xfer')

      if (isSaving) {
        for (let snap = this.m_parentSnapshots[i]!; snap; snap = snap.m_next!) {
          name.value = snap.m_robj.Get_Name()
          xfer.xferAsciiString(name)
          scale.value = snap.m_robj.Get_ObjectScale()
          xfer.xferReal(scale)
          color.value = snap.m_robj.Get_ObjectColor()
          xfer.xferUnsignedInt(color)
          xfer.xferSnapshot(snap)
        }
      } else {
        let prev: W3DRenderObjectSnapshot | null = null
        for (let j = 0; j < snapshotCount.value; ++j) {
          xfer.xferAsciiString(name)
          xfer.xferReal(scale)
          xfer.xferUnsignedInt(color)
          const renderObject = W3DDisplay.m_assetManager!.Create_Render_Obj_char_float_int_char_char(name.value, scale.value, color.value)!
          disableUVAnimations(renderObject)
          const snap: W3DRenderObjectSnapshot = new W3DRenderObjectSnapshot(renderObject, info, false)
          if (prev) prev.m_next = snap
          else this.m_parentSnapshots[i] = snap
          prev = snap
          xfer.xferSnapshot(snap)
          snap.addToScene()
        }
      }
    }

    // since there is a snapshot for this object, there cannot be a regular object/drawable in the world, we need to remove it
    if (this.m_parentObject && isLoading && this.m_parentSnapshots[G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()] !== null) this.removeParentObject()

    // count of partition shroudedness info to follow
    const shroudednessCount = ref(this.m_parentSnapshots.filter(snap => snap !== null).length)
    xfer.xferUnsignedByte(shroudednessCount)

    // shroudedness info: what it was before
    const playerIndex = ref(0)
    const status = ref<ObjectShroudStatus>(ObjectShroudStatus.OBJECTSHROUD_INVALID)
    if (isSaving) {
      for (playerIndex.value = 0; playerIndex.value < MAX_PLAYER_COUNT; ++playerIndex.value) {
        if (this.m_parentSnapshots[playerIndex.value] === null) continue
        xfer.xferUnsignedByte(playerIndex)
        status.value = this.m_partitionData!.friend_getShroudednessPrevious(playerIndex.value)
        xfer.xferUser_Ref(status, XferType.Enum)
      }
    } else {
      for (let i = 0; i < shroudednessCount.value; ++i) {
        xfer.xferUnsignedByte(playerIndex)
        xfer.xferUser_Ref(status, XferType.Enum)
        this.m_partitionData!.friend_setShroudednessPrevious(playerIndex.value, status.value)
      }
    }
  }
}

/** What the local player remembers of the buildings that lie in the fog of war. */
export class W3DGhostObjectManager extends GhostObjectManager {
  protected m_freeModules: W3DGhostObject | null = null
  protected m_usedModules: W3DGhostObject | null = null

  override destroy(): void {
    W3DGhostObjectManager.prototype.reset.call(this)
    this.m_freeModules = null
    super.destroy()
  }

  override reset(): void {
    // Remove any orphaned modules that were not deleted with their parent object because player had fogged memory of them.
    for (let mod = this.m_usedModules, nextmod; mod; mod = nextmod) {
      nextmod = mod.m_nextSystem
      if (!mod.m_parentObject) {
        G.ThePartitionManager!.unRegisterGhostObject(mod)
        this.removeGhostObject(mod)
      }
    }
    // Delete any remaining modules (should be none)
    while (this.m_usedModules) this.removeGhostObject(this.m_usedModules)
    // The original keeps them for the next game. Those of a large map are 50 MB and more, and here a new one costs no more than a used one.
    this.m_freeModules = null
  }

  override removeGhostObject(object: GhostObject | null): void {
    if (!object) return
    const mod = object as W3DGhostObject
    mod.freeAllSnapShots()

    // remove module from used list
    if (mod.m_nextSystem) mod.m_nextSystem.m_prevSystem = mod.m_prevSystem
    if (mod.m_prevSystem) mod.m_prevSystem.m_nextSystem = mod.m_nextSystem
    else this.m_usedModules = mod.m_nextSystem

    // add module to free list
    mod.m_prevSystem = null
    mod.m_nextSystem = this.m_freeModules
    if (this.m_freeModules) this.m_freeModules.m_prevSystem = mod
    this.m_freeModules = mod
  }
  override addGhostObject(object: Object | null, pd: PartitionData | null): GhostObject | null {
    // we disabled adding new ghost objects - used during map border resizing and loading
    if (this.m_lockGhostObjects || this.m_saveLockGhostObjects) return null

    let mod = this.m_freeModules
    if (mod) {
      this.m_freeModules = mod.m_nextSystem
      if (this.m_freeModules) this.m_freeModules.m_prevSystem = null
    } else mod = new W3DGhostObject()

    mod.m_prevSystem = null
    mod.m_nextSystem = this.m_usedModules
    if (this.m_usedModules) this.m_usedModules.m_prevSystem = mod
    this.m_usedModules = mod

    mod.attach(object, pd)
    return mod
  }

  override setLocalPlayerIndex(index: number): void {
    // Whenever we switch local players, we need to remove all ghost objects belonging to another player from the map.  We then insert the current local player's ghost objects into the map.
    const { m_localPlayer } = this
    for (let mod = this.m_usedModules; mod; mod = mod.m_nextSystem) {
      mod.removeFromScene(m_localPlayer)
      if (mod.hasSnapShot(index)) {
        // previous player didn't have a snapshot so real object must have been in the scene.  Replace it with our snapshot.
        if (!mod.hasSnapShot(m_localPlayer) && mod.m_parentObject) mod.removeParentObject()
        mod.addToScene(index)
      } else if (mod.hasSnapShot(m_localPlayer) && mod.m_parentObject) mod.restoreParentObject()
    }
    this.m_localPlayer = index
  }

  /** Objects that are gone in truth leave the memory of the player when their place is seen again. */
  override updateOrphanedObjects(_playerIndexList: readonly number[] | null, _numNonLocalPlayers: number): void {
    for (let mod = this.m_usedModules, nextmod; mod; mod = nextmod) {
      nextmod = mod.m_nextSystem
      if (mod.m_parentObject) continue
      mod.getShroudStatus(this.m_localPlayer)
      if (!mod.hasSnapShot(this.m_localPlayer)) {
        G.ThePartitionManager!.unRegisterGhostObject(mod)
        mod.m_partitionData = null
        this.removeGhostObject(mod)
      }
    }
  }

  override releasePartitionData(): void {
    for (let mod = this.m_usedModules; mod; mod = mod.m_nextSystem) {
      // if module has no parent object, then its holding a ghost object which needs to have it's own partition data.
      // The parent object will handle unregistering so just tell to break the ghost object link.
      if (!mod.m_parentObject) G.ThePartitionManager!.unRegisterGhostObject(mod)
      else mod.friend_getPartitionData()!.friend_setGhostObject(null)
      mod.m_partitionData = null
    }
  }
  override restorePartitionData(): void {
    for (let mod = this.m_usedModules; mod; mod = mod.m_nextSystem) {
      if (mod.m_parentObject) {
        const pd = mod.m_parentObject.friend_getPartitionData()!
        pd.friend_setGhostObject(mod)
        mod.m_partitionData = pd
      } else G.ThePartitionManager!.registerGhostObject(mod)

      // set partition data to reflect that we've seen a fogged version of this object if one exists.
      for (let i = 0; i < MAX_PLAYER_COUNT; i++) {
        if (mod.hasSnapShot(i)) mod.m_partitionData!.friend_setShroudednessPrevious(i, ObjectShroudStatus.OBJECTSHROUD_FOGGED)
      }
    }
  }

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)
    super.xfer(xfer)

    // count the number of used modules we have
    const count = ref(0)
    for (let mod = this.m_usedModules; mod; mod = mod.m_nextSystem) count.value++
    xfer.xferUnsignedShort(count)

    const objectID = ref<ObjectID>(ObjectID.INVALID_ID)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      for (let mod = this.m_usedModules; mod; mod = mod.m_nextSystem) {
        objectID.value = mod.m_parentObject ? mod.m_parentObject.getID() : ObjectID.INVALID_ID
        xfer.xferObjectID(objectID)
        xfer.xferSnapshot(mod)
      }
      return
    }

    // now it's time to unlock the ghost objects for loading
    G.TheGhostObjectManager!.saveLockGhostObjects(false)
    for (let i = 0; i < count.value; ++i) {
      xfer.xferObjectID(objectID)
      const object = G.TheGameLogic!.findObjectByID(objectID.value)
      const pd = object ? object.friend_getPartitionData() : null
      const ghostObject = this.addGhostObject(object, pd)!
      // link the ghost object and logical object together, or register the ghost object with the partition system
      if (pd) pd.friend_setGhostObject(ghostObject)
      else G.ThePartitionManager!.registerGhostObject(ghostObject)
      xfer.xferSnapshot(ghostObject)
    }
  }
}
