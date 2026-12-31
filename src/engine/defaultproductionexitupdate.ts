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

// Translated to TypeScript and changed: DefaultProductionExitUpdate.cpp and DefaultProductionExitUpdate.h.

import {
  type Bool, CommandSourceType, Coord3D, ExitDoorType, ExitInterface, type FieldParse, G, INI, Matrix3D, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Object,
  PATHFIND_CELL_SIZE_F, StaticNameKey, type Thing, type ThingTemplate, UpdateModule, UpdateModuleData, UpdateSleepTime, Vector3, type Xfer, mixin, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('DefaultProductionExitUpdate')

/** Of getExitPosition and getNaturalRallyPoint. */
const scratchPoint = new Vector3()
const scratchOffset = new Vector3()

const dataFieldParse: readonly FieldParse<DefaultProductionExitUpdateModuleData>[] = [
  ['UnitCreatePoint', INI.parseCoord3D, null, 'm_unitCreatePoint'],
  ['NaturalRallyPoint', INI.parseCoord3D, null, 'm_naturalRallyPoint'],
  ['UseSpawnRallyPoint', INI.parseBool, null, 'm_useSpawnRallyPoint'],
  [null, null, null, 0],
]

export class DefaultProductionExitUpdateModuleData extends UpdateModuleData {
  readonly m_unitCreatePoint = new Coord3D()
  readonly m_naturalRallyPoint = new Coord3D()
  m_useSpawnRallyPoint: Bool = false

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Hand off produced Units to me so I can Exit them into the world with my specific style. This instance simply spits the guy out at a point. */
export interface DefaultProductionExitUpdate extends ExitInterface {}
export class DefaultProductionExitUpdate extends UpdateModule implements ExitInterface {
  /** Where units should move to after they have reached the "natural" rally point */
  readonly m_rallyPoint = new Coord3D()
  /** Only move to the rally point if this is true */
  m_rallyPointExists: Bool = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new DefaultProductionExitUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getDefaultProductionExitUpdateModuleData(): DefaultProductionExitUpdateModuleData { return this.getModuleData() as DefaultProductionExitUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new DefaultProductionExitUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, DefaultProductionExitUpdateModuleData.buildFieldParse)
    return data
  }

  override getUpdateExitInterface(): ExitInterface | null { return this }

  isExitBusy(): Bool { return false }
  reserveDoorForExit(_objType: ThingTemplate | null, _specificObject: Object | null): ExitDoorType { return ExitDoorType.DOOR_1 }
  unreserveDoorForExit(_exitDoor: ExitDoorType): void {}
  exitObjectByBudding(_newObj: Object | null, _budHost: Object | null): void {}
  override update(): UpdateSleepTime { return UpdateSleepTime.UPDATE_SLEEP_FOREVER }

  setRallyPoint(pos: Coord3D | null): void {
    this.m_rallyPoint.set(pos!)
    this.m_rallyPointExists = true
  }

  getRallyPoint(): Coord3D | null {
    if (this.m_rallyPointExists) return this.m_rallyPoint

    return null
  }

  /** Check if the building has requested spawn units (like those that are airdropped) to use the rally points of the building. */
  useSpawnRallyPoint(): Bool { return this.getDefaultProductionExitUpdateModuleData().m_useSpawnRallyPoint }

  exitObjectViaDoor(newObj: Object | null, _exitDoor: ExitDoorType): void {
    const creationObject = this.getObject()
    if (creationObject) {
      const md = this.getDefaultProductionExitUpdateModuleData()

      const exitAngle = creationObject.getOrientation()
      const transform = creationObject.getTransformMatrix()!
      const loc = new Vector3()
      const createPoint = new Coord3D()

      // calculate the position to create the object at, we take the coord specified
      // in INI which is in model space, rotate it to match the building angle
      // and translate for building location via a transform call
      loc.Set(md.m_unitCreatePoint.x, md.m_unitCreatePoint.y, md.m_unitCreatePoint.z)
      Matrix3D.Transform_Vector(transform, loc, loc)

      // make sure the point is on the terrain
      loc.Z = G.TheTerrainLogic ? G.TheTerrainLogic.getLayerHeight(loc.X, loc.Y, creationObject.getLayer()) : 0

      // we need it in Coord3D form
      createPoint.x = loc.X
      createPoint.y = loc.Y
      createPoint.z = loc.Z

      newObj!.setPosition(createPoint)
      newObj!.setOrientation(exitAngle)
      newObj!.setLayer(creationObject.getLayer())

      // tell the AI about it
      G.TheAI!.pathfinder()!.addObjectToPathfindMap(newObj)
      const tmp = new Coord3D()
      this.getNaturalRallyPoint(tmp)
      const exitPath: Coord3D[] = []
      exitPath.push(tmp.clone())

      const ai = newObj!.getAIUpdateInterface()
      if (this.m_rallyPointExists) {
        tmp.set(this.m_rallyPoint)
        if (ai && ai.isDoingGroundMovement()) {
          if (G.TheAI!.pathfinder()!.adjustDestination(newObj, ai.getLocomotorSet(), tmp)) exitPath.push(tmp.clone())
        }
      }
      if (ai) ai.aiFollowExitProductionPath(exitPath, creationObject, CommandSourceType.CMD_FROM_AI)
    }
  }

  getExitPosition(exitPosition: Coord3D): Bool {
    const obj = this.getObject()
    if (!obj) return false

    const transform = obj.getTransformMatrix()!

    const md = this.getDefaultProductionExitUpdateModuleData()

    const loc = scratchPoint
    loc.Set(md.m_unitCreatePoint.x, md.m_unitCreatePoint.y, md.m_unitCreatePoint.z)
    Matrix3D.Transform_Vector(transform, loc, loc)

    exitPosition.x = loc.X
    exitPosition.y = loc.Y
    exitPosition.z = loc.Z

    return true
  }

  getNaturalRallyPoint(rallyPoint: Coord3D, offset: Bool = true): Bool {
    const data = this.getDefaultProductionExitUpdateModuleData()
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

    // rally point
    xfer!.xferCoord3D(this.m_rallyPoint)

    // rally point exists
    xfer!.xferBool(refTo(this, 'm_rallyPointExists'))
  }

  override loadPostProcess(): void { super.loadPostProcess() }
}
mixin(DefaultProductionExitUpdate, ExitInterface)
