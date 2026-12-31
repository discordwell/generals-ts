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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/Player.h. Take this line away when the file is translated.

import { AIGroup, AIPlayer, AcademyStats, BattlePlanBonuses, BattlePlanStatus, BuildListInfo, CommandSourceType, Coord3D, Dict, Energy, GameDifficulty, GameMessage, Handicap, KindOfMaskType, MissionStats, Money, NameKeyType, Object, ObjectID, PlayerTemplate, PlayerType, type Ref, Relationship, ResourceGatheringManager, ScienceAvailabilityType, ScienceType, ScoreKeeper, Snapshot, SpecialPowerTemplate, SpecialPowerType, Squad, Team, TeamPrototype, TeamRelationMap, ThingTemplate, TunnelTracker, Upgrade, UpgradeMaskType, UpgradeStatusType, type UpgradeTemplate, VeterancyLevel, Waypoint, Xfer, blank, untranslated } from './all.ts'

export class KindOfPercentProductionChange {
  m_kindOf: KindOfMaskType = null as unknown as KindOfMaskType
  m_percent: number = 0
  m_ref: number = 0
  destroy(): void { return untranslated('KindOfPercentProductionChange::~KindOfPercentProductionChange') }
}

export class SpecialPowerReadyTimerType {
  m_templateID: number = 0
  m_readyFrame: number = 0
  constructor() {  }
  clear(): void { return untranslated('SpecialPowerReadyTimerType::clear') }
}

