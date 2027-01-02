// The rules in here are the fallback: people play those in rust/players. Change them there. The rest is the client, which everybody plays with: AGENTS.md beside this file.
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

// Translated to TypeScript and changed: Player.h, Player.cpp.

import { AIGroup, AIPlayer, AISkirmishPlayer, ALL_PLANS, AcademyStats, AllowPlayerRelationship, AudioEventRTS, AutoDepositUpdate, BattlePlanBonuses, BattlePlanStatus, BuildListInfo, BuildableStatus, CanEnterType, CommandSourceType, Coord3D, Dict, DisabledType, DistanceCalculationType, Energy, EvaMessage, G, GameDifficulty, GameMakeColor, GameMessage, GameMessage_Type, Handicap, IterOrderType, KEYNAME, KINDOFMASK_NONE, KindOfMaskType, KindOfType, LOGICFRAMES_PER_SECOND, MAKE_KINDOF_MASK, MAX_GENERIC_SCRIPTS, MAX_PLAYER_COUNT, MaxHealthChangeType, MissionStats, Money, NAMEKEY, NO_HOTKEY_SQUAD, NUM_HOTKEY_SQUADS, NameKeyType, Object, ObjectID, ObjectScriptStatusBit, ObjectStatusTypes, PartitionFilterAcceptByKindOf, PlayerTemplate, PlayerType, ProductionUpdate, REAL_TO_INT, REAL_TO_INT_CEIL, RGBColor, RTS, type Ref, Relationship, ResourceGatheringManager, ScienceAvailabilityNames, ScienceAvailabilityType, ScienceType, ScoreKeeper, Snapshot, SpecialPowerTemplate, SpecialPowerType, Squad, TEAM_ID_INVALID, TEST_KINDOFMASK_MULTI, Team, TeamPrototype, TeamRelationMap, TheKey_multiplayerStartIndex, TheKey_playerColor, TheKey_playerDisplayName, TheKey_playerFaction, TheKey_playerIsHuman, TheKey_playerIsPreorder, TheKey_playerIsSkirmish, TheKey_playerName, TheKey_playerNightColor, TheKey_playerStartMoney, TheKey_skirmishDifficulty, TheKey_teamAllClearScript, TheKey_teamEnemySightedScript, TheKey_teamGenericScriptHook, TheKey_teamName, TheKey_teamOnCreateScript, TheKey_teamOnDestroyedScript, TheKey_teamOnIdleScript, TheKey_teamOnUnitDestroyedScript, TheKey_teamOwner, TheKey_teamProductionCondition, ThingTemplate, TimeOfDay, TunnelTracker, Upgrade, UpgradeMaskType, UpgradeStatusType, UpgradeTemplate, ValueOrThreat, VeterancyLevel, Waypoint, WeaponBonusConditionType, Xfer, XferMode, XferType, compareNoCase, format, isNetworkGame, ref, refTo, Large, foundBuilding, hasEnough, isForbidden, isPowerForbidden, isNoEnemy, noteAttack, numberOfPlace, Pro, orTruce, sciencesOfOwnUnits, type SpecialPowerModuleInterface, keeperOfTunnels } from './all.ts'

const fround = Math.fround

const FLT_MAX = 3.4028234663852886e38
const INT_MAX = 0x7fffffff
const UINT_MAX = 0xffffffff

/** Grey for neutral. 0xffffffff as a Color, which is an Int. */
const NEUTRAL_PLAYER_COLOR = -1

/** `__max` of Visual C++. */
const __max = (a: number, b: number): number => (a > b ? a : b)

/**
 * `++it` of a std::list, which is an array here. A script that runs inside the loop can give a team to another player, and std::list keeps its places when something is
 * taken out before them.
 */
function next<T>(list: readonly T[], i: number, it: T): number {
  if (list[i] === it) return i + 1
  const now = list.indexOf(it)
  return now < 0 ? i : now + 1
}

/** What the C++ writes out each time: all objects of all teams of all prototypes. */
function forEachObject(prototypes: readonly TeamPrototype[], func: (obj: Object) => void): void {
  for (let i = 0, it = prototypes[0]; it; i = next(prototypes, i, it), it = prototypes[i]) {
    for (let team = it.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
      for (let obj = team.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) func(obj)
    }
  }
}

export class KindOfPercentProductionChange {
  m_kindOf: KindOfMaskType = new KindOfMaskType()
  m_percent = 0
  m_ref = 0
  destroy(): void {}
}

export class SpecialPowerReadyTimerType {
  m_templateID: number = ObjectID.INVALID_ID
  m_readyFrame = 0xffffffff
}

class ClosestKindOfData {
  // In
  declare m_setKindOf: KindOfMaskType
  declare m_clearKindOf: KindOfMaskType
  declare m_source: Object

  // Out
  m_closest: Object | null = null
  m_closestDistSq = FLT_MAX

  constructor(setKindOf: KindOfMaskType, clearKindOf: KindOfMaskType, source: Object) {
    this.m_setKindOf = setKindOf
    this.m_clearKindOf = clearKindOf
    this.m_source = source
  }
}

function findClosestKindOf(obj: Object, closestData: ClosestKindOfData): void {
  if (!obj.isKindOfMulti(closestData.m_setKindOf, closestData.m_clearKindOf)) return

  // is this the closest one so far
  const distSq = G.ThePartitionManager!.getDistanceSquared(closestData.m_source, obj, DistanceCalculationType.FROM_CENTER_2D)
  if (distSq < closestData.m_closestDistSq) {
    closestData.m_closest = obj
    closestData.m_closestDistSq = distSq
  }
}

export class PlayerRelationMap extends Snapshot {
  m_map: Map<number, Relationship> = new Map()

  override destroy(): void {
    this.m_map.clear()
    super.destroy()
  }

  override crc(_xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // player relation count
    const playerRelationCount = ref(this.m_map.size & 0xffff)
    xfer.xferUnsignedShort(playerRelationCount)

    // player relations
    const playerIndex = ref(0)
    const r = ref<Relationship>(Relationship.ENEMIES)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      for (const it of [...this.m_map.keys()].sort((a, b) => a - b)) {
        playerIndex.value = it
        xfer.xferInt(playerIndex)
        r.value = this.m_map.get(it)!
        xfer.xferUser_Ref(r, XferType.Enum)
      }
    } else {
      for (let i = 0; i < playerRelationCount.value; ++i) {
        xfer.xferInt(playerIndex)
        xfer.xferUser_Ref(r, XferType.Enum)
        this.m_map.set(playerIndex.value, r.value)
      }
    }
  }

  override loadPostProcess(): void {}
}

/** Copies what `*to = *from` copies. */
export function assignBonuses(to: BattlePlanBonuses, from: BattlePlanBonuses): void {
  to.m_armorScalar = from.m_armorScalar
  to.m_bombardment = from.m_bombardment
  to.m_searchAndDestroy = from.m_searchAndDestroy
  to.m_holdTheLine = from.m_holdTheLine
  to.m_sightRangeScalar = from.m_sightRangeScalar
  to.m_validKindOf.assign(from.m_validKindOf)
  to.m_invalidKindOf.assign(from.m_invalidKindOf)
}

/** Used to find a player's object. What a function of the C++ does not set is 0 here. */
class PlayerObjectFindInfo {
  player: Player | null = null
  obj: Object | null = null
  spType: SpecialPowerType = SpecialPowerType.SPECIAL_INVALID
  thing: ThingTemplate | null = null
  lowestReadyFrame = 0
  highestPercentage = 0
  numReady = 0
}

/** Find the first available command center that is naturally ours (not captured from enemy). */
function doFindCommandCenter(obj: Object, info: PlayerObjectFindInfo): void {
  if (
    info.obj === null &&
    obj.isKindOf(KindOfType.KINDOF_COMMANDCENTER) &&
    obj.getTemplate()!.getDefaultOwningSide() === info.player!.getSide() &&
    !obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) &&
    !obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)
  ) {
    info.obj = obj
  }
}

/** Neither under construction nor sold nor dead. */
function isUsable(obj: Object): boolean {
  return !obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) && !obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD) && !obj.isEffectivelyDead()
}

/** A closed fault: a captured command center of a sister general has a power of the same type that needs another promotion, and its button, which takes the first building of the type, does nothing. */
const mayUse = (player: Player, power: SpecialPowerModuleInterface): boolean => {
  const science = power.getSpecialPowerTemplate()?.getRequiredScience() ?? ScienceType.SCIENCE_INVALID
  return !Pro.repairs || science === ScienceType.SCIENCE_INVALID || player.hasScience(science)
}

/** Find first object capable of firing specified special power right now. */
function doFindSpecialPowerSourceObject(obj: Object, info: PlayerObjectFindInfo): void {
  // We already found the best case scenario, so no need to iterate any more.
  if (info.lowestReadyFrame === 0 || !obj.hasAnySpecialPower()) return
  // Thousands of hackers have a power, and none that the shortcuts would show. The control bar asks in every frame.
  if (info.spType === SpecialPowerType.SPECIAL_INVALID && !obj.hasShortcutPower()) return

  if (isUsable(obj)) {
    if (info.spType === SpecialPowerType.SPECIAL_INVALID && obj.hasAnySpecialPower()) {
      // We just care about an object that has *any* shortcut capable special power.
      const spmInterface = obj.findAnyShortcutSpecialPowerModuleInterface()
      if (spmInterface && !spmInterface.isScriptOnly()) {
        info.obj = obj
        info.lowestReadyFrame = 0
        return
      }
    } else if (obj.hasSpecialPower(info.spType)) {
      const spmInterface = obj.findSpecialPowerModuleInterface(info.spType)
      if (spmInterface && !spmInterface.isScriptOnly() && mayUse(info.player!, spmInterface)) {
        let readyFrame = spmInterface.getReadyFrame()

        // A disabled guy should only be considered as a last resort. We need it to be counted
        // so that a disabled button can appear on the shortcut.
        if (obj.isDisabled()) readyFrame = UINT_MAX - 10

        if (readyFrame < G.TheGameLogic!.getFrame()) {
          // This special power is ready now and matches.
          info.obj = obj
          info.lowestReadyFrame = 0
          return
        } else if (readyFrame < info.lowestReadyFrame) {
          // It is going to be ready sooner than any others we checked.
          info.obj = obj
          info.lowestReadyFrame = readyFrame
          return
        }
      }
    }
  }
}

/** Count number of specified special powers that are ready to fire now. */
function doCountSpecialPowersReady(obj: Object, info: PlayerObjectFindInfo): void {
  if (obj.hasAnySpecialPower() && isUsable(obj)) {
    if (obj.hasSpecialPower(info.spType)) {
      const spmInterface = obj.findSpecialPowerModuleInterface(info.spType)
      if (spmInterface && !spmInterface.isScriptOnly() && mayUse(info.player!, spmInterface)) {
        // Shared powers don't stack after the first one is counted.
        if (spmInterface.getSpecialPowerTemplate()!.isSharedNSync() && info.numReady === 1) return

        let readyFrame = spmInterface.getReadyFrame()

        // We do not want Disabled guys to go in to the number on the shortcut button.
        if (obj.isDisabled()) readyFrame = UINT_MAX - 10

        if (readyFrame < G.TheGameLogic!.getFrame()) info.numReady++
      }
    }
  }
}

function doFindMostReadySpecialPowerForThing(obj: Object, info: PlayerObjectFindInfo): void {
  // We already found the best case scenario, so no need to iterate any more.
  if (info.highestPercentage >= 100) return

  if (info.thing && info.thing.isEquivalentTo(obj.getTemplate())) {
    if (isUsable(obj)) {
      // search the modules for the one with the matching template
      for (const m of obj.getBehaviorModules()) {
        const sp = m.getSpecialPower()
        if (!sp) continue

        const percentage = sp.getPercentReady() >>> 0 // a Real that is cut off to 0 or 1
        if (percentage > info.highestPercentage) {
          // This weapon is more ready than any others we've checked.
          info.obj = obj
          info.highestPercentage = percentage
        }
      }
    }
  }
}

function doFindExistingObjectWithThingTemplate(obj: Object, info: PlayerObjectFindInfo): void {
  // We already found a matching obj, so return
  if (info.obj) return

  if (info.thing && info.thing.isEquivalentTo(obj.getTemplate())) {
    if (isUsable(obj)) info.obj = obj
  }
}

function sellBuildings(obj: Object): void {
  if (RTS.GENERALS || obj.isFactionStructure() || obj.isKindOf(KindOfType.KINDOF_COMMANDCENTER) || obj.isKindOf(KindOfType.KINDOF_FS_POWER)) {
    G.TheBuildAssistant!.sellObject(obj)
  }
}

/** For countExisting. */
interface TypeCountData {
  count: number
  type: ThingTemplate | null
  linkKey: NameKeyType
  checkProductionInterface: boolean
}
const typeCountData: TypeCountData = { count: 0, type: null, linkKey: 0, checkProductionInterface: false }

/** Count all the units of a given type that exist or are in any production queues for a player */
function countExisting(obj: Object, typeCountData: TypeCountData): void {
  // Don't care about dead objects
  if (obj.isEffectivelyDead()) return

  // Compare templates
  if (
    (typeCountData.type && typeCountData.type.isEquivalentTo(obj.getTemplate())) ||
    (typeCountData.linkKey !== NameKeyType.NAMEKEY_INVALID && obj.getTemplate() !== null && typeCountData.linkKey === obj.getTemplate()!.getMaxSimultaneousLinkKey())
  ) {
    typeCountData.count++
  }

  // Also consider objects that have a production update interface
  if (typeCountData.checkProductionInterface) {
    const pui = ProductionUpdate.getProductionUpdateInterfaceFromObject(obj)
    // add the count of this type that are in the queue
    if (pui) typeCountData.count = (typeCountData.count + pui.countUnitTypeInQueue(typeCountData.type)) >>> 0
  }
}

function doPowerDisable(obj: Object, disabling: boolean): void {
  if (obj && obj.isKindOf(KindOfType.KINDOF_POWERED)) {
    if (disabling) obj.setDisabled(DisabledType.DISABLED_UNDERPOWERED) // set disabled has a pauseAllSpecialPowers that prevents double pausing
    else obj.clearDisabled(DisabledType.DISABLED_UNDERPOWERED)
  }
}

function setOrClearWeaponBonusCondition(obj: Object, bonus: number, condition: WeaponBonusConditionType): void {
  if (bonus > 0) obj.setWeaponBonusCondition(condition)
  else obj.clearWeaponBonusCondition(condition)
}

