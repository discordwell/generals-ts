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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/Object.h. Take this line away when the file is translated.

import { AIGroup, AIUpdateInterface, AbleToAttackType, ArmorSetType, BehaviorModule, BodyModuleInterface, CanAttackResult, CommandButton, CommandSourceType, ContainModuleInterface, Coord2D, Coord3D, CountermeasuresBehaviorInterface, CrushSquishTestType, DamageInfo, DamageInfoInput, DamageModule, DamageType, DeathType, Dict, DisabledMaskType, DisabledType, DockUpdateInterface, Drawable, ExitInterface, ExperienceTracker, FiringTracker, FormationID, GeometryInfo, ICoord3D, Matrix3D, ModelConditionFlagType, ModelConditionFlags, Module, NameKeyType, ObjectDefectionHelper, ObjectID, ObjectRepulsorHelper, ObjectSMCHelper, ObjectScriptStatusBit, ObjectShroudStatus, ObjectStatusMaskType, ObjectStatusTypes, ObjectWeaponStatusHelper, PartitionData, PathfindLayerEnum, PhysicsBehavior, Player, PolygonTrigger, ProductionUpdateInterface, ProjectileUpdateInterface, RadarObject, RadarPriorityType, type Ref, Relationship, SightingInfo, Snapshot, SpawnBehaviorInterface, SpecialAbilityUpdate, SpecialPowerCompletionDie, SpecialPowerMaskType, SpecialPowerModuleInterface, SpecialPowerTemplate, SpecialPowerType, SpecialPowerUpdateInterface, StatusDamageHelper, StealthUpdate, SubdualDamageHelper, Team, TempWeaponBonusHelper, Thing, ThingTemplate, UpdateModule, UpgradeMaskType, type UpgradeTemplate, VeterancyLevel, Waypoint, Weapon, WeaponBonusConditionType, WeaponChoiceCriteria, WeaponLockType, WeaponSet, WeaponSetFlags, WeaponSetType, WeaponSlotType, WhichTurretType, Xfer, blank, untranslated } from './all.ts'

export class TTriggerInfo {
  pTrigger: PolygonTrigger | null = null
  entered: number = 0
  exited: number = 0
  isInside: number = 0
  padding: number = 0
  constructor() {  }
}

