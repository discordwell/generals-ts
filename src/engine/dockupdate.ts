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

// Translated to TypeScript and changed: DockUpdate.cpp and DockUpdate.h.

import {
  Coord3D, DEFAULT_APPROACH_VECTOR_SIZE, DYNAMIC_APPROACH_VECTOR_FLAG, type DockUpdateInterface, type FieldParse, FindPositionOptions, G, INI, KindOfType, MAKE_MODELCONDITION_MASK, ModelConditionFlagType,
  type ModuleData, type MultiIniFieldParse, type Object, ObjectID, type Ref, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, Vector3, type Xfer, ref, refTo,
} from './all.ts'

const fround = Math.fround

const { INVALID_ID } = ObjectID
const { UPDATE_SLEEP_NONE } = UpdateSleepTime
const { MODELCONDITION_DOCKING, MODELCONDITION_DOCKING_ACTIVE, MODELCONDITION_DOCKING_BEGINNING, MODELCONDITION_DOCKING_ENDING, MODELCONDITION_MOVING } = ModelConditionFlagType

// Nobody changes these.
const ZERO = new Coord3D()
const MASK_ENDING = MAKE_MODELCONDITION_MASK(MODELCONDITION_DOCKING_ENDING)
const MASK_BEGINNING = MAKE_MODELCONDITION_MASK(MODELCONDITION_DOCKING_BEGINNING)
const MASK_BEGINNING_DOCKING = MAKE_MODELCONDITION_MASK(MODELCONDITION_DOCKING_BEGINNING, MODELCONDITION_DOCKING)
const MASK_ACTIVE_DOCKING = MAKE_MODELCONDITION_MASK(MODELCONDITION_DOCKING_ACTIVE, MODELCONDITION_DOCKING)
const MASK_ALL_DOCKING = MAKE_MODELCONDITION_MASK(MODELCONDITION_DOCKING_ENDING, MODELCONDITION_DOCKING_BEGINNING, MODELCONDITION_DOCKING_ACTIVE, MODELCONDITION_DOCKING)
const MASK_MOVING = MAKE_MODELCONDITION_MASK(MODELCONDITION_MOVING)

/** std::vector::resize */
function resize<T>(vector: T[], size: number, make: () => T): void {
  while (vector.length < size) vector.push(make())
  vector.length = size
}

export class DockUpdateModuleData extends UpdateModuleData {
  /** A positive number is an absolute, DYNAMIC_APPROACH_VECTOR_FLAG means dynamic vector */
  m_numberApproachPositionsData = 0
  m_isAllowPassthrough = true

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<DockUpdateModuleData>[] = [
  ['NumberApproachPositions', INI.parseInt, null, 'm_numberApproachPositionsData'],
  ['AllowsPassthrough', INI.parseBool, null, 'm_isAllowPassthrough'],
  [null, null, null, 0],
]

/** Behavior common to all DockUpdates is here. Everything but action(). */
export abstract class DockUpdate extends UpdateModule implements DockUpdateInterface {
  // These are const data read from the drawable when first asked for them
  m_enterPosition = new Coord3D()
  m_dockPosition = new Coord3D()
  m_exitPosition = new Coord3D()
  m_numberApproachPositions = 0
  m_numberApproachPositionBones = -1

  // These are real variables local to my specific needs here in DockUpdate
  /** false until we have loaded all the docking positions */
  m_positionsLoaded = false

  m_approachPositions: Coord3D[] = []
  /** Who is in or at least reserved each spot */
  m_approachPositionOwners: ObjectID[] = []
  /** Which positions have actually been reached */
  m_approachPositionReached: boolean[] = []

  m_activeDocker: ObjectID = INVALID_ID
  /** true while our active docker is between Enter and Exit */
  m_dockerInside = false
  /** Has game logic set me as crippled? */
  m_dockCrippled = false

  /** Is the dock open for dockers */
  m_dockOpen = true

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)

    const md = moduleData as DockUpdateModuleData