function localApplyBattlePlanBonusesToObject(obj: Object, bonus: BattlePlanBonuses): void {
  let objectToValidate: Object | null = obj
  const objectToModify = obj

  // First check if the obj is a projectile -- if so split the
  // object so that the producer is validated, not the projectile.
  const isProjectile = obj.isKindOf(KindOfType.KINDOF_PROJECTILE)
  if (isProjectile) objectToValidate = G.TheGameLogic!.findObjectByID(obj.getProducerID())
  if (objectToValidate && objectToValidate.isAnyKindOf(bonus.m_validKindOf)) {
    if (!objectToValidate.isAnyKindOf(bonus.m_invalidKindOf)) {
      // Quite the trek eh? Now we can apply the bonuses!
      if (!isProjectile) {
        // Really important to not apply certain bonuses like health augmentation to projectiles!
        if (bonus.m_armorScalar !== 1) {
          const body = objectToModify.getBodyModule()!
          body.applyDamageScalar(bonus.m_armorScalar)
        }
        if (bonus.m_sightRangeScalar !== 1) {
          objectToModify.setVisionRange(fround(obj.getVisionRange() * bonus.m_sightRangeScalar))
          objectToModify.setShroudClearingRange(fround(obj.getShroudClearingRange() * bonus.m_sightRangeScalar))
        }
      }

      setOrClearWeaponBonusCondition(objectToModify, bonus.m_bombardment, WeaponBonusConditionType.WEAPONBONUSCONDITION_BATTLEPLAN_BOMBARDMENT)
      setOrClearWeaponBonusCondition(objectToModify, bonus.m_holdTheLine, WeaponBonusConditionType.WEAPONBONUSCONDITION_BATTLEPLAN_HOLDTHELINE)
      setOrClearWeaponBonusCondition(objectToModify, bonus.m_searchAndDestroy, WeaponBonusConditionType.WEAPONBONUSCONDITION_BATTLEPLAN_SEARCHANDDESTROY)
    }
  }
}

interface VisionSpiedStruct {
  setting: boolean
  whichUnits: KindOfMaskType
  byWhom: number
}

function iterator_setUnitsVisionSpied(obj: Object, data: VisionSpiedStruct): void {
  if (obj && obj.isAnyKindOf(data.whichUnits)) obj.setVisionSpied(data.setting, data.byWhom)
}

function playRadarSound(sound: AudioEventRTS, player: Player): void {
  const soundToPlay = sound.clone()
  soundToPlay.setPlayerIndex(player.getPlayerIndex())
  G.TheAudio!.addAudioEvent(soundToPlay)
}

const wbonus = [
  [WeaponBonusConditionType.WEAPONBONUSCONDITION_SOLO_HUMAN_EASY, WeaponBonusConditionType.WEAPONBONUSCONDITION_SOLO_HUMAN_NORMAL, WeaponBonusConditionType.WEAPONBONUSCONDITION_SOLO_HUMAN_HARD],
  [WeaponBonusConditionType.WEAPONBONUSCONDITION_SOLO_AI_EASY, WeaponBonusConditionType.WEAPONBONUSCONDITION_SOLO_AI_NORMAL, WeaponBonusConditionType.WEAPONBONUSCONDITION_SOLO_AI_HARD],
] as const

export class Player extends Snapshot {
  m_playerTemplate: PlayerTemplate | null = null
  m_playerDisplayName = ''
  m_handicap: Handicap = new Handicap()
  m_playerName = ''
  m_playerNameKey: NameKeyType = NameKeyType.NAMEKEY_INVALID
  m_playerIndex = 0
  m_side = ''
  m_baseSide = ''
  m_playerType: PlayerType = PlayerType.PLAYER_HUMAN
  m_money: Money = new Money()
  m_upgradeList: Upgrade | null = null
  m_radarCount = 0
  m_disableProofRadarCount = 0
  m_radarDisabled = false
  m_bombardBattlePlans = 0
  m_holdTheLineBattlePlans = 0
  m_searchAndDestroyBattlePlans = 0
  m_battlePlanBonuses: BattlePlanBonuses | null = null
  m_upgradesInProgress: UpgradeMaskType = new UpgradeMaskType()
  m_upgradesCompleted: UpgradeMaskType = new UpgradeMaskType()
  m_energy: Energy = new Energy()
  m_stats: MissionStats = new MissionStats()
  m_pBuildList: BuildListInfo | null = null
  m_color = 0
  m_nightColor = 0
  m_productionCostChanges: ReadonlyMap<NameKeyType, number> = new Map()
  m_productionTimeChanges: ReadonlyMap<NameKeyType, number> = new Map()
  m_productionVeterancyLevels: ReadonlyMap<NameKeyType, VeterancyLevel> = new Map()
  m_ai: AIPlayer | null = null
  m_mpStartIndex = 0
  m_resourceGatheringManager: ResourceGatheringManager | null = null
  m_tunnelSystem: TunnelTracker | null = null
  m_defaultTeam: Team | null = null
  m_sciences: ScienceType[] = []
  m_sciencesDisabled: ScienceType[] = []
  m_sciencesHidden: ScienceType[] = []
  m_rankLevel = 0
  m_skillPoints = 0
  m_sciencePurchasePoints = 0
  m_levelUp = 0
  m_levelDown = 0
  m_generalName = ''
  readonly m_playerTeamPrototypes: TeamPrototype[] = []
  m_playerRelations: PlayerRelationMap = new PlayerRelationMap()
  m_teamRelations: TeamRelationMap = new TeamRelationMap()
  m_academyStats: AcademyStats = new AcademyStats()
  m_canBuildUnits = true
  m_canBuildBase = true
  m_observer = false
  m_isPreorder = false
  m_skillPointsModifier = 1
  m_listInScoreScreen = false
  m_unitsShouldHunt = false
  /** Bools, which are saved in one piece. */
  readonly m_attackedBy = new Uint8Array(MAX_PLAYER_COUNT)
  /** Who looks through this player's eyes: in Generals only. In Zero Hour each object has it. */
  readonly m_visionSpiedBy: number[] = Array.from({ length: MAX_PLAYER_COUNT }, () => 0)
  m_visionSpiedMask = 0
  /** Not in the C++: a closed fault. What is made while somebody looks through this player's eyes is not seen by him, and not the next time either, for then it has been left once more than it was entered. So whoever comes to this player later is entered, and whoever goes is left. */
  readonly m_spies: { whichUnits: KindOfMaskType; byWhom: number }[] = []
  m_attackedFrame = 0
  m_cashBountyPercent = 0
  m_scoreKeeper: ScoreKeeper = new ScoreKeeper()
  readonly m_kindOfPercentProductionChangeList: KindOfPercentProductionChange[] = []
  readonly m_specialPowerReadyTimerList: SpecialPowerReadyTimerType[] = []
  m_squads: (Squad | null)[] = Array.from({ length: NUM_HOTKEY_SQUADS }, () => null)
  m_currentSelection: Squad | null = null
  m_isPlayerDead = false
  m_logicalRetaliationModeEnabled = false

  // Player.h

  getPlayerDisplayName(): string { return this.m_playerDisplayName }
  getPlayerNameKey(): NameKeyType { return this.m_playerNameKey }
  getSide(): string { return this.m_side }
  getBaseSide(): string { return this.m_baseSide }
  getPlayerTemplate(): PlayerTemplate | null { return this.m_playerTemplate }
  getHandicap(): Handicap { return this.m_handicap }
  getMoney(): Money { return this.m_money }
  getEnergy(): Energy { return this.m_energy }
  addPowerBonus(obj: Object | null): void { this.m_energy.addPowerBonus(obj) }
  removePowerBonus(obj: Object | null): void { this.m_energy.removePowerBonus(obj) }
  getResourceGatheringManager(): ResourceGatheringManager | null { return this.m_resourceGatheringManager }
  getTunnelSystem(): TunnelTracker | null { return keeperOfTunnels(this).m_tunnelSystem }
  getPlayerColor(): number { return this.m_color }
  getPlayerNightColor(): number { return this.m_nightColor }
  getPlayerType(): PlayerType { return this.m_playerType }
  getPlayerIndex(): number { return this.m_playerIndex }
  /** A PlayerMaskType has 16 bits. */
  getPlayerMask(): number { return (1 << this.m_playerIndex) & 0xffff }
  getCompletedUpgradeMask(): UpgradeMaskType { return this.m_upgradesCompleted }
  getNumBattlePlansActive(): number { return this.m_bombardBattlePlans + this.m_holdTheLineBattlePlans + this.m_searchAndDestroyBattlePlans }
  getDefaultTeam(): Team | null { return this.m_defaultTeam }
  getBuildList(): BuildListInfo | null { return this.m_pBuildList }
  getPlayerTeams(): readonly TeamPrototype[] { return this.m_playerTeamPrototypes }
  getMpStartIndex(): number { return this.m_mpStartIndex }
  getUnitsShouldHunt(): boolean { return this.m_unitsShouldHunt }
  getCanBuildUnits(): boolean { return this.m_canBuildUnits }
  setCanBuildUnits(canProduce: boolean): void { this.m_canBuildUnits = canProduce }
  getCanBuildBase(): boolean { return this.m_canBuildBase }
  setCanBuildBase(canProduce: boolean): void { this.m_canBuildBase = canProduce }
  didPlayerPreorder(): boolean { return this.m_isPreorder }
  getScoreKeeper(): ScoreKeeper { return this.m_scoreKeeper }
  getAttackedFrame(): number { return this.m_attackedFrame }
  getCashBounty(): number { return this.m_cashBountyPercent }
  setCashBounty(percentage: number): void { this.m_cashBountyPercent = percentage }
  getAcademyStats(): AcademyStats { return this.m_academyStats }
  isLogicalRetaliationModeEnabled(): boolean { return this.m_logicalRetaliationModeEnabled }
  setLogicalRetaliationModeEnabled(set: boolean): void { this.m_logicalRetaliationModeEnabled = set }
  getSkillPoints(): number { return this.m_skillPoints }
  getSciencePurchasePoints(): number { return this.m_sciencePurchasePoints }
  getRankLevel(): number { return this.m_rankLevel }
  getSkillPointsLevelUp(): number { return this.m_levelUp }
  getSkillPointsLevelDown(): number { return this.m_levelDown }
  setSkillPointsModifier(expMod: number): void { this.m_skillPointsModifier = expMod }

  // Player.cpp

  constructor(playerIndex: number) {
    super()
    this.m_playerIndex = playerIndex
    this.init(null)
  }

  init(pt: PlayerTemplate | null): void {
    this.m_skillPointsModifier = 1
    this.m_attackedFrame = 0
    // The original leaves these to initFromDict, where the neutral player never comes, and which asks for the place before it knows the new one: whoever had played before had other ones than who opened the page for this match.
    if (isNetworkGame()) {
      this.m_attackedBy.fill(0)
      this.m_playerRelations.m_map.clear()
      this.m_mpStartIndex = 0
    }

    this.m_isPreorder = false
    this.m_isPlayerDead = false

    this.m_radarCount = 0
    this.m_disableProofRadarCount = 0
    this.m_radarDisabled = false

    this.m_bombardBattlePlans = 0
    this.m_holdTheLineBattlePlans = 0
    this.m_searchAndDestroyBattlePlans = 0
    this.m_battlePlanBonuses?.destroy()
    this.m_battlePlanBonuses = null

    this.deleteUpgradeList()

    this.m_energy.init(this)
    this.m_stats.init()
    this.m_pBuildList?.destroy()
    this.m_pBuildList = null
    this.m_defaultTeam = null

    this.m_ai?.destroy()
    this.m_ai = null

    this.m_resourceGatheringManager?.destroy()
    this.m_resourceGatheringManager = null

    this.newSquads()

    this.m_tunnelSystem?.destroy()
    this.m_tunnelSystem = null

    this.m_canBuildBase = true
    this.m_canBuildUnits = true
    this.m_observer = false
    this.m_cashBountyPercent = 0
    this.m_listInScoreScreen = true

    this.m_unitsShouldHunt = false

    if (pt) {
      this.m_side = pt.getSide()
      this.m_baseSide = RTS.GENERALS ? this.m_side : pt.getBaseSide()
      this.m_productionCostChanges = new Map(pt.getProductionCostChanges())
      this.m_productionTimeChanges = new Map(pt.getProductionTimeChanges())
      this.m_productionVeterancyLevels = new Map(pt.getProductionVeterancyLevels())
      this.m_color = pt.getPreferredColor()!.getAsInt() | 0xff000000
      this.m_nightColor = this.m_color

      this.m_money.set(pt.getMoney()!)
      this.m_money.setPlayerIndex(this.getPlayerIndex())

      this.m_handicap.set(pt.getHandicap()!)

      if (Pro.startingMoney !== 0) {
        this.m_money.init()
        this.m_money.deposit(Pro.startingMoney * 1000, false)
      } else if (this.m_money.countMoney() === 0) {
        // Takes over the player index of the starting cash too, so that this money's sounds and its income for the academy go to player 0.
        if (RTS.GENERALS) this.m_money.deposit(G.TheWritableGlobalData!.m_defaultStartingCash.countMoney(), false)
        else this.m_money.set(G.TheGameInfo ? G.TheGameInfo.getStartingCash() : G.TheWritableGlobalData!.m_defaultStartingCash)
      }

      this.m_playerDisplayName = ''
      this.m_playerName = ''
      this.m_playerNameKey = NameKeyType.NAMEKEY_INVALID
      this.m_playerType = PlayerType.PLAYER_COMPUTER
      this.m_observer = pt.isObserver()
      this.m_isPlayerDead = this.m_observer // observers are dead
    } else {
      // no player template? must be the neutral player!
      this.m_side = ''
      this.m_baseSide = ''
      this.m_productionCostChanges = new Map()
      this.m_productionTimeChanges = new Map()
      this.m_productionVeterancyLevels = new Map()
      this.m_color = NEUTRAL_PLAYER_COLOR
      this.m_nightColor = NEUTRAL_PLAYER_COLOR
      this.m_money.init()
      this.m_handicap.init()

      this.m_playerDisplayName = ''
      this.m_playerName = ''
      this.m_playerNameKey = NAMEKEY('')
      this.m_playerType = PlayerType.PLAYER_COMPUTER

      // neutral is always "allied" with self -- this is the only thing ever allied with neutral!
      this.setPlayerRelationship(this, Relationship.ALLIES)
    }
    // reset each player
    this.m_scoreKeeper.reset(this.m_playerIndex)
    this.m_playerTemplate = pt

    // reset rank info
    this.resetRank()
    this.m_sciencesDisabled.length = 0
    this.m_sciencesHidden.length = 0

    this.m_specialPowerReadyTimerList.length = 0

    for (const tof of this.m_kindOfPercentProductionChangeList) tof.destroy()
    this.m_kindOfPercentProductionChangeList.length = 0

    this.getAcademyStats().init(this)

    // Always off at the beginning of a game! Only GameLogic::update has
    // the power to turn it on. Don't want to cause desyncs!
    this.m_logicalRetaliationModeEnabled = false
  }

