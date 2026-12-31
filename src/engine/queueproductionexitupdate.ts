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

// Translated to TypeScript and changed: QueueProductionExitUpdate.cpp and QueueProductionExitUpdate.h.

import {
  type Bool, CommandSourceType, Coord3D, ExitDoorType, ExitInterface, type FieldParse, G, INI, Matrix3D, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object,
  PATHFIND_CELL_SIZE_F, type Real, StaticNameKey, type Thing, type ThingTemplate, type UnsignedInt, UpdateModule, UpdateModuleData, UpdateSleepTime, Vector3, type Xfer, mixin, ref, refTo,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('QueueProductionExitUpdate')

/** Of getExitPosition and getNaturalRallyPoint. */
const scratchPoint = new Vector3()
const scratchOffset = new Vector3()

const dataFieldParse: readonly FieldParse<QueueProductionExitUpdateModuleData>[] = [
  ['UnitCreatePoint', INI.parseCoord3D, null, 'm_unitCreatePoint'],
  ['NaturalRallyPoint', INI.parseCoord3D, null, 'm_naturalRallyPoint'],
  ['ExitDelay', INI.parseDurationUnsignedInt, null, 'm_exitDelayData'],
  ['AllowAirborneCreation', INI.parseBool, null, 'm_allowAirborneCreationData'],
  ['InitialBurst', INI.parseUnsignedInt, null, 'm_initialBurst'],
  [null, null, null, 0],
]

export class QueueProductionExitUpdateModuleData extends UpdateModuleData {
  readonly m_unitCreatePoint = new Coord3D()
  readonly m_naturalRallyPoint = new Coord3D()
  m_exitDelayData: UnsignedInt = 0
  m_allowAirborneCreationData: Bool = false
  m_initialBurst: UnsignedInt = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Hand off produced Units to me so I can Exit them into the world with my specific style. This instance refuses to spit a second out until the first is clear. */
export interface QueueProductionExitUpdate extends ExitInterface {}
export class QueueProductionExitUpdate extends UpdateModule implements ExitInterface {
  /** When this hits zero, I can exit again */
  m_currentDelay: UnsignedInt = 0
  /** Where units should move to after they have reached the "natural" rally point */
  readonly m_rallyPoint = new Coord3D()
  /** Only move to the rally point if this is true */
  m_rallyPointExists: Bool = false
  /** I can think of myself as ready when the previous guy is this far away. */
  m_creationClearDistance: Real = 0
  /** how many times must I still override the delay timer */
  m_currentBurstCount: UnsignedInt = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    const md = this.getQueueProductionExitUpdateModuleData()
    if (md) this.m_currentBurstCount = md.m_initialBurst
  }

  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new QueueProductionExitUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getQueueProductionExitUpdateModuleData(): QueueProductionExitUpdateModuleData { return this.getModuleData() as QueueProductionExitUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new QueueProductionExitUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, QueueProductionExitUpdateModuleData.buildFieldParse)
    return data
  }

  override getUpdateExitInterface(): ExitInterface | null { return this }

  isExitBusy(): Bool { return false }

  setRallyPoint(pos: Coord3D | null): void {
    this.m_rallyPoint.set(pos!)
    this.m_rallyPointExists = true
  }

  getRallyPoint(): Coord3D | null {
    if (this.m_rallyPointExists) return this.m_rallyPoint

    return null
  }

  exitObjectViaDoor(newObj: Object | null, _exitDoor: ExitDoorType): void {
    const creationObject = this.getObject()
    if (creationObject) {
      const md = this.getQueueProductionExitUpdateModuleData()

      const exitAngle = creationObject.getOrientation()
      const transform = creationObject.getTransformMatrix()!
      const loc = new Vector3()
      const createPoint = new Coord3D()

      // calculate the position to create the object at, we take the coord specified
      // in INI which is in model space, rotate it to match the building angle
      // and translate for building location via a transform call
      loc.Set(md.m_unitCreatePoint.x, md.m_unitCreatePoint.y, md.m_unitCreatePoint.z)
      Matrix3D.Transform_Vector(transform, loc, loc)

      let creationInAir = false
      if (G.TheTerrainLogic) {
        if (loc.Z !== G.TheTerrainLogic.getGroundHeight(loc.X, loc.Y)) creationInAir = true
      }
      // make sure the point is on the terrain
      if (creationInAir && !md.m_allowAirborneCreationData) loc.Z = G.TheTerrainLogic ? G.TheTerrainLogic.getGroundHeight(loc.X, loc.Y) : 0

      // we need it in Coord3D form
      createPoint.x = loc.X
      createPoint.y = loc.Y
      createPoint.z = loc.Z

      newObj!.setPosition(createPoint)
      newObj!.setOrientation(exitAngle)

      // Objects that are created in the air from producers that are in the air get
      // a kick that will make their starting speed equal mine.
      const newObjectPhysics = newObj!.getPhysics()
      const myPhysics = creationObject.getPhysics()

      if (myPhysics !== null && creationInAir && newObjectPhysics !== null) {
        const startingForce = myPhysics.getVelocity()!.clone()
        startingForce.x = fround(startingForce.x * newObjectPhysics.getMass())
        startingForce.y = fround(startingForce.y * newObjectPhysics.getMass())
        startingForce.z = fround(startingForce.z * newObjectPhysics.getMass())
        newObjectPhysics.applyMotiveForce(startingForce)

        const STARTING_PITCH_COEFF = fround(0.04)
        const pitchRate = fround(newObjectPhysics.getCenterOfMassOffset() * STARTING_PITCH_COEFF)
        newObjectPhysics.setPitchRate(pitchRate)
      }

      // tell the AI about it
      G.TheAI!.pathfinder()!.addObjectToPathfindMap(newObj)
      const tmp = new Coord3D()
      this.getNaturalRallyPoint(tmp)
      // Grid it.
      G.TheAI!.pathfinder()!.snapPosition(newObj, tmp)
      const exitPath: Coord3D[] = []
      exitPath.push(tmp.clone())

      const ai = newObj!.getAIUpdateInterface()
      if (this.m_rallyPointExists) {
        tmp.set(this.m_rallyPoint)
        if (ai && ai.isDoingGroundMovement()) {
          if (G.TheAI!.pathfinder()!.adjustDestination(newObj, ai.getLocomotorSet(), tmp)) exitPath.push(tmp.clone())
        }
      } else {
        // Double the destination to keep redguards from stacking.
        exitPath.push(tmp.clone())
      }
      if (ai) ai.aiFollowExitProductionPath(exitPath, creationObject, CommandSourceType.CMD_FROM_AI)
      this.m_currentDelay = md.m_exitDelayData

      if (this.m_currentBurstCount) this.m_currentBurstCount-- // fewer and fewer units to burst
    }
  }

  getExitPosition(exitPosition: Coord3D): Bool {
    const obj = this.getObject()
    if (!obj) return false

    const transform = obj.getTransformMatrix()!

    const md = this.getQueueProductionExitUpdateModuleData()

    const loc = scratchPoint
    loc.Set(md.m_unitCreatePoint.x, md.m_unitCreatePoint.y, md.m_unitCreatePoint.z)
    Matrix3D.Transform_Vector(transform, loc, loc)

    exitPosition.x = loc.X
    exitPosition.y = loc.Y
    exitPosition.z = loc.Z

    return true
  }

  reserveDoorForExit(_objType: ThingTemplate | null, _specificObject: Object | null): ExitDoorType { return this.isFreeToExit() ? ExitDoorType.DOOR_1 : ExitDoorType.DOOR_NONE_AVAILABLE }

  unreserveDoorForExit(_exitDoor: ExitDoorType): void {}

  isFreeToExit(): Bool {
    const stillBursting = this.m_currentBurstCount > 0
    const stillDelaying = this.m_currentDelay !== 0

    if (stillBursting) return true

    return !stillDelaying
  }

  override update(): UpdateSleepTime {
    // This update needs to decide when we are again free to exit something
    if (this.isFreeToExit()) {
      this.m_currentDelay = 0
      return UpdateSleepTime.UPDATE_SLEEP_NONE
    }

    this.m_currentDelay--
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  exitObjectByBudding(newObj: Object | null, budHost: Object | null): void {
    if (budHost) {
      // object has provided a host for us
      const newPos = budHost.getPosition()
      const newAngle = budHost.getOrientation()
      const newLayer = budHost.getLayer()

      newObj!.setPosition(newPos)
      newObj!.setOrientation(newAngle)
      newObj!.setLayer(newLayer)
    } else {
      // we need to just copy the host object
      newObj!.setPosition(this.getObject()!.getPosition())
      newObj!.setOrientation(this.getObject()!.getOrientation())
    }

    // This causes the formation to break like billard balls
    const ai = newObj!.getAI()
    if (ai) ai.aiMoveToPosition(newObj!.getPosition(), CommandSourceType.CMD_FROM_AI) // IOW, I cant stay here, if somebody else is here

    const data = this.getQueueProductionExitUpdateModuleData()
    this.m_currentDelay = data.m_exitDelayData

    if (this.m_currentBurstCount) this.m_currentBurstCount-- // fewer and fewer units to burst
  }

  getNaturalRallyPoint(rallyPoint: Coord3D, offset: Bool = true): Bool {
    const data = this.getQueueProductionExitUpdateModuleData()
    const p = scratchPoint

    // get the natural rally point from the INI definition, this coord is in model space relative to the model (0,0,0)
    p.X = data.m_naturalRallyPoint.x
    p.Y = data.m_naturalRallyPoint.y
    p.Z = data.m_naturalRallyPoint.z

    if (offset) {
      const offset = scratchOffset.set(p)
      offset.Normalize()
      offset.timesEquals(2 * PATHFIND_CELL_SIZE_F)
      p.plusEquals(offset)
    }

    // transform the point into world space
    const transform = this.getObject()!.getTransformMatrix()!
    Matrix3D.Transform_Vector(transform, p, p)
    rallyPoint.x = p.X
    rallyPoint.y = p.Y
    rallyPoint.z = p.Z
    return true
  }

  override crc(xfer: Xfer | null): void { super.crc(xfer) }

  /** Version 1: Initial version */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // current delay
    xfer!.xferUnsignedInt(refTo(this, 'm_currentDelay'))

    // rally point
    xfer!.xferCoord3D(this.m_rallyPoint)

    // rally point exists
    xfer!.xferBool(refTo(this, 'm_rallyPointExists'))

    // creation clear distance
    xfer!.xferReal(refTo(this, 'm_creationClearDistance'))

    // current burst count
    xfer!.xferUnsignedInt(refTo(this, 'm_currentBurstCount'))
  }

  override loadPostProcess(): void { super.loadPostProcess() }
}
mixin(QueueProductionExitUpdate, ExitInterface)
