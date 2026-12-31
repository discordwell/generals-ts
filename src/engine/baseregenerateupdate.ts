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

// Translated to TypeScript and changed: BaseRenerateUpdate.cpp (the original's spelling) and BaseRegenerateUpdate.h.

import {
  type BodyDamageType, type DamageInfo, type DamageModuleInterface, DamageType, type DisabledMaskType, DisabledType, type FieldParse, G, type INI, LOGICFRAMES_PER_SECOND, MAKE_DISABLED_MASK, type Module, type ModuleData, ModuleInterfaceType,
  type MultiIniFieldParse, type NameKeyType, ObjectStatusTypes, StaticNameKey, type Thing, UPDATE_SLEEP, UpdateModule, UpdateModuleData, UpdateSleepTime, type Xfer, ref,
} from './all.ts'

const fround = Math.fround

const nk = new StaticNameKey('BaseRegenerateUpdate')

const underpowered = MAKE_DISABLED_MASK(DisabledType.DISABLED_UNDERPOWERED)

const dataFieldParse: readonly FieldParse<BaseRegenerateUpdateModuleData>[] = [
  [null, null, null, 0],
]

export class BaseRegenerateUpdateModuleData extends UpdateModuleData {
  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Update module for base objects automatically regenerating health */
export class BaseRegenerateUpdate extends UpdateModule implements DamageModuleInterface {
  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)

    if (G.TheWritableGlobalData!.m_baseRegenHealthPercentPerSecond === 0) this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
    else this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
  }

  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new BaseRegenerateUpdate(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getBaseRegenerateUpdateModuleData(): BaseRegenerateUpdateModuleData { return this.getModuleData() as BaseRegenerateUpdateModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new BaseRegenerateUpdateModuleData()
    if (ini) ini.initFromINIMultiProc(data, BaseRegenerateUpdateModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_DAMAGE }

  override getDamage(): DamageModuleInterface | null { return this }

  onHealing(damageInfo: DamageInfo | null): void {}
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void {}
  override getDisabledTypesToProcess(): DisabledMaskType { return underpowered }

  /** Damage has been dealt, this is an opportunity to reach to that damage */
  onDamage(damageInfo: DamageInfo | null): void {
    if (G.TheWritableGlobalData!.m_baseRegenHealthPercentPerSecond > 0 && damageInfo!.in.m_damageType !== DamageType.DAMAGE_HEALING) {
      this.setWakeFrame(this.getObject(), UPDATE_SLEEP(G.TheWritableGlobalData!.m_baseRegenDelay))
    } else this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  /**
   * The update callback, this is pretty similar to AutoHealUpdate, but that module is supposed to be used in concert with an upgrade
   * and doesn't have any of the "only regenerate if we haven't been damaged recently" restrictions
   */
  override update(): UpdateSleepTime {
    // this is us!
    const me = this.getObject()!

    if (me.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return UpdateSleepTime.UPDATE_SLEEP_NONE

    if (me.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    // do not heal if we are at max health already
    const body = me.getBodyModule()!
    if (body.getMaxHealth() === body.getHealth()) return UpdateSleepTime.UPDATE_SLEEP_FOREVER // sleep till we get damaged again

    // we don't really need to heal every frame. do it every 3 frames or so.
    const HEAL_RATE = 3

    // do some healing
    const amount = fround(fround(HEAL_RATE * fround(body.getMaxHealth() * G.TheWritableGlobalData!.m_baseRegenHealthPercentPerSecond)) / LOGICFRAMES_PER_SECOND)
    me.attemptHealing(amount, me)

    return UPDATE_SLEEP(HEAL_RATE)
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /** Version 1: the initial version. */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
