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

// Translated to TypeScript and changed: SpecialPowerCompletionDie.cpp and SpecialPowerCompletionDie.h.

import {
  type DamageInfo, DieModule, DieModuleData, type FieldParse, G, INI, type Module, type ModuleData, type MultiIniFieldParse, type NameKeyType, ObjectID, type SpecialPowerTemplate, StaticNameKey, type Thing, type Xfer, ref, refTo,
} from './all.ts'

const nk = new StaticNameKey('SpecialPowerCompletionDie')

const dataFieldParse: readonly FieldParse<SpecialPowerCompletionDieModuleData>[] = [
  ['SpecialPowerTemplate', INI.parseSpecialPowerTemplate, null, 'm_specialPowerTemplate'],
  [null, null, null, 0],
]

export class SpecialPowerCompletionDieModuleData extends DieModuleData {
  m_specialPowerTemplate: SpecialPowerTemplate | null = null

  static override buildFieldParse(p: MultiIniFieldParse): void {
    DieModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Die method responsible for telling TheScriptEngine that a special power has been completed */
export class SpecialPowerCompletionDie extends DieModule {
  m_creatorID: ObjectID = ObjectID.INVALID_ID
  m_creatorSet = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SpecialPowerCompletionDie(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getSpecialPowerCompletionDieModuleData(): SpecialPowerCompletionDieModuleData { return this.getModuleData() as SpecialPowerCompletionDieModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SpecialPowerCompletionDieModuleData()
    if (ini) ini.initFromINIMultiProc(data, SpecialPowerCompletionDieModuleData.buildFieldParse)
    return data
  }

  override onDie(damageInfo: DamageInfo | null): void {
    if (!this.isDieApplicable(damageInfo)) return
    this.notifyScriptEngine()
  }

  notifyScriptEngine(): void {
    if (this.m_creatorID !== ObjectID.INVALID_ID) {
      G.TheScriptEngine!.notifyOfCompletedSpecialPower(
        this.getObject()!.getControllingPlayer()!.getPlayerIndex(),
        this.getSpecialPowerCompletionDieModuleData().m_specialPowerTemplate!.getName(),
        this.m_creatorID,
      )
    }
  }

  setCreator(creatorID: ObjectID): void {
    if (!this.m_creatorSet) {
      this.m_creatorSet = true
      this.m_creatorID = creatorID
    }
  }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    xfer!.xferObjectID(refTo(this, 'm_creatorID'))

    xfer!.xferBool(refTo(this, 'm_creatorSet'))
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
