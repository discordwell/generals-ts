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

// Translated to TypeScript and changed: FireWeaponWhenDeadBehavior.cpp and FireWeaponWhenDeadBehavior.h.

import {
  BehaviorModule, BehaviorModuleData, type DamageInfo, type DieModuleInterface, DieMuxData, type FieldParse, G, INI, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse,
  type NameKeyType, ObjectStatusTypes, StaticNameKey, type Thing, UpgradeMaskType, type UpgradeModuleInterface, UpgradeMux, UpgradeMuxData, type WeaponTemplate, type Xfer, mixin, ref,
} from './all.ts'

const nk = new StaticNameKey('FireWeaponWhenDeadBehavior')

const dataFieldParse: readonly FieldParse<FireWeaponWhenDeadBehaviorModuleData>[] = [
  ['StartsActive', INI.parseBool, null, 'm_initiallyActive'],
  ['DeathWeapon', INI.parseWeaponTemplate, null, 'm_deathWeapon'],
  [null, null, null, 0],
]

export class FireWeaponWhenDeadBehaviorModuleData extends BehaviorModuleData {
  m_upgradeMuxData = new UpgradeMuxData()
  m_initiallyActive = false
  m_dieMuxData = new DieMuxData()
  /** fire this weapon when we are damaged */
  m_deathWeapon: WeaponTemplate | null = null

  static override buildFieldParse(p: MultiIniFieldParse): void {
    BehaviorModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
    p.add(UpgradeMuxData.getFieldParse(), 'm_upgradeMuxData')
    p.add(DieMuxData.getFieldParse(), 'm_dieMuxData')
  }
}

export interface FireWeaponWhenDeadBehavior extends UpgradeMux {}
export class FireWeaponWhenDeadBehavior extends BehaviorModule implements UpgradeMux, DieModuleInterface {
  m_upgradeExecuted = false

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)
    if (this.getFireWeaponWhenDeadBehaviorModuleData().m_initiallyActive) this.giveSelfUpgrade()
  }

  override destroy(): void {
    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new FireWeaponWhenDeadBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getFireWeaponWhenDeadBehaviorModuleData(): FireWeaponWhenDeadBehaviorModuleData { return this.getModuleData() as FireWeaponWhenDeadBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new FireWeaponWhenDeadBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, FireWeaponWhenDeadBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return BehaviorModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_UPGRADE | ModuleInterfaceType.MODULEINTERFACE_DIE }

  override getUpgrade(): UpgradeModuleInterface | null { return this }
  override getDie(): DieModuleInterface | null { return this }

  onDie(damageInfo: DamageInfo | null): void {
    const d = this.getFireWeaponWhenDeadBehaviorModuleData()
    const obj = this.getObject()!

    if (!this.isUpgradeActive()) return

    // right type?
    if (!d.m_dieMuxData.isDieApplicable(this.getObject(), damageInfo)) return

    // This will never apply until built.  Otherwise canceling construction sets it off, and killing
    // a one hitpoint one percent building will too.
    if (obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return

    const activation = new UpgradeMaskType()
    const conflicting = new UpgradeMaskType()
    this.getUpgradeActivationMasks(activation, conflicting)

    if (obj.getObjectCompletedUpgradeMask().testForAny(conflicting)) return
    if (obj.getControllingPlayer() && obj.getControllingPlayer()!.getCompletedUpgradeMask().testForAny(conflicting)) return

    // fire the default weapon
    if (d.m_deathWeapon) G.TheWeaponStore!.createAndFireTempWeapon(d.m_deathWeapon, obj, obj.getPosition())
  }

  upgradeImplementation(): void {
    // nothing!
  }
  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void {
    this.getFireWeaponWhenDeadBehaviorModuleData().m_upgradeMuxData.getUpgradeActivationMasks(activation, conflicting)
  }
  performUpgradeFX(): void { this.getFireWeaponWhenDeadBehaviorModuleData().m_upgradeMuxData.performUpgradeFX(this.getObject()) }
  processUpgradeRemoval(): void { this.getFireWeaponWhenDeadBehaviorModuleData().m_upgradeMuxData.muxDataProcessUpgradeRemoval(this.getObject()) }
  requiresAllActivationUpgrades(): boolean { return this.getFireWeaponWhenDeadBehaviorModuleData().m_upgradeMuxData.m_requiresAllTriggers }
  isUpgradeActive(): boolean { return this.isAlreadyUpgraded() }
  isSubObjectsUpgrade(): boolean { return false }

  override crc(xfer: Xfer | null): void {
    super.crc(xfer)

    this.upgradeMuxCRC(xfer)
  }

  override xfer(xfer: Xfer | null): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    super.xfer(xfer)

    this.upgradeMuxXfer(xfer)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()

    this.upgradeMuxLoadPostProcess()
  }
}
mixin(FireWeaponWhenDeadBehavior, UpgradeMux)
