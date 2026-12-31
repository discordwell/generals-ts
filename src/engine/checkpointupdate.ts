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

// Translated to TypeScript and changed: CheckpointUpdate.cpp and CheckpointUpdate.h.

import {
  G, GameLogicRandomValue, GeometryInfo, GeometryType, INI, LOGICFRAMES_PER_SECOND, ModelConditionFlagType, StaticNameKey, UpdateModule, UpdateModuleData, UpdateSleepTime, blank, ref, refTo,
  type FieldParse, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, type Thing, type Xfer,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('CheckpointUpdate')

/** The geometry that checkForAlliesAndEnemies and update hand to the object, one after the other. */
const geom = blank(() => new GeometryInfo(GeometryType.GEOMETRY_SPHERE, false, 0, 0, 0))

export class CheckpointUpdateModuleData extends UpdateModuleData {
  m_enemyScanDelayTime: number = LOGICFRAMES_PER_SECOND

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<CheckpointUpdateModuleData>[] = [
  ['ScanDelayTime', INI.parseDurationUnsignedInt, null, 'm_enemyScanDelayTime'],
  [null, null, null, 0],
]

/** Opens the gate when an ally is near and no enemy is. */
export class CheckpointUpdate extends UpdateModule {
  m_enemyNear = false
  m_allyNear = false
  m_maxMinorRadius = 0
  m_enemyScanDelay = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.m_maxMinorRadius = this.getObject()!.getGeometryInfo().getMinorRadius()

    // bias a random amount so everyone doesn't spike at once
    this.m_enemyScanDelay = (this.m_enemyScanDelay + GameLogicRandomValue(0, this.getCheckpointUpdateModuleData().m_enemyScanDelayTime)) >>> 0
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new CheckpointUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getCheckpointUpdateModuleData(): CheckpointUpdateModuleData {
    return this.getModuleData() as CheckpointUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new CheckpointUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, CheckpointUpdateModuleData.buildFieldParse)
    return data
  }

  /** The original asks `if (m_enemyScanDelay == 0 || TRUE)`: it looks each frame and never counts the delay down. */
  checkForAlliesAndEnemies(): void {
    this.m_enemyScanDelay = this.getCheckpointUpdateModuleData().m_enemyScanDelayTime

    // Kind of weird, but we have to set the geometry extents to the max extent
    // before checking for nearest enemies and allies, or else the stretch reaction
    // to finding one will oscillate states open->closed->open...
    const obj = this.getObject()!
    geom.assign(obj.getGeometryInfo())
    const restoreSpecialRadius = geom.getMinorRadius()
    geom.setMinorRadius(this.m_maxMinorRadius)
    obj.setGeometryInfo(geom)

    const visionRange = obj.getVisionRange()

    const enemy = G.TheAI!.findClosestEnemy(obj, visionRange, 0)
    this.m_enemyNear = enemy !== null

    const ally = G.TheAI!.findClosestAlly(obj, visionRange, 0)
    this.m_allyNear = ally !== null

    // here we restore the radius so that other units can path past the open gate
    geom.setMinorRadius(restoreSpecialRadius)
    obj.setGeometryInfo(geom)
  }

  override update(): UpdateSleepTime {
    const wasAnAlly = this.m_allyNear
    const wasAnEnemy = this.m_enemyNear

    this.checkForAlliesAndEnemies()

    const change = wasAnAlly !== this.m_allyNear || wasAnEnemy !== this.m_enemyNear
    const open = !this.m_enemyNear && this.m_allyNear
    const obj = this.getObject()!
    const draw = obj.getDrawable()

    if (draw) {
      if (change) {
        if (open) {
          // change the state of the art to open the door!
          draw.clearAndSetModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_1_CLOSING, ModelConditionFlagType.MODELCONDITION_DOOR_1_OPENING)
        } else {
          // change the state of the art to close the door!
          draw.clearAndSetModelConditionState(ModelConditionFlagType.MODELCONDITION_DOOR_1_OPENING, ModelConditionFlagType.MODELCONDITION_DOOR_1_CLOSING)
        }
      }

      geom.assign(obj.getGeometryInfo())

      const radius = geom.getMinorRadius()

      if (open) {
        if (radius > 0) geom.setMinorRadius(fround(radius - fround(0.333)))
      } else {
        if (radius < this.m_maxMinorRadius) geom.setMinorRadius(fround(radius + fround(0.333)))
      }

      obj.setGeometryInfo(geom)
    }

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferBool(refTo(this, 'm_enemyNear'))
    xfer.xferBool(refTo(this, 'm_allyNear'))
    xfer.xferReal(refTo(this, 'm_maxMinorRadius'))
    xfer.xferUnsignedInt(refTo(this, 'm_enemyScanDelay'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
