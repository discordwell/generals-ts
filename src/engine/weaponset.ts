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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/WeaponSet.h. Take this line away when the file is translated.

import { AbleToAttackType, CanAttackResult, CommandSourceType, Coord3D, DamageType, DamageTypeFlags, INI, KindOfMaskType, ModelConditionFlags, Object, Snapshot, ThingTemplate, Weapon, WeaponChoiceCriteria, WeaponLockType, WeaponSetConditionType, WeaponSetFlags, WeaponSetType, WeaponSlotType, WeaponTemplate, Xfer, untranslated } from './all.ts'

export class WeaponTemplateSet {
  m_thingTemplate: ThingTemplate | null = null
  m_types: WeaponSetFlags = null as unknown as WeaponSetFlags
  m_template: (WeaponTemplate | null)[] = Array.from({ length: 3 }, () => null)
  m_autoChooseMask: (number)[] = Array.from({ length: 3 }, () => 0)
  m_preferredAgainst: (KindOfMaskType)[] = Array.from({ length: 3 }, () => null as unknown as KindOfMaskType)
  m_isReloadTimeShared: boolean = false
  m_isWeaponLockSharedAcrossSets: boolean = false
  constructor() {  }
  /** What the C++ does when it copies a list of these. */
  clone(): WeaponTemplateSet {
    const set = new WeaponTemplateSet()
    set.m_thingTemplate = this.m_thingTemplate
    set.m_types = this.m_types.clone()
    set.m_template = [...this.m_template]
    set.m_autoChooseMask = [...this.m_autoChooseMask]
    set.m_preferredAgainst = this.m_preferredAgainst.map(mask => mask.clone())
    set.m_isReloadTimeShared = this.m_isReloadTimeShared
    set.m_isWeaponLockSharedAcrossSets = this.m_isWeaponLockSharedAcrossSets
    return set
  }
  static parseWeapon(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('WeaponTemplateSet::parseWeapon') }
  static parseAutoChoose(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('WeaponTemplateSet::parseAutoChoose') }
  static parsePreferredAgainst(ini: INI | null, instance: void | null, store: void | null, userData: void | null): void { return untranslated('WeaponTemplateSet::parsePreferredAgainst') }
  friend_getThingTemplate(): ThingTemplate | null { return untranslated('WeaponTemplateSet::friend_getThingTemplate') }
  friend_getWeaponSetFlags(): WeaponSetFlags { return untranslated('WeaponTemplateSet::friend_getWeaponSetFlags') }
  clear(): void { return untranslated('WeaponTemplateSet::clear') }
  parseWeaponTemplateSet(ini: INI | null, tt: ThingTemplate | null): void { return untranslated('WeaponTemplateSet::parseWeaponTemplateSet') }
  testWeaponSetFlag(wst: WeaponSetType): boolean { return untranslated('WeaponTemplateSet::testWeaponSetFlag') }
  isSharedReloadTime(): boolean { return untranslated('WeaponTemplateSet::isSharedReloadTime') }
  isWeaponLockSharedAcrossSets(): boolean { return untranslated('WeaponTemplateSet::isWeaponLockSharedAcrossSets') }
  hasAnyWeapons(): boolean { return untranslated('WeaponTemplateSet::hasAnyWeapons') }
  getNth(n: WeaponSlotType): WeaponTemplate | null { return untranslated('WeaponTemplateSet::getNth') }
  getNthCommandSourceMask(n: WeaponSlotType): number { return untranslated('WeaponTemplateSet::getNthCommandSourceMask') }
  getNthPreferredAgainstMask(n: WeaponSlotType): KindOfMaskType { return untranslated('WeaponTemplateSet::getNthPreferredAgainstMask') }
  getConditionsYesCount(): number { return untranslated('WeaponTemplateSet::getConditionsYesCount') }
  getNthConditionsYes(i: number): WeaponSetFlags { return untranslated('WeaponTemplateSet::getNthConditionsYes') }
}

