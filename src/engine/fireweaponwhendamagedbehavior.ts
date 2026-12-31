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

// Translated to TypeScript and changed: FireWeaponWhenDamagedBehavior.cpp and FireWeaponWhenDamagedBehavior.h.

import {
  BodyDamageType, DAMAGE_TYPE_FLAGS_ALL, type DamageInfo, type DamageModuleInterface, type FieldParse, G, INI, type Module, type ModuleData, ModuleInterfaceType, type MultiIniFieldParse, type NameKeyType,
  type Object, StaticNameKey, type Thing, UpdateModule, UpdateModuleData, UpdateSleepTime, type UpgradeMaskType, type UpgradeModuleInterface, UpgradeMux, UpgradeMuxData, type Weapon, WeaponSlotType,
  WeaponStatus, type WeaponTemplate, type Xfer, mixin, ref,
} from './all.ts'

const nk = new StaticNameKey('FireWeaponWhenDamagedBehavior')

const dataFieldParse: readonly FieldParse<FireWeaponWhenDamagedBehaviorModuleData>[] = [
  ['StartsActive', INI.parseBool, null, 'm_initiallyActive'],
  ['ReactionWeaponPristine', INI.parseWeaponTemplate, null, 'm_reactionWeaponPristine'],
  ['ReactionWeaponDamaged', INI.parseWeaponTemplate, null, 'm_reactionWeaponDamaged'],
  ['ReactionWeaponReallyDamaged', INI.parseWeaponTemplate, null, 'm_reactionWeaponReallyDamaged'],
  ['ReactionWeaponRubble', INI.parseWeaponTemplate, null, 'm_reactionWeaponRubble'],
  ['ContinuousWeaponPristine', INI.parseWeaponTemplate, null, 'm_continuousWeaponPristine'],
  ['ContinuousWeaponDamaged', INI.parseWeaponTemplate, null, 'm_continuousWeaponDamaged'],
  ['ContinuousWeaponReallyDamaged', INI.parseWeaponTemplate, null, 'm_continuousWeaponReallyDamaged'],
  ['ContinuousWeaponRubble', INI.parseWeaponTemplate, null, 'm_continuousWeaponRubble'],
  ['DamageTypes', INI.parseDamageTypeFlags, null, 'm_damageTypes'],
  ['DamageAmount', INI.parseReal, null, 'm_damageAmount'],
  [null, null, null, 0],
]

export class FireWeaponWhenDamagedBehaviorModuleData extends UpdateModuleData {
  m_upgradeMuxData = new UpgradeMuxData()
  m_initiallyActive = false
  /** The constant is empty while the game's INI files are read, so a module without a line DamageTypes reacts to no damage. */
  m_damageTypes = DAMAGE_TYPE_FLAGS_ALL.clone()
  m_damageAmount = 0
  /** fire these weapons only when damage is received */
  m_reactionWeaponPristine: WeaponTemplate | null = null
  m_reactionWeaponDamaged: WeaponTemplate | null = null
  m_reactionWeaponReallyDamaged: WeaponTemplate | null = null
  m_reactionWeaponRubble: WeaponTemplate | null = null
  /** fire these weapons continuously, versus just onDamage */
  m_continuousWeaponPristine: WeaponTemplate | null = null
  m_continuousWeaponDamaged: WeaponTemplate | null = null
  m_continuousWeaponReallyDamaged: WeaponTemplate | null = null
  m_continuousWeaponRubble: WeaponTemplate | null = null

  static override buildFieldParse(p: MultiIniFieldParse): void {
    UpdateModuleData.buildFieldParse(p)
    p.add(dataFieldParse)
    p.add(UpgradeMuxData.getFieldParse(), 'm_upgradeMuxData')
  }
}

function newLoadedWeapon(tmpl: WeaponTemplate | null, obj: Object): Weapon | null {
  if (!tmpl) return null
  const weapon = G.TheWeaponStore!.allocateNewWeapon(tmpl, WeaponSlotType.PRIMARY_WEAPON)!
  weapon.reloadAmmo(obj)
  return weapon
}

