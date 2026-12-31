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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Module/OpenContain.h. Take this line away when the file is translated.

import { type AudioEventRTS, BodyDamageType, CollideModuleInterface, CommandSourceType, ContainModuleInterface, Coord3D, DamageInfo, DamageModuleInterface, DieModuleInterface, DieMuxData, EvacDisposition, ExitDoorType, ExitInterface, INI, KindOfMaskType, Matrix3D, ModelConditionFlags, Module, ModuleData, MultiIniFieldParse, NameKeyType, Object, ObjectEnterExitType, ObjectID, Player, Thing, ThingTemplate, UpdateModule, UpdateModuleData, UpdateSleepTime, Weapon, Xfer, blank, mixin, untranslated } from './all.ts'

export class OpenContainModuleData extends UpdateModuleData {
  m_dieMuxData: DieMuxData = blank(() => new DieMuxData())
  m_containMax: number = 0
  m_enterSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_exitSound: AudioEventRTS = null as unknown as AudioEventRTS
  m_passengersAllowedToFire: boolean = false
  m_passengersInTurret: boolean = false
  m_numberOfExitPaths: number = 0
  m_damagePercentageToUnits: number = 0
  m_isBurnedDeathToUnits: boolean = false
  m_doorOpenTime: number = 0
  m_allowInsideKindOf: KindOfMaskType = null as unknown as KindOfMaskType
  m_forbidInsideKindOf: KindOfMaskType = null as unknown as KindOfMaskType
  m_weaponBonusPassedToPassengers: boolean = false
  m_allowAlliesInside: boolean = false
  m_allowEnemiesInside: boolean = false
  m_allowNeutralInside: boolean = false
  constructor() { super(...([] as unknown as ConstructorParameters<typeof UpdateModuleData>));  }
  static override buildFieldParse(p: MultiIniFieldParse): void { return untranslated('OpenContainModuleData::buildFieldParse') }
}