export class WeaponSet extends Snapshot {
  m_curWeaponTemplateSet: WeaponTemplateSet | null = null
  m_weapons: (Weapon | null)[] = Array.from({ length: 3 }, () => null)
  m_curWeapon: WeaponSlotType = 0 as WeaponSlotType
  m_curWeaponLockedStatus: WeaponLockType = 0 as WeaponLockType
  m_filledWeaponSlotMask: number = 0
  m_totalAntiMask: number = 0
  m_totalDamageTypeMask: DamageTypeFlags = null as unknown as DamageTypeFlags
  m_hasPitchLimit: boolean = false
  m_hasDamageWeapon: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  isAnyWithinTargetPitch(obj: Object | null, victim: Object | null): boolean { return untranslated('WeaponSet::isAnyWithinTargetPitch') }
  override crc(xfer: Xfer | null): void { return untranslated('WeaponSet::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('WeaponSet::xfer') }
  override loadPostProcess(): void { return untranslated('WeaponSet::loadPostProcess') }
  override destroy(): void { return untranslated('WeaponSet::~WeaponSet') }
  updateWeaponSet(obj: Object | null): void { return untranslated('WeaponSet::updateWeaponSet') }
  reloadAllAmmo(obj: Object | null, now: boolean): void { return untranslated('WeaponSet::reloadAllAmmo') }
  isOutOfAmmo(): boolean { return untranslated('WeaponSet::isOutOfAmmo') }
  hasAnyWeapon(): boolean { return untranslated('WeaponSet::hasAnyWeapon') }
  hasAnyDamageWeapon(): boolean { return untranslated('WeaponSet::hasAnyDamageWeapon') }
  hasWeaponToDealDamageType(typeToDeal: DamageType): boolean { return untranslated('WeaponSet::hasWeaponToDealDamageType') }
  hasSingleDamageType(typeToDeal: DamageType): boolean { return untranslated('WeaponSet::hasSingleDamageType') }
  isCurWeaponLocked(): boolean { return untranslated('WeaponSet::isCurWeaponLocked') }
  getCurWeapon(): Weapon | null { return untranslated('WeaponSet::getCurWeapon') }
  getCurWeaponSlot(): WeaponSlotType { return untranslated('WeaponSet::getCurWeaponSlot') }
  findWaypointFollowingCapableWeapon(): Weapon | null { return untranslated('WeaponSet::findWaypointFollowingCapableWeapon') }
  findAmmoPipShowingWeapon(): Weapon | null { return untranslated('WeaponSet::findAmmoPipShowingWeapon') }
  weaponSetOnWeaponBonusChange(source: Object | null): void { return untranslated('WeaponSet::weaponSetOnWeaponBonusChange') }
  getMostPercentReadyToFireAnyWeapon(): number { return untranslated('WeaponSet::getMostPercentReadyToFireAnyWeapon') }
  getNthCommandSourceMask(n: WeaponSlotType): number { return untranslated('WeaponSet::getNthCommandSourceMask') }
  setWeaponLock(weaponSlot: WeaponSlotType, lockType: WeaponLockType): boolean { return untranslated('WeaponSet::setWeaponLock') }
  releaseWeaponLock(lockType: WeaponLockType): void { return untranslated('WeaponSet::releaseWeaponLock') }
  isSharedReloadTime(): boolean { return untranslated('WeaponSet::isSharedReloadTime') }
  clearLeechRangeModeForAllWeapons(): void { return untranslated('WeaponSet::clearLeechRangeModeForAllWeapons') }
  getAbleToAttackSpecificObject(t: AbleToAttackType, obj: Object | null, victim: Object | null, commandSource: CommandSourceType, specificSlot?: WeaponSlotType): CanAttackResult { return untranslated('WeaponSet::getAbleToAttackSpecificObject') }
  getAbleToUseWeaponAgainstTarget(attackType: AbleToAttackType, source: Object | null, victim: Object | null, pos: Coord3D | null, commandSource: CommandSourceType, specificSlot?: WeaponSlotType): CanAttackResult { return untranslated('WeaponSet::getAbleToUseWeaponAgainstTarget') }
  chooseBestWeaponForTarget(obj: Object | null, victim: Object | null, criteria: WeaponChoiceCriteria, cmdSource: CommandSourceType): boolean { return untranslated('WeaponSet::chooseBestWeaponForTarget') }
  getWeaponInWeaponSlot(wslot: WeaponSlotType): Weapon | null { return untranslated('WeaponSet::getWeaponInWeaponSlot') }
  static getModelConditionForWeaponSlot(wslot: WeaponSlotType, a: WeaponSetConditionType): ModelConditionFlags { return untranslated('WeaponSet::getModelConditionForWeaponSlot') }
}
