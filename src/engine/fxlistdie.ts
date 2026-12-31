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

// Translated to TypeScript and changed: FXListDie.cpp and FXListDie.h.

import {
  BehaviorModule, type DamageInfo, DieModule, DieModuleData, type DieModuleInterface, FXList, type FieldParse, G, INI, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType, StaticNameKey,
  type Thing, UpgradeMaskType, type UpgradeModuleInterface, UpgradeMux, UpgradeMuxData, type Xfer, mixin, ref,
} from './all.ts'

const nk = new StaticNameKey('FXListDie')

const dataFieldParse: readonly FieldParse<FXListDieModuleData>[] = [
  ['StartsActive', INI.parseBool, null, 'm_initiallyActive'],
  ['DeathFX', INI.parseFXList, null, 'm_defaultDeathFX'],
  ['OrientToObject', INI.parseBool, null, 'm_orientToObject'],
  [null, null, null, 0],
]

export class FXListDieModuleData extends DieModuleData {
  /** default fx to make */
  m_defaultDeathFX: FXList | null = null
  m_upgradeMuxData = new UpgradeMuxData()
  m_orientToObject = true
  m_initiallyActive = true // Patch 1.02 -- should default to FALSE but only ONE case sets it false out of 847!

  static override buildFieldParse(p: MultiIniFieldParse): void {
    DieModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
    p.add(UpgradeMuxData.getFieldParse(), 'm_upgradeMuxData')
  }
}

export interface FXListDie extends UpgradeMux {}
export class FXListDie extends DieModule implements UpgradeMux {
  /** Neither saved nor in the checksum, as in the C++. */
  m_upgradeExecuted = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    if (this.getFXListDieModuleData().m_initiallyActive) {
      this.giveSelfUpgrade()
    }
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new FXListDie(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getFXListDieModuleData(): FXListDieModuleData { return this.getModuleData() as FXListDieModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new FXListDieModuleData()
    if (ini) ini.initFromINIMultiProc(data, FXListDieModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return BehaviorModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_UPGRADE | ModuleInterfaceType.MODULEINTERFACE_DIE }

  override getUpgrade(): UpgradeModuleInterface | null { return this }
  override getDie(): DieModuleInterface | null { return this }

  override onDie(damageInfo: DamageInfo | null): void {
    if (!this.isUpgradeActive()) return
    if (!this.isDieApplicable(damageInfo)) return
    const d = this.getFXListDieModuleData()

    const activation = new UpgradeMaskType()
    const conflicting = new UpgradeMaskType()
    this.getUpgradeActivationMasks(activation, conflicting)
    const obj = this.getObject()!
    if (obj.getObjectCompletedUpgradeMask().testForAny(conflicting)) {
      return
    }
    if (obj.getControllingPlayer() && obj.getControllingPlayer()!.getCompletedUpgradeMask().testForAny(conflicting)) {
      return
    }

    if (d.m_defaultDeathFX) {
      if (d.m_orientToObject) {
        const damageDealer = G.TheGameLogic!.findObjectByID(damageInfo!.in.m_sourceID)
        FXList.doFXObj(this.getFXListDieModuleData().m_defaultDeathFX, this.getObject(), damageDealer)
      } else {
        FXList.doFXPos(this.getFXListDieModuleData().m_defaultDeathFX, this.getObject()!.getPosition())
      }
    }
  }

  upgradeImplementation(): void {
    // nothing!
  }

  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void {
    this.getFXListDieModuleData().m_upgradeMuxData.getUpgradeActivationMasks(activation, conflicting)
  }

  performUpgradeFX(): void {
    this.getFXListDieModuleData().m_upgradeMuxData.performUpgradeFX(this.getObject())
  }

  processUpgradeRemoval(): void {
    // I can't take it any more.  Let the record show that I think the UpgradeMux multiple inheritence is CRAP.
    this.getFXListDieModuleData().m_upgradeMuxData.muxDataProcessUpgradeRemoval(this.getObject())
  }

  requiresAllActivationUpgrades(): boolean {
    return this.getFXListDieModuleData().m_upgradeMuxData.m_requiresAllTriggers
  }

  isUpgradeActive(): boolean { return this.isAlreadyUpgraded() }

  isSubObjectsUpgrade(): boolean { return false }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()
  }
}
mixin(FXListDie, UpgradeMux)
