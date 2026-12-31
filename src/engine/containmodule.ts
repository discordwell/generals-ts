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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/ContainModule.h. Take this line away when the file is translated.

import { CommandSourceType, Coord3D, DamageInfo, EvacDisposition, ExitInterface, Object, ObjectEnterExitType, ObjectID, OpenContain, Player, type Ref, Weapon, untranslated } from './all.ts'

export class ContainModuleInterface {
  asOpenContain(): OpenContain | null { return untranslated('ContainModuleInterface::asOpenContain = 0') }
  containReactToTransformChange(): void { return untranslated('ContainModuleInterface::containReactToTransformChange = 0') }
  isGarrisonable(): boolean { return untranslated('ContainModuleInterface::isGarrisonable = 0') }
  isBustable(): boolean { return untranslated('ContainModuleInterface::isBustable = 0') }
  isSpecialZeroSlotContainer(): boolean { return untranslated('ContainModuleInterface::isSpecialZeroSlotContainer = 0') }
  isHealContain(): boolean { return untranslated('ContainModuleInterface::isHealContain = 0') }
  isTunnelContain(): boolean { return untranslated('ContainModuleInterface::isTunnelContain = 0') }
  isRiderChangeContain(): boolean { return untranslated('ContainModuleInterface::isRiderChangeContain = 0') }
  isImmuneToClearBuildingAttacks(): boolean { return untranslated('ContainModuleInterface::isImmuneToClearBuildingAttacks = 0') }
  isSpecialOverlordStyleContainer(): boolean { return untranslated('ContainModuleInterface::isSpecialOverlordStyleContainer = 0') }
  isAnyRiderAttacking(): boolean { return untranslated('ContainModuleInterface::isAnyRiderAttacking = 0') }
  clientVisibleContainedFlashAsSelected(): void { return untranslated('ContainModuleInterface::clientVisibleContainedFlashAsSelected = 0') }
  onObjectWantsToEnterOrExit(obj: Object | null, wants: ObjectEnterExitType): void { return untranslated('ContainModuleInterface::onObjectWantsToEnterOrExit = 0') }
  hasObjectsWantingToEnterOrExit(): boolean { return untranslated('ContainModuleInterface::hasObjectsWantingToEnterOrExit = 0') }
  getApparentControllingPlayer(observingPlayer: Player | null): Player | null { return untranslated('ContainModuleInterface::getApparentControllingPlayer = 0') }
  recalcApparentControllingPlayer(): void { return untranslated('ContainModuleInterface::recalcApparentControllingPlayer = 0') }
  onContaining(obj: Object | null, wasSelected: boolean): void { return untranslated('ContainModuleInterface::onContaining = 0') }
  onRemoving(obj: Object | null): void { return untranslated('ContainModuleInterface::onRemoving = 0') }
  onCapture(oldOwner: Player | null, newOwner: Player | null): void { return untranslated('ContainModuleInterface::onCapture = 0') }
  onSelling(): void { return untranslated('ContainModuleInterface::onSelling = 0') }
  getContainMax(): number { return untranslated('ContainModuleInterface::getContainMax = 0') }
  getContainExitInterface(): ExitInterface | null { return untranslated('ContainModuleInterface::getContainExitInterface = 0') }
  orderAllPassengersToExit(arg0: CommandSourceType, instantly: boolean): void { return untranslated('ContainModuleInterface::orderAllPassengersToExit = 0') }
  orderAllPassengersToIdle(arg0: CommandSourceType): void { return untranslated('ContainModuleInterface::orderAllPassengersToIdle = 0') }
  orderAllPassengersToHackInternet(arg0: CommandSourceType): void { return untranslated('ContainModuleInterface::orderAllPassengersToHackInternet = 0') }
  markAllPassengersDetected(): void { return untranslated('ContainModuleInterface::markAllPassengersDetected = 0') }
  isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean { return untranslated('ContainModuleInterface::isValidContainerFor = 0') }
  addToContain(obj: Object | null): void { return untranslated('ContainModuleInterface::addToContain = 0') }
  addToContainList(obj: Object | null): void { return untranslated('ContainModuleInterface::addToContainList = 0') }
  removeFromContain(obj: Object | null, exposeStealthUnits?: boolean): void { return untranslated('ContainModuleInterface::removeFromContain = 0') }
  removeAllContained(exposeStealthUnits?: boolean): void { return untranslated('ContainModuleInterface::removeAllContained = 0') }
  killAllContained(): void { return untranslated('ContainModuleInterface::killAllContained = 0') }
  harmAndForceExitAllContained(info: DamageInfo | null): void { return untranslated('ContainModuleInterface::harmAndForceExitAllContained = 0') }
  isEnclosingContainerFor(obj: Object | null): boolean { return untranslated('ContainModuleInterface::isEnclosingContainerFor = 0') }
  isPassengerAllowedToFire(id?: ObjectID): boolean { return untranslated('ContainModuleInterface::isPassengerAllowedToFire = 0') }
  setPassengerAllowedToFire(permission?: boolean): void { return untranslated('ContainModuleInterface::setPassengerAllowedToFire = 0') }
  setOverrideDestination(arg0: Coord3D | null): void { return untranslated('ContainModuleInterface::setOverrideDestination = 0') }
  isDisplayedOnControlBar(): boolean { return untranslated('ContainModuleInterface::isDisplayedOnControlBar = 0') }
  getExtraSlotsInUse(): number { return untranslated('ContainModuleInterface::getExtraSlotsInUse = 0') }
  isKickOutOnCapture(): boolean { return untranslated('ContainModuleInterface::isKickOutOnCapture = 0') }
  iterateContained(func: ((...args: any[]) => any) | null, userData: void | null, reverse: boolean): void { return untranslated('ContainModuleInterface::iterateContained = 0') }
  getContainCount(): number { return untranslated('ContainModuleInterface::getContainCount = 0') }
  getContainedItemsList(): (Object | null)[] | null { return untranslated('ContainModuleInterface::getContainedItemsList = 0') }
  friend_getRider(): Object | null { return untranslated('ContainModuleInterface::friend_getRider = 0') }
  getContainedItemsMass(): number { return untranslated('ContainModuleInterface::getContainedItemsMass = 0') }
  getStealthUnitsContained(): number { return untranslated('ContainModuleInterface::getStealthUnitsContained = 0') }
  calcBestGarrisonPosition(sourcePos: Coord3D | null, targetPos: Coord3D | null): boolean { return untranslated('ContainModuleInterface::calcBestGarrisonPosition = 0') }
  attemptBestFirePointPosition(source: Object | null, weapon: Weapon | null, victim: Object | null): boolean { return untranslated('ContainModuleInterface::attemptBestFirePointPosition = 0') }
  attemptBestFirePointPosition_Object_Weapon_Coord3D(source: Object | null, weapon: Weapon | null, targetPos: Coord3D | null): boolean { return untranslated('ContainModuleInterface::attemptBestFirePointPosition(Object *, Weapon *, const Coord3D *) = 0') }
  getPlayerWhoEntered(): number { return untranslated('ContainModuleInterface::getPlayerWhoEntered = 0') }
  processDamageToContained(percentDamage: number): void { return untranslated('ContainModuleInterface::processDamageToContained = 0') }
  getClosestRider(pos: Coord3D | null): Object | null { return untranslated('ContainModuleInterface::getClosestRider = 0') }
  enableLoadSounds(enable: boolean): void { return untranslated('ContainModuleInterface::enableLoadSounds = 0') }
  setEvacDisposition(disp: EvacDisposition): void { return untranslated('ContainModuleInterface::setEvacDisposition = 0') }
  isWeaponBonusPassedToPassengers(): boolean { return untranslated('ContainModuleInterface::isWeaponBonusPassedToPassengers = 0') }
  getWeaponBonusPassedToPassengers(): number { return untranslated('ContainModuleInterface::getWeaponBonusPassedToPassengers = 0') }
  getContainerPipsToShow(numTotal: Ref<number>, numFull: Ref<number>): boolean { return untranslated('ContainModuleInterface::getContainerPipsToShow') }
}