export class Object extends Thing implements Snapshot {
  m_id: ObjectID = 0 as ObjectID
  m_producerID: ObjectID = 0 as ObjectID
  m_builderID: ObjectID = 0 as ObjectID
  m_drawable: Drawable | null = null
  m_name: string = ''
  m_next: Object | null = null
  m_prev: Object | null = null
  m_status: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  m_geometryInfo: GeometryInfo = null as unknown as GeometryInfo
  m_group: AIGroup | null = null
  m_partitionLastLook: SightingInfo | null = null
  m_partitionRevealAllLastLook: SightingInfo | null = null
  m_visionSpiedBy: (number)[] = Array.from({ length: 16 }, () => 0)
  m_visionSpiedMask: number = 0
  m_partitionLastShroud: SightingInfo | null = null
  m_partitionLastThreat: SightingInfo | null = null
  m_partitionLastValue: SightingInfo | null = null
  m_visionRange: number = 0
  m_shroudClearingRange: number = 0
  m_shroudRange: number = 0
  m_disabledMask: DisabledMaskType = null as unknown as DisabledMaskType
  m_disabledTillFrame: (number)[] = Array.from({ length: 13 }, () => 0)
  m_smcUntil: number = 0
  m_repulsorHelper: ObjectRepulsorHelper | null = null
  m_smcHelper: ObjectSMCHelper | null = null
  m_wsHelper: ObjectWeaponStatusHelper | null = null
  m_defectionHelper: ObjectDefectionHelper | null = null
  m_statusDamageHelper: StatusDamageHelper | null = null
  m_subdualDamageHelper: SubdualDamageHelper | null = null
  m_tempWeaponBonusHelper: TempWeaponBonusHelper | null = null
  m_firingTracker: FiringTracker | null = null
  m_behaviors: BehaviorModule | null = null
  m_contain: ContainModuleInterface | null = null
  m_body: BodyModuleInterface | null = null
  m_stealth: StealthUpdate | null = null
  m_ai: AIUpdateInterface | null = null
  m_physics: PhysicsBehavior | null = null
  m_partitionData: PartitionData | null = null
  m_radarData: RadarObject | null = null
  m_experienceTracker: ExperienceTracker | null = null
  m_containedBy: Object | null = null
  m_xferContainedByID: ObjectID = 0 as ObjectID
  m_containedByFrame: number = 0
  m_constructionPercent: number = 0
  m_objectUpgradesCompleted: UpgradeMaskType = null as unknown as UpgradeMaskType
  m_team: Team | null = null
  m_originalTeamName: string = ''
  m_indicatorColor: number = 0
  m_healthBoxOffset: Coord3D = blank(() => new Coord3D())
  m_dlink_TeamMemberList: Object_DLINK_TeamMemberList = blank(() => new Object_DLINK_TeamMemberList())
  m_weaponSet: WeaponSet = blank(() => new WeaponSet())
  m_curWeaponSetFlags: WeaponSetFlags = null as unknown as WeaponSetFlags
  m_weaponBonusCondition: number = 0
  m_lastWeaponCondition: (number)[] = Array.from({ length: 3 }, () => 0)
  m_specialPowerBits: SpecialPowerMaskType = null as unknown as SpecialPowerMaskType
  m_soleHealingBenefactorID: ObjectID = 0 as ObjectID
  m_soleHealingBenefactorExpirationFrame: number = 0
  m_triggerInfo: (TTriggerInfo)[] = Array.from({ length: 5 }, () => blank(() => new TTriggerInfo()))
  m_enteredOrExitedFrame: number = 0
  m_iPos: ICoord3D = blank(() => new ICoord3D())
  m_layer: PathfindLayerEnum = 0 as PathfindLayerEnum
  m_destinationLayer: PathfindLayerEnum = 0 as PathfindLayerEnum
  m_formationID: FormationID = 0 as FormationID
  m_formationOffset: Coord2D = blank(() => new Coord2D())
  m_commandSetStringOverride: string = ''
  m_safeOcclusionFrame: number = 0
  m_isSelectable: boolean = false
  m_modulesReady: boolean = false
  m_scriptStatus: number = 0
  m_privateStatus: number = 0
  m_numTriggerAreasActive: number = 0
  m_singleUseCommandUsed: boolean = false
  m_isReceivingDifficultyBonus: boolean = false
  constructor(thing: ThingTemplate | null, objectStatusMask: ObjectStatusMaskType, team: Team | null) { super(...([] as unknown as ConstructorParameters<typeof Thing>)); untranslated('Object::Object') }
  override destroy(): void { return untranslated('Object::~Object') }
  initObject(): void { return untranslated('Object::initObject') }
  onDestroy(): void { return untranslated('Object::onDestroy') }
  getNextObject(): Object | null { return untranslated('Object::getNextObject') }
  updateObjValuesFromMapProperties(properties: Dict | null): void { return untranslated('Object::updateObjValuesFromMapProperties') }
  getID(): ObjectID { return untranslated('Object::getID') }
  friend_bindToDrawable(draw: Drawable | null): void { return untranslated('Object::friend_bindToDrawable') }
  getDrawable(): Drawable | null { return untranslated('Object::getDrawable') }
  getProducerID(): ObjectID { return untranslated('Object::getProducerID') }
  setProducer(obj: Object | null): void { return untranslated('Object::setProducer') }
  getBuilderID(): ObjectID { return untranslated('Object::getBuilderID') }
  setBuilder(obj: Object | null): void { return untranslated('Object::setBuilder') }
  enterGroup(group: AIGroup | null): void { return untranslated('Object::enterGroup') }
  leaveGroup(): void { return untranslated('Object::leaveGroup') }
  getGroup(): AIGroup | null { return untranslated('Object::getGroup') }
  isMobile(): boolean { return untranslated('Object::isMobile') }
  isAbleToAttack(): boolean { return untranslated('Object::isAbleToAttack') }
  maskObject(mask: boolean): void { return untranslated('Object::maskObject') }
  checkAndDetonateBoobyTrap(victim: Object | null): boolean { return untranslated('Object::checkAndDetonateBoobyTrap') }
  isDestroyed(): boolean { return untranslated('Object::isDestroyed') }
  isAirborneTarget(): boolean { return untranslated('Object::isAirborneTarget') }
  isUsingAirborneLocomotor(): boolean { return untranslated('Object::isUsingAirborneLocomotor') }
  onCapture(oldOwner: Player | null, newOwner: Player | null): void { return untranslated('Object::onCapture') }
  onDie(damageInfo: DamageInfo | null): void { return untranslated('Object::onDie') }
  attemptDamage(damageInfo: DamageInfo | null): void { return untranslated('Object::attemptDamage') }
  attemptHealing(amount: number, source: Object | null): void { return untranslated('Object::attemptHealing') }
  attemptHealingFromSoleBenefactor(amount: number, source: Object | null, duration: number): boolean { return untranslated('Object::attemptHealingFromSoleBenefactor') }
  getSoleHealingBenefactor(): ObjectID { return untranslated('Object::getSoleHealingBenefactor') }
  estimateDamage(damageInfo: DamageInfoInput): number { return untranslated('Object::estimateDamage') }
  kill(damageType?: DamageType, deathType?: DeathType): void { return untranslated('Object::kill') }
  healCompletely(): void { return untranslated('Object::healCompletely') }
  notifySubdualDamage(amount: number): void { return untranslated('Object::notifySubdualDamage') }
  doStatusDamage(status: ObjectStatusTypes, duration: number): void { return untranslated('Object::doStatusDamage') }
  doTempWeaponBonus(status: WeaponBonusConditionType, duration: number): void { return untranslated('Object::doTempWeaponBonus') }
  scoreTheKill(victim: Object | null): void { return untranslated('Object::scoreTheKill') }
  onVeterancyLevelChanged(oldLevel: VeterancyLevel, newLevel: VeterancyLevel, provideFeedback?: boolean): void { return untranslated('Object::onVeterancyLevelChanged') }
  getExperienceTracker(): ExperienceTracker | null { return untranslated('Object::getExperienceTracker') }
  getVeterancyLevel(): VeterancyLevel { return untranslated('Object::getVeterancyLevel') }
  getName(): string { return untranslated('Object::getName') }
  setName(newName: string): void { return untranslated('Object::setName') }
  getTeam(): Team | null { return untranslated('Object::getTeam') }
  restoreOriginalTeam(): void { return untranslated('Object::restoreOriginalTeam') }
  setTeam(team: Team | null): void { return untranslated('Object::setTeam') }
  setTemporaryTeam(team: Team | null): void { return untranslated('Object::setTemporaryTeam') }
  getControllingPlayer(): Player | null { return untranslated('Object::getControllingPlayer') }
  getRelationship(that: Object | null): Relationship { return untranslated('Object::getRelationship') }
  getIndicatorColor(): number { return untranslated('Object::getIndicatorColor') }
  getNightIndicatorColor(): number { return untranslated('Object::getNightIndicatorColor') }
  hasCustomIndicatorColor(): boolean { return untranslated('Object::hasCustomIndicatorColor') }
  setCustomIndicatorColor(c: number): void { return untranslated('Object::setCustomIndicatorColor') }
  removeCustomIndicatorColor(): void { return untranslated('Object::removeCustomIndicatorColor') }
  isLocallyControlled(): boolean { return untranslated('Object::isLocallyControlled') }
  isNeutralControlled(): boolean { return untranslated('Object::isNeutralControlled') }
  getIsUndetectedDefector(): boolean { return untranslated('Object::getIsUndetectedDefector') }
  friend_setUndetectedDefector(status: boolean): void { return untranslated('Object::friend_setUndetectedDefector') }
  isOffMap(): boolean { return untranslated('Object::isOffMap') }
  isCaptured(): boolean { return untranslated('Object::isCaptured') }
  setCaptured(isCaptured: boolean): void { return untranslated('Object::setCaptured') }
  getGeometryInfo(): GeometryInfo { return untranslated('Object::getGeometryInfo') }
  setGeometryInfo(geom: GeometryInfo): void { return untranslated('Object::setGeometryInfo') }
  setGeometryInfoZ(newZ: number): void { return untranslated('Object::setGeometryInfoZ') }
  onCollide(other: Object | null, loc: Coord3D | null, normal: Coord3D | null): void { return untranslated('Object::onCollide') }
  getCarrierDeckHeight(): number { return untranslated('Object::getCarrierDeckHeight') }
  areModulesReady(): boolean { return untranslated('Object::areModulesReady') }
  getBehaviorModules(): BehaviorModule[] { return untranslated('Object::getBehaviorModules') }
  getBodyModule(): BodyModuleInterface | null { return untranslated('Object::getBodyModule') }
  getContain(): ContainModuleInterface | null { return untranslated('Object::getContain') }
  getStealth(): StealthUpdate | null { return untranslated('Object::getStealth') }
  getSpawnBehaviorInterface(): SpawnBehaviorInterface | null { return untranslated('Object::getSpawnBehaviorInterface') }
  getProjectileUpdateInterface(): ProjectileUpdateInterface | null { return untranslated('Object::getProjectileUpdateInterface') }
  getAIUpdateInterface(): AIUpdateInterface | null { return untranslated('Object::getAIUpdateInterface') }
  getAI(): AIUpdateInterface | null { return untranslated('Object::getAI') }
  getPhysics(): PhysicsBehavior | null { return untranslated('Object::getPhysics') }
  topple(toppleDirection: Coord3D | null, toppleSpeed: number, options: number): void { return untranslated('Object::topple') }
  findUpdateModule(key: NameKeyType): UpdateModule | null { return untranslated('Object::findUpdateModule') }
  findDamageModule(key: NameKeyType): DamageModule | null { return untranslated('Object::findDamageModule') }
  isSalvageCrate(): boolean { return untranslated('Object::isSalvageCrate') }
  getProductionUpdateInterface(): ProductionUpdateInterface | null { return untranslated('Object::getProductionUpdateInterface') }
  getDockUpdateInterface(): DockUpdateInterface | null { return untranslated('Object::getDockUpdateInterface') }
  findSpecialPowerModuleInterface(type: SpecialPowerType): SpecialPowerModuleInterface | null { return untranslated('Object::findSpecialPowerModuleInterface') }
  findAnyShortcutSpecialPowerModuleInterface(): SpecialPowerModuleInterface | null { return untranslated('Object::findAnyShortcutSpecialPowerModuleInterface') }
  findSpecialAbilityUpdate(type: SpecialPowerType): SpecialAbilityUpdate | null { return untranslated('Object::findSpecialAbilityUpdate') }
  findSpecialPowerCompletionDie(): SpecialPowerCompletionDie | null { return untranslated('Object::findSpecialPowerCompletionDie') }
  findSpecialPowerWithOverridableDestinationActive(type?: SpecialPowerType): SpecialPowerUpdateInterface | null { return untranslated('Object::findSpecialPowerWithOverridableDestinationActive') }
  findSpecialPowerWithOverridableDestination(type?: SpecialPowerType): SpecialPowerUpdateInterface | null { return untranslated('Object::findSpecialPowerWithOverridableDestination') }
  getCountermeasuresBehaviorInterface(): CountermeasuresBehaviorInterface | null { return untranslated('Object::getCountermeasuresBehaviorInterface') }
  getStatusBits(): ObjectStatusMaskType { return untranslated('Object::getStatusBits') }
  testStatus(bit: ObjectStatusTypes): boolean { return untranslated('Object::testStatus') }
  setStatus(objectStatus: ObjectStatusMaskType, set?: boolean): void { return untranslated('Object::setStatus') }
  clearStatus(objectStatus: ObjectStatusMaskType): void { return untranslated('Object::clearStatus') }
  updateUpgradeModules(): void { return untranslated('Object::updateUpgradeModules') }
  getObjectCompletedUpgradeMask(): UpgradeMaskType { return untranslated('Object::getObjectCompletedUpgradeMask') }
  forceRefreshSubObjectUpgradeStatus(): void { return untranslated('Object::forceRefreshSubObjectUpgradeStatus') }
  testScriptStatusBit(b: ObjectScriptStatusBit): boolean { return untranslated('Object::testScriptStatusBit') }
  setScriptStatus(bit: ObjectScriptStatusBit, set?: boolean): void { return untranslated('Object::setScriptStatus') }
  clearScriptStatus(bit: ObjectScriptStatusBit): void { return untranslated('Object::clearScriptStatus') }
  setSelectable(selectable: boolean): void { return untranslated('Object::setSelectable') }
  isSelectable(): boolean { return untranslated('Object::isSelectable') }
  isMassSelectable(): boolean { return untranslated('Object::isMassSelectable') }
  setFormationID(id: FormationID): void { return untranslated('Object::setFormationID') }
  getFormationID(): FormationID { return untranslated('Object::getFormationID') }
  setFormationOffset(offset: Coord2D): void { return untranslated('Object::setFormationOffset') }
  getFormationOffset(offset: Coord2D | null): void { return untranslated('Object::getFormationOffset') }
  getHealthBoxPosition(pos: Coord3D): void { return untranslated('Object::getHealthBoxPosition') }
  getHealthBoxDimensions(healthBoxHeight: Ref<number>, healthBoxWidth: Ref<number>): boolean { return untranslated('Object::getHealthBoxDimensions') }
  isEffectivelyDead(): boolean { return untranslated('Object::isEffectivelyDead') }
  setEffectivelyDead(dead: boolean): void { return untranslated('Object::setEffectivelyDead') }
  markSingleUseCommandUsed(): void { return untranslated('Object::markSingleUseCommandUsed') }
  hasSingleUseCommandBeenUsed(): boolean { return untranslated('Object::hasSingleUseCommandBeenUsed') }
  canCrushOrSquish(otherObj: Object | null, testType?: CrushSquishTestType): boolean { return untranslated('Object::canCrushOrSquish') }
  getCrusherLevel(): number { return untranslated('Object::getCrusherLevel') }
  getCrushableLevel(): number { return untranslated('Object::getCrushableLevel') }
  hasUpgrade(upgradeT: UpgradeTemplate | null): boolean { return untranslated('Object::hasUpgrade') }
  affectedByUpgrade(upgradeT: UpgradeTemplate | null): boolean { return untranslated('Object::affectedByUpgrade') }
  giveUpgrade(upgradeT: UpgradeTemplate | null): void { return untranslated('Object::giveUpgrade') }
  removeUpgrade(upgradeT: UpgradeTemplate | null): void { return untranslated('Object::removeUpgrade') }
  hasCountermeasures(): boolean { return untranslated('Object::hasCountermeasures') }
  reportMissileForCountermeasures(missile: Object | null): void { return untranslated('Object::reportMissileForCountermeasures') }
  calculateCountermeasureToDivertTo(victim: Object): ObjectID { return untranslated('Object::calculateCountermeasureToDivertTo') }
  calcNaturalRallyPoint(pt: Coord2D | null): void { return untranslated('Object::calcNaturalRallyPoint') }
  setConstructionPercent(percent: number): void { return untranslated('Object::setConstructionPercent') }
  getConstructionPercent(): number { return untranslated('Object::getConstructionPercent') }
  setLayer(layer: PathfindLayerEnum): void { return untranslated('Object::setLayer') }
  getLayer(): PathfindLayerEnum { return untranslated('Object::getLayer') }
  setDestinationLayer(layer: PathfindLayerEnum): void { return untranslated('Object::setDestinationLayer') }
  getDestinationLayer(): PathfindLayerEnum { return untranslated('Object::getDestinationLayer') }
  prependToList(pListHead: Ref<Object | null>): void { return untranslated('Object::prependToList') }
  removeFromList(pListHead: Ref<Object | null>): void { return untranslated('Object::removeFromList') }
  isInList(pListHead: Ref<Object | null>): boolean { return untranslated('Object::isInList') }
  friend_deleteInstance(): void { return untranslated('Object::friend_deleteInstance') }
  friend_setPartitionData(pd: PartitionData | null): void { return untranslated('Object::friend_setPartitionData') }
  friend_getPartitionData(): PartitionData | null { return untranslated('Object::friend_getPartitionData') }
  friend_getConstPartitionData(): PartitionData | null { return untranslated('Object::friend_getConstPartitionData') }
  onPartitionCellChange(): void { return untranslated('Object::onPartitionCellChange') }
  handlePartitionCellMaintenance(): void { return untranslated('Object::handlePartitionCellMaintenance') }
  getVisionRange(): number { return untranslated('Object::getVisionRange') }
  setVisionRange(newVisionRange: number): void { return untranslated('Object::setVisionRange') }
  getShroudRange(): number { return untranslated('Object::getShroudRange') }
  setShroudRange(newShroudRange: number): void { return untranslated('Object::setShroudRange') }
  getShroudClearingRange(): number { return untranslated('Object::getShroudClearingRange') }
  setShroudClearingRange(newShroudClearingRange: number): void { return untranslated('Object::setShroudClearingRange') }
  setVisionSpied(setting: boolean, byWhom: number): void { return untranslated('Object::setVisionSpied') }
  friend_prepareForMapBoundaryAdjust(): void { return untranslated('Object::friend_prepareForMapBoundaryAdjust') }
  friend_notifyOfNewMapBoundary(): void { return untranslated('Object::friend_notifyOfNewMapBoundary') }
  friend_setRadarData(rd: RadarObject | null): void { return untranslated('Object::friend_setRadarData') }
  friend_getRadarData(): RadarObject | null { return untranslated('Object::friend_getRadarData') }
  getRadarPriority(): RadarPriorityType { return untranslated('Object::getRadarPriority') }
  getContainedBy(): Object | null { return untranslated('Object::getContainedBy') }
  getContainedByFrame(): number { return untranslated('Object::getContainedByFrame') }
  isContained(): boolean { return untranslated('Object::isContained') }
  onContainedBy(containedBy: Object | null): void { return untranslated('Object::onContainedBy') }
  onRemovedFrom(removedFrom: Object | null): void { return untranslated('Object::onRemovedFrom') }
  getTransportSlotCount(): number { return untranslated('Object::getTransportSlotCount') }
  friend_setContainedBy(containedBy: Object | null): void { return untranslated('Object::friend_setContainedBy') }
  getSpecialPowerModule(specialPowerTemplate: SpecialPowerTemplate | null): SpecialPowerModuleInterface | null { return untranslated('Object::getSpecialPowerModule') }
  doSpecialPower(specialPowerTemplate: SpecialPowerTemplate | null, commandOptions: number, forced?: boolean): void { return untranslated('Object::doSpecialPower') }
  doSpecialPowerAtObject(specialPowerTemplate: SpecialPowerTemplate | null, obj: Object | null, commandOptions: number, forced?: boolean): void { return untranslated('Object::doSpecialPowerAtObject') }
  doSpecialPowerAtLocation(specialPowerTemplate: SpecialPowerTemplate | null, loc: Coord3D | null, angle: number, commandOptions: number, forced?: boolean): void { return untranslated('Object::doSpecialPowerAtLocation') }
  doSpecialPowerUsingWaypoints(specialPowerTemplate: SpecialPowerTemplate | null, way: Waypoint | null, commandOptions: number, forced?: boolean): void { return untranslated('Object::doSpecialPowerUsingWaypoints') }
  doCommandButton(commandButton: CommandButton | null, cmdSource: CommandSourceType): void { return untranslated('Object::doCommandButton') }
  doCommandButtonAtObject(commandButton: CommandButton | null, obj: Object | null, cmdSource: CommandSourceType): void { return untranslated('Object::doCommandButtonAtObject') }
  doCommandButtonAtPosition(commandButton: CommandButton | null, pos: Coord3D | null, cmdSource: CommandSourceType): void { return untranslated('Object::doCommandButtonAtPosition') }
  doCommandButtonUsingWaypoints(commandButton: CommandButton | null, way: Waypoint | null, cmdSource: CommandSourceType): void { return untranslated('Object::doCommandButtonUsingWaypoints') }
  getCommandSetString(): string { return untranslated('Object::getCommandSetString') }
  setCommandSetStringOverride(newCommandSetString: string): void { return untranslated('Object::setCommandSetStringOverride') }
  canProduceUpgrade(upgrade: UpgradeTemplate | null): boolean { return untranslated('Object::canProduceUpgrade') }
  reloadAllAmmo(now: boolean): void { return untranslated('Object::reloadAllAmmo') }
  isOutOfAmmo(): boolean { return untranslated('Object::isOutOfAmmo') }
  hasAnyWeapon(): boolean { return untranslated('Object::hasAnyWeapon') }
  hasAnyDamageWeapon(): boolean { return untranslated('Object::hasAnyDamageWeapon') }
  hasWeaponToDealDamageType(typeToDeal: DamageType): boolean { return untranslated('Object::hasWeaponToDealDamageType') }
  getLargestWeaponRange(): number { return untranslated('Object::getLargestWeaponRange') }
  getMostPercentReadyToFireAnyWeapon(): number { return untranslated('Object::getMostPercentReadyToFireAnyWeapon') }
  getWeaponInWeaponSlot(wslot: WeaponSlotType): Weapon | null { return untranslated('Object::getWeaponInWeaponSlot') }
  getWeaponInWeaponSlotCommandSourceMask(wSlot: WeaponSlotType): number { return untranslated('Object::getWeaponInWeaponSlotCommandSourceMask') }
  isReloadTimeShared(): boolean { return untranslated('Object::isReloadTimeShared') }
  getCurrentWeapon(wslot?: Ref<WeaponSlotType> | null): Weapon | null { return untranslated('Object::getCurrentWeapon') }
  setFiringConditionForCurrentWeapon(): void { return untranslated('Object::setFiringConditionForCurrentWeapon') }
  adjustModelConditionForWeaponStatus(): void { return untranslated('Object::adjustModelConditionForWeaponStatus') }
  fireCurrentWeapon(target: Object | null): void { return untranslated('Object::fireCurrentWeapon') }
  fireCurrentWeapon_Coord3D(pos: Coord3D | null): void { return untranslated('Object::fireCurrentWeapon(const Coord3D *)') }
  preFireCurrentWeapon(victim: Object | null): void { return untranslated('Object::preFireCurrentWeapon') }
  getLastShotFiredFrame(): number { return untranslated('Object::getLastShotFiredFrame') }
  getLastVictimID(): ObjectID { return untranslated('Object::getLastVictimID') }
  findWaypointFollowingCapableWeapon(): Weapon | null { return untranslated('Object::findWaypointFollowingCapableWeapon') }
  getAmmoPipShowingInfo(numTotal: Ref<number>, numFull: Ref<number>): boolean { return untranslated('Object::getAmmoPipShowingInfo') }
  notifyFiringTrackerShotFired(weaponFired: Weapon | null, victimID: ObjectID): void { return untranslated('Object::notifyFiringTrackerShotFired') }
  getAbleToAttackSpecificObject(t: AbleToAttackType, target: Object | null, commandSource: CommandSourceType, specificSlot?: WeaponSlotType): CanAttackResult { return untranslated('Object::getAbleToAttackSpecificObject') }
  getAbleToUseWeaponAgainstTarget(attackType: AbleToAttackType, victim: Object | null, pos: Coord3D | null, commandSource: CommandSourceType, specificSlot?: WeaponSlotType): CanAttackResult { return untranslated('Object::getAbleToUseWeaponAgainstTarget') }
  chooseBestWeaponForTarget(target: Object | null, criteria: WeaponChoiceCriteria, cmdSource: CommandSourceType): boolean { return untranslated('Object::chooseBestWeaponForTarget') }
  setModelConditionState(a: ModelConditionFlagType): void { return untranslated('Object::setModelConditionState') }
  clearModelConditionState(a: ModelConditionFlagType): void { return untranslated('Object::clearModelConditionState') }
  clearAndSetModelConditionState(clr: ModelConditionFlagType, set: ModelConditionFlagType): void { return untranslated('Object::clearAndSetModelConditionState') }
  setSpecialModelConditionState(set: ModelConditionFlagType, frames?: number): void { return untranslated('Object::setSpecialModelConditionState') }
  clearSpecialModelConditionStates(): void { return untranslated('Object::clearSpecialModelConditionStates') }
  clearModelConditionFlags(clr: ModelConditionFlags): void { return untranslated('Object::clearModelConditionFlags') }
  setModelConditionFlags(set: ModelConditionFlags): void { return untranslated('Object::setModelConditionFlags') }
  clearAndSetModelConditionFlags(clr: ModelConditionFlags, set: ModelConditionFlags): void { return untranslated('Object::clearAndSetModelConditionFlags') }
  setWeaponSetFlag(wst: WeaponSetType): void { return untranslated('Object::setWeaponSetFlag') }
  clearWeaponSetFlag(wst: WeaponSetType): void { return untranslated('Object::clearWeaponSetFlag') }
  testWeaponSetFlag(wst: WeaponSetType): boolean { return untranslated('Object::testWeaponSetFlag') }
  getWeaponSetFlags(): WeaponSetFlags { return untranslated('Object::getWeaponSetFlags') }
  setWeaponLock(weaponSlot: WeaponSlotType, lockType: WeaponLockType): boolean { return untranslated('Object::setWeaponLock') }
  releaseWeaponLock(lockType: WeaponLockType): void { return untranslated('Object::releaseWeaponLock') }
  isCurWeaponLocked(): boolean { return untranslated('Object::isCurWeaponLocked') }
  setArmorSetFlag(ast: ArmorSetType): void { return untranslated('Object::setArmorSetFlag') }
  clearArmorSetFlag(ast: ArmorSetType): void { return untranslated('Object::clearArmorSetFlag') }
  testArmorSetFlag(ast: ArmorSetType): boolean { return untranslated('Object::testArmorSetFlag') }
  hasSpecialPower(type: SpecialPowerType): boolean { return untranslated('Object::hasSpecialPower') }
  hasAnySpecialPower(): boolean { return untranslated('Object::hasAnySpecialPower') }
  setWeaponBonusCondition(wst: WeaponBonusConditionType): void { return untranslated('Object::setWeaponBonusCondition') }
  clearWeaponBonusCondition(wst: WeaponBonusConditionType): void { return untranslated('Object::clearWeaponBonusCondition') }
  testWeaponBonusCondition(wst: WeaponBonusConditionType): boolean { return untranslated('Object::testWeaponBonusCondition') }
  getWeaponBonusCondition(): number { return untranslated('Object::getWeaponBonusCondition') }
  getSingleLogicalBonePosition(boneName: string | null, position: Coord3D | null, transform: Matrix3D | null): boolean { return untranslated('Object::getSingleLogicalBonePosition') }
  getSingleLogicalBonePositionOnTurret(whichTurret: WhichTurretType, boneName: string | null, position: Coord3D | null, transform: Matrix3D | null): boolean { return untranslated('Object::getSingleLogicalBonePositionOnTurret') }
  getMultiLogicalBonePosition(boneNamePrefix: string | null, maxBones: number, positions: Coord3D[] | null, transforms: Matrix3D[] | null, convertToWorld?: boolean): number { return untranslated('Object::getMultiLogicalBonePosition') }
  didEnter(pTrigger: PolygonTrigger | null): boolean { return untranslated('Object::didEnter') }
  didExit(pTrigger: PolygonTrigger | null): boolean { return untranslated('Object::didExit') }
  isInside(pTrigger: PolygonTrigger | null): boolean { return untranslated('Object::isInside') }
  getObjectExitInterface(): ExitInterface | null { return untranslated('Object::getObjectExitInterface') }
  hasExitInterface(): boolean { return untranslated('Object::hasExitInterface') }
  getShroudedStatus(playerIndex: number): ObjectShroudStatus { return untranslated('Object::getShroudedStatus') }
  getDisabledFlags(): DisabledMaskType { return untranslated('Object::getDisabledFlags') }
  isDisabled(): boolean { return untranslated('Object::isDisabled') }
  clearDisabled(type: DisabledType): boolean { return untranslated('Object::clearDisabled') }
  setDisabled(type: DisabledType): void { return untranslated('Object::setDisabled') }
  setDisabledUntil(type: DisabledType, frame: number): void { return untranslated('Object::setDisabledUntil') }
  isDisabledByType(type: DisabledType): boolean { return untranslated('Object::isDisabledByType') }
  getDisabledUntil(type?: DisabledType): number { return untranslated('Object::getDisabledUntil') }
  pauseAllSpecialPowers(disabling: boolean): void { return untranslated('Object::pauseAllSpecialPowers') }
  checkDisabledStatus(): void { return untranslated('Object::checkDisabledStatus') }
  clearLeechRangeModeForAllWeapons(): void { return untranslated('Object::clearLeechRangeModeForAllWeapons') }
  getNumConsecutiveShotsFiredAtTarget(victim: Object | null): number { return untranslated('Object::getNumConsecutiveShotsFiredAtTarget') }
  setHealthBoxOffset(offset: Coord3D): void { return untranslated('Object::setHealthBoxOffset') }
  defect(newTeam: Team | null, detectionTime: number): void { return untranslated('Object::defect') }
  goInvulnerable(time: number): void { return untranslated('Object::goInvulnerable') }
  reactToTurretChange(turret: WhichTurretType, oldRotation: number, oldPitch: number): void { return untranslated('Object::reactToTurretChange') }
  isStructure(): boolean { return untranslated('Object::isStructure') }
  isFactionStructure(): boolean { return untranslated('Object::isFactionStructure') }
  isNonFactionStructure(): boolean { return untranslated('Object::isNonFactionStructure') }
  isHero(): boolean { return untranslated('Object::isHero') }
  getReceivingDifficultyBonus(): boolean { return untranslated('Object::getReceivingDifficultyBonus') }
  setReceivingDifficultyBonus(receive: boolean): void { return untranslated('Object::setReceivingDifficultyBonus') }
  getSafeOcclusionFrame(): number { return untranslated('Object::getSafeOcclusionFrame') }
  setSafeOcclusionFrame(frame: number): void { return untranslated('Object::setSafeOcclusionFrame') }
  friend_adjustPowerForPlayer(incoming: boolean): void { return untranslated('Object::friend_adjustPowerForPlayer') }
  setOrRestoreTeam(team: Team | null, restoring: boolean): void { return untranslated('Object::setOrRestoreTeam') }
  onDisabledEdge(becomingDisabled: boolean): void { return untranslated('Object::onDisabledEdge') }
  crc(xfer: Xfer | null): void { return untranslated('Object::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('Object::xfer') }
  loadPostProcess(): void { return untranslated('Object::loadPostProcess') }
  handleShroud(): void { return untranslated('Object::handleShroud') }
  handleValueMap(): void { return untranslated('Object::handleValueMap') }
  handleThreatMap(): void { return untranslated('Object::handleThreatMap') }
  findModule(key: NameKeyType): Module | null { return untranslated('Object::findModule') }
  didEnterOrExit(): boolean { return untranslated('Object::didEnterOrExit') }
  setID(id: ObjectID): void { return untranslated('Object::setID') }
  override asObjectMeth(): Object | null { return untranslated('Object::asObjectMeth') }
  override calculateHeightAboveTerrain(): number { return untranslated('Object::calculateHeightAboveTerrain') }
  updateTriggerAreaFlags(): void { return untranslated('Object::updateTriggerAreaFlags') }
  setTriggerAreaFlagsForChangeInPosition(): void { return untranslated('Object::setTriggerAreaFlagsForChangeInPosition') }
  look(): void { return untranslated('Object::look') }
  unlook(): void { return untranslated('Object::unlook') }
  shroud(): void { return untranslated('Object::shroud') }
  unshroud(): void { return untranslated('Object::unshroud') }
  addValue(): void { return untranslated('Object::addValue') }
  removeValue(): void { return untranslated('Object::removeValue') }
  addThreat(): void { return untranslated('Object::addThreat') }
  removeThreat(): void { return untranslated('Object::removeThreat') }
  override reactToTransformChange(oldMtx: Matrix3D | null, oldPos: Coord3D | null, oldAngle: number): void { return untranslated('Object::reactToTransformChange') }
  dlink_prev_TeamMemberList(): Object | null { return untranslated('Object::dlink_prev_TeamMemberList') }
  dlink_next_TeamMemberList(): Object | null { return untranslated('Object::dlink_next_TeamMemberList') }
  dlink_swapLinks_TeamMemberList(): void { return untranslated('Object::dlink_swapLinks_TeamMemberList') }
  dlink_isInList_TeamMemberList(pListHead: Ref<Object | null>): boolean { return untranslated('Object::dlink_isInList_TeamMemberList') }
  dlink_prependTo_TeamMemberList(pListHead: Ref<Object | null>): void { return untranslated('Object::dlink_prependTo_TeamMemberList') }
  dlink_removeFrom_TeamMemberList(pListHead: Ref<Object | null>): void { return untranslated('Object::dlink_removeFrom_TeamMemberList') }
}

export class Object_DLINK_TeamMemberList {
  m_prev: Object | null = null
  m_next: Object | null = null
  constructor() {  }
  destroy(): void { return untranslated('Object::DLINK_TeamMemberList::~DLINK_TeamMemberList') }
}
