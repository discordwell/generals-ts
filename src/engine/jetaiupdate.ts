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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/JetAIUpdate.h. Take this line away when the file is translated.

import { AICommandParms, AICommandParmsStorage, AICommandType, AIStateMachine, AIUpdateInterface, AIUpdateModuleData, type AudioEventRTS, CommandSourceType, Coord3D, Drawable, INI, JetAIUpdate_FlagType, LocomotorSetType, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectID, Thing, UpdateSleepTime, Xfer, blank, untranslated } from './all.ts'

export class JetAIUpdateModuleData extends AIUpdateModuleData {
  m_outOfAmmoDamagePerSecond: number = 0
  m_takeoffDistForMaxLift: number = 0
  m_minHeight: number = 0
  m_parkingOffset: number = 0
  m_sneakyOffsetWhenAttacking: number = 0
  m_keepsParkingSpaceWhenAirborne: boolean = false
  m_needsRunway: boolean = false
  m_takeoffPause: number = 0
  m_attackingLoco: LocomotorSetType = 0 as LocomotorSetType
  m_returningLoco: LocomotorSetType = 0 as LocomotorSetType
  m_attackLocoPersistTime: number = 0
  m_attackersMissPersistTime: number = 0
  m_lockonTime: number = 0
  m_lockonCursor: string = ''
  m_lockonInitialDist: number = 0
  m_lockonFreq: number = 0
  m_lockonAngleSpin: number = 0
  m_lockonBlinky: number = 0
  m_returnToBaseIdleTime: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof AIUpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('JetAIUpdateModuleData::buildFieldParse') }
}