  /** What init and initFromDict both write out. */
  private newSquads(): void {
    for (let i = 0; i < NUM_HOTKEY_SQUADS; ++i) {
      this.m_squads[i]?.destroy()
      this.m_squads[i] = new Squad()
    }
    this.m_currentSelection?.destroy()
    this.m_currentSelection = new Squad()
  }

  override destroy(): void {
    this.m_defaultTeam = null
    this.m_playerTemplate = null

    for (const it of this.m_playerTeamPrototypes) it.friend_setOwningPlayer(null)
    this.m_playerTeamPrototypes.length = 0 // empty, but don't free the contents

    this.m_teamRelations.destroy()
    this.m_playerRelations.destroy()

    for (let i = 0; i < NUM_HOTKEY_SQUADS; ++i) {
      this.m_squads[i]?.destroy()
      this.m_squads[i] = null
    }

    this.m_currentSelection?.destroy()
    this.m_currentSelection = null

    this.m_battlePlanBonuses?.destroy()
    this.m_battlePlanBonuses = null
    super.destroy()
  }

  getRelationship(that: Team | null): Relationship {
    if (that) {
      // do we have an override for that particular team? if so, return it.
      if (this.m_teamRelations.m_map.size !== 0) {
        const it = this.m_teamRelations.m_map.get(that.getID())
        if (it !== undefined) return Pro.truce === 0 ? it : orTruce(it, this, that.getControllingPlayer())
      }

      // hummm... well, do we have something for that team's player?
      if (this.m_playerRelations.m_map.size !== 0) {
        const thatPlayer = that.getControllingPlayer()
        if (thatPlayer !== null) {
          const it = this.m_playerRelations.m_map.get(thatPlayer.getPlayerIndex())
          if (it !== undefined) return Pro.truce === 0 ? it : orTruce(it, this, thatPlayer)
        }
      }
    }
    return Relationship.NEUTRAL
  }

  setPlayerRelationship(that: Player | null, r: Relationship): void {
    if (that !== null) this.m_playerRelations.m_map.set(that.getPlayerIndex(), r)
    this.m_enemies = -1
  }

  /** Not in the C++: whom m_playerRelations calls an enemy, a bit for each, or -1 when that is to be looked up anew. */
  private m_enemies: number = -1
  getEnemies(): number {
    if (this.m_enemies < 0) {
      this.m_enemies = 0
      for (let i = 0; i < MAX_PLAYER_COUNT; ++i) if (this.m_playerRelations.m_map.get(i) === Relationship.ENEMIES) this.m_enemies |= 1 << i
    }
    return this.m_enemies
  }

  setTeamRelationship(that: Team | null, r: Relationship): void {
    if (that !== null) this.m_teamRelations.m_map.set(that.getID(), r)
  }

  removeTeamRelationship(that: Team | null): boolean {
    if (this.m_teamRelations.m_map.size !== 0) {
      if (that === null) {
        this.m_teamRelations.m_map.clear()
        return true
      } else {
        return this.m_teamRelations.m_map.delete(that.getID())
      }
    }
    return false
  }

  setBuildList(pBuildList: BuildListInfo | null): void {
    this.m_pBuildList?.destroy()
    this.m_pBuildList = pBuildList
  }

  addToBuildList(obj: Object | null): void {
    const newInfo = new BuildListInfo()
    newInfo.setObjectID(obj!.getID())
    newInfo.setTemplateName(obj!.getTemplate()!.getName())
    newInfo.setLocation(obj!.getPosition()!)
    newInfo.setAngle(obj!.getOrientation())
    newInfo.setNumRebuilds(0) // Can't rebuild.
    newInfo.setNextBuildList(this.m_pBuildList)
    this.m_pBuildList = newInfo
  }

  addToPriorityBuildList(templateName: string, pos: Coord3D | null, angle: number): void {
    const newInfo = new BuildListInfo()
    newInfo.setTemplateName(templateName)
    newInfo.setLocation(pos!)
    newInfo.setAngle(angle)
    newInfo.markPriorityBuild()
    newInfo.setNumRebuilds(1) // Build once.
    newInfo.setNextBuildList(this.m_pBuildList)
    this.m_pBuildList = newInfo
  }

