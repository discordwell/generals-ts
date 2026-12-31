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

// Translated to TypeScript and changed: SupplyWarehouseCripplingBehavior.h and SupplyWarehouseCripplingBehavior.cpp.

import {
  BodyDamageType, type DamageInfo, type DamageModuleInterface, type FieldParse, G, INI, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, type Real, StaticNameKey, type Thing,
  UPDATE_SLEEP, type UnsignedInt, UpdateModule, UpdateModuleData, UpdateSleepTime, type Xfer, ref, refTo,
} from './all.ts'

const { UPDATE_SLEEP_FOREVER } = UpdateSleepTime

const moduleNameKey = new StaticNameKey('SupplyWarehouseCripplingBehavior')

const dataFieldParse: readonly FieldParse<SupplyWarehouseCripplingBehaviorModuleData>[] = [
  ['SelfHealSupression', INI.parseDurationUnsignedInt, null, 'm_selfHealSupression'],
  ['SelfHealDelay', INI.parseDurationUnsignedInt, null, 'm_selfHealDelay'],
  ['SelfHealAmount', INI.parseReal, null, 'm_selfHealAmount'],
  [null, null, null, 0],
]

export class SupplyWarehouseCripplingBehaviorModuleData extends UpdateModuleData {
  /** Time since last damage until I can start to heal */
  m_selfHealSupression: UnsignedInt = 0
  /** Once I am okay to heal, how often to do so */
  m_selfHealDelay: UnsignedInt = 0
  /** And how much */
  m_selfHealAmount: Real = 0

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
  }
}

/** Behavior that Disables the building on ReallyDamaged edge state, and manages an Update timer to heal */
export class SupplyWarehouseCripplingBehavior extends UpdateModule implements DamageModuleInterface {
  m_healingSupressedUntilFrame: UnsignedInt = 0
  m_nextHealingFrame: UnsignedInt = 0

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    this.setWakeFrame(this.getObject(), UPDATE_SLEEP_FOREVER)
  }

  override destroy(): void { super.destroy() }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new SupplyWarehouseCripplingBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return moduleNameKey.key() }
  getSupplyWarehouseCripplingBehaviorModuleData(): SupplyWarehouseCripplingBehaviorModuleData { return this.getModuleData() as SupplyWarehouseCripplingBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new SupplyWarehouseCripplingBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, SupplyWarehouseCripplingBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_DAMAGE }

  // BehaviorModule
  override getDamage(): DamageModuleInterface | null { return this }

  /** Damage has been dealt, this is an opportunity to react to that damage */
  onDamage(_damageInfo: DamageInfo | null): void {
    const now = G.TheGameLogic!.getFrame()
    this.resetSelfHealSupression()
    this.setWakeFrame(this.getObject(), UPDATE_SLEEP((this.m_healingSupressedUntilFrame - now) | 0)) // we got hit, time to get up for work after a quick snooze
  }

  onHealing(_damageInfo: DamageInfo | null): void {}

  onBodyDamageStateChange(_damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void {
    if (newState === BodyDamageType.BODY_REALLYDAMAGED) this.startCrippledEffects()
    else if (oldState === BodyDamageType.BODY_REALLYDAMAGED) this.stopCrippledEffects()
  }

  override update(): UpdateSleepTime {
    // Supression is handled by sleeping the module, so if I am here, I know it is time to heal.
    const md = this.getSupplyWarehouseCripplingBehaviorModuleData()
    const now = G.TheGameLogic!.getFrame()
    this.m_nextHealingFrame = (now + md.m_selfHealDelay) >>> 0

    this.getObject()!.attemptHealing(md.m_selfHealAmount, null)

    // this can't be in onHealing, as the healing comes from here
    // in the update, and sleep settings in onHealing would be overridden by my return value.
    if (this.getObject()!.getBodyModule()!.getHealth() === this.getObject()!.getBodyModule()!.getMaxHealth()) return UPDATE_SLEEP_FOREVER

    // Delay between heals is also handled by sleeping the module.  How cool is that?
    return UPDATE_SLEEP((this.m_nextHealingFrame - now) | 0)
  }

  /** Reset our able to heal timer, as we took damage */
  resetSelfHealSupression(): void {
    const md = this.getSupplyWarehouseCripplingBehaviorModuleData()
    const now = G.TheGameLogic!.getFrame()

    this.m_healingSupressedUntilFrame = (now + md.m_selfHealSupression) >>> 0
    this.m_nextHealingFrame = this.m_healingSupressedUntilFrame
  }

  /** Disable our object */
  startCrippledEffects(): void {
    const myDock = this.getObject()!.getDockUpdateInterface()
    myDock!.setDockCrippled(true)
  }

  /** Enable our object */
  stopCrippledEffects(): void {
    const myDock = this.getObject()!.getDockUpdateInterface()
    myDock!.setDockCrippled(false)
  }

  override crc(xfer: Xfer | null): void {
    // extend base class
    super.crc(xfer)
  }

  /**
   * Xfer method
   * Version Info:
   * 1: Initial version
   */
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    // extend base class
    super.xfer(xfer)

    // healing supressed until frame
    xfer!.xferUnsignedInt(refTo(this, 'm_healingSupressedUntilFrame'))

    // next healing frame
    xfer!.xferUnsignedInt(refTo(this, 'm_nextHealingFrame'))
  }

  /** Load post process */
  override loadPostProcess(): void {
    // extend base class
    super.loadPostProcess()
  }
}