export class JetAIUpdate extends AIUpdateInterface {
  m_producerLocation: Coord3D = blank(() => new Coord3D())
  m_mostRecentCommand: AICommandParmsStorage = blank(() => new AICommandParmsStorage())
  m_afterburnerSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_attackLocoExpireFrame: number = 0
  m_attackersMissExpireFrame: number = 0
  m_returnToBaseFrame: number = 0
  m_targetedBy: (ObjectID)[] = []
  m_untargetableExpireFrame: number = 0
  m_lockonDrawable: Drawable | null = null
  m_flags: number = 0
  m_landingPosForHelipadStuff: Coord3D = blank(() => new Coord3D())
  m_enginesOn: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof AIUpdateInterface>)); untranslated('JetAIUpdate::JetAIUpdate') }
  override destroy(): void { return untranslated('JetAIUpdate::~JetAIUpdate') }
  static override friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('JetAIUpdate::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('JetAIUpdate::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('JetAIUpdate::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('JetAIUpdate::xfer') }
  override loadPostProcess(): void { return untranslated('JetAIUpdate::loadPostProcess') }
  getJetAIUpdateModuleData(): JetAIUpdateModuleData | null { return untranslated('JetAIUpdate::getJetAIUpdateModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('JetAIUpdate::friend_newModuleData') }
  override update(): UpdateSleepTime { return untranslated('JetAIUpdate::update') }
  override onObjectCreated(): void { return untranslated('JetAIUpdate::onObjectCreated') }
  override onDelete(): void { return untranslated('JetAIUpdate::onDelete') }
  override getJetAIUpdate(): JetAIUpdate | null { return untranslated('JetAIUpdate::getJetAIUpdate') }
  override aiDoCommand(parms: AICommandParms | null): void { return untranslated('JetAIUpdate::aiDoCommand') }
  override chooseLocomotorSet(wst: LocomotorSetType): boolean { return untranslated('JetAIUpdate::chooseLocomotorSet') }
  override setLocomotorGoalNone(): void { return untranslated('JetAIUpdate::setLocomotorGoalNone') }
  override isIdle(): boolean { return untranslated('JetAIUpdate::isIdle') }
  override isTaxiingToParking(): boolean { return untranslated('JetAIUpdate::isTaxiingToParking') }
  isReloading(): boolean { return untranslated('JetAIUpdate::isReloading') }
  override isAllowedToMoveAwayFromUnit(): boolean { return untranslated('JetAIUpdate::isAllowedToMoveAwayFromUnit') }
  override getSneakyTargetingOffset(offset: Coord3D | null): boolean { return untranslated('JetAIUpdate::getSneakyTargetingOffset') }
  override addTargeter(id: ObjectID, add: boolean): void { return untranslated('JetAIUpdate::addTargeter') }
  override isTemporarilyPreventingAimSuccess(): boolean { return untranslated('JetAIUpdate::isTemporarilyPreventingAimSuccess') }
  override isDoingGroundMovement(): boolean { return untranslated('JetAIUpdate::isDoingGroundMovement') }
  override notifyVictimIsDead(): void { return untranslated('JetAIUpdate::notifyVictimIsDead') }
  isOutOfSpecialReloadAmmo(): boolean { return untranslated('JetAIUpdate::isOutOfSpecialReloadAmmo') }
  friend_getProducerLocation(): Coord3D | null { return untranslated('JetAIUpdate::friend_getProducerLocation') }
  friend_getOutOfAmmoDamagePerSecond(): number { return untranslated('JetAIUpdate::friend_getOutOfAmmoDamagePerSecond') }
  friend_keepsParkingSpaceWhenAirborne(): boolean { return untranslated('JetAIUpdate::friend_keepsParkingSpaceWhenAirborne') }
  friend_needsRunway(): boolean { return untranslated('JetAIUpdate::friend_needsRunway') }
  friend_getTakeoffDistForMaxLift(): number { return untranslated('JetAIUpdate::friend_getTakeoffDistForMaxLift') }
  friend_getMinHeight(): number { return untranslated('JetAIUpdate::friend_getMinHeight') }
  friend_getParkingOffset(): number { return untranslated('JetAIUpdate::friend_getParkingOffset') }
  friend_getTakeoffPause(): number { return untranslated('JetAIUpdate::friend_getTakeoffPause') }
  friend_setGoalPath(path: (Coord3D)[] | null): void { return untranslated('JetAIUpdate::friend_setGoalPath') }
  friend_setTakeoffInProgress(v: boolean): void { return untranslated('JetAIUpdate::friend_setTakeoffInProgress') }
  friend_setLandingInProgress(v: boolean): void { return untranslated('JetAIUpdate::friend_setLandingInProgress') }
  friend_setTaxiInProgress(v: boolean): void { return untranslated('JetAIUpdate::friend_setTaxiInProgress') }
  friend_setUseSpecialReturnLoco(v: boolean): void { return untranslated('JetAIUpdate::friend_setUseSpecialReturnLoco') }
  friend_setAllowCircling(v: boolean): void { return untranslated('JetAIUpdate::friend_setAllowCircling') }
  friend_getLandingPosForHelipadStuff(): Coord3D { return untranslated('JetAIUpdate::friend_getLandingPosForHelipadStuff') }
  friend_enableAfterburners(v: boolean): void { return untranslated('JetAIUpdate::friend_enableAfterburners') }
  friend_setAllowAirLoco(a: boolean): void { return untranslated('JetAIUpdate::friend_setAllowAirLoco') }
  friend_isTakeoffOrLandingInProgress(): boolean { return untranslated('JetAIUpdate::friend_isTakeoffOrLandingInProgress') }
  friend_addWaypointToGoalPath(pos: Coord3D): void { return untranslated('JetAIUpdate::friend_addWaypointToGoalPath') }
  friend_getPendingCommandType(): AICommandType { return untranslated('JetAIUpdate::friend_getPendingCommandType') }
  friend_purgePendingCommand(): void { return untranslated('JetAIUpdate::friend_purgePendingCommand') }
  override makeStateMachine(): AIStateMachine | null { return untranslated('JetAIUpdate::makeStateMachine') }
  override privateFollowPath(path: (Coord3D)[] | null, ignoreObject: Object | null, cmdSource: CommandSourceType, exitProduction: boolean): void { return untranslated('JetAIUpdate::privateFollowPath') }
  override privateFollowPathAppend(pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('JetAIUpdate::privateFollowPathAppend') }
  override privateEnter(obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('JetAIUpdate::privateEnter') }
  override privateGetRepaired(repairDepot: Object | null, cmdSource: CommandSourceType): void { return untranslated('JetAIUpdate::privateGetRepaired') }
  pruneDeadTargeters(): void { return untranslated('JetAIUpdate::pruneDeadTargeters') }
  positionLockon(): void { return untranslated('JetAIUpdate::positionLockon') }
  override getTreatAsAircraftForLocoDistToGoal(): boolean { return untranslated('JetAIUpdate::getTreatAsAircraftForLocoDistToGoal') }
  isParkedAt(obj: Object | null): boolean { return untranslated('JetAIUpdate::isParkedAt') }
  getProducerLocation(): void { return untranslated('JetAIUpdate::getProducerLocation') }
  buildLockonDrawableIfNecessary(): void { return untranslated('JetAIUpdate::buildLockonDrawableIfNecessary') }
  doLandingCommand(airfield: Object | null, cmdSource: CommandSourceType): void { return untranslated('JetAIUpdate::doLandingCommand') }
  getFlag(f: JetAIUpdate_FlagType): boolean { return untranslated('JetAIUpdate::getFlag') }
  setFlag(f: JetAIUpdate_FlagType, v: boolean): void { return untranslated('JetAIUpdate::setFlag') }
}