export interface OpenContain extends ContainModuleInterface, ExitInterface {}
export class OpenContain extends UpdateModule implements ContainModuleInterface, CollideModuleInterface, DieModuleInterface, DamageModuleInterface, ExitInterface {
  m_containList: (Object | null)[] = []
  m_containListSize: number = 0
  m_objectEnterExitInfo: Map<ObjectID, ObjectEnterExitType> = new Map()
  m_stealthUnitsContained: number = 0
  m_whichExitPath: number = 0
  m_doorCloseCountdown: number = 0
  m_xferContainIDList: (ObjectID)[] = []
  m_playerEnteredMask: number = 0
  m_lastUnloadSoundFrame: number = 0
  m_lastLoadSoundFrame: number = 0
  m_conditionState: ModelConditionFlags = null as unknown as ModelConditionFlags
  m_firePoints: (Matrix3D)[] = Array.from({ length: 32 }, () => blank(() => new Matrix3D()))
  m_firePointStart: number = 0
  m_firePointNext: number = 0
  m_firePointSize: number = 0
  m_noFirePointsInArt: boolean = false
  m_rallyPoint: Coord3D = blank(() => new Coord3D())
  m_rallyPointExists: boolean = false
  m_loadSoundsEnabled: boolean = false
  m_passengerAllowedToFire: boolean = false
  constructor(thing: Thing | null, moduleData: ModuleData | null) { super(...([] as unknown as ConstructorParameters<typeof UpdateModule>)); untranslated('OpenContain::OpenContain') }
  override destroy(): void { return untranslated('OpenContain::~OpenContain') }
  static friend_newModuleInstance(thing: Thing | null, moduleData: ModuleData | null): Module | null { return untranslated('OpenContain::friend_newModuleInstance') }
  override getModuleNameKey(): NameKeyType { return untranslated('OpenContain::getModuleNameKey') }
  override crc(xfer: Xfer | null): void { return untranslated('OpenContain::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('OpenContain::xfer') }
  override loadPostProcess(): void { return untranslated('OpenContain::loadPostProcess') }
  getOpenContainModuleData(): OpenContainModuleData | null { return untranslated('OpenContain::getOpenContainModuleData') }
  static override friend_newModuleData(ini: INI | null): ModuleData | null { return untranslated('OpenContain::friend_newModuleData') }
  override getContain(): ContainModuleInterface | null { return untranslated('OpenContain::getContain') }
  override getCollide(): CollideModuleInterface | null { return untranslated('OpenContain::getCollide') }
  override getDie(): DieModuleInterface | null { return untranslated('OpenContain::getDie') }
  override getDamage(): DamageModuleInterface | null { return untranslated('OpenContain::getDamage') }
  static override getInterfaceMask(): number { return untranslated('OpenContain::getInterfaceMask') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('OpenContain::onDie') }
  override onDelete(): void { return untranslated('OpenContain::onDelete') }
  override onCapture(oldOwner: Player | null, newOwner: Player | null): void { return untranslated('OpenContain::onCapture') }
  onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void { return untranslated('OpenContain::onCollide') }
  wouldLikeToCollideWith(other: Object | null): boolean { return untranslated('OpenContain::wouldLikeToCollideWith') }
  isCarBombCrateCollide(): boolean { return untranslated('OpenContain::isCarBombCrateCollide') }
  isHijackedVehicleCrateCollide(): boolean { return untranslated('OpenContain::isHijackedVehicleCrateCollide') }
  isRailroad(): boolean { return untranslated('OpenContain::isRailroad') }
  isSalvageCrateCollide(): boolean { return untranslated('OpenContain::isSalvageCrateCollide') }
  isSabotageBuildingCrateCollide(): boolean { return untranslated('OpenContain::isSabotageBuildingCrateCollide') }
  override update(): UpdateSleepTime { return untranslated('OpenContain::update') }
  asOpenContain(): OpenContain | null { return untranslated('OpenContain::asOpenContain') }
  onDamage(damageInfo: DamageInfo | null): void { return untranslated('OpenContain::onDamage') }
  onHealing(damageInfo: DamageInfo | null): void { return untranslated('OpenContain::onHealing') }
  onBodyDamageStateChange(damageInfo: DamageInfo | null, oldState: BodyDamageType, newState: BodyDamageType): void { return untranslated('OpenContain::onBodyDamageStateChange') }
  containReactToTransformChange(): void { return untranslated('OpenContain::containReactToTransformChange') }
  calcBestGarrisonPosition(sourcePos: Coord3D | null, targetPos: Coord3D | null): boolean { return untranslated('OpenContain::calcBestGarrisonPosition') }
  attemptBestFirePointPosition(source: Object | null, weapon: Weapon | null, victim: Object | null): boolean { return untranslated('OpenContain::attemptBestFirePointPosition') }
  attemptBestFirePointPosition_Object_Weapon_Coord3D(source: Object | null, weapon: Weapon | null, targetPos: Coord3D | null): boolean { return untranslated('OpenContain::attemptBestFirePointPosition(Object *, Weapon *, const Coord3D *)') }
  clientVisibleContainedFlashAsSelected(): void { return untranslated('OpenContain::clientVisibleContainedFlashAsSelected') }
  getApparentControllingPlayer(observingPlayer: Player | null): Player | null { return untranslated('OpenContain::getApparentControllingPlayer') }
  recalcApparentControllingPlayer(): void { return untranslated('OpenContain::recalcApparentControllingPlayer') }
  onContaining(obj: Object | null, wasSelected: boolean): void { return untranslated('OpenContain::onContaining') }
  onRemoving(obj: Object | null): void { return untranslated('OpenContain::onRemoving') }
  onSelling(): void { return untranslated('OpenContain::onSelling') }
  orderAllPassengersToExit(commandSource: CommandSourceType, instantly: boolean): void { return untranslated('OpenContain::orderAllPassengersToExit') }
  orderAllPassengersToIdle(commandSource: CommandSourceType): void { return untranslated('OpenContain::orderAllPassengersToIdle') }
  orderAllPassengersToHackInternet(arg0: CommandSourceType): void { return untranslated('OpenContain::orderAllPassengersToHackInternet') }
  markAllPassengersDetected(): void { return untranslated('OpenContain::markAllPassengersDetected') }
  isValidContainerFor(obj: Object | null, checkCapacity: boolean): boolean { return untranslated('OpenContain::isValidContainerFor') }
  addToContain(obj: Object | null): void { return untranslated('OpenContain::addToContain') }
  addToContainList(obj: Object | null): void { return untranslated('OpenContain::addToContainList') }
  removeFromContain(obj: Object | null, exposeStealthUnits?: boolean): void { return untranslated('OpenContain::removeFromContain') }
  removeAllContained(exposeStealthUnits?: boolean): void { return untranslated('OpenContain::removeAllContained') }
  killAllContained(): void { return untranslated('OpenContain::killAllContained') }
  harmAndForceExitAllContained(info: DamageInfo | null): void { return untranslated('OpenContain::harmAndForceExitAllContained') }
  isEnclosingContainerFor(obj: Object | null): boolean { return untranslated('OpenContain::isEnclosingContainerFor') }
  isPassengerAllowedToFire(id?: ObjectID): boolean { return untranslated('OpenContain::isPassengerAllowedToFire') }
  setPassengerAllowedToFire(permission?: boolean): void { return untranslated('OpenContain::setPassengerAllowedToFire') }
  setOverrideDestination(arg0: Coord3D | null): void { return untranslated('OpenContain::setOverrideDestination') }
  isDisplayedOnControlBar(): boolean { return untranslated('OpenContain::isDisplayedOnControlBar') }
  getExtraSlotsInUse(): number { return untranslated('OpenContain::getExtraSlotsInUse') }
  isKickOutOnCapture(): boolean { return untranslated('OpenContain::isKickOutOnCapture') }
  iterateContained(func: ((...args: any[]) => any) | null, userData: void | null, reverse: boolean): void { return untranslated('OpenContain::iterateContained') }
  getContainCount(): number { return untranslated('OpenContain::getContainCount') }
  getContainedItemsList(): (Object | null)[] | null { return untranslated('OpenContain::getContainedItemsList') }
  friend_getRider(): Object | null { return untranslated('OpenContain::friend_getRider') }
  getContainedItemsMass(): number { return untranslated('OpenContain::getContainedItemsMass') }
  getStealthUnitsContained(): number { return untranslated('OpenContain::getStealthUnitsContained') }
  getPlayerWhoEntered(): number { return untranslated('OpenContain::getPlayerWhoEntered') }
  getContainMax(): number { return untranslated('OpenContain::getContainMax') }
  isExitBusy(): boolean { return untranslated('OpenContain::isExitBusy') }
  reserveDoorForExit(objType: ThingTemplate | null, specificObject: Object | null): ExitDoorType { return untranslated('OpenContain::reserveDoorForExit') }
  exitObjectViaDoor(newObj: Object | null, exitDoor: ExitDoorType): void { return untranslated('OpenContain::exitObjectViaDoor') }
  exitObjectInAHurry(newObj: Object | null): void { return untranslated('OpenContain::exitObjectInAHurry') }
  unreserveDoorForExit(exitDoor: ExitDoorType): void { return untranslated('OpenContain::unreserveDoorForExit') }
  exitObjectByBudding(newObj: Object | null, budHost: Object | null): void { return untranslated('OpenContain::exitObjectByBudding') }
  setRallyPoint(pos: Coord3D | null): void { return untranslated('OpenContain::setRallyPoint') }
  getRallyPoint(): Coord3D | null { return untranslated('OpenContain::getRallyPoint') }
  getExitPosition(exitPosition: Coord3D): boolean { return untranslated('OpenContain::getExitPosition') }
  getNaturalRallyPoint(rallyPoint: Coord3D, offset?: boolean): boolean { return untranslated('OpenContain::getNaturalRallyPoint') }
  getContainExitInterface(): ExitInterface | null { return untranslated('OpenContain::getContainExitInterface') }
  isGarrisonable(): boolean { return untranslated('OpenContain::isGarrisonable') }
  isBustable(): boolean { return untranslated('OpenContain::isBustable') }
  isHealContain(): boolean { return untranslated('OpenContain::isHealContain') }
  isTunnelContain(): boolean { return untranslated('OpenContain::isTunnelContain') }
  isRiderChangeContain(): boolean { return untranslated('OpenContain::isRiderChangeContain') }
  isSpecialZeroSlotContainer(): boolean { return untranslated('OpenContain::isSpecialZeroSlotContainer') }
  isImmuneToClearBuildingAttacks(): boolean { return untranslated('OpenContain::isImmuneToClearBuildingAttacks') }
  isSpecialOverlordStyleContainer(): boolean { return untranslated('OpenContain::isSpecialOverlordStyleContainer') }
  isAnyRiderAttacking(): boolean { return untranslated('OpenContain::isAnyRiderAttacking') }
  onObjectWantsToEnterOrExit(obj: Object | null, wants: ObjectEnterExitType): void { return untranslated('OpenContain::onObjectWantsToEnterOrExit') }
  hasObjectsWantingToEnterOrExit(): boolean { return untranslated('OpenContain::hasObjectsWantingToEnterOrExit') }
  processDamageToContained(percentDamage: number): void { return untranslated('OpenContain::processDamageToContained') }
  isWeaponBonusPassedToPassengers(): boolean { return untranslated('OpenContain::isWeaponBonusPassedToPassengers') }
  getWeaponBonusPassedToPassengers(): number { return untranslated('OpenContain::getWeaponBonusPassedToPassengers') }
  enableLoadSounds(enable: boolean): void { return untranslated('OpenContain::enableLoadSounds') }
  getDamagePercentageToUnits(): number { return untranslated('OpenContain::getDamagePercentageToUnits') }
  getClosestRider(pos: Coord3D | null): Object | null { return untranslated('OpenContain::getClosestRider') }
  setEvacDisposition(disp: EvacDisposition): void { return untranslated('OpenContain::setEvacDisposition') }
  monitorConditionChanges(): void { return untranslated('OpenContain::monitorConditionChanges') }
  putObjAtNextFirePoint(obj: Object | null): void { return untranslated('OpenContain::putObjAtNextFirePoint') }
  redeployOccupants(): void { return untranslated('OpenContain::redeployOccupants') }
  getContainList(): (Object | null)[] { return untranslated('OpenContain::getContainList') }
  scatterToNearbyPosition(obj: Object | null): void { return untranslated('OpenContain::scatterToNearbyPosition') }
  removeFromContainViaIterator(it: unknown, exposeStealthUnits?: boolean): void { return untranslated('OpenContain::removeFromContainViaIterator') }
  removeFromPassengerViaIterator(it: unknown): void { return untranslated('OpenContain::removeFromPassengerViaIterator') }
  doLoadSound(): void { return untranslated('OpenContain::doLoadSound') }
  doUnloadSound(): void { return untranslated('OpenContain::doUnloadSound') }
  positionContainedObjectsRelativeToContainer(): void { return untranslated('OpenContain::positionContainedObjectsRelativeToContainer') }
  addOrRemoveObjFromWorld(obj: Object | null, add: boolean): void { return untranslated('OpenContain::addOrRemoveObjFromWorld') }
  killRidersWhoAreNotFreeToExit(): void { return untranslated('OpenContain::killRidersWhoAreNotFreeToExit') }
  pruneDeadWanters(): void { return untranslated('OpenContain::pruneDeadWanters') }
}
mixin(OpenContain, ContainModuleInterface)
mixin(OpenContain, ExitInterface)