export class PlayerRelationMap extends Snapshot {
  m_map: Map<number, Relationship> = new Map()
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('PlayerRelationMap::~PlayerRelationMap') }
  override crc(xfer: Xfer | null): void { return untranslated('PlayerRelationMap::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('PlayerRelationMap::xfer') }
  override loadPostProcess(): void { return untranslated('PlayerRelationMap::loadPostProcess') }
}

export class Player extends Snapshot {
  m_playerTemplate: PlayerTemplate | null = null
  m_playerDisplayName: string = ''
  m_handicap: Handicap = blank(() => new Handicap())
  m_playerName: string = ''
  m_playerNameKey: NameKeyType = 0 as NameKeyType
  m_playerIndex: number = 0
  m_side: string = ''
  m_baseSide: string = ''
  m_playerType: PlayerType = 0 as PlayerType
  m_money: Money = blank(() => new Money())
  m_upgradeList: Upgrade | null = null
  m_radarCount: number = 0
  m_disableProofRadarCount: number = 0
  m_radarDisabled: boolean = false
  m_bombardBattlePlans: number = 0
  m_holdTheLineBattlePlans: number = 0
  m_searchAndDestroyBattlePlans: number = 0
  m_battlePlanBonuses: BattlePlanBonuses | null = null
  m_upgradesInProgress: UpgradeMaskType = null as unknown as UpgradeMaskType
  m_upgradesCompleted: UpgradeMaskType = null as unknown as UpgradeMaskType
  m_energy: Energy = blank(() => new Energy())
  m_stats: MissionStats = blank(() => new MissionStats())
  m_pBuildList: BuildListInfo | null = null
  m_color: number = 0
  m_nightColor: number = 0
  m_productionCostChanges: Map<NameKeyType, number> = new Map()
  m_productionTimeChanges: Map<NameKeyType, number> = new Map()
  m_productionVeterancyLevels: Map<NameKeyType, VeterancyLevel> = new Map()
  m_ai: AIPlayer | null = null
  m_mpStartIndex: number = 0
  m_resourceGatheringManager: ResourceGatheringManager | null = null
  m_tunnelSystem: TunnelTracker | null = null
  m_defaultTeam: Team | null = null
  m_sciences: (ScienceType)[] = []
  m_sciencesDisabled: (ScienceType)[] = []
  m_sciencesHidden: (ScienceType)[] = []
  m_rankLevel: number = 0
  m_skillPoints: number = 0
  m_sciencePurchasePoints: number = 0
  m_levelUp: number = 0
  m_levelDown: number = 0
  m_generalName: string = ''
  m_playerTeamPrototypes: (TeamPrototype | null)[] = []
  m_playerRelations: PlayerRelationMap | null = null
  m_teamRelations: TeamRelationMap | null = null
  m_academyStats: AcademyStats = blank(() => new AcademyStats())
  m_canBuildUnits: boolean = false
  m_canBuildBase: boolean = false
  m_observer: boolean = false
  m_isPreorder: boolean = false
  m_skillPointsModifier: number = 0
  m_listInScoreScreen: boolean = false
  m_unitsShouldHunt: boolean = false
  m_attackedBy: (boolean)[] = Array.from({ length: 16 }, () => false)
  m_attackedFrame: number = 0
  m_cashBountyPercent: number = 0
  m_scoreKeeper: ScoreKeeper = blank(() => new ScoreKeeper())
  m_kindOfPercentProductionChangeList: (KindOfPercentProductionChange | null)[] = []
  m_specialPowerReadyTimerList: (SpecialPowerReadyTimerType)[] = []
  m_squads: (Squad | null)[] = Array.from({ length: 10 }, () => null)
  m_currentSelection: Squad | null = null
  m_isPlayerDead: boolean = false
  m_logicalRetaliationModeEnabled: boolean = false
  constructor(playerIndex: number) { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); untranslated('Player::Player') }
  override destroy(): void { return untranslated('Player::~Player') }
  update(): void { return untranslated('Player::update') }
  newMap(): void { return untranslated('Player::newMap') }
  init(pt: PlayerTemplate | null): void { return untranslated('Player::init') }
  initFromDict(d: Dict | null): void { return untranslated('Player::initFromDict') }
  setDefaultTeam(): void { return untranslated('Player::setDefaultTeam') }
  getPlayerDisplayName(): string { return untranslated('Player::getPlayerDisplayName') }
  getPlayerNameKey(): NameKeyType { return untranslated('Player::getPlayerNameKey') }
  getSide(): string { return untranslated('Player::getSide') }
  getBaseSide(): string { return untranslated('Player::getBaseSide') }
  getPlayerTemplate(): PlayerTemplate | null { return untranslated('Player::getPlayerTemplate') }
  getHandicap(): Handicap | null { return untranslated('Player::getHandicap') }
  getMoney(): Money | null { return untranslated('Player::getMoney') }
  getSupplyBoxValue(): number { return untranslated('Player::getSupplyBoxValue') }
  getEnergy(): Energy | null { return untranslated('Player::getEnergy') }
  addPowerBonus(obj: Object | null): void { return untranslated('Player::addPowerBonus') }
  removePowerBonus(obj: Object | null): void { return untranslated('Player::removePowerBonus') }
  getResourceGatheringManager(): ResourceGatheringManager | null { return untranslated('Player::getResourceGatheringManager') }
  getTunnelSystem(): TunnelTracker | null { return untranslated('Player::getTunnelSystem') }
  getPlayerColor(): number { return untranslated('Player::getPlayerColor') }
  getPlayerNightColor(): number { return untranslated('Player::getPlayerNightColor') }
  getPlayerType(): PlayerType { return untranslated('Player::getPlayerType') }
  setPlayerType(t: PlayerType, skirmish: boolean): void { return untranslated('Player::setPlayerType') }
  getPlayerIndex(): number { return untranslated('Player::getPlayerIndex') }
  getPlayerMask(): number { return untranslated('Player::getPlayerMask') }
  allowedToBuild(tmplate: ThingTemplate | null): boolean { return untranslated('Player::allowedToBuild') }
  canBuild(tmplate: ThingTemplate | null): boolean { return untranslated('Player::canBuild') }
  canAffordBuild(whatToBuild: ThingTemplate | null): boolean { return untranslated('Player::canAffordBuild') }
  canBuildMoreOfType(whatToBuild: ThingTemplate | null): boolean { return untranslated('Player::canBuildMoreOfType') }
  getPlayerDifficulty(): GameDifficulty { return untranslated('Player::getPlayerDifficulty') }
  findNaturalCommandCenter(): Object | null { return untranslated('Player::findNaturalCommandCenter') }
  findAnyExistingObjectWithThingTemplate(thing: ThingTemplate | null): Object | null { return untranslated('Player::findAnyExistingObjectWithThingTemplate') }
  findMostReadyShortcutSpecialPowerOfType(spType: SpecialPowerType): Object | null { return untranslated('Player::findMostReadyShortcutSpecialPowerOfType') }
  findMostReadyShortcutWeaponForThing(thing: ThingTemplate | null, mostReadyPercentage: Ref<number>): Object | null { return untranslated('Player::findMostReadyShortcutWeaponForThing') }
  findMostReadyShortcutSpecialPowerForThing(thing: ThingTemplate | null, mostReadyPercentage: Ref<number>): Object | null { return untranslated('Player::findMostReadyShortcutSpecialPowerForThing') }
  hasAnyShortcutSpecialPower(): boolean { return untranslated('Player::hasAnyShortcutSpecialPower') }
  countReadyShortcutSpecialPowersOfType(spType: SpecialPowerType): number { return untranslated('Player::countReadyShortcutSpecialPowersOfType') }
  hasScience(t: ScienceType): boolean { return untranslated('Player::hasScience') }
  isScienceDisabled(t: ScienceType): boolean { return untranslated('Player::isScienceDisabled') }
  isScienceHidden(t: ScienceType): boolean { return untranslated('Player::isScienceHidden') }
  setScienceAvailability(science: ScienceType, type: ScienceAvailabilityType): void { return untranslated('Player::setScienceAvailability') }
  getScienceAvailabilityTypeFromString(name: string): ScienceAvailabilityType { return untranslated('Player::getScienceAvailabilityTypeFromString') }
  hasPrereqsForScience(t: ScienceType): boolean { return untranslated('Player::hasPrereqsForScience') }
  hasUpgradeComplete(upgradeTemplate: UpgradeTemplate | null): boolean { return untranslated('Player::hasUpgradeComplete') }
  hasUpgradeComplete_UpgradeMaskType(testMask: UpgradeMaskType): boolean { return untranslated('Player::hasUpgradeComplete(UpgradeMaskType)') }
  getCompletedUpgradeMask(): UpgradeMaskType { return untranslated('Player::getCompletedUpgradeMask') }
  hasUpgradeInProduction(upgradeTemplate: UpgradeTemplate | null): boolean { return untranslated('Player::hasUpgradeInProduction') }
  addUpgrade(upgradeTemplate: UpgradeTemplate | null, status: UpgradeStatusType): Upgrade | null { return untranslated('Player::addUpgrade') }
  removeUpgrade(upgradeTemplate: UpgradeTemplate | null): void { return untranslated('Player::removeUpgrade') }
  findUpgrade(upgradeTemplate: UpgradeTemplate | null): Upgrade | null { return untranslated('Player::findUpgrade') }
  onUpgradeCompleted(upgradeTemplate: UpgradeTemplate | null): void { return untranslated('Player::onUpgradeCompleted') }
  onUpgradeRemoved(): void { return untranslated('Player::onUpgradeRemoved') }
  onPowerBrownOutChange(brownOut: boolean): void { return untranslated('Player::onPowerBrownOutChange') }
  resetOrStartSpecialPowerReadyFrame(temp: SpecialPowerTemplate | null): void { return untranslated('Player::resetOrStartSpecialPowerReadyFrame') }
  getOrStartSpecialPowerReadyFrame(temp: SpecialPowerTemplate | null): number { return untranslated('Player::getOrStartSpecialPowerReadyFrame') }
  expressSpecialPowerReadyFrame(temp: SpecialPowerTemplate | null, frame: number): void { return untranslated('Player::expressSpecialPowerReadyFrame') }
  addNewSharedSpecialPowerTimer(temp: SpecialPowerTemplate | null, frame: number): void { return untranslated('Player::addNewSharedSpecialPowerTimer') }
  addRadar(disableProof: boolean): void { return untranslated('Player::addRadar') }
  removeRadar(disableProof: boolean): void { return untranslated('Player::removeRadar') }
  disableRadar(): void { return untranslated('Player::disableRadar') }
  enableRadar(): void { return untranslated('Player::enableRadar') }
  hasRadar(): boolean { return untranslated('Player::hasRadar') }
  okToPlayRadarEdgeSound(): boolean { return untranslated('Player::okToPlayRadarEdgeSound') }
  changeBattlePlan(plan: BattlePlanStatus, delta: number, bonus: BattlePlanBonuses | null): void { return untranslated('Player::changeBattlePlan') }
  getNumBattlePlansActive(): number { return untranslated('Player::getNumBattlePlansActive') }
  getBattlePlansActiveSpecific(plan: BattlePlanStatus): number { return untranslated('Player::getBattlePlansActiveSpecific') }
  applyBattlePlanBonusesForObject(obj: Object | null): void { return untranslated('Player::applyBattlePlanBonusesForObject') }
  removeBattlePlanBonusesForObject(obj: Object | null): void { return untranslated('Player::removeBattlePlanBonusesForObject') }
  applyBattlePlanBonusesForPlayerObjects(bonus: BattlePlanBonuses | null): void { return untranslated('Player::applyBattlePlanBonusesForPlayerObjects') }
  doesObjectQualifyForBattlePlan(obj: Object | null): boolean { return untranslated('Player::doesObjectQualifyForBattlePlan') }
  friend_applyDifficultyBonusesForObject(obj: Object | null, apply: boolean): void { return untranslated('Player::friend_applyDifficultyBonusesForObject') }
  removeKindOfProductionCostChange(kindOf: KindOfMaskType, percent: number): void { return untranslated('Player::removeKindOfProductionCostChange') }
  addKindOfProductionCostChange(kindOf: KindOfMaskType, percent: number): void { return untranslated('Player::addKindOfProductionCostChange') }
  getProductionCostChangeBasedOnKindOf(kindOf: KindOfMaskType): number { return untranslated('Player::getProductionCostChangeBasedOnKindOf') }
  getProductionCostChangePercent(buildTemplateName: string): number { return untranslated('Player::getProductionCostChangePercent') }
  getProductionTimeChangePercent(buildTemplateName: string): number { return untranslated('Player::getProductionTimeChangePercent') }
  getProductionVeterancyLevel(buildTemplateName: string): VeterancyLevel { return untranslated('Player::getProductionVeterancyLevel') }
  friend_setSkillset(skillSet: number): void { return untranslated('Player::friend_setSkillset') }
  becomingTeamMember(obj: Object | null, yes: boolean): void { return untranslated('Player::becomingTeamMember') }
  becomingLocalPlayer(yes: boolean): void { return untranslated('Player::becomingLocalPlayer') }
  isLocalPlayer(): boolean { return untranslated('Player::isLocalPlayer') }
  setListInScoreScreen(listInScoreScreen: boolean): void { return untranslated('Player::setListInScoreScreen') }
  getListInScoreScreen(): boolean { return untranslated('Player::getListInScoreScreen') }
  onUnitCreated(factory: Object | null, unit: Object | null): void { return untranslated('Player::onUnitCreated') }
  preTeamDestroy(team: Team | null): void { return untranslated('Player::preTeamDestroy') }
  isSupplySourceSafe(minSupplies: number): boolean { return untranslated('Player::isSupplySourceSafe') }
  isSupplySourceAttacked(): boolean { return untranslated('Player::isSupplySourceAttacked') }
  setTeamDelaySeconds(delay: number): void { return untranslated('Player::setTeamDelaySeconds') }
  guardSupplyCenter(team: Team | null, minSupplies: number): void { return untranslated('Player::guardSupplyCenter') }
  computeSuperweaponTarget(power: SpecialPowerTemplate | null, pos: Coord3D | null, playerNdx: number, weaponRadius: number): boolean { return untranslated('Player::computeSuperweaponTarget') }
  getCurrentEnemy(): Player | null { return untranslated('Player::getCurrentEnemy') }
  isSkirmishAIPlayer(): boolean { return untranslated('Player::isSkirmishAIPlayer') }
  checkBridges(unit: Object | null, way: Waypoint | null): boolean { return untranslated('Player::checkBridges') }
  getAiBaseCenter(pos: Coord3D | null): boolean { return untranslated('Player::getAiBaseCenter') }
  repairStructure(structureID: ObjectID): void { return untranslated('Player::repairStructure') }
  onStructureCreated(builder: Object | null, structure: Object | null): void { return untranslated('Player::onStructureCreated') }
  onStructureConstructionComplete(builder: Object | null, structure: Object | null, isRebuild: boolean): void { return untranslated('Player::onStructureConstructionComplete') }
  onStructureUndone(structure: Object | null): void { return untranslated('Player::onStructureUndone') }
  countObjectsByThingTemplate(numTmplates: number, things: ThingTemplate | null, ignoreDead: boolean, counts: Ref<number> | null, ignoreUnderConstruction?: boolean): void { return untranslated('Player::countObjectsByThingTemplate') }
  countBuildings(): number { return untranslated('Player::countBuildings') }
  countObjects(setMask: KindOfMaskType, clearMask: KindOfMaskType): number { return untranslated('Player::countObjects') }
  findClosestByKindOf(queryObject: Object | null, setMask: KindOfMaskType, clearMask: KindOfMaskType): Object | null { return untranslated('Player::findClosestByKindOf') }
  hasAnyBuildings(): boolean { return untranslated('Player::hasAnyBuildings') }
  hasAnyBuildings_KindOfMaskType(kindOf: KindOfMaskType): boolean { return untranslated('Player::hasAnyBuildings(KindOfMaskType)') }
  hasAnyUnits(): boolean { return untranslated('Player::hasAnyUnits') }
  hasAnyObjects(): boolean { return untranslated('Player::hasAnyObjects') }
  hasAnyBuildFacility(): boolean { return untranslated('Player::hasAnyBuildFacility') }
  updateTeamStates(): void { return untranslated('Player::updateTeamStates') }
  healAllObjects(): void { return untranslated('Player::healAllObjects') }
  iterateObjects(func: ((...args: any[]) => any) | null, userData: void | null): void { return untranslated('Player::iterateObjects') }
  getDefaultTeam(): Team | null { return untranslated('Player::getDefaultTeam') }
  setBuildList(pBuildList: BuildListInfo | null): void { return untranslated('Player::setBuildList') }
  getBuildList(): BuildListInfo | null { return untranslated('Player::getBuildList') }
  addToBuildList(obj: Object | null): void { return untranslated('Player::addToBuildList') }
  addToPriorityBuildList(templateName: string, pos: Coord3D | null, angle: number): void { return untranslated('Player::addToPriorityBuildList') }
  getRelationship(that: Team | null): Relationship { return untranslated('Player::getRelationship') }
  setPlayerRelationship(that: Player | null, r: Relationship): void { return untranslated('Player::setPlayerRelationship') }
  removePlayerRelationship(that: Player | null): boolean { return untranslated('Player::removePlayerRelationship') }
  setTeamRelationship(that: Team | null, r: Relationship): void { return untranslated('Player::setTeamRelationship') }
  removeTeamRelationship(that: Team | null): boolean { return untranslated('Player::removeTeamRelationship') }
  addTeamToList(team: TeamPrototype | null): void { return untranslated('Player::addTeamToList') }
  removeTeamFromList(team: TeamPrototype | null): void { return untranslated('Player::removeTeamFromList') }
  getPlayerTeams(): (TeamPrototype | null)[] | null { return untranslated('Player::getPlayerTeams') }
  getMpStartIndex(): number { return untranslated('Player::getMpStartIndex') }
  setUnitsShouldHunt(unitsShouldHunt: boolean, source: CommandSourceType): void { return untranslated('Player::setUnitsShouldHunt') }
  getUnitsShouldHunt(): boolean { return untranslated('Player::getUnitsShouldHunt') }
  setUnitsVisionSpied(setting: boolean, whichUnits: KindOfMaskType, byWhom: number): void { return untranslated('Player::setUnitsVisionSpied') }
  killPlayer(): void { return untranslated('Player::killPlayer') }
  setObjectsEnabled(templateTypeToAffect: string, enable: boolean): void { return untranslated('Player::setObjectsEnabled') }
  buildSpecificTeam(teamProto: TeamPrototype | null): void { return untranslated('Player::buildSpecificTeam') }
  buildSpecificBuilding(thingName: string): void { return untranslated('Player::buildSpecificBuilding') }
  buildBySupplies(minimumCash: number, thingName: string): void { return untranslated('Player::buildBySupplies') }
  buildSpecificBuildingNearestTeam(thingName: string, team: Team | null): void { return untranslated('Player::buildSpecificBuildingNearestTeam') }
  buildUpgrade(upgrade: string): void { return untranslated('Player::buildUpgrade') }
  buildBaseDefense(flank: boolean): void { return untranslated('Player::buildBaseDefense') }
  buildBaseDefenseStructure(thingName: string, flank: boolean): void { return untranslated('Player::buildBaseDefenseStructure') }
  recruitSpecificTeam(teamProto: TeamPrototype | null, recruitRadius: number): void { return untranslated('Player::recruitSpecificTeam') }
  calcClosestConstructionZoneLocation(constructTemplate: ThingTemplate | null, location: Coord3D | null): boolean { return untranslated('Player::calcClosestConstructionZoneLocation') }
  getCanBuildUnits(): boolean { return untranslated('Player::getCanBuildUnits') }
  setCanBuildUnits(canProduce: boolean): void { return untranslated('Player::setCanBuildUnits') }
  getCanBuildBase(): boolean { return untranslated('Player::getCanBuildBase') }
  setCanBuildBase(canProduce: boolean): void { return untranslated('Player::setCanBuildBase') }
  transferAssetsFromThat(that: Player | null): void { return untranslated('Player::transferAssetsFromThat') }
  sellEverythingUnderTheSun(): void { return untranslated('Player::sellEverythingUnderTheSun') }
  garrisonAllUnits(source: CommandSourceType): void { return untranslated('Player::garrisonAllUnits') }
  ungarrisonAllUnits(source: CommandSourceType): void { return untranslated('Player::ungarrisonAllUnits') }
  setUnitsShouldIdleOrResume(idle: boolean): void { return untranslated('Player::setUnitsShouldIdleOrResume') }
  isPlayableSide(): boolean { return untranslated('Player::isPlayableSide') }
  isPlayerObserver(): boolean { return untranslated('Player::isPlayerObserver') }
  isPlayerDead(): boolean { return untranslated('Player::isPlayerDead') }
  isPlayerActive(): boolean { return untranslated('Player::isPlayerActive') }
  didPlayerPreorder(): boolean { return untranslated('Player::didPlayerPreorder') }
  getScoreKeeper(): ScoreKeeper | null { return untranslated('Player::getScoreKeeper') }
  processCreateTeamGameMessage(hotkeyNum: number, msg: GameMessage | null): void { return untranslated('Player::processCreateTeamGameMessage') }
  processSelectTeamGameMessage(hotkeyNum: number, msg: GameMessage | null): void { return untranslated('Player::processSelectTeamGameMessage') }
  processAddTeamGameMessage(hotkeyNum: number, msg: GameMessage | null): void { return untranslated('Player::processAddTeamGameMessage') }
  getCurrentSelectionAsAIGroup(group: AIGroup | null): void { return untranslated('Player::getCurrentSelectionAsAIGroup') }
  setCurrentlySelectedAIGroup(group: AIGroup | null): void { return untranslated('Player::setCurrentlySelectedAIGroup') }
  addAIGroupToCurrentSelection(group: AIGroup | null): void { return untranslated('Player::addAIGroupToCurrentSelection') }
  getHotkeySquad(squadNumber: number): Squad | null { return untranslated('Player::getHotkeySquad') }
  getSquadNumberForObject(objToFind: Object | null): number { return untranslated('Player::getSquadNumberForObject') }
  removeObjectFromHotkeySquad(objToRemove: Object | null): void { return untranslated('Player::removeObjectFromHotkeySquad') }
  setAttackedBy(playerNdx: number): void { return untranslated('Player::setAttackedBy') }
  getAttackedBy(playerNdx: number): boolean { return untranslated('Player::getAttackedBy') }
  getAttackedFrame(): number { return untranslated('Player::getAttackedFrame') }
  getCashBounty(): number { return untranslated('Player::getCashBounty') }
  setCashBounty(percentage: number): void { return untranslated('Player::setCashBounty') }
  doBountyForKill(killer: Object | null, victim: Object | null): void { return untranslated('Player::doBountyForKill') }
  getAcademyStats(): AcademyStats | null { return untranslated('Player::getAcademyStats') }
  isLogicalRetaliationModeEnabled(): boolean { return untranslated('Player::isLogicalRetaliationModeEnabled') }
  setLogicalRetaliationModeEnabled(set: boolean): void { return untranslated('Player::setLogicalRetaliationModeEnabled') }
  addScience(science: ScienceType): boolean { return untranslated('Player::addScience') }
  getSkillPoints(): number { return untranslated('Player::getSkillPoints') }
  getSciencePurchasePoints(): number { return untranslated('Player::getSciencePurchasePoints') }
  getRankLevel(): number { return untranslated('Player::getRankLevel') }
  getSkillPointsLevelUp(): number { return untranslated('Player::getSkillPointsLevelUp') }
  getSkillPointsLevelDown(): number { return untranslated('Player::getSkillPointsLevelDown') }
  getGeneralName(): string { return untranslated('Player::getGeneralName') }
  setGeneralName(name: string): void { return untranslated('Player::setGeneralName') }
  setRankLevel(level: number): boolean { return untranslated('Player::setRankLevel') }
  addSkillPoints(delta: number): boolean { return untranslated('Player::addSkillPoints') }
  addSkillPointsForKill(killer: Object | null, victim: Object | null): boolean { return untranslated('Player::addSkillPointsForKill') }
  addSciencePurchasePoints(delta: number): void { return untranslated('Player::addSciencePurchasePoints') }
  setSkillPointsModifier(expMod: number): void { return untranslated('Player::setSkillPointsModifier') }
  getSkillPointsModifier(): number { return untranslated('Player::getSkillPointsModifier') }
  resetSciences(): void { return untranslated('Player::resetSciences') }
  resetRank(): void { return untranslated('Player::resetRank') }
  attemptToPurchaseScience(science: ScienceType): boolean { return untranslated('Player::attemptToPurchaseScience') }
  grantScience(science: ScienceType): boolean { return untranslated('Player::grantScience') }
  isCapableOfPurchasingScience(science: ScienceType): boolean { return untranslated('Player::isCapableOfPurchasingScience') }
  override crc(xfer: Xfer | null): void { return untranslated('Player::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('Player::xfer') }
  override loadPostProcess(): void { return untranslated('Player::loadPostProcess') }
  deleteUpgradeList(): void { return untranslated('Player::deleteUpgradeList') }
}
