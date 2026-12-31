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

// Translated to TypeScript and changed: EnemyNearUpdate.cpp and EnemyNearUpdate.h.

import {
  AI_CAN_SEE, type FieldParse, G, GameLogicRandomValue, INI, LOGICFRAMES_PER_SECOND, ModelConditionFlagType, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, StaticNameKey, type Thing,
  UpdateModule, UpdateModuleData, UpdateSleepTime, type Xfer, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('EnemyNearUpdate')

const dataFieldParse: readonly FieldParse<EnemyNearUpdateModuleData>[] = [
  ['ScanDelayTime', INI.parseDurationUnsignedInt, null, 'm_enemyScanDelayTime'],
  [null, null, null, 0],
]

export class EnemyNearUpdateModuleData extends UpdateModuleData {
  m_enemyScanDelayTime = LOGICFRAMES_PER_SECOND

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Reacts when an enemy is within range. */
export class EnemyNearUpdate extends UpdateModule {
  m_enemyScanDelay = 0
  m_enemyNear = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    // bias a random amount so everyone doesn't spike at once
    this.m_enemyScanDelay = (this.m_enemyScanDelay + GameLogicRandomValue(0, this.getEnemyNearUpdateModuleData().m_enemyScanDelayTime)) >>> 0
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new EnemyNearUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getEnemyNearUpdateModuleData(): EnemyNearUpdateModuleData { return this.getModuleData() as EnemyNearUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new EnemyNearUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, EnemyNearUpdateModuleData.buildFieldParse)
    return data
  }

  checkForEnemies(): void {
    // periodic enemy checks
    if (this.m_enemyScanDelay === 0) {
      this.m_enemyScanDelay = this.getEnemyNearUpdateModuleData().m_enemyScanDelayTime

      const visionRange = this.getObject()!.getVisionRange()
      const enemy = G.TheAI!.findClosestEnemy(this.getObject(), visionRange, AI_CAN_SEE)
      this.m_enemyNear = enemy !== null
    } else {
      --this.m_enemyScanDelay
    }
  }

  /** Sit around until an enemy gets near. */
  override update(): UpdateSleepTime {
    const enemyWasNear = this.m_enemyNear

    this.checkForEnemies()

    if (this.m_enemyNear && !enemyWasNear) {
      const draw = this.getObject()!.getDrawable()
      if (draw) draw.setModelConditionState(ModelConditionFlagType.MODELCONDITION_ENEMYNEAR)
    } else if (!this.m_enemyNear && enemyWasNear) {
      const draw = this.getObject()!.getDrawable()
      if (draw) draw.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_ENEMYNEAR)
    }
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    xfer!.xferVersion(ref(currentVersion), currentVersion)

    super.xfer(xfer)

    xfer!.xferUnsignedInt(refTo(this, 'm_enemyScanDelay'))
    xfer!.xferBool(refTo(this, 'm_enemyNear'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
