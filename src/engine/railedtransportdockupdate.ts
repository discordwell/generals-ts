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

// Translated to TypeScript and changed: RailedTransportDockUpdate.cpp and RailedTransportDockUpdate.h.

import {
  CommandSourceType, Coord2D, Coord3D, DisabledType, DistanceCalculationType, DockUpdate, type DockUpdateInterface, DockUpdateModuleData, type FieldParse, G, INI, MAKE_OBJECT_STATUS_MASK, ModelConditionFlagType,
  type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object, ObjectID, ObjectStatusTypes, PLAYERMASK_ALL, type Ref, StaticNameKey, type Thing, UpdateSleepTime, type Xfer, ref, refTo, sqr,
} from './all.ts'

const fround = Math.fround

const UNLOAD_ALL = -1

const { INVALID_ID } = ObjectID
const { MODELCONDITION_MOVING } = ModelConditionFlagType
const { DISABLED_HELD } = DisabledType
const { CMD_FROM_AI } = CommandSourceType

const MASK_UNSELECTABLE = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_UNSELECTABLE)

const nk = new StaticNameKey('RailedTransportDockUpdate')

// For what the functions that run each frame keep on the stack.
const actionVector = new Coord3D()
const pullVector = new Coord3D()
const pushVector = new Coord3D()
const pushDestPos = new Coord3D()

export class RailedTransportDockUpdateModuleData extends DockUpdateModuleData {
  /** how long it takes to pull object inside once they're at the dock action point */
  m_pullInsideDurationInFrames = 0
  /** how long it takes to push object outside when we're unloading */
  m_pushOutsideDurationInFrames = 0
  /** The maximum distance the docking unit must be within in order to cheat and dock. */
  m_toleranceDistance = 50