    this.m_numberApproachPositions = md.m_numberApproachPositionsData
    // Not dynamic, so make this the size. Otherwise, make a default size, and plan on growing it later
    const size = this.m_numberApproachPositions !== DYNAMIC_APPROACH_VECTOR_FLAG ? this.m_numberApproachPositions : DEFAULT_APPROACH_VECTOR_SIZE
    for (let vectorIndex = 0; vectorIndex < size; ++vectorIndex) {
      this.m_approachPositions.push(new Coord3D())
      this.m_approachPositionOwners.push(INVALID_ID)
      this.m_approachPositionReached.push(false)
    }
  }

  override destroy(): void {
    super.destroy()
  }

  getDockUpdateModuleData(): DockUpdateModuleData {
    return this.getModuleData() as DockUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new DockUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, DockUpdateModuleData.buildFieldParse)
    return data
  }

  abstract action(docker: Object | null, drone?: Object | null): boolean

  /** Returns true if it is okay for the docker to approach and prepare to dock. False could mean the queue is full, for example. */
  isClearToApproach(docker: Object | null): boolean {
    // If we allow infinite approaches, we don't even need to look up.  Just say yes.
    // The reserve code will handle appending a free spot to the end.
    if (this.m_numberApproachPositions === DYNAMIC_APPROACH_VECTOR_FLAG) return true

    const dockerID = docker!.getID()

    for (let positionIndex = 0; positionIndex < this.m_approachPositionOwners.length; ++positionIndex) {
      if (this.m_approachPositionOwners[positionIndex] === INVALID_ID) return true
      if (this.m_approachPositionOwners[positionIndex] === dockerID) return true
    }

    return false
  }

  /** Give me a Queue point to drive to, and record that that point is taken. Returning false means there are none free. */
  reserveApproachPosition(docker: Object | null, position: Coord3D | null, index: Ref<number> | null): boolean {
    // load dock positions if not loaded yet
    if (this.m_positionsLoaded === false) this.loadDockPositions()

    // sanity
    if (position === null) return false

    const dockerID = docker!.getID()

    let positionIndex = 0
    for (; positionIndex < this.m_approachPositionOwners.length; ++positionIndex) {
      if (this.m_approachPositionOwners[positionIndex] === dockerID) {
        position.set(this.computeApproachPosition(positionIndex, docker))
        index!.value = positionIndex
        return true
      }
      if (this.m_approachPositionOwners[positionIndex] === INVALID_ID) {
        this.m_approachPositionOwners[positionIndex] = dockerID
        position.set(this.computeApproachPosition(positionIndex, docker))
        index!.value = positionIndex
        return true
      }
    }

    // If I make it out of the loop, I am full, so dynamic approach buildings should make a new entry instead of saying no
    if (this.m_numberApproachPositions === DYNAMIC_APPROACH_VECTOR_FLAG) {
      this.m_approachPositions.push(new Coord3D())
      this.m_approachPositionOwners.push(INVALID_ID)
      this.m_approachPositionReached.push(false)

      this.loadDockPositions() // refresh this new one

      positionIndex = this.m_approachPositionOwners.length - 1 // The new last spot
      this.m_approachPositionOwners[positionIndex] = dockerID
      position.set(this.computeApproachPosition(positionIndex, docker))
      index!.value = positionIndex
      return true
    }

    return false
  }

  /** Give me the next Queue point to drive to, and record that that point is taken. */
  advanceApproachPosition(docker: Object | null, position: Coord3D | null, index: Ref<number> | null): boolean {
    // load dock positions if not loaded yet
    if (this.m_positionsLoaded === false) this.loadDockPositions()

    // sanity
    if (position === null) return false
    if (index!.value <= 0) return false
    if (this.m_approachPositionOwners[index!.value - 1] !== INVALID_ID) return false

    const hisIndex = index!.value
    const previousIndex = hisIndex - 1

    this.m_approachPositionOwners[previousIndex] = docker!.getID()
    this.m_approachPositionReached[previousIndex] = false

    this.m_approachPositionOwners[hisIndex] = INVALID_ID
    this.m_approachPositionReached[hisIndex] = false

    position.set(this.computeApproachPosition(previousIndex, docker))
    index!.value = previousIndex
    return true
  }

  /** Return true when it is OK for docker to begin entering the dock. The Dock will lift the restriction on one particular docker on its own, so you must continually ask. */
  isClearToEnter(docker: Object | null): boolean {
    const dockerID = docker!.getID()
    return dockerID === this.m_activeDocker
  }

  /** Return true when it is OK for docker to request a new Approach position. */
  isClearToAdvance(docker: Object | null, dockerIndex: number): boolean {
    if (dockerIndex < 0) return false

    const dockerID = docker!.getID()
    const correctRequest = dockerID === this.m_approachPositionOwners[dockerIndex]
    const approachReached = this.m_approachPositionReached[dockerIndex]!
    const nextSpotFree = dockerIndex > 0 && this.m_approachPositionOwners[dockerIndex - 1] === INVALID_ID

    return correctRequest && approachReached && nextSpotFree
  }

  /** Give me the point that is the start of your docking path */
  getEnterPosition(docker: Object | null, position: Coord3D | null): void {
    // load dock positions if not loaded yet
    if (this.m_positionsLoaded === false) this.loadDockPositions()

    // sanity
    if (position === null) return

    // If I don't have a bone, you are fine where you are, unless you fly, in which case I should recenter you
    if (this.m_enterPosition.equals(ZERO)) {
      if (docker!.isUsingAirborneLocomotor()) {
        position.set(this.getObject()!.getPosition()!)
        return
      }
      position.set(docker!.getPosition()!)
      return
    }

    // take local space position and convert to world space
    this.getObject()!.convertBonePosToWorldPos(this.m_enterPosition, null, position, null)
  }

  /** Give me the middle point of the dock process where the action() happens */
  getDockPosition(docker: Object | null, position: Coord3D | null): void {
    // load dock positions if not loaded yet
    if (this.m_positionsLoaded === false) this.loadDockPositions()

    // sanity
    if (position === null) return

    // If I don't have a bone, you are fine where you are.
    if (this.m_enterPosition.equals(ZERO)) {
      position.set(docker!.getPosition()!)
      return
    }

    // take local space position and convert to world space
    this.getObject()!.convertBonePosToWorldPos(this.m_dockPosition, null, position, null)
  }

  /** Give me the point to drive to when I am done */
  getExitPosition(docker: Object | null, position: Coord3D | null): void {
    // load dock positions if not loaded yet
    if (this.m_positionsLoaded === false) this.loadDockPositions()

    // sanity
    if (position === null) return

    // If I don't have a bone, you are fine where you are.
    if (this.m_enterPosition.equals(ZERO)) {
      position.set(docker!.getPosition()!)
      return
    }

    // take local space position and convert to world space
    this.getObject()!.convertBonePosToWorldPos(this.m_exitPosition, null, position, null)
  }

  /** I have reached the Approach Point. */
  onApproachReached(docker: Object | null): void {
    const dockerID = docker!.getID()
    for (let positionIndex = 0; positionIndex < this.m_approachPositionOwners.length; ++positionIndex) {
      if (this.m_approachPositionOwners[positionIndex] === dockerID) {
        this.m_approachPositionReached[positionIndex] = true
        return
      }
    }
  }

  /** I have reached the Enter Point. */
  onEnterReached(docker: Object | null): void {
    const me = this.getObject()!
    me.clearAndSetModelConditionFlags(MASK_ENDING, MASK_BEGINNING_DOCKING)
    docker!.clearAndSetModelConditionFlags(MASK_ENDING, MASK_BEGINNING_DOCKING)
    this.m_dockerInside = true

    const dockerID = docker!.getID()
    for (let positionIndex = 0; positionIndex < this.m_approachPositionOwners.length; ++positionIndex) {
      if (this.m_approachPositionOwners[positionIndex] === dockerID) {
        this.m_approachPositionOwners[positionIndex] = INVALID_ID
        this.m_approachPositionReached[positionIndex] = false
        return
      }
    }
  }

  /** I have reached the Dock point */
  onDockReached(docker: Object | null): void {
    const me = this.getObject()!
    me.clearAndSetModelConditionState(MODELCONDITION_DOCKING_BEGINNING, MODELCONDITION_DOCKING_ACTIVE)
    docker!.clearAndSetModelConditionState(MODELCONDITION_DOCKING_BEGINNING, MODELCONDITION_DOCKING_ACTIVE)
  }

  /** I have reached the exit. You are no longer busy */
  onExitReached(docker: Object | null): void {
    const me = this.getObject()!
    me.clearAndSetModelConditionFlags(MASK_ACTIVE_DOCKING, MASK_ENDING)
    docker!.clearAndSetModelConditionFlags(MASK_ACTIVE_DOCKING, MASK_ENDING)
    this.m_dockerInside = false

    const dockerID = docker!.getID()
    if (dockerID === this.m_activeDocker) this.m_activeDocker = INVALID_ID
  }

  /** Clear me from any reserved points, and if I was the reason you were Busy, you aren't anymore. */
  cancelDock(docker: Object | null): void {
    const dockerID = docker!.getID()
    for (let positionIndex = 0; positionIndex < this.m_approachPositionOwners.length; ++positionIndex) {
      if (this.m_approachPositionOwners[positionIndex] === dockerID) {
        this.m_approachPositionOwners[positionIndex] = INVALID_ID
        this.m_approachPositionReached[positionIndex] = false
      }
    }
    if (this.m_activeDocker === dockerID) {
      const dockingObject = G.TheGameLogic!.findObjectByID(this.m_activeDocker)
      this.m_activeDocker = INVALID_ID
      this.m_dockerInside = false
      // clear any model conditions related to docking that may be set on us and them.
      // (Normal clear is part of each stage, but we won't get there.)
      this.getObject()!.clearModelConditionFlags(MASK_ALL_DOCKING)
      if (dockingObject) dockingObject.clearModelConditionFlags(MASK_ALL_DOCKING)
    }
  }

  isDockOpen(): boolean {
    return this.m_dockOpen
  }
  setDockOpen(open: boolean): void {
    this.m_dockOpen = open
  }

  /** Not all docks allow you to path through them in your AIDock machine */
  isAllowPassthroughType(): boolean {
    return this.getDockUpdateModuleData().m_isAllowPassthrough
  }

  /** A minority of docks want to give you a final command to their rally point */
  isRallyPointAfterDockType(): boolean {
    return false
  }

  /** Game Logic can set me as inoperative. I get to decide what that means. */
  setDockCrippled(setting: boolean): void {
    // At this level, Crippling means I will accept Approach requests, but I will never grant Enter clearence.
    this.m_dockCrippled = setting
  }

  /** In charge of lifting dock restriction for one registered as Approached if all is ready */
  override update(): UpdateSleepTime {
    if (this.m_activeDocker === INVALID_ID && !this.m_dockCrippled) {
      // if setDockCrippled has been called, I will never give enterance permission.
      for (let positionIndex = 0; positionIndex < this.m_approachPositionReached.length; ++positionIndex) {
        if (this.m_approachPositionReached[positionIndex]) {
          this.m_activeDocker = this.m_approachPositionOwners[positionIndex]!
          return UPDATE_SLEEP_NONE
        }
      }
    } else if (this.getObject()!.isKindOf(KindOfType.KINDOF_SUPPLY_SOURCE)) {
      const docker = G.TheGameLogic!.findObjectByID(this.m_activeDocker)
      if (docker && docker.isKindOf(KindOfType.KINDOF_DOZER) && docker.isKindOf(KindOfType.KINDOF_HARVESTER)) { // a worker
        const dockerDraw = docker.getDrawable()
        if (dockerDraw && dockerDraw.getModelConditionFlags().anyIntersectionWith(MASK_BEGINNING)) dockerDraw.clearModelConditionFlags(MASK_MOVING)
      }
    }

    return UPDATE_SLEEP_NONE
  }

  /** Do a smart lookup of this bone position */
  computeApproachPosition(positionIndex: number, forWhom: Object | null): Coord3D {
    // load dock positions if not loaded yet
    if (this.m_positionsLoaded === false) this.loadDockPositions()

    const bestPosition = new Coord3D() // This answer is the best, as it includes findPositionAround
    const workingPosition = new Coord3D() // But if findPositionAround fails, we need to say something.

    const fpOptions = new FindPositionOptions()
    // Start with the pristine bone, then convert it to the world, then find a clean spot around it.

    const us = this.getObject()!
    us.convertBonePosToWorldPos(this.m_approachPositions[positionIndex]!, null, workingPosition, null)

    if (this.m_numberApproachPositionBones === 0) {
      const ourPosition = us.getPosition()!
      const theirPosition = forWhom!.getPosition()!
      // A Boneless building wants to bias towards the caller for the arbitrary position
      const offset = new Vector3(fround(theirPosition.x - ourPosition.x), fround(theirPosition.y - ourPosition.y), fround(theirPosition.z - ourPosition.z))
      offset.Normalize()
      offset.timesEquals(fround(us.getGeometryInfo().getMajorRadius() / 2))

      workingPosition.x = fround(workingPosition.x + offset.X)
      workingPosition.y = fround(workingPosition.y + offset.Y)
      workingPosition.z = fround(workingPosition.z + offset.Z)
    }

    fpOptions.minRadius = 0
    fpOptions.maxRadius = 100
    fpOptions.sourceToPathToDest = forWhom // This makes it find a place forWhom can get to.
    if (forWhom!.isUsingAirborneLocomotor()) fpOptions.ignoreObject = this.getObject() // Flyers can ignore us, so they can approach right over us if they want.

    const spotFound = G.ThePartitionManager!.findPositionAround(workingPosition, fpOptions, bestPosition)

    if (spotFound) return bestPosition

    return workingPosition
  }

  /** load all the dock positions */
  loadDockPositions(): void {
    const obj = this.getObject()!
    const myDrawable = obj.getDrawable()

    if (myDrawable) {
      // Patch 1.03 - Kris - Jan 19, 2005
      // Some of the GLASupplyStash assets still have docking bones in them. When found, the docking positions must be
      // observed. This occurs when upgrading to fortified structures which still have the bones. This has the negative
      // side-effect of workers suddenly slowing down their gathering rate. The proper fix would be to remove the bones
      // from the assets, but the artists could not find the original max files, hence the code solution.
      if (!obj.isKindOf(KindOfType.KINDOF_IGNORE_DOCKING_BONES)) {
        myDrawable.getPristineBonePositions('DockStart', 0, [this.m_enterPosition], null, 1)
        myDrawable.getPristineBonePositions('DockAction', 0, [this.m_dockPosition], null, 1)
        myDrawable.getPristineBonePositions('DockEnd', 0, [this.m_exitPosition], null, 1)
        if (this.m_numberApproachPositions !== DYNAMIC_APPROACH_VECTOR_FLAG) {
          // Dynamic means no bones
          const approachBones = Array.from({ length: DEFAULT_APPROACH_VECTOR_SIZE }, () => new Coord3D())
          this.m_numberApproachPositionBones = myDrawable.getPristineBonePositions('DockWaiting', 1, approachBones, null, this.m_numberApproachPositions)
          if (this.m_numberApproachPositions === this.m_approachPositions.length) { // safeguard: will always be true
            for (let copyIndex = 0; copyIndex < this.m_numberApproachPositions; ++copyIndex) this.m_approachPositions[copyIndex]!.set(approachBones[copyIndex]!)
          }
        } else this.m_numberApproachPositionBones = 0

        this.m_positionsLoaded = true
      } else {
        this.m_numberApproachPositionBones = 0
        this.m_positionsLoaded = true
      }
    }
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /** The original does not save m_numberApproachPositionBones: after loading it is -1, and a building without bones no longer biases towards the caller. */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // call base class
    super.xfer(xfer)

    // enter position
    xfer!.xferCoord3D(this.m_enterPosition)

    // dock position
    xfer!.xferCoord3D(this.m_dockPosition)

    // exit position
    xfer!.xferCoord3D(this.m_exitPosition)

    // # approach positions
    xfer!.xferInt(refTo(this, 'm_numberApproachPositions'))

    // positions loaded
    xfer!.xferBool(refTo(this, 'm_positionsLoaded'))

    // approach positions
    const vectorSize = ref(this.m_approachPositions.length)
    xfer!.xferInt(vectorSize)
    resize(this.m_approachPositions, vectorSize.value, () => new Coord3D())
    for (let vectorIndex = 0; vectorIndex < vectorSize.value; ++vectorIndex) xfer!.xferCoord3D(this.m_approachPositions[vectorIndex]!)

    // approach position owners
    vectorSize.value = this.m_approachPositionOwners.length
    xfer!.xferInt(vectorSize)
    resize(this.m_approachPositionOwners, vectorSize.value, () => INVALID_ID)
    for (let vectorIndex = 0; vectorIndex < vectorSize.value; ++vectorIndex) xfer!.xferObjectID(refTo(this.m_approachPositionOwners, vectorIndex))

    // approach positions reached
    vectorSize.value = this.m_approachPositionReached.length
    xfer!.xferInt(vectorSize)
    resize(this.m_approachPositionReached, vectorSize.value, () => false)
    for (let vectorIndex = 0; vectorIndex < vectorSize.value; ++vectorIndex) {
      // The original does not write it back: after loading, nobody has reached his position.
      const unpack = ref(this.m_approachPositionReached[vectorIndex]!)
      xfer!.xferBool(unpack)
    }

    // active docker
    xfer!.xferObjectID(refTo(this, 'm_activeDocker'))

    // docker inside
    xfer!.xferBool(refTo(this, 'm_dockerInside'))

    // docker crippled
    xfer!.xferBool(refTo(this, 'm_dockCrippled'))

    // dock open
    xfer!.xferBool(refTo(this, 'm_dockOpen'))
  }

  override loadPostProcess(): void {
    // call base class
    super.loadPostProcess()
  }
}