  update(): void {
    if (this.m_ai) this.m_ai.update()

    // Allow the teams this player owns to update themselves.
    const prototypes = this.m_playerTeamPrototypes
    for (let i = 0, it = prototypes[0]; it; i = next(prototypes, i, it), it = prototypes[i]) {
      for (let team = it.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) team.updateGenericScripts()
    }

    if (this.m_energy.getPowerSabotagedTillFrame() !== 0 && G.TheGameLogic!.getFrame() > this.m_energy.getPowerSabotagedTillFrame()) {
      this.m_energy.setPowerSabotagedTillFrame(0) // Tells us we're no longer sabotaged for above check.
      this.m_energy.changed()
    }

    // Update the academy stats (this only checks applicable things that require a polling method)
    this.getAcademyStats().update()

    if (!RTS.GENERALS && G.ThePlayerList!.getLocalPlayer() === this && (G.TheCrew?.isFirst() ?? true)) {
      const now = G.TheGameLogic!.getFrame()
      // Only check and post the message once every second so we don't spam the message stream to account for lag.
      if (now % LOGICFRAMES_PER_SECOND === 0) {
        if (G.TheWritableGlobalData!.m_clientRetaliationModeEnabled !== this.isLogicalRetaliationModeEnabled()) {
          // Post a logical message that will switch the retaliation mode on or off.
          const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_ENABLE_RETALIATION_MODE)
          if (msg) {
            msg.appendIntegerArgument(this.getPlayerIndex())
            msg.appendBooleanArgument(G.TheWritableGlobalData!.m_clientRetaliationModeEnabled)
          }
        }
      }
    }
  }

  newMap(): void {
    if (this.m_ai && !G.TheGameLogic!.m_onlyShows) this.m_ai.newMap()
  }

  setPlayerType(t: PlayerType, skirmish: boolean): void {
    this.m_playerType = t

    this.m_ai?.destroy()
    this.m_ai = null

    if (t === PlayerType.PLAYER_COMPUTER) {
      if (skirmish || G.TheAI!.getAiData()!.m_forceSkirmishAI) this.m_ai = new AISkirmishPlayer(this)
      else this.m_ai = new AIPlayer(this)
    }
  }

  /** This is called from PlayerList->newGame() */
  setDefaultTeam(): void {
    const dt = G.TheTeamFactory!.findTeam('team' + this.m_playerName)
    if (dt) {
      this.m_defaultTeam = dt
      dt.setActive()
    }
  }

  /** This is called from PlayerList->newGame() */
  initFromDict(dict: Dict | null): void {
    const d = dict!
    const sides = G.TheSidesList!
    const tmplname = d.getAsciiString(TheKey_playerFaction.key())
    let pt = G.ThePlayerTemplateStore!.findPlayerTemplate(NAMEKEY(tmplname))

    this.init(pt)

    this.m_playerDisplayName = d.getUnicodeString(TheKey_playerDisplayName.key())
    const pname = d.getAsciiString(TheKey_playerName.key())
    this.m_playerName = pname
    this.m_playerNameKey = NAMEKEY(pname)

    const exists = ref(false)
    let skirmish = false
    let forceHuman = false
    if (d.getBool(TheKey_playerIsSkirmish.key(), exists)) {
      // srj sez: check to ensure the map actually has a skirmish player... ordinarily it should, but
      // poorly-formed user maps might not, which would be bad, and could crash us later. so if it doesn't
      // actually have a skirmish player defined for this side, declare it nonskirmish... the player won't
      // really work, but it's better than crashing.
      for (let spIdx = 0; spIdx < sides.getNumSkirmishSides(); ++spIdx) {
        const spTemplateName = sides.getSkirmishSideInfo(spIdx)!.getDict()!.getAsciiString(TheKey_playerFaction.key())
        const spt = G.ThePlayerTemplateStore!.findPlayerTemplate(NAMEKEY(spTemplateName))
        if (spt && spt.getSide() === this.getSide()) {
          skirmish = true
          break
        }
      }

      if (!skirmish) forceHuman = true
    }

    if (d.getBool(TheKey_playerIsHuman.key()) || forceHuman) {
      this.setPlayerType(PlayerType.PLAYER_HUMAN, false)
      if (d.getBool(TheKey_playerIsPreorder.key(), exists)) this.m_isPreorder = true
      if (sides.getNumSkirmishSides() > 0) {
        // Human player gets scripts from CIVILIAN player.
        // m_mpStartIndex is still the one of the game before, but 0 in a game over a network.
        const mySide = 'Civilian', number = numberOfPlace(this.m_mpStartIndex)
        let i: number
        let found = false
        let qualTemplatePlayerName = ''
        for (i = 0; i < sides.getNumSkirmishSides(); i++) {
          const templateName = sides.getSkirmishSideInfo(i)!.getDict()!.getAsciiString(TheKey_playerFaction.key())
          pt = G.ThePlayerTemplateStore!.findPlayerTemplate(NAMEKEY(templateName))
          if (pt && pt.getSide() === mySide) {
            qualTemplatePlayerName = `${sides.getSkirmishSideInfo(i)!.getDict()!.getAsciiString(TheKey_playerName.key())}${number}`
            found = true
            break
          }
        }
        if (found && sides.getSkirmishSideInfo(i)!.getScriptList()) {
          const scripts = sides.getSkirmishSideInfo(i)!.getScriptList()!.duplicateAndQualify(number, qualTemplatePlayerName, pname)
          sides.getSideInfo(this.getPlayerIndex())!.getScriptList()?.destroy()
          sides.getSideInfo(this.getPlayerIndex())!.setScriptList(scripts)
          sides.getSkirmishSideInfo(i)!.getScriptList()!.destroy()
          sides.getSkirmishSideInfo(i)!.setScriptList(null)
        }
      }
      skirmish = false
    } else {
      this.setPlayerType(PlayerType.PLAYER_COMPUTER, skirmish)
    }
    this.m_mpStartIndex = d.getInt(TheKey_multiplayerStartIndex.key(), exists)
    // Where another machine plays, a computer player has nothing to go by here.
    if (skirmish && !G.TheGameLogic!.m_onlyShows) {
      // Copy and qualify scripts, and teams.

      const mySide = this.getSide(), number = numberOfPlace(this.m_mpStartIndex)
      let skirmishNdx: number
      let found = false
      let qualTemplatePlayerName = ''
      for (skirmishNdx = 0; skirmishNdx < sides.getNumSkirmishSides(); skirmishNdx++) {
        const templateName = sides.getSkirmishSideInfo(skirmishNdx)!.getDict()!.getAsciiString(TheKey_playerFaction.key())
        pt = G.ThePlayerTemplateStore!.findPlayerTemplate(NAMEKEY(templateName))
        if (pt && pt.getSide() === mySide) {
          qualTemplatePlayerName = `${sides.getSkirmishSideInfo(skirmishNdx)!.getDict()!.getAsciiString(TheKey_playerName.key())}${number}`
          found = true
          break
        }
      }
      const diffInt = d.getInt(TheKey_skirmishDifficulty.key(), exists)
      let difficulty = G.TheScriptEngine!.getGlobalDifficulty()
      if (exists.value) difficulty = diffInt as GameDifficulty
      if (this.m_ai) this.m_ai.setAIDifficulty(difficulty)

      if (found) {
        this.m_playerName = qualTemplatePlayerName
        const scripts = sides.getSkirmishSideInfo(skirmishNdx)!.getScriptList()!.duplicateAndQualify(number, qualTemplatePlayerName, pname)
        const slist = sides.getSideInfo(this.getPlayerIndex())!.getScriptList()
        if (slist) slist.destroy()
        sides.getSideInfo(this.getPlayerIndex())!.setScriptList(scripts)
        for (let i = 0; i < sides.getNumTeams(); i++) {
          if (sides.getTeamInfo(i)!.getDict()!.getAsciiString(TheKey_teamOwner.key()) === pname) {
            // Remove any teams in this player.
            sides.removeTeam(i)
            i--
          }
        }
        // Now add teams.

        const originalPlayerName = sides.getSkirmishSideInfo(skirmishNdx)!.getDict()!.getAsciiString(TheKey_playerName.key())
        for (let i = 0; i < sides.getNumSkirmishTeams(); i++) {
          if (sides.getSkirmishTeamInfo(i)!.getDict()!.getAsciiString(TheKey_teamOwner.key()) === originalPlayerName) {
            const teamDict = sides.getSkirmishTeamInfo(i)!.getDict()!.clone()
            let newName = `${teamDict.getAsciiString(TheKey_teamName.key())}${number}`

            if (sides.findTeamInfo(newName)) continue
            teamDict.setAsciiString(TheKey_teamOwner.key(), pname)
            teamDict.setAsciiString(TheKey_teamName.key(), newName)
            // qualify scripts.

            const nameKeys = [
              TheKey_teamOnCreateScript.key(),
              TheKey_teamOnIdleScript.key(),
              TheKey_teamOnUnitDestroyedScript.key(),
              TheKey_teamOnDestroyedScript.key(),
              TheKey_teamEnemySightedScript.key(),
              TheKey_teamAllClearScript.key(),
              TheKey_teamProductionCondition.key(),
            ]

            for (const nameKey of nameKeys) {
              const tmpStr = teamDict.getAsciiString(nameKey, exists)
              if (exists.value && tmpStr !== '') {
                newName = `${tmpStr}${number}`
                teamDict.setAsciiString(nameKey, newName)
              }
            }

            // Now do the TheKey_teamGenericScriptHookN (where N can be from 0 to 15.)
            for (let j = 0; j < MAX_GENERIC_SCRIPTS; ++j) {
              const keyName = `${KEYNAME(TheKey_teamGenericScriptHook.key())}${j}`
              const tmpStr = teamDict.getAsciiString(NAMEKEY(keyName), exists)
              if (exists.value && tmpStr !== '') {
                newName = `${tmpStr}${number}`
                teamDict.setAsciiString(NAMEKEY(keyName), newName)
              }
            }

            // Done. Now add the team.
            sides.addTeam(teamDict)
          }
        }
      }
    }
    this.m_resourceGatheringManager?.destroy()
    this.m_resourceGatheringManager = new ResourceGatheringManager()

    this.m_tunnelSystem?.destroy()
    this.m_tunnelSystem = new TunnelTracker()

    this.m_handicap.readFromDict(d)

    this.m_enemies = -1
    this.m_playerRelations.m_map.clear() // For now, it has been decided to just fix this one.  Dear god me must reset.
    this.m_teamRelations.m_map.clear()

    this.m_attackedBy.fill(0)
    this.m_visionSpiedBy.fill(0)
    this.m_spies.length = 0
    this.m_visionSpiedMask = 0

    let c = d.getInt(TheKey_playerColor.key(), exists)
    if (exists.value) {
      this.m_color = c | 0xff000000
      this.m_nightColor = this.m_color
    }

    c = d.getInt(TheKey_playerNightColor.key(), exists)
    if (exists.value) this.m_nightColor = c | 0xff000000

    const m = d.getInt(TheKey_playerStartMoney.key(), exists)
    if (exists.value) this.m_money.deposit(m >>> 0)

    this.newSquads()
  }

  /** `isRestored`, not in the C++: a saved game is being loaded. What the plans have changed in the object stands in the file, and this comes after it is read. */
  becomingTeamMember(obj: Object | null, yes: boolean, isRestored = false): void {
    if (!obj) return

    // energy production/consumption hooks, note we ignore things that are UNDER_CONSTRUCTION
    if (!obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) obj.friend_adjustPowerForPlayer(yes)

    if (!isRestored) for (const { whichUnits, byWhom } of this.m_spies) if (obj.isAnyKindOf(whichUnits)) obj.setVisionSpied(yes, byWhom)

    // when we capture a building, we need to see if there's an AutoDepositUpdate hooked to it,
    // if so, award the cash bonus
    if (this !== G.ThePlayerList!.getNeutralPlayer() && yes) {
      const key_AutoDepositUpdate = NAMEKEY('AutoDepositUpdate')
      const adu = obj.findUpdateModule(key_AutoDepositUpdate) as AutoDepositUpdate | null
      if (adu !== null) adu.awardInitialCaptureBonus(this)
    }

    if (!isRestored && this.getNumBattlePlansActive() > 0 && obj.areModulesReady()) {
      if (yes) this.applyBattlePlanBonusesForObject(obj) // We are entering a team with active battle plans so add it's bonuses now
      else this.removeBattlePlanBonusesForObject(obj) // We are leaving a team with active battle plans so remove them now.
    }

    if (obj.isKindOf(KindOfType.KINDOF_DOZER) && obj.getAIUpdateInterface() && obj.getAIUpdateInterface()!.isIdle()) {
      // Need to remove it from the pick a peasant button
      if (yes) G.TheInGameUI!.addIdleWorker(obj)
      else G.TheInGameUI!.removeIdleWorker(obj, this.getPlayerIndex())
    }
  }

  becomingLocalPlayer(yes: boolean): void {
    if (yes) {
      // This changes the color of the little dot on the upper right side of the screen indicating
      // which team is under control.
      if (G.TheGameClient) {
        const rgb = new RGBColor()
        rgb.setFromInt(this.m_color)
        G.TheGameClient.setTeamColor(REAL_TO_INT(fround(rgb.red * 255)), REAL_TO_INT(fround(rgb.green * 255)), REAL_TO_INT(fround(rgb.blue * 255)))
      }

      if (G.ThePartitionManager) {
        const iter = G.ThePartitionManager.iterateAllObjects()!
        for (let object = iter.first(); object; object = iter.next()) {
          // Added support for updating the perceptions of garrisoned buildings containing enemy stealth units.
          // When changing teams, it is necessary to update this information.
          const contain = object.getContain()
          if (contain) {
            // The first part keeps the owner from before for the time when the building is empty again. The C++ does it here for one player's machine only.
            if (isNetworkGame()) contain.showApparentControllingPlayer()
            else contain.recalcApparentControllingPlayer()
            G.TheRadar!.removeObject(object)
            G.TheRadar!.addObject(object)
          }

          if (object.isKindOf(KindOfType.KINDOF_DISGUISER)) {
            // Added support for disguised objects, based on relationships, we either show the real color or the disguised color.
            const draw = object.getDrawable()
            if (draw) {
              const update = object.getStealth()

              if (update && update.isDisguised()) {
                const disguisedPlayer = G.ThePlayerList!.getNthPlayer(update.getDisguisedPlayerIndex())!
                if (this.getRelationship(object.getTeam()) !== Relationship.ALLIES && this.isPlayerActive()) {
                  // Neutrals and enemies will see this disguised unit as the team it's disguised as.
                  if (G.TheWritableGlobalData!.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT) draw.setIndicatorColor(disguisedPlayer.getPlayerNightColor())
                  else draw.setIndicatorColor(disguisedPlayer.getPlayerColor())
                } else {
                  // Otherwise, the color will show up as the team it really belongs to.
                  if (G.TheWritableGlobalData!.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT) draw.setIndicatorColor(object.getNightIndicatorColor())
                  else draw.setIndicatorColor(object.getIndicatorColor())
                }
                G.TheRadar!.removeObject(object)
                G.TheRadar!.addObject(object)
              }
            }
          }
        }
        iter.destroy()
      }

      if (G.TheControlBar) G.TheControlBar.markUIDirty()
    }
  }

  isSkirmishAIPlayer(): boolean {
    return this.m_ai ? this.m_ai.isSkirmishAI() : false
  }

  computeSuperweaponTarget(power: SpecialPowerTemplate | null, retPos: Coord3D | null, playerNdx: number, weaponRadius: number): boolean {
    if (this.m_ai) return this.m_ai.computeSuperweaponTarget(power!, retPos!, playerNdx, weaponRadius)

    return false
  }

  getCurrentEnemy(): Player | null {
    return this.m_ai ? this.m_ai.getAiEnemy() : null
  }

  findNaturalCommandCenter(): Object | null {
    const info = new PlayerObjectFindInfo()
    info.player = this
    this.iterateObjects(doFindCommandCenter, info)
    return info.obj
  }

  findMostReadyShortcutSpecialPowerOfType(spType: SpecialPowerType): Object | null {
    // Generals has shortcuts to the powers of the command center only.
    if (RTS.GENERALS) return this.findNaturalCommandCenter()
    const info = new PlayerObjectFindInfo()
    info.player = this
    info.spType = spType
    info.lowestReadyFrame = 0xffffffff
    this.iterateObjects(doFindSpecialPowerSourceObject, info)
    return info.obj
  }

  findMostReadyShortcutSpecialPowerForThing(thing: ThingTemplate | null, mostReadyPercentage: Ref<number>): Object | null {
    const info = new PlayerObjectFindInfo()
    info.player = this
    info.thing = thing
    info.highestPercentage = 0
    this.iterateObjects(doFindMostReadySpecialPowerForThing, info)
    mostReadyPercentage.value = info.highestPercentage
    return info.obj
  }

  findAnyExistingObjectWithThingTemplate(thing: ThingTemplate | null): Object | null {
    const info = new PlayerObjectFindInfo()
    info.player = this
    info.thing = thing
    this.iterateObjects(doFindExistingObjectWithThingTemplate, info)
    return info.obj
  }

  /** Finds a short-cut firing special power of any type arbitrarily. */
  hasAnyShortcutSpecialPower(): boolean {
    if (RTS.GENERALS) return this.findNaturalCommandCenter() !== null
    const info = new PlayerObjectFindInfo()
    info.player = this
    info.spType = SpecialPowerType.SPECIAL_INVALID // Invalid dictates that we don't care about the type.
    info.lowestReadyFrame = 0xffffffff
    this.iterateObjects(doFindSpecialPowerSourceObject, info)
    return info.obj !== null
  }

  countReadyShortcutSpecialPowersOfType(spType: SpecialPowerType): number {
    if (RTS.GENERALS) return 0
    const info = new PlayerObjectFindInfo()
    info.player = this
    info.spType = spType
    info.numReady = 0
    this.iterateObjects(doCountSpecialPowersReady, info)
    return info.numReady
  }

  getPlayerDifficulty(): GameDifficulty {
    if (this.m_ai) return this.m_ai.getAIDifficulty()
    return G.TheScriptEngine!.getGlobalDifficulty()
  }

  checkBridges(unit: Object | null, way: Waypoint | null): boolean {
    return this.m_ai ? this.m_ai.checkBridges(unit, way) : false
  }

  getAiBaseCenter(pos: Coord3D | null): boolean {
    return this.m_ai ? this.m_ai.getBaseCenter(pos!) : false
  }

  repairStructure(structureID: ObjectID): void {
    if (this.m_ai) this.m_ai.repairStructure(structureID)
  }

  /** A unit was just created and is ready to control */
  onUnitCreated(factory: Object | null, unit: Object | null): void {
    // When a a unit is completed, it becomes "real" as far as scripting is
    // concerned. jba.
    G.TheScriptEngine!.notifyOfObjectCreationOrDestruction()

    // increment our scorekeeper
    this.m_scoreKeeper.addObjectBuilt(unit)

    // ai notification callback
    if (this.m_ai) this.m_ai.onUnitProduced(factory, unit!)
  }

  isSupplySourceSafe(minSupplies: number): boolean {
    if (this.m_ai) return this.m_ai.isSupplySourceSafe(minSupplies)
    return true
  }

  isSupplySourceAttacked(): boolean {
    if (this.m_ai) return this.m_ai.isSupplySourceAttacked()
    return false
  }

  setTeamDelaySeconds(delay: number): void {
    if (this.m_ai) this.m_ai.setTeamDelaySeconds(delay)
  }

  guardSupplyCenter(team: Team | null, minSupplies: number): void {
    if (this.m_ai) this.m_ai.guardSupplyCenter(team!, minSupplies)
  }

  /** A team is about to be destroyed */
  preTeamDestroy(team: Team | null): void {
    if (this.m_ai) this.m_ai.aiPreTeamDestroy(team)

    // The original keeps the pointer to the team that is gone.
    if (this.m_defaultTeam === team) this.m_defaultTeam = null
  }

  /** a structure that was under construction has become completed */
  onStructureConstructionComplete(builder: Object | null, object: Object | null, isRebuild: boolean): void {
    const structure = object!
    // When a a structure is completed, it becomes "real" as far as scripting is
    // concerned. jba.
    G.TheScriptEngine!.notifyOfObjectCreationOrDestruction()

    // Update the pathfind footprint.  Sometimes when rubble has to be removed
    // to build, the initial footprint while building is goofy.  jba.
    G.TheAI!.pathfinder()!.removeObjectFromPathfindMap(structure)
    G.TheAI!.pathfinder()!.addObjectToPathfindMap(structure)

    // increment our scorekeeper
    if (isRebuild === false) {
      this.m_scoreKeeper.addObjectBuilt(structure)
      this.m_scoreKeeper.addMoneySpent(structure.getTemplate()!.calcCostToBuild(this))
    }

    structure.friend_adjustPowerForPlayer(true)

    // ai notification callback
    if (this.m_ai) this.m_ai.onStructureProduced(builder, structure)

    // the GUI needs to re-evaluate the information being displayed to the user now
    if (G.TheControlBar) G.TheControlBar.markUIDirty()

    this.tellOfSuperweapon(structure)
  }

  /** This object may require us to play some EVA sounds. */
  tellOfSuperweapon(structure: Object): void {
    if (structure.m_interfaces.m_specialPower.some(sp => isPowerForbidden(structure, sp.getSpecialPowerTemplate()))) return
    const localPlayer = G.ThePlayerList!.getLocalPlayer()!
    // Generals warns of an enemy's only.
    if (RTS.GENERALS && (localPlayer === structure.getControllingPlayer() || isNoEnemy(localPlayer, structure))) return
    const superweaponDetected = (own: EvaMessage, ally: EvaMessage, enemy: EvaMessage): void => {
      if (localPlayer === structure.getControllingPlayer()) G.TheEva!.setShouldPlay(own)
      else if (isNoEnemy(localPlayer, structure)) G.TheEva!.setShouldPlay(ally)
      else G.TheEva!.setShouldPlay(enemy)
    }

    if (
      structure.hasSpecialPower(SpecialPowerType.SPECIAL_PARTICLE_UPLINK_CANNON) ||
      structure.hasSpecialPower(SpecialPowerType.SUPW_SPECIAL_PARTICLE_UPLINK_CANNON) ||
      structure.hasSpecialPower(SpecialPowerType.LAZR_SPECIAL_PARTICLE_UPLINK_CANNON)
    ) {
      superweaponDetected(EvaMessage.EVA_SuperweaponDetected_Own_ParticleCannon, EvaMessage.EVA_SuperweaponDetected_Ally_ParticleCannon, EvaMessage.EVA_SuperweaponDetected_Enemy_ParticleCannon)
    }

    if (
      structure.hasSpecialPower(SpecialPowerType.SPECIAL_NEUTRON_MISSILE) ||
      structure.hasSpecialPower(SpecialPowerType.NUKE_SPECIAL_NEUTRON_MISSILE) ||
      structure.hasSpecialPower(SpecialPowerType.SUPW_SPECIAL_NEUTRON_MISSILE)
    ) {
      superweaponDetected(EvaMessage.EVA_SuperweaponDetected_Own_Nuke, EvaMessage.EVA_SuperweaponDetected_Ally_Nuke, EvaMessage.EVA_SuperweaponDetected_Enemy_Nuke)
    }

    if (structure.hasSpecialPower(SpecialPowerType.SPECIAL_SCUD_STORM)) {
      superweaponDetected(EvaMessage.EVA_SuperweaponDetected_Own_ScudStorm, EvaMessage.EVA_SuperweaponDetected_Ally_ScudStorm, EvaMessage.EVA_SuperweaponDetected_Enemy_ScudStorm)
    }
  }

  onStructureUndone(structure: Object | null): void {
    this.m_scoreKeeper.removeObjectBuilt(structure)
  }

  addTeamToList(team: TeamPrototype | null): void {
    if (this.m_playerTeamPrototypes.includes(team!)) return // already present

    this.m_playerTeamPrototypes.push(team!)
  }

  removeTeamFromList(team: TeamPrototype | null): void {
    const it = this.m_playerTeamPrototypes.indexOf(team!)
    if (it >= 0) this.m_playerTeamPrototypes.splice(it, 1)
  }

  healAllObjects(): void {
    const prototypes = this.m_playerTeamPrototypes
    for (let i = 0, it = prototypes[0]; it; i = next(prototypes, i, it), it = prototypes[i]) it.healAllObjects()
  }

  iterateObjects<T>(func: (obj: Object, userData: T) => void, userData: T): void {
    const prototypes = this.m_playerTeamPrototypes
    for (let i = 0, it = prototypes[0]; it; i = next(prototypes, i, it), it = prototypes[i]) it.iterateObjects(func, userData)
  }

  countObjectsByThingTemplate(numTmplates: number, things: readonly (ThingTemplate | null)[], ignoreDead: boolean, counts: number[], ignoreUnderConstruction = true): void {
    for (let i = 0; i < numTmplates; ++i) counts[i] = 0

    for (const it of this.m_playerTeamPrototypes) it.countObjectsByThingTemplate(numTmplates, things, ignoreDead, counts, ignoreUnderConstruction)
  }

  countBuildings(): number {
    let retVal = 0

    for (const it of this.m_playerTeamPrototypes) retVal += it.countBuildings()
    return retVal
  }

  countObjects(setMask: KindOfMaskType, clearMask: KindOfMaskType): number {
    let retVal = 0

    for (const it of this.m_playerTeamPrototypes) retVal += it.countObjects(setMask, clearMask)
    return retVal
  }

  findClosestByKindOf(queryObject: Object | null, setMask: KindOfMaskType, clearMask: KindOfMaskType): Object | null {
    if (queryObject === null) return null

    const data = new ClosestKindOfData(setMask, clearMask, queryObject)

    // Magic presto!  data ends up with the answer in it!
    this.iterateObjects(findClosestKindOf, data)

    return data.m_closest
  }

  /** Not in the C++: the building that hasAnyBuildings found last. Each player is asked in each frame, and mostly it still stands. */
  private m_foundBuilding: Object | null = null

  hasAnyBuildings_KindOfMaskType(kindOf: KindOfMaskType): boolean {
    const last = this.m_foundBuilding
    if (last && last.getControllingPlayer() === this && !last.isEffectivelyDead() && !last.isDestroyed() && last.isKindOf(KindOfType.KINDOF_STRUCTURE) && last.isKindOfMulti(kindOf, KINDOFMASK_NONE)) return true
    for (const it of this.m_playerTeamPrototypes) {
      if (!it.hasAnyBuildings_KindOfMaskType(kindOf)) continue
      this.m_foundBuilding = foundBuilding.value
      return true
    }
    this.m_foundBuilding = null
    return false
  }

  /** So many units of his live of which this engine has no object: GameEngine.m_logicElsewhere.forEachFar */
  m_unseen = 0
  hasAnyUnits(): boolean {
    if (this.m_unseen > 0) return true
    for (const it of this.m_playerTeamPrototypes) if (it.hasAnyUnits()) return true
    return false
  }

  hasAnyObjects(): boolean {
    if (this.m_unseen > 0) return true
    for (const it of this.m_playerTeamPrototypes) if (it.hasAnyObjects()) return true
    return false
  }

  hasAnyBuildFacility(): boolean {
    for (const it of this.m_playerTeamPrototypes) if (it.hasAnyBuildFacility()) return true
    return false
  }

  updateTeamStates(): void {
    const prototypes = this.m_playerTeamPrototypes
    for (let i = 0, it = prototypes[0]; it; i = next(prototypes, i, it), it = prototypes[i]) it.updateState()
  }

  isLocalPlayer(): boolean {
    return this === G.ThePlayerList!.getLocalPlayer()
  }

  setListInScoreScreen(listInScoreScreen: boolean): void {
    this.m_listInScoreScreen = listInScoreScreen
  }

  getListInScoreScreen(): boolean {
    return this.m_listInScoreScreen
  }

  getSupplyBoxValue(): number {
    return G.TheWritableGlobalData!.m_baseValuePerSupplyBox >>> 0
  }

  getProductionCostChangePercent(buildTemplateName: string): number {
    return this.m_productionCostChanges.get(NAMEKEY(buildTemplateName)) ?? 0
  }

  getProductionTimeChangePercent(buildTemplateName: string): number {
    return this.m_productionTimeChanges.get(NAMEKEY(buildTemplateName)) ?? 0
  }

  getProductionVeterancyLevel(buildTemplateName: string): VeterancyLevel {
    return this.m_productionVeterancyLevels.get(NAMEKEY(buildTemplateName)) ?? VeterancyLevel.LEVEL_FIRST
  }

  friend_setSkillset(skillSet: number): void {
    if (this.m_ai) this.m_ai.selectSkillset(skillSet)
  }

  setUnitsShouldHunt(unitsShouldHunt: boolean, source: CommandSourceType): void {
    this.m_unitsShouldHunt = unitsShouldHunt

    const pos = new Coord3D()
    G.ThePartitionManager!.getMostValuableLocation(this.getPlayerIndex(), AllowPlayerRelationship.ALLOW_ENEMIES, ValueOrThreat.VOT_CashValue, pos)
    const disqualifyingKindofs = MAKE_KINDOF_MASK(KindOfType.KINDOF_DOZER, KindOfType.KINDOF_HARVESTER, KindOfType.KINDOF_IGNORES_SELECT_ALL)
    forEachObject(this.m_playerTeamPrototypes, obj => {
      if (obj.isAnyKindOf(disqualifyingKindofs)) return // Harvesters, dozers etc.

      obj.leaveGroup()
      const ai = obj.getAIUpdateInterface()
      if (ai) {
        if (unitsShouldHunt) ai.aiHunt(source)
        else ai.aiIdle(source)
      }
    })
  }

  killPlayer(): void {
    const prototypes = this.m_playerTeamPrototypes
    for (let i = 0, it = prototypes[0]; it; i = next(prototypes, i, it), it = prototypes[i]) {
      for (let team = it.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) team.evacuateTeam() // force containers on team to dump contents
    }

    this.m_isPlayerDead = true // this is so OCLs don't ever again spawn useful units for us.

    for (let i = 0, it = prototypes[0]; it; i = next(prototypes, i, it), it = prototypes[i]) {
      for (let team = it.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) team.killTeam()
    }
    if (G.TheGameLogic!.isInSinglePlayerGame()) {
      if (this.getPlayerType() === PlayerType.PLAYER_COMPUTER) {
        // This is an AI player in a solo mission - leave him alive so he can be used later. jba.
        this.m_isPlayerDead = false // this is so we can later spawn useful units for us.
        return
      }
    }
    if (this.isLocalPlayer() && !G.TheGameLogic!.isInShellGame()) {
      this.becomingLocalPlayer(true) // recalc disguises, etc
      if (G.TheControlBar) {
        if (this.isPlayerActive()) G.TheControlBar.setControlBarSchemeByPlayer(this)
        else G.TheControlBar.setControlBarSchemeByPlayerTemplate(G.ThePlayerTemplateStore!.findPlayerTemplate(NAMEKEY('FactionObserver')))
      }
    }

    this.m_money.withdraw(this.m_money.countMoney()) // force $$$ to 0 on death
  }

  setObjectsEnabled(templateTypeToAffect: string, enable: boolean): void {
    forEachObject(this.m_playerTeamPrototypes, obj => {
      if (obj.getTemplate()!.getName() === templateTypeToAffect) obj.setScriptStatus(ObjectScriptStatusBit.OBJECT_STATUS_SCRIPT_DISABLED, !enable)
    })
  }

  transferAssetsFromThat(that: Player | null): void {
    const defaultTeam = this.getDefaultTeam()
    if (!defaultTeam) return

    const objsToTransfer: Object[] = []

    // let's not transfer beacons
    const beaconTemplate = G.TheThingFactory!.findTemplate(that!.getPlayerTemplate()!.getBeaconTemplate())

    // transfer all his units.
    forEachObject(that!.m_playerTeamPrototypes, obj => {
      if (!obj.getTemplate()!.isEquivalentTo(beaconTemplate)) objsToTransfer.push(obj)
    })

    for (const itObjs of objsToTransfer) itObjs.setTeam(defaultTeam)

    // transfer all his money
    const allMoney = that!.getMoney().countMoney()
    that!.getMoney().withdraw(allMoney)
    this.getMoney().deposit(allMoney)
  }

  garrisonAllUnits(source: CommandSourceType): void {
    const f1 = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_STRUCTURE), KINDOFMASK_NONE)

    const pos = new Coord3D(50, 50, 50)
    const iterBuilding = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(pos, 1e9, DistanceCalculationType.FROM_CENTER_3D, [f1], IterOrderType.ITER_SORTED_NEAR_TO_FAR)!

    forEachObject(this.m_playerTeamPrototypes, obj => {
      const ai = obj.getAIUpdateInterface()
      if (!ai) return

      for (let theBuilding = iterBuilding.first(); theBuilding; theBuilding = iterBuilding.next()) {
        const contain = theBuilding.getContain()
        if (contain) {
          const player = contain.getPlayerWhoEntered()
          if (!(player === 0 || player === obj.getControllingPlayer()!.getPlayerMask())) continue
        }
        if (!G.TheActionManager!.canEnterObject(obj, theBuilding, source, CanEnterType.CHECK_CAPACITY)) continue

        ai.aiEnter(theBuilding, source)
      }
    })
    iterBuilding.destroy()
  }

  ungarrisonAllUnits(source: CommandSourceType): void {
    forEachObject(this.m_playerTeamPrototypes, obj => {
      const ai = obj.getAIUpdateInterface()
      if (!ai) return

      // Tell everything that has stuff in it to kick them all out.  You can't tell the people to get
      // out of what they are in, because they may not know, or they may be two transports deep, and their
      // transport may not know where they are.
      // And check for building so you don't unload transports in the ungarrison command
      if (obj.isKindOf(KindOfType.KINDOF_STRUCTURE)) ai.aiEvacuate(false, source)
    })
  }

  setUnitsShouldIdleOrResume(idle: boolean): void {
    forEachObject(this.m_playerTeamPrototypes, obj => {
      if (obj.isKindOf(KindOfType.KINDOF_STRUCTURE)) return

      const ai = obj.getAIUpdateInterface()
      if (!ai) return

      if (idle) {
        // force it to move to its position to make it stop.
        ai.aiMoveToPosition(obj.getPosition(), CommandSourceType.CMD_FROM_SCRIPT)
      } else {
        // Here is the special bit for this exit style, force wanting on SupplyTruck types
        if (ai.isIdle()) {
          const supplyTruckAI = ai.getSupplyTruckAIInterface()
          if (supplyTruckAI) supplyTruckAI.setForceWantingState(true)
        }
      }
    })
  }

  sellEverythingUnderTheSun(): void {
    this.iterateObjects(sellBuildings, null)
  }

  allowedToBuild(tmplate: ThingTemplate | null): boolean {
    if (!this.m_canBuildBase && tmplate!.isKindOf(KindOfType.KINDOF_STRUCTURE)) return false

    if (!this.m_canBuildUnits && !tmplate!.isKindOf(KindOfType.KINDOF_STRUCTURE)) return false

    return true
  }

  buildSpecificTeam(teamProto: TeamPrototype | null): void {
    // Do a priority build.
    if (this.m_ai) this.m_ai.buildSpecificAITeam(teamProto, true)
  }

  buildBaseDefense(flank: boolean): void {
    if (this.m_ai) this.m_ai.buildAIBaseDefense(flank)
  }

  buildBaseDefenseStructure(thingName: string, flank: boolean): void {
    if (this.m_ai) this.m_ai.buildAIBaseDefenseStructure(thingName, flank)
  }

  buildSpecificBuilding(thingName: string): void {
    if (this.m_ai) this.m_ai.buildSpecificAIBuilding(thingName)
  }

  buildBySupplies(minimumCash: number, thingName: string): void {
    if (this.m_ai) this.m_ai.buildBySupplies(minimumCash, thingName)
  }

  buildSpecificBuildingNearestTeam(thingName: string, team: Team | null): void {
    if (this.m_ai) this.m_ai.buildSpecificBuildingNearestTeam(thingName, team)
  }

  buildUpgrade(upgrade: string): void {
    if (this.m_ai) this.m_ai.buildUpgrade(upgrade)
  }

  recruitSpecificTeam(teamProto: TeamPrototype | null, recruitRadius: number): void {
    if (this.m_ai) this.m_ai.recruitSpecificAITeam(teamProto, recruitRadius)
  }

  calcClosestConstructionZoneLocation(constructTemplate: ThingTemplate | null, location: Coord3D | null): boolean {
    if (this.m_ai) return this.m_ai.calcClosestConstructionZoneLocation(constructTemplate, location)

    return false
  }

  doBountyForKill(killer: Object | null, victim: Object | null): void {
    if (!killer || !victim) return

    // srj sez: per dustin, no experience (et al) for killing things under construction.
    if (victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return

    const costToBuild = victim.getTemplate()!.calcCostToBuild(victim.getControllingPlayer())
    // A closed fault: the rounding of the percentage gives a dollar more than it should for many prices.
    const bounty = REAL_TO_INT_CEIL(fround(fround(fround(costToBuild) * this.m_cashBountyPercent) - (Pro.repairs ? fround(0.0001) : 0)))

    if (bounty) {
      this.getMoney().deposit(bounty >>> 0)
      this.m_scoreKeeper.addMoneyEarned(bounty)

      // Display cash income floating over the recipient.
      const moneyString = format(G.TheGameText!.fetch('GUI:AddCash'), bounty)
      const pos = killer.getPosition()!.clone()
      pos.z = fround(pos.z + 10) // add a little z to make it show up above the unit.
      G.TheInGameUI!.addFloatingText(moneyString, pos, GameMakeColor(255, 255, 0, 255))
    }
  }

  hasPrereqsForScience(t: ScienceType): boolean {
    return G.TheScienceStore!.playerHasPrereqsForScience(this, t)
  }

  /** returns TRUE if the player gained/lost levels as a result. */
  addSkillPoints(delta: number): boolean {
    delta = REAL_TO_INT_CEIL(fround(this.m_skillPointsModifier * fround(delta)))

    if (delta === 0) return false

    const levelCap = Math.min(G.TheGameLogic!.getRankLevelLimit(), G.TheRankInfoStore!.getRankLevelCount())
    const pointCap = G.TheRankInfoStore!.getRankInfo(levelCap)!.m_skillPointsNeeded // Cap at lowest point of cap level, not highest.

    let levelGained = false
    this.m_skillPoints = Math.min(pointCap, (this.m_skillPoints + delta) | 0)
    while (this.m_skillPoints >= this.m_levelUp) {
      // LevelUp gets increased as a side effect of setRankLevel, and this won't infinitely loop,
      // because when there are no more levels to be gained, m_levelUp is set to INT_MAX.
      this.setRankLevel(this.m_rankLevel + 1)
      levelGained = true
    }

    return levelGained
  }

  /** returns TRUE if the player gained/lost levels as a result. */
  addSkillPointsForKill(killer: Object | null, victim: Object | null): boolean {
    if (!killer || !victim) return false

    // srj sez: per dustin, no experience (et al) for killing things under construction.
    if (victim.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) return false

    const victimLevel = victim.getVeterancyLevel()
    const skillValue = victim.getTemplate()!.getSkillPointValue(victimLevel)

    return this.addSkillPoints(skillValue)
  }

  resetSciences(): void {
    this.m_sciences.length = 0

    if (this.getPlayerTemplate()) this.m_sciences = this.getPlayerTemplate()!.getIntrinsicSciences().slice()
    if (Pro.repairs) this.m_sciences.push(...sciencesOfOwnUnits(this.getSide()))

    for (let i = 1; i <= this.m_rankLevel; ++i) {
      const rank = G.TheRankInfoStore!.getRankInfo(i)
      if (rank) for (const it of rank.m_sciencesGranted) this.addScience(it)
    }

    for (const it of this.m_sciences) G.TheScriptEngine!.notifyOfAcquiredScience(this.getPlayerIndex(), it)
  }

  /** returns TRUE if sciences were gained/lost. */
  addScience(science: ScienceType): boolean {
    if (this.hasScience(science)) return false

    this.m_sciences.push(science)

    // 'wake up' any special powers controlled by, well, stuff
    const prototypes = this.m_playerTeamPrototypes
    for (let i = 0, it = prototypes[0]; it; i = next(prototypes, i, it), it = prototypes[i]) {
      for (let team = it.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        for (let obj = team.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
          for (const m of obj.getBehaviorModules()) {
            const sp = m.getSpecialPower()
            if (!sp) continue

            if (sp.getRequiredScience() === science) {
              // Turn on the power, and set it to be instantly ready, because that is cool.
              sp.onSpecialPowerCreation()
              sp.setReadyFrame(G.TheGameLogic!.getFrame())
            }
          }
        }
      }

      G.TheControlBar!.markUIDirty() // Refresh the UI to show new cameos, etc
    }

    // notify the script engine
    G.TheScriptEngine!.notifyOfAcquiredScience(this.getPlayerIndex(), science)

    return true
  }

  addSciencePurchasePoints(delta: number): void {
    const oldSPP = this.m_sciencePurchasePoints
    this.m_sciencePurchasePoints = (this.m_sciencePurchasePoints + delta) | 0
    if (this.m_sciencePurchasePoints < 0) this.m_sciencePurchasePoints = 0

    if (oldSPP !== this.m_sciencePurchasePoints && G.TheControlBar !== null) G.TheControlBar.onPlayerSciencePurchasePointsChanged(this)
  }

  attemptToPurchaseScience(science: ScienceType): boolean {
    if (!this.isCapableOfPurchasingScience(science)) return false

    const cost = G.TheScienceStore!.getSciencePurchaseCost(science)
    this.addSciencePurchasePoints(-cost)
    this.addScience(science)

    this.getAcademyStats().recordGeneralsPointsSpent(cost)

    if (G.ThePlayerList!.getLocalPlayer() === this) G.TheControlBar!.markUIDirty()

    return true
  }

  grantScience(science: ScienceType): boolean {
    if (!G.TheScienceStore!.isScienceGrantable(science)) return false // it's not grantable, so tough, can't have it, even via this method.

    return this.addScience(science)
  }

  isCapableOfPurchasingScience(science: ScienceType): boolean {
    if (science === ScienceType.SCIENCE_INVALID) return false

    if (this.hasScience(science)) return false

    if (this.isScienceDisabled(science) || this.isScienceHidden(science)) return false

    if (!this.hasPrereqsForScience(science)) return false

    const cost = G.TheScienceStore!.getSciencePurchaseCost(science)
    // purchase cost of zero means "not purchasable!"
    if (cost === 0 || cost > this.getSciencePurchasePoints()) return false

    return true
  }

  resetRank(): void {
    this.m_rankLevel = 1
    this.m_skillPoints = 0
    const nextRank = G.TheRankInfoStore!.getRankInfo(this.m_rankLevel + 1)
    this.m_levelUp = nextRank ? nextRank.m_skillPointsNeeded : INT_MAX
    this.m_levelDown = 0
    this.m_sciences.length = 0
    this.m_sciencePurchasePoints = this.getPlayerTemplate() ? this.getPlayerTemplate()!.getIntrinsicSciencePurchasePoints() : 0
    const curRank = G.TheRankInfoStore!.getRankInfo(this.m_rankLevel)
    this.m_sciencePurchasePoints = (this.m_sciencePurchasePoints + (curRank ? curRank.m_sciencePurchasePointsGranted : 0)) | 0
    this.m_generalName = G.TheGameText ? G.TheGameText.fetch('SCIENCE:GeneralName') : ''
    this.resetSciences()
  }

  /** returns TRUE if rank level really changed. */
  setRankLevel(newLevel: number): boolean {
    if (newLevel < 1) newLevel = 1
    else if (newLevel > G.TheRankInfoStore!.getRankLevelCount()) newLevel = G.TheRankInfoStore!.getRankLevelCount()

    if (newLevel > G.TheGameLogic!.getRankLevelLimit()) newLevel = G.TheGameLogic!.getRankLevelLimit()

    if (newLevel === this.m_rankLevel) return false

    const oldSPP = this.m_sciencePurchasePoints

    // when downgrading in rank, you lose everything. oh well...
    if (newLevel < this.m_rankLevel) this.resetRank()

    for (let i = this.m_rankLevel + 1; i <= newLevel; ++i) {
      const rank = G.TheRankInfoStore!.getRankInfo(i)
      if (rank) {
        // do this directly, so we can defer the UI notification till the end
        this.m_sciencePurchasePoints = (this.m_sciencePurchasePoints + rank.m_sciencePurchasePointsGranted) | 0
        if (this.m_sciencePurchasePoints < 0) this.m_sciencePurchasePoints = 0

        if (this.m_skillPoints < rank.m_skillPointsNeeded) this.m_skillPoints = rank.m_skillPointsNeeded

        for (const it of rank.m_sciencesGranted) this.addScience(it)

        this.m_levelDown = rank.m_skillPointsNeeded
      }
    }

    const nextRank = G.TheRankInfoStore!.getRankInfo(newLevel + 1)
    this.m_levelUp = nextRank ? nextRank.m_skillPointsNeeded : INT_MAX
    this.m_rankLevel = newLevel

    if (G.TheControlBar !== null) {
      if (this.m_levelUp) {
        // Play an EVA sound
        if (this.isLocalPlayer()) G.TheEva!.setShouldPlay(EvaMessage.EVA_GeneralLevelUp)
      }

      // notify of rank-change first
      G.TheControlBar.onPlayerRankChanged(this)

      // then of SPP change, if any
      if (oldSPP !== this.m_sciencePurchasePoints) G.TheControlBar.onPlayerSciencePurchasePointsChanged(this)
    }

    return true
  }

  hasScience(t: ScienceType): boolean {
    return this.m_sciences.includes(t)
  }

  isScienceDisabled(t: ScienceType): boolean {
    return this.m_sciencesDisabled.includes(t)
  }

  isScienceHidden(t: ScienceType): boolean {
    return this.m_sciencesHidden.includes(t)
  }

  setScienceAvailability(science: ScienceType, type: ScienceAvailabilityType): void {
    // First remove it from disabled sciences if it's there.
    let it = this.m_sciencesDisabled.indexOf(science)
    if (it >= 0) this.m_sciencesDisabled.splice(it, 1)
    else {
      // If still not found, remove it from hidden sciences if it's there.
      it = this.m_sciencesHidden.indexOf(science)
      if (it >= 0) this.m_sciencesHidden.splice(it, 1)
    }

    // At this point, this science shouldn't be disabled nor hidden!
    if (type === ScienceAvailabilityType.SCIENCE_DISABLED) this.m_sciencesDisabled.push(science)
    else if (type === ScienceAvailabilityType.SCIENCE_HIDDEN) this.m_sciencesHidden.push(science)
    // SCIENCE_AVAILABLE means that the science isn't in one of the hidden or disabled vecs.
  }

  getScienceAvailabilityTypeFromString(name: string): ScienceAvailabilityType {
    for (let i = 0; i < ScienceAvailabilityType.SCIENCE_AVAILABILITY_COUNT; i++) {
      if (!compareNoCase(name, ScienceAvailabilityNames[i]!)) return i as ScienceAvailabilityType
    }
    return ScienceAvailabilityType.SCIENCE_AVAILABILITY_INVALID
  }

  /** Make sure that building another of this unit/structure/object won't exceed MaxSimultaneousOfType() */
  canBuildMoreOfType(object: ThingTemplate | null): boolean {
    const whatToBuild = object!
    if (hasEnough(this, whatToBuild)) return false
    // make sure we're not maxed out for this type of unit.
    const maxSimultaneousOfType = whatToBuild.getMaxSimultaneousOfType()
    if (maxSimultaneousOfType !== 0) {
      typeCountData.count = 0
      typeCountData.type = whatToBuild
      typeCountData.linkKey = whatToBuild.getMaxSimultaneousLinkKey()
      // Assumption: Things with a KINDOF_STRUCTURE flag can never be built from
      // a factory (ProductionUpdateInterface), because the building can't move
      // out of the factory.
      typeCountData.checkProductionInterface = !whatToBuild.isKindOf(KindOfType.KINDOF_STRUCTURE)

      this.iterateObjects(countExisting, typeCountData)
      if (typeCountData.count >= maxSimultaneousOfType) return false
    }
    return true
  }

  canBuild(tmplate: ThingTemplate | null): boolean {
    if (!tmplate) return false

    if (!this.allowedToBuild(tmplate) || isForbidden(this, tmplate)) return false

    if (tmplate.getBuildable() === BuildableStatus.BSTATUS_NO) return false

    if (tmplate.getBuildable() === BuildableStatus.BSTATUS_IGNORE_PREREQUISITES) return true

    if (tmplate.getBuildable() === BuildableStatus.BSTATUS_ONLY_BY_AI && this.getPlayerType() !== PlayerType.PLAYER_COMPUTER) return false

    // we must satisfy all of the prereqs
    let prereqsOK = true
    for (let i = 0; i < tmplate.getPrereqCount(); i++) {
      const pre = tmplate.getNthPrereq(i)!
      if (pre.isSatisfied(this) === false) prereqsOK = false
    }

    if (!prereqsOK) return false

    if (!RTS.GENERALS && !this.canBuildMoreOfType(tmplate)) return false

    return true
  }

  canAffordBuild(whatToBuild: ThingTemplate | null): boolean {
    // make sure we have enough money to build this. An Int beside an UnsignedInt is compared as one.
    return whatToBuild!.calcCostToBuild(this) >>> 0 <= this.getMoney().countMoney()
  }

  deleteUpgradeList(): void {
    // delete all of the upgrades we have
    while (this.m_upgradeList) {
      const next: Upgrade | null = this.m_upgradeList.friend_getNext()
      this.m_upgradeList.destroy()
      this.m_upgradeList = next
    }

    // This doesn't call removeUpgrade, so clear these ourselves.
    this.m_upgradesInProgress.clear()
    this.m_upgradesCompleted.clear()
  }

  /** Find an upgrade in our list of upgrades with matching name key */
  findUpgrade(upgradeTemplate: UpgradeTemplate | null): Upgrade | null {
    for (let upgrade = this.m_upgradeList; upgrade; upgrade = upgrade.friend_getNext()) if (upgrade.getTemplate() === upgradeTemplate) return upgrade

    return null
  }

  hasUpgradeComplete(upgradeTemplate: UpgradeTemplate | null): boolean {
    return this.hasUpgradeComplete_UpgradeMaskType(upgradeTemplate!.getUpgradeMask())
  }

  /** This form is exposed so Objects can do quick lookups. */
  hasUpgradeComplete_UpgradeMaskType(testMask: UpgradeMaskType): boolean {
    return this.m_upgradesCompleted.testForAll(testMask)
  }

  hasUpgradeInProduction(upgradeTemplate: UpgradeTemplate | null): boolean {
    return this.m_upgradesInProgress.testForAll(upgradeTemplate!.getUpgradeMask())
  }

  /** Give the player an upgrade or change status on an existing upgrade entry */
  addUpgrade(upgradeTemplate: UpgradeTemplate | null, status: UpgradeStatusType): Upgrade {
    let u = this.findUpgrade(upgradeTemplate)

    // if no upgrade instance found, make a new one
    if (u === null) {
      u = new Upgrade(upgradeTemplate)

      // tie to list
      u.friend_setPrev(null)
      u.friend_setNext(this.m_upgradeList)
      if (this.m_upgradeList) this.m_upgradeList.friend_setPrev(u)
      this.m_upgradeList = u
    }

    // set the new status for the upgrade
    u.setStatus(status)

    // Update our Bitmasks
    const newMask = upgradeTemplate!.getUpgradeMask()
    if (status === UpgradeStatusType.UPGRADE_STATUS_IN_PRODUCTION) {
      this.m_upgradesInProgress.set_BitFlags(newMask)
    } else if (status === UpgradeStatusType.UPGRADE_STATUS_COMPLETE) {
      this.m_upgradesInProgress.clear_BitFlags(newMask)
      this.m_upgradesCompleted.set_BitFlags(newMask)
      this.onUpgradeCompleted(upgradeTemplate)
    }

    if (G.ThePlayerList!.getLocalPlayer() === this) G.TheControlBar!.markUIDirty()

    return u
  }

  /** An upgrade just finished, do things like tell all objects to recheck UpgradeModules */
  onUpgradeCompleted(_upgradeTemplate: UpgradeTemplate | null): void {
    forEachObject(this.m_playerTeamPrototypes, obj => obj.updateUpgradeModules())
  }

  removeUpgrade(upgradeTemplate: UpgradeTemplate | null): void {
    const upgrade = this.findUpgrade(upgradeTemplate)

    if (upgrade) {
      if (upgrade.friend_getNext()) upgrade.friend_getNext()!.friend_setPrev(upgrade.friend_getPrev())
      if (upgrade.friend_getPrev()) upgrade.friend_getPrev()!.friend_setNext(upgrade.friend_getNext())
      else this.m_upgradeList = upgrade.friend_getNext()

      // Clear this upgrade's bits from our mind
      const oldMask = upgradeTemplate!.getUpgradeMask()
      this.m_upgradesInProgress.clear_BitFlags(oldMask)
      this.m_upgradesCompleted.clear_BitFlags(oldMask)

      upgrade.destroy()

      if (G.ThePlayerList!.getLocalPlayer() === this) G.TheControlBar!.markUIDirty()
    }
  }

  okToPlayRadarEdgeSound(): boolean {
    return (
      !G.TheVictoryConditions!.hasSinglePlayerBeenDefeated(this) &&
      !this.m_isPlayerDead &&
      !G.TheInGameUI!.isClientQuiet() &&
      G.TheGameLogic!.isInGameLogicUpdate() &&
      G.TheGameLogic!.getFrame() > 0
    )
  }

  addRadar(disableProof: boolean): void {
    const hadRadar = this.hasRadar()

    ++this.m_radarCount

    if (disableProof) ++this.m_disableProofRadarCount // Disable proof is also in the normal refcount

    // This player just got radar, so play the "You have Radar!" sound
    if (!hadRadar && this.hasRadar() && this.okToPlayRadarEdgeSound()) playRadarSound(G.TheAudio!.getMiscAudio()!.m_radarOnlineSound, this)
  }

  removeRadar(disableProof: boolean): void {
    const hadRadar = this.hasRadar()

    --this.m_radarCount

    if (disableProof) --this.m_disableProofRadarCount // Disable proof is also in the normal refcount

    // This player just lost radar, so play the "You lost Radar!" sound
    if (hadRadar && !this.hasRadar() && this.okToPlayRadarEdgeSound()) playRadarSound(G.TheAudio!.getMiscAudio()!.m_radarOfflineSound, this)
  }

  disableRadar(): void {
    const hadRadar = this.hasRadar()
    this.m_radarDisabled = true

    // This player just lost radar, so play the "You lost Radar!" sound
    if (hadRadar && !this.hasRadar() && this.okToPlayRadarEdgeSound()) playRadarSound(G.TheAudio!.getMiscAudio()!.m_radarOfflineSound, this)
  }

  enableRadar(): void {
    const hadRadar = this.hasRadar()
    this.m_radarDisabled = false

    // This player just got radar, so play the "You have Radar!" sound
    if (!hadRadar && this.hasRadar() && this.okToPlayRadarEdgeSound()) playRadarSound(G.TheAudio!.getMiscAudio()!.m_radarOnlineSound, this)
  }

  hasRadar(): boolean {
    if (this.m_radarDisabled && this.m_disableProofRadarCount === 0) return false // Nope, no matter how many you have, if I say no, you don't have it

    // Otherwise, check if I actually do have it.
    return this.m_radarCount > 0
  }

  onPowerBrownOutChange(brownOut: boolean): void {
    // Everything that changes due to Player's power supply goes in here.
    if (brownOut) this.disableRadar()
    else this.enableRadar() // This doesn't give radar necessarily, it just removes the restriction

    this.iterateObjects(doPowerDisable, brownOut) // This function is so cool.
  }

  // SEVERAL OBJECTS (LIKE MULTIPLE COMMAND CENTERS) MAY HAVE MATCHING SETS OF SPECIAL POWERS
  // THIS KEEPS THEM IN SYNC SO IT LOOKS LIKE EACH SPECIAL POWER IS SHARED BETWEEN ALL

  addNewSharedSpecialPowerTimer(temp: SpecialPowerTemplate | null, frame: number): void {
    const newTimer = new SpecialPowerReadyTimerType()
    newTimer.m_templateID = temp!.getID()
    newTimer.m_readyFrame = frame
    this.m_specialPowerReadyTimerList.push(newTimer)
  }

  resetOrStartSpecialPowerReadyFrame(temp: SpecialPowerTemplate | null): void {
    const lookupID = temp!.getID()
    const now = G.TheGameLogic!.getFrame()

    for (const timer of this.m_specialPowerReadyTimerList) {
      if (timer.m_templateID === lookupID) {
        timer.m_readyFrame = (now + temp!.getReloadTime()) >>> 0
        return
      }
    }

    this.addNewSharedSpecialPowerTimer(temp, now)
  }

  expressSpecialPowerReadyFrame(temp: SpecialPowerTemplate | null, frame: number): void {
    for (const timer of this.m_specialPowerReadyTimerList) {
      if (timer.m_templateID === temp!.getID()) {
        timer.m_readyFrame = frame
        return
      }
    }

    this.addNewSharedSpecialPowerTimer(temp, frame)
  }

  getOrStartSpecialPowerReadyFrame(temp: SpecialPowerTemplate | null): number {
    const lookupID = temp!.getID()
    const now = G.TheGameLogic!.getFrame()

    for (const timer of this.m_specialPowerReadyTimerList) if (timer.m_templateID === lookupID) return timer.m_readyFrame

    // In the C++ the timer begins also when the control bar asks, which it does on one machine only.
    if (G.TheGameLogic!.isInGameLogicUpdate()) this.addNewSharedSpecialPowerTimer(temp, now)
    return now
  }

  friend_applyDifficultyBonusesForObject(obj: Object | null, apply: boolean): void {
    if (G.TheGameLogic!.isInSinglePlayerGame()) {
      const healthFactor = G.TheWritableGlobalData!.m_soloPlayerHealthBonusForDifficulty[this.getPlayerType()]![this.getPlayerDifficulty()]!
      if (healthFactor !== 1) {
        const body = obj!.getBodyModule()!
        if (apply) body.setMaxHealth(fround(body.getMaxHealth() * healthFactor), MaxHealthChangeType.PRESERVE_RATIO)
        else body.setMaxHealth(fround(body.getMaxHealth() / healthFactor), MaxHealthChangeType.PRESERVE_RATIO)
      }
      const condition = wbonus[this.getPlayerType() as 0 | 1][this.getPlayerDifficulty() as 0 | 1 | 2]
      if (apply) obj!.setWeaponBonusCondition(condition)
      else obj!.clearWeaponBonusCondition(condition)
    }
  }

  /** note, bonus is an in-out parm. */
  changeBattlePlan(plan: BattlePlanStatus, delta: number, bonuses: BattlePlanBonuses | null): void {
    const bonus = bonuses!
    let addBonus = false
    let removeBonus = false
    switch (plan) {
      case BattlePlanStatus.PLANSTATUS_BOMBARDMENT:
        this.m_bombardBattlePlans += delta
        if (this.m_bombardBattlePlans === 1 && delta === 1) addBonus = true
        else if (this.m_bombardBattlePlans === 0 && delta === -1) removeBonus = true
        break
      case BattlePlanStatus.PLANSTATUS_HOLDTHELINE:
        this.m_holdTheLineBattlePlans += delta
        if (this.m_holdTheLineBattlePlans === 1 && delta === 1) addBonus = true
        else if (this.m_holdTheLineBattlePlans === 0 && delta === -1) removeBonus = true
        break
      case BattlePlanStatus.PLANSTATUS_SEARCHANDDESTROY:
        this.m_searchAndDestroyBattlePlans += delta
        if (this.m_searchAndDestroyBattlePlans === 1 && delta === 1) addBonus = true
        else if (this.m_searchAndDestroyBattlePlans === 0 && delta === -1) removeBonus = true
        break
    }
    if (addBonus) {
      this.applyBattlePlanBonusesForPlayerObjects(bonus)
    } else if (removeBonus) {
      // First, inverse the bonuses
      bonus.m_armorScalar = fround(1 / __max(bonus.m_armorScalar, fround(0.01)))
      bonus.m_sightRangeScalar = fround(1 / __max(bonus.m_sightRangeScalar, fround(0.01)))
      if (bonus.m_bombardment > 0) bonus.m_bombardment = -1
      if (bonus.m_holdTheLine > 0) bonus.m_holdTheLine = -1
      if (bonus.m_searchAndDestroy > 0) bonus.m_searchAndDestroy = -1

      this.applyBattlePlanBonusesForPlayerObjects(bonus)
    }
  }

  /** New object or converted object gaining our current battle plan bonuses. */
  applyBattlePlanBonusesForObject(obj: Object | null): void {
    localApplyBattlePlanBonusesToObject(obj!, this.m_battlePlanBonuses!)
  }

  /** Object has just left our team, so remove it's bonuses! */
  removeBattlePlanBonusesForObject(obj: Object | null): void {
    // Copy bonuses, and invert them.
    const bonus = new BattlePlanBonuses()
    assignBonuses(bonus, this.m_battlePlanBonuses!)
    bonus.m_armorScalar = fround(1 / __max(bonus.m_armorScalar, fround(0.01)))
    bonus.m_sightRangeScalar = fround(1 / __max(bonus.m_sightRangeScalar, fround(0.01)))
    bonus.m_bombardment = -ALL_PLANS // Safe to remove as it clears the weapon bonus flag
    bonus.m_searchAndDestroy = -ALL_PLANS // Safe to remove as it clears the weapon bonus flag
    bonus.m_holdTheLine = -ALL_PLANS // Safe to remove as it clears the weapon bonus flag

    localApplyBattlePlanBonusesToObject(obj!, bonus)

    bonus.destroy()
  }

  /** Battle plan bonuses changing, so apply to all of our objects! */
  applyBattlePlanBonusesForPlayerObjects(bonuses: BattlePlanBonuses | null): void {
    const bonus = bonuses!
    // Only allocate the battle plan bonuses if we actually use it!
    if (!this.m_battlePlanBonuses) {
      this.m_battlePlanBonuses = new BattlePlanBonuses()
      assignBonuses(this.m_battlePlanBonuses, bonus)
    } else {
      // Just apply the differences by multiplying the scalars together (kindofs won't change)
      // These bonuses are used for new objects that are created or objects that are transferred
      // to our team.
      const all = this.m_battlePlanBonuses
      all.m_armorScalar = fround(all.m_armorScalar * bonus.m_armorScalar)
      all.m_sightRangeScalar = fround(all.m_sightRangeScalar * bonus.m_sightRangeScalar)
      all.m_bombardment = Math.max(0, all.m_bombardment + bonus.m_bombardment)
      all.m_holdTheLine = Math.max(0, all.m_holdTheLine + bonus.m_holdTheLine)
      all.m_searchAndDestroy = Math.max(0, all.m_searchAndDestroy + bonus.m_searchAndDestroy)
    }

    if (Pro.repairs) {
      // A closed fault: the bonus of a second plan takes those of the others away, since each says of every plan whether it is in force.
      const all = new BattlePlanBonuses()
      assignBonuses(all, this.m_battlePlanBonuses)
      all.m_armorScalar = bonus.m_armorScalar
      all.m_sightRangeScalar = bonus.m_sightRangeScalar
      this.iterateObjects(localApplyBattlePlanBonusesToObject, all)
    } else this.iterateObjects(localApplyBattlePlanBonusesToObject, bonus)
  }

  /** Create a hotkey team based on this GameMessage. Its arguments are the object ID's of the objects that are to be in this team. */
  processCreateTeamGameMessage(hotkeyNum: number, msg: GameMessage | null): void {
    if (hotkeyNum < 0 || hotkeyNum >= NUM_HOTKEY_SQUADS) return

    this.m_squads[hotkeyNum]!.clearSquad()

    const numArgs = msg!.getArgumentCount()
    for (let i = 0; i < numArgs; ++i) {
      const objID = msg!.getArgument(i)!.objectID
      const obj = G.TheGameLogic!.findObjectByID(objID)
      if (obj !== null) {
        // first, remove it from any other hotkey squads it is in.
        this.removeObjectFromHotkeySquad(obj)
        this.m_squads[hotkeyNum]!.addObject(obj)
      }
    }
  }

  processSelectTeamGameMessage(hotkeyNum: number, _msg: GameMessage | null): void {
    if (hotkeyNum < 0 || hotkeyNum >= NUM_HOTKEY_SQUADS) return

    if (this.m_squads[hotkeyNum] === null) return

    this.m_currentSelection!.clearSquad()

    const objectList = this.m_squads[hotkeyNum]!.getLiveObjects()
    for (const obj of objectList) this.m_currentSelection!.addObject(obj)

    if (objectList.length > 0) this.getAcademyStats().recordControlGroupsUsed()
  }

  /** add to the player's current selection this hotkey team. */
  processAddTeamGameMessage(hotkeyNum: number, _msg: GameMessage | null): void {
    if (hotkeyNum < 0 || hotkeyNum >= NUM_HOTKEY_SQUADS) return

    if (this.m_squads[hotkeyNum] === null) return

    if (this.m_currentSelection === null) this.m_currentSelection = new Squad()

    for (const obj of this.m_squads[hotkeyNum]!.getLiveObjects()) this.m_currentSelection.addObject(obj)
  }

  getCurrentSelection(): Squad | null { return this.m_currentSelection }

  getCurrentSelectionAsAIGroup(group: AIGroup | null): void {
    this.m_currentSelection?.forgetTwice()
    if (this.m_currentSelection !== null) this.m_currentSelection.aiGroupFromSquad(group)
  }

  setCurrentlySelectedAIGroup(group: AIGroup | null): void {
    if (this.m_currentSelection === null) this.m_currentSelection = new Squad()

    this.m_currentSelection.clearSquad()

    if (group !== null) this.m_currentSelection.squadFromAIGroup(group, true)
  }

  getHotkeySquad(squadNumber: number): Squad | null {
    if (squadNumber >= 0 && squadNumber < NUM_HOTKEY_SQUADS) return (G.TheCrew?.squadsHere(this) ?? this.m_squads)[squadNumber]!
    return null
  }

  /** return the hotkey squad that a unit is in, or NO_HOTKEY_SQUAD if it isn't in one */
  getSquadNumberForObject(objToFind: Object | null): number {
    const squads = G.TheCrew?.squadsHere(this) ?? this.m_squads
    for (let i = 0; i < NUM_HOTKEY_SQUADS; ++i) if (squads[i]!.isOnSquad(objToFind)) return i

    return NO_HOTKEY_SQUAD
  }

  /** Remove an object from any hotkey squads its on. (Should never be more than one, but do them all for good measure. */
  removeObjectFromHotkeySquad(objToRemove: Object | null): void {
    for (let i = 0; i < NUM_HOTKEY_SQUADS; ++i) this.m_squads[i]?.removeObject(objToRemove)
  }

  addAIGroupToCurrentSelection(group: AIGroup | null): void {
    if (group === null) return

    if (this.m_currentSelection === null) this.m_currentSelection = new Squad()

    for (const objectID of group.getAllIDs()) this.m_currentSelection.addObjectID(objectID)
  }

  /** adds a production change to the typeof list */
  addKindOfProductionCostChange(kindOf: KindOfMaskType, percent: number): void {
    for (const tof of this.m_kindOfPercentProductionChangeList) {
      if (tof.m_percent === percent && tof.m_kindOf.equals(kindOf)) {
        tof.m_ref++
        return
      }
    }

    const newTof = new KindOfPercentProductionChange()
    newTof.m_kindOf.assign(kindOf)
    newTof.m_percent = percent
    newTof.m_ref = 1
    this.m_kindOfPercentProductionChangeList.push(newTof)
  }

  removeKindOfProductionCostChange(kindOf: KindOfMaskType, percent: number): void {
    const list = this.m_kindOfPercentProductionChangeList
    for (let it = 0; it < list.length; ++it) {
      const tof = list[it]!
      if (tof.m_percent === percent && tof.m_kindOf.equals(kindOf)) {
        tof.m_ref--
        if (tof.m_ref === 0) {
          list.splice(it, 1)
          tof.destroy()
        }
        return
      }
    }
  }

  /** gets the cost percentage change based off of Kindof Mask */
  getProductionCostChangeBasedOnKindOf(kindOf: KindOfMaskType): number {
    let start = 1
    for (const tof of this.m_kindOfPercentProductionChangeList) {
      if (TEST_KINDOFMASK_MULTI(kindOf, tof.m_kindOf, KINDOFMASK_NONE)) start = fround(start * fround(1 + tof.m_percent))
    }
    return start
  }

  setAttackedBy(playerNdx: number): void {
    this.m_attackedBy[playerNdx] = 1
    this.m_attackedFrame = G.TheGameLogic!.getFrame()
    noteAttack(this, G.ThePlayerList!.getNthPlayer(playerNdx))
  }

  getAttackedBy(playerNdx: number): boolean {
    return this.m_attackedBy[playerNdx] === 1
  }

  setUnitsVisionSpied(setting: boolean, whichUnits: KindOfMaskType, byWhom: number): void {
    if (RTS.GENERALS) {
      const by = this.m_visionSpiedBy
      by[byWhom]! += setting ? 1 : -1
      if (by[byWhom] !== (setting ? 1 : 0)) return
      this.m_visionSpiedMask = by.reduce((mask, count, i) => (count > 0 ? mask | 1 << i : mask), 0)
      this.iterateObjects(obj => obj.handlePartitionCellMaintenance(), null)
      return
    }
    if (Pro.repairs) {
      const known = this.m_spies.findIndex(spy => spy.whichUnits === whichUnits && spy.byWhom === byWhom)
      if (setting) this.m_spies.push({ whichUnits, byWhom })
      else if (known < 0) return
      else this.m_spies.splice(known, 1)
    }
    // Being spied is now a property of the unit, not us, since we can spy only a portion of the enemy.
    this.iterateObjects(iterator_setUnitsVisionSpied, { setting, whichUnits, byWhom })
  }

  isPlayerObserver(): boolean {
    return this.m_observer
  }

  isPlayerActive(): boolean {
    return !this.m_observer && !this.m_isPlayerDead
  }

  isPlayableSide(): boolean {
    return this.m_playerTemplate ? this.m_playerTemplate.isPlayableSide() : false
  }

  /** What crc and xfer both write out. */
  private xferBattlePlanBonuses(xfer: Xfer, bonuses: BattlePlanBonuses): void {
    xfer.xferReal(refTo(bonuses, 'm_armorScalar'))
    xfer.xferReal(refTo(bonuses, 'm_sightRangeScalar'))
    xfer.xferInt(refTo(bonuses, 'm_bombardment'))
    xfer.xferInt(refTo(bonuses, 'm_holdTheLine'))
    xfer.xferInt(refTo(bonuses, 'm_searchAndDestroy'))
    bonuses.m_validKindOf.xfer(xfer)
    bonuses.m_invalidKindOf.xfer(xfer)
  }

  override crc(xfer: Xfer): void {
    // Player battle plan bonuses
    xfer.xferBool(ref(this.m_battlePlanBonuses !== null))
    if (this.m_battlePlanBonuses) this.xferBattlePlanBonuses(xfer, this.m_battlePlanBonuses)

    xfer.xferInt(refTo(this, 'm_skillPoints'))
    xfer.xferInt(refTo(this, 'm_sciencePurchasePoints'))
  }

  /**
   * Version Info:
   * 1: Initial version
   * 2: Player can now have a modifier on his skill points (multiplicative)
   * 3: Player can be excluded from the score screen via script.
   * 4: Player stores a list of specialpowerreadyframe timers, used by specialpowermodules abroad
   * 5: ??? (Profit)
   * 6: Store m_unitsShouldHunt, set to true after the script "Tell player to hunt" is called.
   * 7: added Preorder flag
   * 8: Save m_disabledSciences & m_hiddenSciences. jba.
   */
  override xfer(xfer: Xfer): void {
    const isSave = xfer.getXferMode() === XferMode.XFER_SAVE
    const isLoad = xfer.getXferMode() === XferMode.XFER_LOAD

    const currentVersion = 8
    const versionRef = ref<number>(currentVersion)
    xfer.xferVersion(versionRef, currentVersion)
    const version = versionRef.value

    // money
    xfer.xferSnapshot(this.m_money)

    // upgrade list count
    const upgradeCount = ref(0)
    for (let upgrade = this.m_upgradeList; upgrade; upgrade = upgrade.friend_getNext()) upgradeCount.value++
    xfer.xferUnsignedShort(upgradeCount)

    if (version >= 7) xfer.xferBool(refTo(this, 'm_isPreorder'))

    if (version >= 8) {
      xfer.xferScienceVec(this.m_sciencesDisabled)
      xfer.xferScienceVec(this.m_sciencesHidden)
    }

    // xfer upgrade instances
    const upgradeName = ref('')
    if (isSave) {
      for (let upgrade = this.m_upgradeList; upgrade; upgrade = upgrade.friend_getNext()) {
        upgradeName.value = upgrade.getTemplate()!.getUpgradeName()
        xfer.xferAsciiString(upgradeName)
        xfer.xferSnapshot(upgrade)
      }
    } else {
      for (let i = 0; i < upgradeCount.value; ++i) {
        xfer.xferAsciiString(upgradeName)

        // find template for this upgrade
        const upgradeTemplate = G.TheUpgradeCenter!.findUpgrade(upgradeName.value)
        if (upgradeTemplate === null) throw new Error('SC_INVALID_DATA')

        // add upgrade to player, the status is invalid, but that's OK cause we're about to xfer it
        const upgrade = this.addUpgrade(upgradeTemplate, UpgradeStatusType.UPGRADE_STATUS_INVALID)

        xfer.xferSnapshot(upgrade)
      }
    }

    // radar info
    xfer.xferInt(refTo(this, 'm_radarCount'))
    xfer.xferBool(refTo(this, 'm_isPlayerDead'))
    xfer.xferInt(refTo(this, 'm_disableProofRadarCount'))
    xfer.xferBool(refTo(this, 'm_radarDisabled'))

    // upgrades in progress
    xfer.xferUpgradeMask(this.m_upgradesInProgress)

    // upgrades complete
    xfer.xferUpgradeMask(this.m_upgradesCompleted)

    // energy info
    xfer.xferSnapshot(this.m_energy)

    //
    // team prototypes ... this is only the fact that team prototypes are on this player
    // it is not the team prototype data itself
    //
    const prototypeCount = ref(this.m_playerTeamPrototypes.length & 0xffff)
    xfer.xferUnsignedShort(prototypeCount)
    const prototypeID = ref(0)
    if (isSave) {
      for (const prototype of this.m_playerTeamPrototypes) {
        prototypeID.value = prototype.getID()
        xfer.xferUser_Ref(prototypeID, XferType.UnsignedInt)
      }
    } else {
      // empty the list right now
      this.m_playerTeamPrototypes.length = 0

      for (let i = 0; i < prototypeCount.value; ++i) {
        xfer.xferUser_Ref(prototypeID, XferType.UnsignedInt)

        const prototype = G.TheTeamFactory!.findTeamPrototypeByID(prototypeID.value)
        if (prototype === null) throw new Error('SC_INVALID_DATA')

        this.m_playerTeamPrototypes.push(prototype)
      }
    }

    // build list info
    const buildListInfoCount = ref(0)
    for (let info = this.m_pBuildList; info; info = info.getNext()) buildListInfoCount.value++
    xfer.xferUnsignedShort(buildListInfoCount)
    if (isSave) {
      for (let info = this.m_pBuildList; info; info = info.getNext()) xfer.xferSnapshot(info)
    } else {
      //
      // destroy any build list that we got from loading the bare bones map, note that deleting
      // the head of these structures automatically deletes any links attached
      //
      this.m_pBuildList?.destroy()
      this.m_pBuildList = null

      for (let i = 0; i < buildListInfoCount.value; ++i) {
        const buildListInfo = new BuildListInfo()
        buildListInfo.setNextBuildList(null)

        // attach to the *end* of the list in the player
        if (this.m_pBuildList === null) this.m_pBuildList = buildListInfo
        else {
          let last: BuildListInfo = this.m_pBuildList
          while (last.getNext() !== null) last = last.getNext()!
          last.setNextBuildList(buildListInfo)
        }

        xfer.xferSnapshot(buildListInfo)
      }
    }

    // ai player data
    this.xferPresent(xfer, this.m_ai)

    // resource gathering manager
    this.xferPresent(xfer, this.m_resourceGatheringManager)

    // tunnel tracking system
    this.xferPresent(xfer, this.m_tunnelSystem)

    // default team
    const teamID = ref(this.m_defaultTeam ? this.m_defaultTeam.getID() : TEAM_ID_INVALID)
    xfer.xferUser_Ref(teamID, XferType.UnsignedInt)
    if (isLoad) this.m_defaultTeam = G.TheTeamFactory!.findTeamByID(teamID.value)

    // sciences
    if (version >= 5) {
      // m_sciences will contain some intrinsic sciences and stuff, which we don't want.
      // so nuke 'em for load.
      if (isLoad) this.m_sciences.length = 0
      xfer.xferScienceVec(this.m_sciences)
    } else {
      /*
        This code is WRONG WRONG WRONG and must not be used or mimicked; it
        is present for backwards "compatibility" only. (srj)
      */
      const scienceCount = ref(this.m_sciences.length & 0xffff)
      xfer.xferUnsignedShort(scienceCount)
      const science = ref<ScienceType>(0)
      if (isSave) {
        for (const it of this.m_sciences) {
          science.value = it
          xfer.xferUser_Ref(science, XferType.Enum)
        }
      } else {
        for (let i = 0; i < scienceCount.value; ++i) {
          xfer.xferUser_Ref(science, XferType.Enum)
          this.m_sciences.push(science.value)
        }
      }
    }

    // rank level
    xfer.xferInt(refTo(this, 'm_rankLevel'))

    // skill points
    xfer.xferInt(refTo(this, 'm_skillPoints'))

    // science purchase points
    xfer.xferInt(refTo(this, 'm_sciencePurchasePoints'))

    // level up
    xfer.xferInt(refTo(this, 'm_levelUp'))

    // level down
    xfer.xferInt(refTo(this, 'm_levelDown'))

    // general name
    xfer.xferUnicodeString(refTo(this, 'm_generalName'))

    // player relations
    xfer.xferSnapshot(this.m_playerRelations)
    this.m_enemies = -1

    // team relations
    xfer.xferSnapshot(this.m_teamRelations)

    // can build units
    xfer.xferBool(refTo(this, 'm_canBuildUnits'))

    // can build base
    xfer.xferBool(refTo(this, 'm_canBuildBase'))

    // observer
    xfer.xferBool(refTo(this, 'm_observer'))

    // current skill point modifier value
    if (version >= 2) xfer.xferReal(refTo(this, 'm_skillPointsModifier'))
    else this.m_skillPointsModifier = 1

    if (version >= 3) xfer.xferBool(refTo(this, 'm_listInScoreScreen'))
    else this.m_listInScoreScreen = true

    // attacked by
    xfer.xferUser(this.m_attackedBy, xfer.m_players)
    if (RTS.GENERALS) {
      for (let i = 0; i < xfer.m_players; i++) xfer.xferInt(refTo(this.m_visionSpiedBy, i))
      xfer.xferPlayerMask(refTo(this, 'm_visionSpiedMask'))
    }

    // cash bounty percent
    xfer.xferReal(refTo(this, 'm_cashBountyPercent'))

    // score keeper
    xfer.xferSnapshot(this.m_scoreKeeper)

    // size of and data for kindof percent production change list
    const percentProductionChangeCount = ref(this.m_kindOfPercentProductionChangeList.length & 0xffff)
    xfer.xferUnsignedShort(percentProductionChangeCount)
    if (isSave) {
      for (const entry of this.m_kindOfPercentProductionChangeList) {
        entry.m_kindOf.xfer(xfer)
        xfer.xferReal(refTo(entry, 'm_percent'))
        xfer.xferUnsignedInt(refTo(entry, 'm_ref'))
      }
    } else {
      // sanity, list must be empty right now
      if (this.m_kindOfPercentProductionChangeList.length !== 0) throw new Error('SC_INVALID_DATA')

      for (let i = 0; i < percentProductionChangeCount.value; ++i) {
        const entry = new KindOfPercentProductionChange()

        entry.m_kindOf.xfer(xfer)
        xfer.xferReal(refTo(entry, 'm_percent'))
        xfer.xferUnsignedInt(refTo(entry, 'm_ref'))

        this.m_kindOfPercentProductionChangeList.push(entry)
      }
    }

    if (version < 4) {
      this.m_specialPowerReadyTimerList.length = 0
    } else {
      const timerListSize = ref(this.m_specialPowerReadyTimerList.length & 0xffff)
      xfer.xferUnsignedShort(timerListSize) // HANDY LITTLE SHORT TO SIZE MY LIST
      if (isSave) {
        for (const timer of this.m_specialPowerReadyTimerList) {
          xfer.xferUnsignedInt(refTo(timer, 'm_templateID'))
          xfer.xferUnsignedInt(refTo(timer, 'm_readyFrame'))
        }
      } else {
        // sanity, list must be empty right now
        if (this.m_specialPowerReadyTimerList.length !== 0) throw new Error('SC_INVALID_DATA')

        for (let i = 0; i < timerListSize.value; ++i) {
          const timer = new SpecialPowerReadyTimerType()

          xfer.xferUnsignedInt(refTo(timer, 'm_templateID'))
          xfer.xferUnsignedInt(refTo(timer, 'm_readyFrame'))

          this.m_specialPowerReadyTimerList.push(timer)
        }
      }
    }

    // squads
    const squadCount = ref<number>(NUM_HOTKEY_SQUADS)
    xfer.xferUnsignedShort(squadCount)
    if (squadCount.value !== NUM_HOTKEY_SQUADS) throw new Error('SC_INVALID_DATA')
    for (let i = 0; i < squadCount.value; ++i) {
      if (this.m_squads[i] === null) throw new Error('SC_INVALID_DATA')

      xfer.xferSnapshot(this.m_squads[i]!)
    }

    // current squad selection
    const currentSelectionPresent = ref(this.m_currentSelection !== null)
    xfer.xferBool(currentSelectionPresent)
    if (currentSelectionPresent.value) {
      // allocate squad if needed
      if (this.m_currentSelection === null && isLoad) this.m_currentSelection = new Squad()

      xfer.xferSnapshot(this.m_currentSelection)
    }

    // Player battle plan bonuses
    const battlePlanBonus = ref(this.m_battlePlanBonuses !== null)
    xfer.xferBool(battlePlanBonus) // If we're loading, it just replaces the bool
    if (isLoad) {
      this.m_battlePlanBonuses?.destroy()
      this.m_battlePlanBonuses = null
      if (battlePlanBonus.value) this.m_battlePlanBonuses = new BattlePlanBonuses()
    }
    if (this.m_battlePlanBonuses) this.xferBattlePlanBonuses(xfer, this.m_battlePlanBonuses)
    xfer.xferInt(refTo(this, 'm_bombardBattlePlans'))
    xfer.xferInt(refTo(this, 'm_holdTheLineBattlePlans'))
    xfer.xferInt(refTo(this, 'm_searchAndDestroyBattlePlans'))

    if (version >= 6) xfer.xferBool(refTo(this, 'm_unitsShouldHunt'))
    else this.m_unitsShouldHunt = false
  }

  /** What xfer writes out three times: whether there is one has to agree with what was saved. */
  private xferPresent(xfer: Xfer, snapshot: Snapshot | null): void {
    const present = ref(snapshot !== null)
    xfer.xferBool(present)
    if (present.value !== (snapshot !== null)) throw new Error('SC_INVALID_DATA')
    if (snapshot) xfer.xferSnapshot(snapshot)
  }

  override loadPostProcess(): void {}
}
