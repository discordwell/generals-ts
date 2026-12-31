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

// Translated to TypeScript and changed: SpawnPointProductionExitUpdate.cpp and SpawnPointProductionExitUpdate.h.

import {
  type Bool, Coord3D, DisabledType, ExitDoorType, ExitInterface, type FieldParse, G, INI, type Int, MAX_SPAWN_POINTS, Matrix3D, type Module, type ModuleData, type MultiIniFieldParse,
  type NameKeyType, type Object, ObjectID, type Real, StaticNameKey, type Thing, type ThingTemplate, UpdateModule, UpdateModuleData, UpdateSleepTime, type Xfer, mixin, ref,
} from './all.ts'

const { INVALID_ID } = ObjectID
const { DOOR_1, DOOR_NONE_AVAILABLE } = ExitDoorType

const nk = new StaticNameKey('SpawnPointProductionExitUpdate')

const dataFieldParse: readonly FieldParse<SpawnPointProductionExitUpdateModuleData>[] = [
  ['SpawnPointBoneName', INI.parseAsciiString, null, 'm_spawnPointBoneNameData'],
  [null, null, null, 0],
]

export class SpawnPointProductionExitUpdateModuleData extends UpdateModuleData {
  m_spawnPointBoneNameData: string = ''

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Hand off produced Units to me so I can Exit them into the world with my specific style. This instance puts guys at named bones. */
export interface SpawnPointProductionExitUpdate extends ExitInterface {}
export class SpawnPointProductionExitUpdate extends UpdateModule implements ExitInterface {
  /** To prevent creation bugs, only init the World coords when first asked for one */
  m_bonesInitialized: Bool = false
  /** How many in the array are actually live and valid */
  m_spawnPointCount: Int = 0
  /** Where my little friends will be created */
  readonly m_worldCoordSpawnPoints: readonly Coord3D[] = Array.from({ length: MAX_SPAWN_POINTS }, () => new Coord3D())
  /** And what direction they should face */
  readonly m_worldAngleSpawnPoints: Real[] = Array.from({ length: MAX_SPAWN_POINTS }, () => 0)
  /** Who I think is in each spot.  I can validate their existence to see if I am free to exit something. */
  readonly m_spawnPointOccupier = new Int32Array(MAX_SPAWN_POINTS)

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SpawnPointProductionExitUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSpawnPointProductionExitUpdateModuleData(): SpawnPointProductionExitUpdateModuleData { return this.getModuleData() as SpawnPointProductionExitUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SpawnPointProductionExitUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, SpawnPointProductionExitUpdateModuleData.buildFieldParse)
    return data
  }

  override getUpdateExitInterface(): ExitInterface | null { return this }

  isExitBusy(): Bool { return false }
  setRallyPoint(_pos: Coord3D | null): void {}
  getRallyPoint(): Coord3D | null { return null }
  exitObjectByBudding(_newObj: Object | null, _budHost: Object | null): void {}
  override update(): UpdateSleepTime { return UpdateSleepTime.UPDATE_SLEEP_FOREVER }

  exitObjectViaDoor(newObj: Object | null, _exitDoor: ExitDoorType): void {
    if (!this.m_bonesInitialized) this.initializeBonePositions()

    const creationObject = this.getObject()
    if (creationObject) {
      let positionIndex = 0
      for (; positionIndex < this.m_spawnPointCount; positionIndex++) {
        if (this.m_spawnPointOccupier[positionIndex] === INVALID_ID) break
      }
      if (positionIndex === this.m_spawnPointCount) return

      // Get the location from our bone array
      const createPoint = this.m_worldCoordSpawnPoints[positionIndex]!.clone()

      // make sure the point is on the terrain
      createPoint.z = G.TheTerrainLogic ? G.TheTerrainLogic.getLayerHeight(createPoint.x, createPoint.y, creationObject.getLayer()) : 0

      // get the angle
      const createAngle = this.m_worldAngleSpawnPoints[positionIndex]!

      // record him as taking this spot
      this.m_spawnPointOccupier[positionIndex] = newObj!.getID()

      // put him there
      newObj!.setPosition(createPoint)
      newObj!.setOrientation(createAngle)
      newObj!.setLayer(creationObject.getLayer())

      // tell the AI about it
      G.TheAI!.pathfinder()!.addObjectToPathfindMap(newObj)

      // You are stuck here, little man.
      newObj!.setDisabled(DisabledType.DISABLED_HELD)
    }
  }

  reserveDoorForExit(_objType: ThingTemplate | null, _specificObject: Object | null): ExitDoorType {
    if (!this.m_bonesInitialized) this.initializeBonePositions()

    if (!this.m_bonesInitialized) return DOOR_NONE_AVAILABLE // Init failure

    this.revalidateOccupiers()

    for (let positionIndex = 0; positionIndex < this.m_spawnPointCount; positionIndex++) {
      if (this.m_spawnPointOccupier[positionIndex] === INVALID_ID) return DOOR_1
    }

    return DOOR_NONE_AVAILABLE
  }

  unreserveDoorForExit(_exitDoor: ExitDoorType): void {}

  /** Look up the bone positions and store them in world space coords */
  initializeBonePositions(): void {
    const me = this.getObject()!
    const myDrawable = me.getDrawable()

    // This fundamental failure will result in this never ever thinking it is free
    if (myDrawable === null) return

    const boneTransforms = Array.from({ length: MAX_SPAWN_POINTS }, () => new Matrix3D())
    for (const boneTransform of boneTransforms) boneTransform.Make_Identity()

    // Get all the bones of the right name
    const md = this.getSpawnPointProductionExitUpdateModuleData()
    this.m_spawnPointCount = myDrawable.getPristineBonePositions(md.m_spawnPointBoneNameData, 1, null, boneTransforms, MAX_SPAWN_POINTS)

    for (let matrixIndex = 0; matrixIndex < this.m_spawnPointCount; matrixIndex++) {
      const currentTransform = boneTransforms[matrixIndex]!
      // Convert their matrix one by one
      me.convertBonePosToWorldPos(null, currentTransform, null, currentTransform)

      // Then save the world coord and angle
      this.m_worldCoordSpawnPoints[matrixIndex]!.x = currentTransform.Get_X_Translation()
      this.m_worldCoordSpawnPoints[matrixIndex]!.y = currentTransform.Get_Y_Translation()
      this.m_worldCoordSpawnPoints[matrixIndex]!.z = 0 // set at creation time

      this.m_worldAngleSpawnPoints[matrixIndex] = currentTransform.Get_Z_Rotation()
    }

    this.m_bonesInitialized = true
  }

  /** Do a lookup on all our ID's and clear the dead ones. */
  revalidateOccupiers(): void {
    for (let positionIndex = 0; positionIndex < this.m_spawnPointCount; positionIndex++) {
      if (this.m_spawnPointOccupier[positionIndex] === INVALID_ID) continue

      if (G.TheGameLogic!.findObjectByID(this.m_spawnPointOccupier[positionIndex]!) === null) this.m_spawnPointOccupier[positionIndex] = INVALID_ID
    }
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

    // we can ignore all the data with the bone position arrays and spawn point counts
    // because this module will load them lazily

    // spawn point occupants
    xfer!.xferUser(this.m_spawnPointOccupier, 4 * MAX_SPAWN_POINTS)
  }

  override loadPostProcess(): void { super.loadPostProcess() }
}
mixin(SpawnPointProductionExitUpdate, ExitInterface)