function fireIfReady(weapon: Weapon | null, obj: Object): void {
  if (weapon && weapon.getStatus() === WeaponStatus.READY_TO_FIRE) weapon.forceFireWeapon(obj, obj.getPosition())
}

function xferWeapon(xfer: Xfer, weapon: Weapon | null): void {
  const weaponPresent = ref(weapon !== null)
  xfer.xferBool(weaponPresent)
  if (weaponPresent.value) xfer.xferSnapshot(weapon)
}

export interface FireWeaponWhenDamagedBehavior extends UpgradeMux {}
export class FireWeaponWhenDamagedBehavior extends UpdateModule implements UpgradeMux, DamageModuleInterface {
  m_upgradeExecuted = false

  m_reactionWeaponPristine: Weapon | null = null
  m_reactionWeaponDamaged: Weapon | null = null
  m_reactionWeaponReallyDamaged: Weapon | null = null
  m_reactionWeaponRubble: Weapon | null = null
  m_continuousWeaponPristine: Weapon | null = null
  m_continuousWeaponDamaged: Weapon | null = null
  m_continuousWeaponReallyDamaged: Weapon | null = null
  m_continuousWeaponRubble: Weapon | null = null

  constructor(thing: Thing | null, moduleData: ModuleData | null) {
    super(thing, moduleData)

    const d = this.getFireWeaponWhenDamagedBehaviorModuleData()
    const obj = this.getObject()!

    this.m_reactionWeaponPristine = newLoadedWeapon(d.m_reactionWeaponPristine, obj)
    this.m_reactionWeaponDamaged = newLoadedWeapon(d.m_reactionWeaponDamaged, obj)
    this.m_reactionWeaponReallyDamaged = newLoadedWeapon(d.m_reactionWeaponReallyDamaged, obj)
    this.m_reactionWeaponRubble = newLoadedWeapon(d.m_reactionWeaponRubble, obj)

    this.m_continuousWeaponPristine = newLoadedWeapon(d.m_continuousWeaponPristine, obj)
    this.m_continuousWeaponDamaged = newLoadedWeapon(d.m_continuousWeaponDamaged, obj)
    this.m_continuousWeaponReallyDamaged = newLoadedWeapon(d.m_continuousWeaponReallyDamaged, obj)
    this.m_continuousWeaponRubble = newLoadedWeapon(d.m_continuousWeaponRubble, obj)

    if (d.m_initiallyActive) this.giveSelfUpgrade()

    if (this.isUpgradeActive() && (d.m_continuousWeaponPristine || d.m_continuousWeaponDamaged || d.m_continuousWeaponReallyDamaged || d.m_continuousWeaponRubble))
      this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE)
    else this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_FOREVER)
  }

  override destroy(): void {
    this.m_reactionWeaponPristine?.destroy()
    this.m_reactionWeaponDamaged?.destroy()
    this.m_reactionWeaponReallyDamaged?.destroy()
    this.m_reactionWeaponRubble?.destroy()

    this.m_continuousWeaponPristine?.destroy()
    this.m_continuousWeaponDamaged?.destroy()
    this.m_continuousWeaponReallyDamaged?.destroy()
    this.m_continuousWeaponRubble?.destroy()

    super.destroy()
  }

  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return new FireWeaponWhenDamagedBehavior(thing, moduleData) }
  override getModuleNameKey(): NameKeyType { return nk.key() }
  getFireWeaponWhenDamagedBehaviorModuleData(): FireWeaponWhenDamagedBehaviorModuleData { return this.getModuleData() as FireWeaponWhenDamagedBehaviorModuleData }
  static override friend_newModuleData(ini: INI | null): ModuleData | null {
    const data = new FireWeaponWhenDamagedBehaviorModuleData()
    if (ini) ini.initFromINIMultiProc(data, FireWeaponWhenDamagedBehaviorModuleData.buildFieldParse)
    return data
  }

  static override getInterfaceMask(): number { return UpdateModule.getInterfaceMask() | ModuleInterfaceType.MODULEINTERFACE_UPGRADE | ModuleInterfaceType.MODULEINTERFACE_DAMAGE }

  override getUpgrade(): UpgradeModuleInterface | null { return this }
  override getDamage(): DamageModuleInterface | null { return this }

  /** Damage has been dealt, this is an opportunity to react to that damage */
  onDamage(damageInfo: DamageInfo | null): void {
    if (!this.isUpgradeActive()) return

    const d = this.getFireWeaponWhenDamagedBehaviorModuleData()

    // right type?
    if (!d.m_damageTypes.test(damageInfo!.in.m_damageType)) return

    // right amount? (use actual [post-armor] damage dealt)
    if (damageInfo!.out.m_actualDamageDealt < d.m_damageAmount) return

    const obj = this.getObject()!
    const bdt = obj.getBodyModule()!.getDamageState()

    if (bdt === BodyDamageType.BODY_RUBBLE) fireIfReady(this.m_reactionWeaponRubble, obj)
    else if (bdt === BodyDamageType.BODY_REALLYDAMAGED) fireIfReady(this.m_reactionWeaponReallyDamaged, obj)
    else if (bdt === BodyDamageType.BODY_DAMAGED) fireIfReady(this.m_reactionWeaponDamaged, obj)
    else fireIfReady(this.m_reactionWeaponPristine, obj) // not damaged yet
  }

  onHealing(damageInfo: DamageInfo | null): void {}
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void {}

  /** if object fires weapon constantly, figure out which one and do it */
  override update(): UpdateSleepTime {
    if (!this.isUpgradeActive()) return UpdateSleepTime.UPDATE_SLEEP_FOREVER

    const obj = this.getObject()!
    const bdt = obj.getBodyModule()!.getDamageState()

    if (bdt === BodyDamageType.BODY_RUBBLE) fireIfReady(this.m_continuousWeaponRubble, obj)
    else if (bdt === BodyDamageType.BODY_REALLYDAMAGED) fireIfReady(this.m_continuousWeaponReallyDamaged, obj)
    else if (bdt === BodyDamageType.BODY_DAMAGED) fireIfReady(this.m_continuousWeaponDamaged, obj)
    else fireIfReady(this.m_continuousWeaponPristine, obj) // not damaged yet

    return UpdateSleepTime.UPDATE_SLEEP_NONE
  }

  upgradeImplementation(): void { this.setWakeFrame(this.getObject(), UpdateSleepTime.UPDATE_SLEEP_NONE) }
  getUpgradeActivationMasks(activation: UpgradeMaskType, conflicting: UpgradeMaskType): void {
    this.getFireWeaponWhenDamagedBehaviorModuleData().m_upgradeMuxData.getUpgradeActivationMasks(activation, conflicting)
  }
  performUpgradeFX(): void { this.getFireWeaponWhenDamagedBehaviorModuleData().m_upgradeMuxData.performUpgradeFX(this.getObject()) }
  processUpgradeRemoval(): void { this.getFireWeaponWhenDamagedBehaviorModuleData().m_upgradeMuxData.muxDataProcessUpgradeRemoval(this.getObject()) }
  requiresAllActivationUpgrades(): boolean { return this.getFireWeaponWhenDamagedBehaviorModuleData().m_upgradeMuxData.m_requiresAllTriggers }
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

    xferWeapon(xfer!, this.m_reactionWeaponPristine)
    xferWeapon(xfer!, this.m_reactionWeaponDamaged)
    xferWeapon(xfer!, this.m_reactionWeaponReallyDamaged)
    xferWeapon(xfer!, this.m_reactionWeaponRubble)

    xferWeapon(xfer!, this.m_continuousWeaponPristine)
    xferWeapon(xfer!, this.m_continuousWeaponDamaged)
    xferWeapon(xfer!, this.m_continuousWeaponReallyDamaged)
    xferWeapon(xfer!, this.m_continuousWeaponRubble)
  }

  override loadPostProcess(): void {
    super.loadPostProcess()

    this.upgradeMuxLoadPostProcess()
  }
}
mixin(FireWeaponWhenDamagedBehavior, UpgradeMux)
