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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/ActionManager.h. Take this line away when the file is translated.

import { AbleToAttackType, CanAttackResult, CanEnterType, CommandSourceType, Coord3D, Object, Player, SpecialPowerTemplate, SpecialPowerType, SubsystemInterface, WeaponSlotType, untranslated } from './all.ts'

export class ActionManager extends SubsystemInterface {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  override destroy(): void { return untranslated('ActionManager::~ActionManager') }
  override init(): void { return untranslated('ActionManager::init') }
  override reset(): void { return untranslated('ActionManager::reset') }
  override update(): void { return untranslated('ActionManager::update') }
  canGetRepairedAt(obj: Object | null, repairDest: Object | null, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canGetRepairedAt') }
  canTransferSuppliesAt(obj: Object | null, transferDest: Object | null): boolean { return untranslated('ActionManager::canTransferSuppliesAt') }
  canDockAt(obj: Object | null, dockDest: Object | null, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canDockAt') }
  canGetHealedAt(obj: Object | null, healDest: Object | null, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canGetHealedAt') }
  canRepairObject(obj: Object | null, objectToRepair: Object | null, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canRepairObject') }
  canResumeConstructionOf(obj: Object | null, objectBeingConstructed: Object | null, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canResumeConstructionOf') }
  canEnterObject(obj: Object | null, objectToEnter: Object | null, commandSource: CommandSourceType, mode: CanEnterType): boolean { return untranslated('ActionManager::canEnterObject') }
  getCanAttackObject(obj: Object | null, objectToAttack: Object | null, commandSource: CommandSourceType, attackType: AbleToAttackType): CanAttackResult { return untranslated('ActionManager::getCanAttackObject') }
  canConvertObjectToCarBomb(obj: Object | null, objectToConvert: Object | null, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canConvertObjectToCarBomb') }
  canHijackVehicle(obj: Object | null, ObjectToHijack: Object | null, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canHijackVehicle') }
  canSabotageBuilding(obj: Object | null, objectToSabotage: Object | null, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canSabotageBuilding') }
  canCaptureBuilding(obj: Object | null, objectToCapture: Object | null, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canCaptureBuilding') }
  canDisableVehicleViaHacking(obj: Object | null, objectToHack: Object | null, commandSource: CommandSourceType, checkSourceRequirements?: boolean): boolean { return untranslated('ActionManager::canDisableVehicleViaHacking') }
  canStealCashViaHacking(obj: Object | null, objectToHack: Object | null, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canStealCashViaHacking') }
  canSnipeVehicle(obj: Object | null, objectToSnipe: Object | null, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canSnipeVehicle') }
  canBribeUnit(obj: Object | null, objectToBribe: Object | null, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canBribeUnit') }
  canCutBuildingPower(obj: Object | null, building: Object | null, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canCutBuildingPower') }
  canDisableBuildingViaHacking(obj: Object | null, objectToHack: Object | null, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canDisableBuildingViaHacking') }
  canDoSpecialPowerAtLocation(obj: Object | null, loc: Coord3D | null, commandSource: CommandSourceType, spTemplate: SpecialPowerTemplate | null, objectInWay: Object | null, commandOptions: number, checkSourceRequirements?: boolean): boolean { return untranslated('ActionManager::canDoSpecialPowerAtLocation') }
  canDoSpecialPowerAtObject(obj: Object | null, target: Object | null, commandSource: CommandSourceType, spTemplate: SpecialPowerTemplate | null, commandOptions: number, checkSourceRequirements?: boolean): boolean { return untranslated('ActionManager::canDoSpecialPowerAtObject') }
  canDoSpecialPower(obj: Object | null, spTemplate: SpecialPowerTemplate | null, commandSource: CommandSourceType, commandOptions: number, checkSourceRequirements?: boolean): boolean { return untranslated('ActionManager::canDoSpecialPower') }
  canMakeObjectDefector(obj: Object | null, objectToMakeDefector: Object | null, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canMakeObjectDefector') }
  canFireWeaponAtLocation(obj: Object | null, loc: Coord3D | null, commandSource: CommandSourceType, slot: WeaponSlotType, objectInWay: Object | null): boolean { return untranslated('ActionManager::canFireWeaponAtLocation') }
  canFireWeaponAtObject(obj: Object | null, target: Object | null, commandSource: CommandSourceType, slot: WeaponSlotType): boolean { return untranslated('ActionManager::canFireWeaponAtObject') }
  canFireWeapon(obj: Object | null, slot: WeaponSlotType, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canFireWeapon') }
  canGarrison(obj: Object | null, target: Object | null, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canGarrison') }
  canOverrideSpecialPowerDestination(obj: Object | null, loc: Coord3D | null, spType: SpecialPowerType, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canOverrideSpecialPowerDestination') }
  canPlayerGarrison(player: Player | null, target: Object | null, commandSource: CommandSourceType): boolean { return untranslated('ActionManager::canPlayerGarrison') }
}
