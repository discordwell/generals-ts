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

// Translated to TypeScript and changed: ProneUpdate.cpp and ProneUpdate.h.

import {
  type DamageInfo, type FieldParse, INI, MAKE_OBJECT_STATUS_MASK, ModelConditionFlagType, type Module, ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectStatusTypes, StaticNameKey, type Thing, UpdateModule,
  UpdateSleepTime, type Xfer, ref, refTo, toInt,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('ProneUpdate')

const NO_ATTACK = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_NO_ATTACK)

export class ProneUpdateModuleData extends ModuleData {
  /** Conversion from damage dealt to number of frames we cower */
  m_damageToFramesRatio = 1

  static override buildFieldParse(p: MultiIniFieldParse): void {
    ModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

const dataFieldParse: readonly FieldParse<ProneUpdateModuleData>[] = [
  ['DamageToFramesRatio', INI.parseReal, null, 'm_damageToFramesRatio'],
  [null, null, null, 0],
]

/** What it means to be "prone" */
export class ProneUpdate extends UpdateModule {
  m_proneFrames = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null {
    return new ProneUpdate(thing, moduleData)
  }
  override getModuleNameKey(): NameKeyType {
    return nk.key()
  }
  getProneUpdateModuleData(): ProneUpdateModuleData {
    return this.getModuleData() as ProneUpdateModuleData
  }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new ProneUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, ProneUpdateModuleData.buildFieldParse)
    return data
  }

  override update(): UpdateSleepTime {
    if (this.m_proneFrames > 0) {
      this.m_proneFrames--
      if (this.m_proneFrames === 0) this.stopProneEffects()
    }
    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  goProne(damageInfo: DamageInfo | null): void {
    // add to the prone time
    const wasProne = this.m_proneFrames > 0
    const damageTaken = toInt(damageInfo!.out.m_actualDamageDealt)
    this.m_proneFrames = toInt(fround(fround(this.m_proneFrames) + fround(fround(damageTaken) * this.getProneUpdateModuleData().m_damageToFramesRatio)))

    if (!wasProne && this.m_proneFrames > 0) this.startProneEffects()
  }

  startProneEffects(): void {
    const me = this.getObject()!
    me.getDrawable()!.setModelConditionState(ModelConditionFlagType.MODELCONDITION_PRONE)
    me.setStatus(NO_ATTACK)
  }

  stopProneEffects(): void {
    const me = this.getObject()!
    me.getDrawable()!.clearModelConditionState(ModelConditionFlagType.MODELCONDITION_PRONE)
    me.clearStatus(NO_ATTACK)
  }

  override crc(xfer: Xfer): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer.xferInt(refTo(this, 'm_proneFrames'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