  static override buildFieldParse(p: MultiIniFieldParse): void {
    DockUpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<RailedTransportDockUpdateModuleData>[] = [
  ['PullInsideDuration', INI.parseDurationUnsignedInt, null, 'm_pullInsideDurationInFrames'],
  ['PushOutsideDuration', INI.parseDurationUnsignedInt, null, 'm_pushOutsideDurationInFrames'],
  ['ToleranceDistance', INI.parseReal, null, 'm_toleranceDistance'],
  [null, null, null, 0],
]

export abstract class RailedTransportDockUpdateInterface {
  abstract isLoadingOrUnloading(): boolean
  abstract unloadAll(): void
  abstract unloadSingleObject(obj: Object | null): void
}

export class RailedTransportDockUpdate extends DockUpdate implements RailedTransportDockUpdateInterface {
  /** object docking with us */
  m_dockingObjectID: ObjectID = INVALID_ID
  /** when docking, pull object inside this much each frame */
  m_pullInsideDistancePerFrame = 0

  /** object that is currently unloading */
  m_unloadingObjectID: ObjectID = INVALID_ID
  /** when unloading, push object outside this much frame */
  m_pushOutsideDistancePerFrame = 0

  /** count used to govern unloading 1 or all objects */
  m_unloadCount = UNLOAD_ALL

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new RailedTransportDockUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getRailedTransportDockUpdateModuleData(): RailedTransportDockUpdateModuleData {
    return this.getModuleData() as RailedTransportDockUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new RailedTransportDockUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, RailedTransportDockUpdateModuleData.buildFieldParse)
    return data
  }

  override getRailedTransportDockUpdateInterface(): RailedTransportDockUpdateInterface | null {
    return this
  }
  override getDockUpdateInterface(): DockUpdateInterface | null {
    return this
  }

  override update(): UpdateSleepTime {
    // extend functionality
    super.update()

    // do any pull in docking we need to
    this.doPullInDocking()

    // do any push out docking
    this.doPushOutDocking()

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  /** The dock action callback, return false when done docking */
  override action(docker: Object | null, drone: Object | null = null): boolean {
    const us = this.getObject()!

    // sanity
    if (docker === null) return false

    // set this object as docking with us if not already done so
    if (this.m_dockingObjectID !== docker.getID()) {
      //
      // given the amount of time we want it to take to "pull" the object inside, figure out
      // how much distance it should traverse towards our center every frame
      //
      const dockerPos = docker.getPosition()!
      const dockPos = us.getPosition()!
      const v = actionVector
      v.x = fround(dockPos.x - dockerPos.x)
      v.y = fround(dockPos.y - dockerPos.y)
      v.z = fround(dockPos.z - dockerPos.z)

      // how far do we have to go
      const mag = v.length()
      const modData = this.getRailedTransportDockUpdateModuleData()

      // Are we close enough to even be able to get sucked in?
      if (mag <= modData.m_toleranceDistance) {
        this.m_dockingObjectID = docker.getID()

        // don't let the user interact with this object anymore
        G.TheGameLogic!.deselectObject(docker, PLAYERMASK_ALL, true)
        docker.setStatus(MASK_UNSELECTABLE)

        // hold the object so physics doesn't mess with it anymore
        docker.setDisabled(DISABLED_HELD)

        // now that we know how far we must go, now much distance should we travel every frame
        this.m_pullInsideDistancePerFrame = fround(mag / fround(modData.m_pullInsideDurationInFrames))

        // orient docker so its facing toward the transport
        const angleVector = new Coord2D()
        angleVector.x = fround(dockPos.x - dockerPos.x)
        angleVector.y = fround(dockPos.y - dockerPos.y)
        docker.setOrientation(angleVector.toAngle())
      }
    }

    return true
  }

  /** Is clear to enter the railed transport */
  override isClearToEnter(docker: Object | null): boolean {
    const us = this.getObject()!

    // first do base class restrictions
    const clear = super.isClearToEnter(docker)
    if (clear === false) return false

    // we have additional requirements, we are a transporting dock so we can't be full
    const contain = us.getContain()
    if (contain && contain.isValidContainerFor(docker, true) === false) return false

    return true
  }

  /** Is anything currently loading or unloading */
  isLoadingOrUnloading(): boolean {
    if (this.m_unloadingObjectID !== INVALID_ID || this.m_dockingObjectID !== INVALID_ID) return true

    return false
  }

  /** Start the unload process */
  unloadAll(): void {
    // sanity, if we're already unloading, ignore this command and just allow us to finish
    if (this.m_unloadingObjectID !== INVALID_ID) return

    // start our first object unloading and continue through them all
    this.m_unloadCount = UNLOAD_ALL
    this.unloadNext()
  }

  /** Unload a single individual only. The original takes the first one inside, whichever was asked for. */
  unloadSingleObject(obj: Object | null): void {
    // start the unload process of a single object
    this.m_unloadCount = 1
    this.unloadNext()
  }

  /** If we have an object recorded as currently docking with us, pull that object inside and when it is inside, contain it */
  doPullInDocking(): void {
    //
    // if we're pulling an object inside of us, do that pull now.  we need this so that the
    // railed transport can "pull" objects inside it because typically those objects can only drive
    // on land and have a hard time driving "inside" the railed transport ... so we fake it!
    //
    if (this.m_dockingObjectID !== INVALID_ID) {
      const us = this.getObject()!
      const docker = G.TheGameLogic!.findObjectByID(this.m_dockingObjectID)

      // check for docker gone
      if (docker === null) this.m_dockingObjectID = INVALID_ID

      // pull it
      if (docker) {
        const dockerPos = docker.getPosition()!
        const dockPos = us.getPosition()!

        // get the vector from the docker to the dock pos
        const v = pullVector
        v.x = fround(dockPos.x - dockerPos.x)
        v.y = fround(dockPos.y - dockerPos.y)
        v.z = fround(dockPos.z - dockerPos.z)
        v.normalize()

        // apply "movement" to the vector
        v.x = fround(v.x * this.m_pullInsideDistancePerFrame)
        v.y = fround(v.y * this.m_pullInsideDistancePerFrame)

        // apply current position of the docker to the vector
        v.x = fround(v.x + dockerPos.x)
        v.y = fround(v.y + dockerPos.y)
        v.z = dockerPos.z // keep Z height the same and just scoot along the ground

        // set the new position
        docker.setPosition(v)

        //
        // set the model condition for the object as "moving" even though it really
        // isn't in the traditional sense, but we don't want them to scoot slide into
        // the transport and look wierd
        //
        docker.setModelConditionState(MODELCONDITION_MOVING)

        // if we're at the destination then stop and put is inside the dock object
        const distSq = G.ThePartitionManager!.getDistanceSquared(docker, us, DistanceCalculationType.FROM_CENTER_2D)
        const closeEnoughDistance = 6
        if (distSq <= fround(closeEnoughDistance * closeEnoughDistance)) {
          // the object is now no longer "moving"
          docker.clearModelConditionState(MODELCONDITION_MOVING)

          // stop the dock action
          this.cancelDock(docker)

          // stop the docker from doing anything by going idle
          const dockerAI = docker.getAIUpdateInterface()
          if (dockerAI) dockerAI.aiIdle(CMD_FROM_AI)

          // put object inside us
          const contain = us.getContain()
          if (contain) contain.addToContain(docker)

          // no object is docking now
          this.m_dockingObjectID = INVALID_ID
        }
      }
    }
  }

  /** If we have an object recorded as being pushed out of us then do that here */
  doPushOutDocking(): void {
    if (this.m_unloadingObjectID) {
      const unloader = G.TheGameLogic!.findObjectByID(this.m_unloadingObjectID)

      // if unloader is not found (like they got destroyed) unload the next object inside
      if (unloader === null) {
        this.unloadNext()
        return
      }

      // pull it
      const unloaderPos = unloader.getPosition()!

      // get the destination point as the DOCKEND
      const destPos = pushDestPos
      this.getExitPosition(unloader, destPos)
      destPos.z = G.TheTerrainLogic!.getGroundHeight(destPos.x, destPos.y)

      // get the vector from the unloader to the destination point
      const v = pushVector
      v.x = fround(destPos.x - unloaderPos.x)
      v.y = fround(destPos.y - unloaderPos.y)
      v.z = fround(destPos.z - unloaderPos.z)
      v.normalize()

      // apply "movement" to that vector
      v.x = fround(v.x * this.m_pushOutsideDistancePerFrame)
      v.y = fround(v.y * this.m_pushOutsideDistancePerFrame)

      // apply current position of the unloader to the vector
      v.x = fround(v.x + unloaderPos.x)
      v.y = fround(v.y + unloaderPos.y)
      v.z = destPos.z // keep Z height the same and just scoot along the ground

      // set the new position
      unloader.setPosition(v)

      //
      // set the model condition for the object as "moving" even though it really
      // isn't in the traditional sense, but we don't want them to scoot slide into
      // the transport and look wierd
      //
      unloader.setModelConditionState(MODELCONDITION_MOVING)

      // if we're at the destination then stop and unload the next object if present
      const distSq = fround(fround(sqr(fround(destPos.x - v.x)) + sqr(fround(destPos.y - v.y))) + sqr(fround(destPos.z - v.z)))
      const closeEnoughDistance = 3
      if (distSq <= sqr(closeEnoughDistance)) {
        const us = this.getObject()!

        // the object is now no longer "moving"
        unloader.clearModelConditionState(MODELCONDITION_MOVING)

        // set the unloaded object as idle
        const unloaderAI = unloader.getAIUpdateInterface()
        if (unloaderAI) unloaderAI.aiIdle(CMD_FROM_AI)

        // clear the held status from this unloading object
        unloader.clearDisabled(DISABLED_HELD)

        // we can now be selected by the player again
        unloader.clearStatus(MASK_UNSELECTABLE)

        // tell the unloader to move to one of the dock positions and out of the way
        const draw = us.getDrawable()
        if (unloaderAI && draw) {
          const finalPos = new Coord3D() // the original does not set it, and does not ask whether there is such a bone

          draw.getPristineBonePositions('DOCKWAITING07', 0, [finalPos], null, 1)
          us.convertBonePosToWorldPos(finalPos, null, finalPos, null)
          unloaderAI.aiMoveToPosition(finalPos, CMD_FROM_AI)
        }

        // unload the next object
        this.unloadNext()
      }
    }
  }

  /** Start the next object contained by us as "unloading and coming out" */
  unloadNext(): void {
    const us = this.getObject()!

    // by default, setup our unloading process to be done with no objects being considered
    this.m_unloadingObjectID = INVALID_ID

    //
    // if our unload count is zero we can't unload any more until we receive a command to
    // unload another one or everything we've got
    //
    if (this.m_unloadCount === 0) return

    // better be an open container
    const contain = us.getContain()
    const openContain = contain ? contain.asOpenContain() : null

    // get the first contained object
    const firstContain = ref<Object | null>(null)
    openContain!.iterateContained(getFirstContain, firstContain, false)
    const unloader = firstContain.value
    if (unloader) {
      // remove us from the container
      openContain!.removeFromContain(unloader)

      // set position of the loader to our position
      unloader.setPosition(us.getPosition())

      // orient unloader to the same angle as us so we can drive out the front
      unloader.setOrientation(us.getOrientation())

      // mark us as HELD so physics or anything else can't mess with our position
      unloader.setDisabled(DISABLED_HELD)

      //
      // get the dock point that we're going to go to ... that is where we came in
      // at the DOCKEND point
      //
      const dockPosition = new Coord3D()
      this.getExitPosition(unloader, dockPosition)

      // get unloader position
      const unloaderPos = unloader.getPosition()!

      // how far is it from our current position to the dock position
      const v = new Coord3D()
      v.x = fround(dockPosition.x - unloaderPos.x)
      v.y = fround(dockPosition.y - unloaderPos.y)
      v.z = fround(dockPosition.z - unloaderPos.z)
      const mag = v.length()

      // now that we know how far we must go, now much distance should we travel every frame
      const modData = this.getRailedTransportDockUpdateModuleData()
      this.m_pushOutsideDistancePerFrame = fround(mag / fround(modData.m_pushOutsideDurationInFrames))

      // set this as our current unloader
      this.m_unloadingObjectID = unloader.getID()

      // we've now used an unload (if we're keeping count for single exits)
      if (this.m_unloadCount !== UNLOAD_ALL) --this.m_unloadCount
    }
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // docking object id
    xfer!.xferObjectID(refTo(this, 'm_dockingObjectID'))

    // pull inside distance per frame
    xfer!.xferReal(refTo(this, 'm_pullInsideDistancePerFrame'))

    // unloading object id
    xfer!.xferObjectID(refTo(this, 'm_unloadingObjectID'))

    // push outside distance per frame
    xfer!.xferReal(refTo(this, 'm_pushOutsideDistancePerFrame'))

    // unload count
    xfer!.xferInt(refTo(this, 'm_unloadCount'))
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}

/** Iterate callback for the finding the first contained object */
function getFirstContain(obj: Object, firstContain: Ref<Object | null>): void {
  // if object has been found get out of here
  if (firstContain.value !== null) return

  // assign this as the first object found
  firstContain.value = obj
}
