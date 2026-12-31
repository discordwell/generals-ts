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

// Translated to TypeScript and changed: AI.cpp and AI.h.

import { AICommandType, AIGroup, AI_ATTACK_BUILDINGS, AI_CAN_ATTACK, AI_CAN_SEE, AI_IGNORE_INSIGNIFICANT_BUILDINGS, AI_UNFOGGED, AI_VISIONFACTOR_GUARDINNER, AI_VISIONFACTOR_MOOD, AI_VISIONFACTOR_OWNERTYPE, AI_WITHIN_ATTACK_RANGE, AbleToAttackType, AttackPriorityInfo, BuildListInfo, CommandButton, CommandSourceType, Coord3D, DamageInfo, DistanceCalculationType, type FieldParse, FormationID, G, GuardMode, INI, INILoadType, IterOrderType, LOGICFRAMES_PER_SECOND, MAKE_OBJECT_STATUS_MASK, MAX_AI_UPGRADES, MoodMatrixParameters, Object, ObjectID, ObjectStatusTypes, PartitionFilter, PartitionFilterAlive, PartitionFilterFreeOfFog, PartitionFilterInsignificantBuildings, PartitionFilterLineOfSight, PartitionFilterPossibleToAttack, PartitionFilterRejectBuildings, PartitionFilterRejectByObjectStatus, PartitionFilterRelationship, PartitionFilterRelationship_RelationshipAllowTypes, PartitionFilterRepulsor, PartitionFilterSameMapStatus, PartitionFilterStealthedAndUndetected, Path, Pathfinder, PolygonTrigger, REAL_TO_INT, type Ref, Relationship, ScienceType, Snapshot, SubsystemInterface, Team, Waypoint, WaypointID, WeaponSlotType, Xfer, XferMode, XferType, blank, ref, refTo } from './all.ts'

const fround = Math.fround

export class TSkillSet {
  m_numSkills = 0
  m_skills: ScienceType[] = Array.from({ length: MAX_AI_UPGRADES }, () => 0)

  /** operator= */
  set(that: TSkillSet): this {
    this.m_numSkills = that.m_numSkills
    for (let i = 0; i < MAX_AI_UPGRADES; i++) this.m_skills[i] = that.m_skills[i]!
    return this
  }
}

export class AISideInfo {
  /** Name of the side */
  m_side: string = ''
  /** Number of gatherers to use in easy, normal & hard */
  m_easy: number = 0
  m_normal: number = 1
  m_hard: number = 2
  m_skillSet1: TSkillSet = new TSkillSet()
  m_skillSet2: TSkillSet = new TSkillSet()
  m_skillSet3: TSkillSet = new TSkillSet()
  m_skillSet4: TSkillSet = new TSkillSet()
  m_skillSet5: TSkillSet = new TSkillSet()
  m_baseDefenseStructure1: string = ''
  m_next: AISideInfo | null = null

  destroy(): void {}

  /** operator= */
  set(that: AISideInfo): this {
    this.m_side = that.m_side
    this.m_easy = that.m_easy
    this.m_normal = that.m_normal
    this.m_hard = that.m_hard
    this.m_skillSet1.set(that.m_skillSet1)
    this.m_skillSet2.set(that.m_skillSet2)
    this.m_skillSet3.set(that.m_skillSet3)
    this.m_skillSet4.set(that.m_skillSet4)
    this.m_skillSet5.set(that.m_skillSet5)
    this.m_baseDefenseStructure1 = that.m_baseDefenseStructure1
    this.m_next = that.m_next
    return this
  }
}

export class AISideBuildList {
  /** Name of the faction. */
  m_side: string
  /** Build list for the faction. */
  m_buildList: BuildListInfo | null = null
  m_next: AISideBuildList | null = null

  constructor(side: string) {
    this.m_side = side
  }

  destroy(): void {
    if (this.m_buildList) this.m_buildList.destroy() // note - deletes all in the list.
    this.m_buildList = null
  }

  addInfo(info: BuildListInfo): void {
    // Add to the end of the list.
    if (this.m_buildList === null) {
      this.m_buildList = info
    } else {
      let cur = this.m_buildList
      while (cur.getNext()) cur = cur.getNext()!
      cur.setNextBuildList(info)
    }
    info.setNextBuildList(null) // should be at the end of the list.
  }
}

export class TAiData extends Snapshot {
  /** Try to build a structure every N seconds. */
  m_structureSeconds: number = 0
  /** Try to build a team every N seconds. */
  m_teamSeconds: number = 0
  /** How many resources to be wealthy. */
  m_resourcesWealthy: number = 0
  /** How few resources to be poor. */
  m_resourcesPoor: number = 0
  /** How many frames does a unit need to be Idle before it can begin looking for enemies? */
  m_forceIdleFramesCount: number = 1
  m_structuresWealthyMod: number = 0
  m_teamWealthyMod: number = 0
  m_structuresPoorMod: number = 0
  m_teamPoorMod: number = 0
  /** Amount of the resources needed to build a team required before we start. */
  m_teamResourcesToBuild: number = 0
  // Multiply the unit's vision by this much == guard inner or outer circle
  m_guardInnerModifierAI: number = 0
  m_guardOuterModifierAI: number = 0
  m_guardInnerModifierHuman: number = 0
  m_guardOuterModifierHuman: number = 0
  m_guardChaseUnitFrames: number = 0
  /** rate to scan for enemies while guarding */
  m_guardEnemyScanRate: number = LOGICFRAMES_PER_SECOND / 2
  /** rate to scan for enemies while guarding but returning */
  m_guardEnemyReturnScanRate: number = LOGICFRAMES_PER_SECOND
  /** Height of special wall units can walk on top of. */
  m_wallHeight: number = 0
  m_alertRangeModifier: number = 0
  m_aggressiveRangeModifier: number = 0
  /** Distance to reduce a relative AttackPriority by 1. */
  m_attackPriorityDistanceModifier: number = 0
  /** How close to a waypoint a group has to be to be at it: this, times the number of its units. */
  m_skirmishGroupFudgeValue: number = 0
  /** Maximum distance away that units can be recruited. */
  m_maxRecruitDistance: number = 0
  /** instead of building base defenses right on the template bounding circle, push them out this much. */
  m_skirmishBaseDefenseExtraDistance: number = 0
  /** How far a repulsed unit will run past vision range before stopping. */
  m_repulsedDistance: number = 0
  m_enableRepulsors: boolean = false
  m_forceSkirmishAI: boolean = false
  m_rotateSkirmishBases: boolean = false
  m_attackUsesLineOfSight: boolean = true
  m_attackIgnoreInsignificantBuildings: boolean = false
  // Group pathfind info.
  m_minInfantryForGroup: number = 3
  m_minVehiclesForGroup: number = 4
  /** We need to move at least this far to do it. */
  m_minDistanceForGroup: number = 100
  /** If we are moving this far or farther, force group moving. */
  m_distanceRequiresGroup: number = 0
  /** .5 means units occupying 1/2 of their bounding area. */
  m_minClumpDensity: number = 0.5
  /** Diameter of path in cells for infantry. */
  m_infantryPathfindDiameter: number = 6
  m_vehiclePathfindDiameter: number = 6
  /** Seconds to delay rebuilding after a base building is destroyed or captured. */
  m_rebuildDelaySeconds: number = 10
  /** Radius to scan for enemies to determine safety. */
  m_supplyCenterSafeRadius: number = 250
  m_aiDozerBoredRadiusModifier: number = 2
  m_aiCrushesInfantry: boolean = true
  /** If attacker is > this distance, don't retaliate. */
  m_maxRetaliateDistance: number = 210
  /** If we have friends within this radius, get them to help retaliate. */
  m_retaliateFriendsRadius: number = 120
  m_sideInfo: AISideInfo | null = null
  m_sideBuildLists: AISideBuildList | null = null
  m_next: TAiData | null = null

  /** operator=: no field is a struct, and the lists are shared. */
  set(that: TAiData): this {
    return globalThis.Object.assign(this, that)
  }

  override destroy(): void {
    let info = this.m_sideInfo
    this.m_sideInfo = null
    while (info) {
      const cur = info
      info = info.m_next
      cur.destroy()
    }

    let build = this.m_sideBuildLists
    this.m_sideBuildLists = null
    while (build) {
      const cur = build
      build = build.m_next
      cur.destroy()
    }
    super.destroy()
  }

  addSideInfo(infoToAdd: AISideInfo): void {
    infoToAdd.m_next = this.m_sideInfo
    this.m_sideInfo = infoToAdd
  }

  addFactionBuildList(buildList: AISideBuildList): void {
    let info = this.m_sideBuildLists
    while (info) {
      if (buildList.m_side === info.m_side) {
        if (info.m_buildList) info.m_buildList.destroy()
        info.m_buildList = buildList.m_buildList
        buildList.m_buildList = null
        buildList.m_next = null
        buildList.destroy()
        return
      }
      info = info.m_next
    }
    buildList.m_next = this.m_sideBuildLists
    this.m_sideBuildLists = buildList
  }

  override crc(xfer: Xfer): void {
    xfer.xferReal(refTo(this, 'm_structureSeconds'))
    xfer.xferReal(refTo(this, 'm_teamSeconds'))
    xfer.xferInt(refTo(this, 'm_resourcesWealthy'))
    xfer.xferInt(refTo(this, 'm_resourcesPoor'))
    xfer.xferUnsignedInt(refTo(this, 'm_forceIdleFramesCount'))
    xfer.xferReal(refTo(this, 'm_structuresWealthyMod'))
    xfer.xferReal(refTo(this, 'm_teamWealthyMod'))
    xfer.xferReal(refTo(this, 'm_structuresPoorMod'))
    xfer.xferReal(refTo(this, 'm_teamPoorMod'))
    xfer.xferReal(refTo(this, 'm_teamResourcesToBuild'))
    xfer.xferReal(refTo(this, 'm_guardInnerModifierAI'))
    xfer.xferReal(refTo(this, 'm_guardOuterModifierAI'))
    xfer.xferReal(refTo(this, 'm_guardInnerModifierHuman'))
    xfer.xferReal(refTo(this, 'm_guardOuterModifierHuman'))
    xfer.xferUnsignedInt(refTo(this, 'm_guardChaseUnitFrames'))
    xfer.xferUnsignedInt(refTo(this, 'm_guardEnemyScanRate'))
    xfer.xferUnsignedInt(refTo(this, 'm_guardEnemyReturnScanRate'))
    xfer.xferReal(refTo(this, 'm_alertRangeModifier'))
    xfer.xferReal(refTo(this, 'm_aggressiveRangeModifier'))
    xfer.xferReal(refTo(this, 'm_attackPriorityDistanceModifier'))
    xfer.xferReal(refTo(this, 'm_maxRecruitDistance'))
    xfer.xferReal(refTo(this, 'm_skirmishBaseDefenseExtraDistance'))
    xfer.xferReal(refTo(this, 'm_repulsedDistance'))
    xfer.xferBool(refTo(this, 'm_enableRepulsors'))
  }

  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)
  }

  override loadPostProcess(): void {}
}

/** Several of the usual filters in one, for speed: live enemies that are on the map if we are. */
class PartitionFilterLiveMapEnemies extends PartitionFilter {
  readonly m_obj: Object

  constructor(obj: Object) {
    super()
    this.m_obj = obj
  }

  override allow(objOther: Object): boolean {
    // this is way fast (bit test) so do it first.
    if (objOther.isEffectivelyDead()) return false

    // this is also way fast (bit test) so do it next.
    if (objOther.isOffMap() !== this.m_obj.isOffMap()) return false

    return this.m_obj.getRelationship(objOther) === Relationship.ENEMIES
  }
}

class PartitionFilterWithinAttackRange extends PartitionFilter {
  readonly m_obj: Object

  constructor(obj: Object) {
    super()
    this.m_obj = obj
  }

  override allow(objOther: Object): boolean {
    for (let i = 0; i < WeaponSlotType.WEAPONSLOT_COUNT; i++) {
      // ignore empty slots.
      const w = this.m_obj.getWeaponInWeaponSlot(i as WeaponSlotType)
      if (w === null) continue

      if (w.isWithinAttackRange(this.m_obj, objOther)) return true
    }
    return false
  }
}

interface TPriorityInfo {
  priority: number
  info: AttackPriorityInfo | null
}
const priorityInfo: TPriorityInfo = { priority: 0, info: null }

function priorityFunc(obj: Object, dp: TPriorityInfo): void {
  const curPriority = dp.info!.getPriority(obj.getTemplate())
  if (curPriority > dp.priority) dp.priority = curPriority
}

const REPULSOR_STEALTHED = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_STEALTHED)
const REPULSOR_VISIBLE = MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_DETECTED, ObjectStatusTypes.OBJECT_STATUS_DISGUISED)

/** The AI system. This includes the behaviors of all game entities, pathfinding, etc. */
export class AI extends SubsystemInterface implements Snapshot {
  m_pathfinder: Pathfinder | null
  m_groupList: (AIGroup | null)[] = []
  /** The data in use. Behind it, by m_next, stands what it overrides. */
  m_aiData: TAiData | null
  m_nextGroupID: number = 0
  m_nextFormationID: FormationID

  constructor() {
    super()
    this.m_aiData = new TAiData()
    this.m_pathfinder = new Pathfinder()
    this.m_nextFormationID = FormationID.NO_FORMATION_ID
  }

  override destroy(): void {
    if (this.m_pathfinder) this.m_pathfinder.destroy()
    this.m_pathfinder = null
    while (this.m_aiData) {
      const cur: TAiData = this.m_aiData
      this.m_aiData = cur.m_next
      cur.destroy()
    }
    super.destroy()
  }

  override init(): void {
    this.m_nextGroupID = 0
  }

  /** Reset the AI system in preparation for a new map */
  override reset(): void {
    this.m_pathfinder!.reset()
    while (this.m_aiData && this.m_aiData.m_next) {
      const cur: TAiData = this.m_aiData
      this.m_aiData = cur.m_next
      cur.destroy()
    }
    while (this.m_groupList.length) {
      const groupToRemove = this.m_groupList[0]
      if (groupToRemove) this.destroyGroup(groupToRemove)
      else this.m_groupList.shift() // NULL group, just kill from list.
    }
    this.m_nextGroupID = 0
    this.m_nextFormationID = FormationID.NO_FORMATION_ID
    this.getNextFormationID() // increment once past NO_FORMATION_ID.
  }

  override update(): void {
    // Do pathfinding.
    this.m_pathfinder!.processPathfindQueue()

    // run player updates
    G.ThePlayerList!.UPDATE()
  }

  pathfinder(): Pathfinder | null {
    return this.m_pathfinder
  }

  /** Return the closest enemy, according to the qualifiers. */
  findClosestEnemy(me: Object | null, range: number, qualifiers: number, info: AttackPriorityInfo | null = null, optionalFilter: PartitionFilter | null = null): Object | null {
    // PartitionFilterPossibleToAttack would filter out everything anyway, so just punt here.
    if (qualifiers & AI_CAN_ATTACK && !me!.isAbleToAttack()) return null

    // The filters are called in order, and once one rejects an object, the remaining ones are not called.
    // The C++ makes all of them first, which nobody can see: their constructors only read.
    const filters: PartitionFilter[] = []

    // only consider live, on-map enemies.
    filters.push(new PartitionFilterLiveMapEnemies(me!))

    // never target buildings (unless they can attack)
    if (!(qualifiers & AI_ATTACK_BUILDINGS)) filters.push(new PartitionFilterRejectBuildings(me))

    if (qualifiers & AI_WITHIN_ATTACK_RANGE) filters.push(new PartitionFilterWithinAttackRange(me!))

    // (optional) only stuff we can see.
    if (qualifiers & AI_CAN_SEE) filters.push(new PartitionFilterLineOfSight(me))

    // (optional) only stuff we can attack
    if (qualifiers & AI_CAN_ATTACK) filters.push(new PartitionFilterPossibleToAttack(AbleToAttackType.ATTACK_NEW_TARGET, me, CommandSourceType.CMD_FROM_AI))

    // (optional) only stuff clear of fog
    if (qualifiers & AI_UNFOGGED) filters.push(new PartitionFilterFreeOfFog(me!.getControllingPlayer()!.getPlayerIndex()))

    // (optional) only stuff that is significant
    if (qualifiers & AI_IGNORE_INSIGNIFICANT_BUILDINGS) filters.push(new PartitionFilterInsignificantBuildings(true, false))

    // and only stuff that isn't stealthed (and not detected). A bomb truck disguised as one of the enemy's own is still a target.
    filters.push(new PartitionFilterStealthedAndUndetected(me, false))

    if (optionalFilter) filters.push(optionalFilter)

    if (info === null || info === G.TheScriptEngine!.getDefaultAttackInfo()) {
      // No additional attack info, so just return the closest one.
      return G.ThePartitionManager!.getClosestObject(me, range, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, filters)
    }

    let bestEnemy: Object | null = null
    let effectivePriority = 0
    let actualPriority = 0
    const iter = G.ThePartitionManager!.iterateObjectsInRange(me, range, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, filters, IterOrderType.ITER_SORTED_NEAR_TO_FAR)!
    for (let theEnemy = iter.first(); theEnemy; theEnemy = iter.next()) {
      let curPriority = info.getPriority(theEnemy.getTemplate())
      if (curPriority === 0) continue // don't attack 0 priority targets.

      // check for garrisoned buildings/vehicles & see if a higher priority unit is inside.
      const contain = theEnemy.getContain()
      if (contain) {
        priorityInfo.priority = curPriority
        priorityInfo.info = info
        contain.iterateContained(priorityFunc, priorityInfo, false)
        if (priorityInfo.priority > curPriority) curPriority = priorityInfo.priority
      }

      const distSqr = G.ThePartitionManager!.getDistanceSquared(me, theEnemy, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D)
      const dist = fround(Math.sqrt(distSqr))
      const modifier = REAL_TO_INT(fround(dist / G.TheAI!.getAiData()!.m_attackPriorityDistanceModifier))
      let modPriority = (curPriority - modifier) | 0
      if (modPriority < 1) modPriority = 1
      if (modPriority > effectivePriority) {
        effectivePriority = modPriority
        actualPriority = curPriority
        bestEnemy = theEnemy
      }
      if (modPriority === effectivePriority && curPriority > actualPriority) {
        effectivePriority = modPriority
        actualPriority = curPriority
        bestEnemy = theEnemy
      }
    }
    iter.destroy()
    return bestEnemy
  }

  /** Return the closest repulsor. */
  findClosestRepulsor(me: Object | null, range: number): Object | null {
    if (!this.getAiData()!.m_enableRepulsors) return null

    // (note that stealthed allies aren't hidden from us, but that's ok. jba.)
    return G.ThePartitionManager!.getClosestObject(me, range, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, [
      new PartitionFilterRepulsor(me),
      new PartitionFilterRejectByObjectStatus(REPULSOR_STEALTHED, REPULSOR_VISIBLE),
    ])
  }

  /** Return the closest ally, according to the qualifiers. */
  findClosestAlly(me: Object | null, range: number, qualifiers: number): Object | null {
    const filters: PartitionFilter[] = [
      // never target buildings (unless they can attack)
      new PartitionFilterRejectBuildings(me),
      new PartitionFilterRelationship(me, PartitionFilterRelationship_RelationshipAllowTypes.ALLOW_ALLIES),
      new PartitionFilterAlive(),
      new PartitionFilterSameMapStatus(me),
    ]
    if (qualifiers & AI_CAN_SEE) filters.push(new PartitionFilterLineOfSight(me))

    return G.ThePartitionManager!.getClosestObject(me, range, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, filters)
  }

  crc(xfer: Xfer): void {
    xfer.xferSnapshot(this.m_pathfinder)

    const marker = ref('')
    let aiData = this.m_aiData
    while (aiData) {
      marker.value = 'MARKER:TAiData'
      xfer.xferAsciiString(marker)
      xfer.xferSnapshot(aiData)
      aiData = aiData.m_next
    }

    for (const group of this.m_groupList) {
      if (group) {
        marker.value = 'MARKER:AIGroup'
        xfer.xferAsciiString(marker)
        xfer.xferSnapshot(group)
      }
    }
  }

  xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)
  }

  loadPostProcess(): void {}

  createGroup(): AIGroup | null {
    const group = new AIGroup()

    // add it to the list
    this.m_groupList.push(group)

    return group
  }

  destroyGroup(group: AIGroup | null): void {
    const i = this.m_groupList.indexOf(group)

    // make sure group is actually in the list
    if (i === -1) return

    // remove it
    this.m_groupList.splice(i, 1)

    // destroy group
    group!.destroy()
  }

  /** Given an ID, return the associated AIGroup */
  findGroup(id: number): AIGroup | null {
    for (const i of this.m_groupList) if (i!.getID() === id) return i

    return null
  }

  getNextFormationID(): FormationID {
    const nextVal = this.m_nextFormationID
    this.m_nextFormationID = nextVal + 1
    return nextVal
  }

  static parseAiDataDefinition(ini: INI): void {
    if (G.TheAI) {
      // if the type of loading we're doing creates override data, we need to be loading into a new override item
      if (ini.getLoadType() === INILoadType.INI_LOAD_CREATE_OVERRIDES) G.TheAI.newOverride()

      ini.initFromINI(G.TheAI.m_aiData, TheAIFieldParseTable)
    }
  }

  getAiData(): TAiData | null {
    return this.m_aiData
  }

  /** Note: Does not work for things that do not have AI. */
  static getAdjustedVisionRangeForObject(object: Object | null, factorsToConsider: number): number {
    let originalRange = object!.getVisionRange()
    const ai = object!.getAI()
    const aiData = G.TheAI!.getAiData()!

    if (!ai) return 0

    const moodMatrixVal = ai.getMoodMatrixValue()

    if (factorsToConsider & AI_VISIONFACTOR_OWNERTYPE) {
      const playerIsHuman = (moodMatrixVal & MoodMatrixParameters.MM_Controller_Player) !== 0

      if (playerIsHuman) {
        if (factorsToConsider & AI_VISIONFACTOR_GUARDINNER) originalRange = fround(originalRange * aiData.m_guardInnerModifierHuman)
        else originalRange = fround(originalRange * aiData.m_guardOuterModifierHuman)
      } else {
        if (factorsToConsider & AI_VISIONFACTOR_GUARDINNER) originalRange = fround(originalRange * aiData.m_guardInnerModifierAI)
        else originalRange = fround(originalRange * aiData.m_guardOuterModifierAI)
      }
    }

    if (object!.getContainedBy() !== null) {
      originalRange = object!.getLargestWeaponRange()
    } else {
      if (factorsToConsider & AI_VISIONFACTOR_MOOD && (moodMatrixVal & MoodMatrixParameters.MM_Controller_Player) === 0) {
        switch (moodMatrixVal & MoodMatrixParameters.MM_Mood_Bitmask) {
          case MoodMatrixParameters.MM_Mood_Sleep:
            return 0

          case MoodMatrixParameters.MM_Mood_Passive:
          case MoodMatrixParameters.MM_Mood_Normal:
            break

          case MoodMatrixParameters.MM_Mood_Alert:
            originalRange = fround(originalRange * aiData.m_alertRangeModifier)
            break

          case MoodMatrixParameters.MM_Mood_Aggressive:
            originalRange = fround(originalRange * aiData.m_aggressiveRangeModifier)
            break
        }
      }
    }

    return originalRange
  }

  static parseSideInfo(ini: INI, instance: TAiData, _store: unknown, _userData: unknown): void {
    const side = ini.getNextToken()

    const myFieldParse: FieldParse<AISideInfo>[] = [
      ['ResourceGatherersEasy', INI.parseInt, null, 'm_easy'],
      ['ResourceGatherersNormal', INI.parseInt, null, 'm_normal'],
      ['ResourceGatherersHard', INI.parseInt, null, 'm_hard'],
      ['BaseDefenseStructure1', INI.parseAsciiString, null, 'm_baseDefenseStructure1'],
      ['SkillSet1', AI.parseSkillSet, null, 'm_skillSet1'],
      ['SkillSet2', AI.parseSkillSet, null, 'm_skillSet2'],
      ['SkillSet3', AI.parseSkillSet, null, 'm_skillSet3'],
      ['SkillSet4', AI.parseSkillSet, null, 'm_skillSet4'],
      ['SkillSet5', AI.parseSkillSet, null, 'm_skillSet5'],
      [null, null, null, 0],
    ]

    let resourceInfo = instance.m_sideInfo
    while (resourceInfo) {
      if (side === resourceInfo.m_side) break
      resourceInfo = resourceInfo.m_next
    }
    if (resourceInfo === null) {
      resourceInfo = new AISideInfo()
      instance.addSideInfo(resourceInfo)
    }
    resourceInfo.m_side = side
    ini.initFromINI(resourceInfo, myFieldParse)
  }

  static parseSkirmishBuildList(ini: INI, instance: TAiData, _store: unknown, _userData: unknown): void {
    const faction = ini.getNextToken()

    const myFieldParse: FieldParse<AISideBuildList>[] = [
      ['Structure', BuildListInfo.parseStructure, null, 0],
      [null, null, null, 0],
    ]

    const build = new AISideBuildList(faction)
    ini.initFromINI(build, myFieldParse)
    instance.addFactionBuildList(build)
  }

  static parseSkillSet(ini: INI, _instance: unknown, store: Ref<TSkillSet>, _userData: unknown): void {
    const myFieldParse: FieldParse<TSkillSet>[] = [
      ['Science', AI.parseScience, null, 0],
      [null, null, null, 0],
    ]

    const skillset = store.value
    skillset.m_numSkills = 0
    ini.initFromINI(skillset, myFieldParse)
  }

  static parseScience(ini: INI, skillset: TSkillSet, _store: unknown, _userData: unknown): void {
    if (skillset.m_numSkills >= MAX_AI_UPGRADES) return
    skillset.m_skills[skillset.m_numSkills] = ScienceType.SCIENCE_INVALID
    INI.parseScience(ini, skillset, refTo(skillset.m_skills, skillset.m_numSkills), null)
    const science = skillset.m_skills[skillset.m_numSkills]!
    if (science !== ScienceType.SCIENCE_INVALID) {
      if (G.TheScienceStore!.getSciencePurchaseCost(science) === 0) return
      skillset.m_numSkills++
    }
  }

  getNextGroupID(): number {
    return (this.m_nextGroupID = (this.m_nextGroupID + 1) >>> 0)
  }

  newOverride(): void {
    const cur = this.m_aiData!
    this.m_aiData = new TAiData().set(cur)
    this.m_aiData.m_sideInfo = null
    let info = cur.m_sideInfo
    while (info) {
      const newInfo = new AISideInfo().set(info)
      newInfo.m_next = null
      this.addSideInfo(newInfo)
      info = info.m_next
    }
    this.m_aiData.m_sideBuildLists = null
    let build = cur.m_sideBuildLists
    while (build) {
      const newbuild = new AISideBuildList(build.m_side)
      newbuild.m_next = null
      newbuild.m_buildList = build.m_buildList!.duplicate()
      this.m_aiData.addFactionBuildList(newbuild)
      build = build.m_next
    }
    this.m_aiData.m_next = cur
  }

  addSideInfo(infoToAdd: AISideInfo): void {
    this.m_aiData!.addSideInfo(infoToAdd)
  }
}

const TheAIFieldParseTable: FieldParse<TAiData>[] = [
  ['StructureSeconds', INI.parseReal, null, 'm_structureSeconds'],
  ['TeamSeconds', INI.parseReal, null, 'm_teamSeconds'],
  ['Wealthy', INI.parseInt, null, 'm_resourcesWealthy'],
  ['Poor', INI.parseInt, null, 'm_resourcesPoor'],
  ['ForceIdleMSEC', INI.parseDurationUnsignedInt, null, 'm_forceIdleFramesCount'],
  ['StructuresWealthyRate', INI.parseReal, null, 'm_structuresWealthyMod'],
  ['TeamsWealthyRate', INI.parseReal, null, 'm_teamWealthyMod'],
  ['StructuresPoorRate', INI.parseReal, null, 'm_structuresPoorMod'],
  ['TeamsPoorRate', INI.parseReal, null, 'm_teamPoorMod'],
  ['TeamResourcesToStart', INI.parseReal, null, 'm_teamResourcesToBuild'],
  ['GuardInnerModifierAI', INI.parseReal, null, 'm_guardInnerModifierAI'],
  ['GuardOuterModifierAI', INI.parseReal, null, 'm_guardOuterModifierAI'],
  ['GuardInnerModifierHuman', INI.parseReal, null, 'm_guardInnerModifierHuman'],
  ['GuardOuterModifierHuman', INI.parseReal, null, 'm_guardOuterModifierHuman'],
  ['GuardChaseUnitsDuration', INI.parseDurationUnsignedInt, null, 'm_guardChaseUnitFrames'],
  ['GuardEnemyScanRate', INI.parseDurationUnsignedInt, null, 'm_guardEnemyScanRate'],
  ['GuardEnemyReturnScanRate', INI.parseDurationUnsignedInt, null, 'm_guardEnemyReturnScanRate'],
  ['SkirmishGroupFudgeDistance', INI.parseReal, null, 'm_skirmishGroupFudgeValue'],
  ['RepulsedDistance', INI.parseReal, null, 'm_repulsedDistance'],
  ['EnableRepulsors', INI.parseBool, null, 'm_enableRepulsors'],
  ['AlertRangeModifier', INI.parseReal, null, 'm_alertRangeModifier'],
  ['AggressiveRangeModifier', INI.parseReal, null, 'm_aggressiveRangeModifier'],
  ['ForceSkirmishAI', INI.parseBool, null, 'm_forceSkirmishAI'],
  ['RotateSkirmishBases', INI.parseBool, null, 'm_rotateSkirmishBases'],
  ['AttackUsesLineOfSight', INI.parseBool, null, 'm_attackUsesLineOfSight'],
  ['AttackIgnoreInsignificantBuildings', INI.parseBool, null, 'm_attackIgnoreInsignificantBuildings'],
  ['AttackPriorityDistanceModifier', INI.parseReal, null, 'm_attackPriorityDistanceModifier'],
  ['MaxRecruitRadius', INI.parseReal, null, 'm_maxRecruitDistance'],
  ['SkirmishBaseDefenseExtraDistance', INI.parseReal, null, 'm_skirmishBaseDefenseExtraDistance'],
  ['WallHeight', INI.parseReal, null, 'm_wallHeight'],
  ['SideInfo', AI.parseSideInfo, null, 0],
  ['SkirmishBuildList', AI.parseSkirmishBuildList, null, 0],
  ['MinInfantryForGroup', INI.parseInt, null, 'm_minInfantryForGroup'],
  ['MinVehiclesForGroup', INI.parseInt, null, 'm_minVehiclesForGroup'],
  ['MinDistanceForGroup', INI.parseReal, null, 'm_minDistanceForGroup'],
  ['DistanceRequiresGroup', INI.parseReal, null, 'm_distanceRequiresGroup'],
  ['MinClumpDensity', INI.parseReal, null, 'm_minClumpDensity'],
  ['InfantryPathfindDiameter', INI.parseInt, null, 'm_infantryPathfindDiameter'],
  ['VehiclePathfindDiameter', INI.parseInt, null, 'm_vehiclePathfindDiameter'],
  ['RebuildDelayTimeSeconds', INI.parseInt, null, 'm_rebuildDelaySeconds'],
  ['SupplyCenterSafeRadius', INI.parseReal, null, 'm_supplyCenterSafeRadius'],
  ['AIDozerBoredRadiusModifier', INI.parseReal, null, 'm_aiDozerBoredRadiusModifier'],
  ['AICrushesInfantry', INI.parseBool, null, 'm_aiCrushesInfantry'],
  ['MaxRetaliationDistance', INI.parseReal, null, 'm_maxRetaliateDistance'],
  ['RetaliationFriendsRadius', INI.parseReal, null, 'm_retaliateFriendsRadius'],
  [null, null, null, 0],
]

// The functions of these two classes stand in GameLogic/AI/AIStates.cpp.

export class AICommandParms {
  m_cmd: AICommandType = 0 as AICommandType
  m_cmdSource: CommandSourceType = 0 as CommandSourceType
  m_pos: Coord3D = blank(() => new Coord3D())
  m_obj: Object | null = null
  m_otherObj: Object | null = null
  m_team: Team | null = null
  m_coords: (Coord3D)[] = []
  m_waypoint: Waypoint | null = null
  m_polygon: PolygonTrigger | null = null
  m_intValue: number = 0
  m_damage: DamageInfo = blank(() => new DamageInfo())
  m_commandButton: CommandButton | null = null
  m_path: Path | null = null
  constructor(cmd: AICommandType, cmdSource: CommandSourceType) {
    this.m_cmd = cmd
    this.m_cmdSource = cmdSource
  }
}

export class AICommandParmsStorage {
  m_cmd: AICommandType = 0 as AICommandType
  m_cmdSource: CommandSourceType = 0 as CommandSourceType
  m_pos: Coord3D = blank(() => new Coord3D())
  m_obj: ObjectID = 0 as ObjectID
  m_otherObj: ObjectID = 0 as ObjectID
  m_teamName: string = ''
  m_coords: (Coord3D)[] = []
  m_waypoint: Waypoint | null = null
  m_polygon: PolygonTrigger | null = null
  m_intValue: number = 0
  m_damage: DamageInfo = blank(() => new DamageInfo())
  m_commandButton: CommandButton | null = null
  m_path: Path | null = null
  store(parms: AICommandParms): void {
    this.m_cmd = parms.m_cmd
    this.m_cmdSource = parms.m_cmdSource
    this.m_pos.set(parms.m_pos)
    this.m_obj = parms.m_obj ? parms.m_obj.getID() : ObjectID.INVALID_ID
    this.m_otherObj = parms.m_otherObj ? parms.m_otherObj.getID() : ObjectID.INVALID_ID
    this.m_teamName = parms.m_team ? parms.m_team.getName() : ''
    this.m_coords = parms.m_coords.map(pos => pos.clone())
    this.m_waypoint = parms.m_waypoint
    this.m_polygon = parms.m_polygon
    this.m_intValue = parms.m_intValue
    this.m_damage.set(parms.m_damage)
    this.m_commandButton = parms.m_commandButton
    this.m_path = parms.m_path
  }

  reconstitute(parms: AICommandParms): void {
    parms.m_cmd = this.m_cmd
    parms.m_cmdSource = this.m_cmdSource
    parms.m_pos.set(this.m_pos)
    parms.m_obj = G.TheGameLogic!.findObjectByID(this.m_obj)
    parms.m_otherObj = G.TheGameLogic!.findObjectByID(this.m_otherObj)
    parms.m_team = G.TheTeamFactory!.findTeam(this.m_teamName)
    parms.m_coords = this.m_coords.map(pos => pos.clone())
    parms.m_waypoint = this.m_waypoint
    parms.m_polygon = this.m_polygon
    parms.m_intValue = this.m_intValue
    parms.m_damage.set(this.m_damage)
    parms.m_commandButton = this.m_commandButton
    parms.m_path = this.m_path
  }

  doXfer(xfer: Xfer | null): void {
    xfer!.xferUser_Ref(refTo(this, 'm_cmd'), XferType.Enum)
    xfer!.xferUser_Ref(refTo(this, 'm_cmd'), XferType.Enum) // a fault of the C++: m_cmdSource is neither saved nor loaded
    xfer!.xferCoord3D(this.m_pos)
    xfer!.xferObjectID(refTo(this, 'm_obj'))
    xfer!.xferObjectID(refTo(this, 'm_otherObj'))
    xfer!.xferAsciiString(refTo(this, 'm_teamName'))
    const numCoords = ref(this.m_coords.length)
    xfer!.xferInt(numCoords)
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      for (let i = 0; i < numCoords.value; i++) {
        const pos = new Coord3D()
        xfer!.xferCoord3D(pos)
        this.m_coords.push(pos)
      }
    } else {
      for (let i = 0; i < numCoords.value; i++) {
        const pos = this.m_coords[i]!.clone()
        xfer!.xferCoord3D(pos)
      }
    }

    const id = ref<number>(WaypointID.INVALID_WAYPOINT_ID)
    if (this.m_waypoint) id.value = this.m_waypoint.getID()
    xfer!.xferUnsignedInt(id)
    if (xfer!.getXferMode() === XferMode.XFER_LOAD && id.value !== WaypointID.INVALID_WAYPOINT_ID) this.m_waypoint = G.TheTerrainLogic!.getWaypointByID(id.value)

    const triggerName = ref('')
    if (this.m_polygon) triggerName.value = this.m_polygon.getTriggerName()
    xfer!.xferAsciiString(triggerName)
    if (xfer!.getXferMode() === XferMode.XFER_LOAD) {
      if (triggerName.value !== '') this.m_polygon = G.TheTerrainLogic!.getTriggerAreaByName(triggerName.value)
    }

    xfer!.xferInt(refTo(this, 'm_intValue'))

    xfer!.xferSnapshot(this.m_damage)

    const cmdName = ref('')
    if (this.m_commandButton) cmdName.value = this.m_commandButton.getName()
    xfer!.xferAsciiString(cmdName)
    if (cmdName.value !== '' && this.m_commandButton === null) this.m_commandButton = G.TheControlBar!.findCommandButton(cmdName.value)

    const hasPath = ref(this.m_path !== null)
    xfer!.xferBool(hasPath)
    if (hasPath.value && this.m_path === null) this.m_path = Path.newInstance()
    if (hasPath.value) xfer!.xferSnapshot(this.m_path)
  }

  getCommandType(): AICommandType {
    return this.m_cmd
  }
}

/** AIGroups, or Objects with an AIUpdate can be given these commands. No function gives a value back, since an AI may put a command off. */
export abstract class AICommandInterface {
  abstract aiDoCommand(parms: AICommandParms | null): void

  aiMoveToPosition(pos: Coord3D | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_MOVE_TO_POSITION, cmdSource)
    parms.m_pos.set(pos!)
    this.aiDoCommand(parms)
  }

  aiMoveToPositionEvenIfSleeping(pos: Coord3D | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_MOVE_TO_POSITION_EVEN_IF_SLEEPING, cmdSource)
    parms.m_pos.set(pos!)
    this.aiDoCommand(parms)
  }

  aiMoveToObject(obj: Object | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_MOVE_TO_OBJECT, cmdSource)
    parms.m_obj = obj
    this.aiDoCommand(parms)
  }

  aiTightenToPosition(pos: Coord3D | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_TIGHTEN_TO_POSITION, cmdSource)
    parms.m_pos.set(pos!)
    this.aiDoCommand(parms)
  }

  aiMoveToAndEvacuate(pos: Coord3D | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_MOVE_TO_POSITION_AND_EVACUATE, cmdSource)
    parms.m_pos.set(pos!)
    this.aiDoCommand(parms)
  }

  aiMoveToAndEvacuateAndExit(pos: Coord3D | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_MOVE_TO_POSITION_AND_EVACUATE_AND_EXIT, cmdSource)
    parms.m_pos.set(pos!)
    this.aiDoCommand(parms)
  }

  aiIdle(cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_IDLE, cmdSource)
    this.aiDoCommand(parms)
  }

  aiBusy(cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_BUSY, cmdSource)
    this.aiDoCommand(parms)
  }

  aiFollowWaypointPath(way: Waypoint | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_FOLLOW_WAYPOINT_PATH, cmdSource)
    parms.m_waypoint = way
    this.aiDoCommand(parms)
  }

  aiFollowWaypointPathExact(way: Waypoint | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_FOLLOW_WAYPOINT_PATH_EXACT, cmdSource)
    parms.m_waypoint = way
    this.aiDoCommand(parms)
  }

  aiFollowWaypointPathAsTeam(way: Waypoint | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_FOLLOW_WAYPOINT_PATH_AS_TEAM, cmdSource)
    parms.m_waypoint = way
    this.aiDoCommand(parms)
  }

  aiFollowWaypointPathExactAsTeam(way: Waypoint | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_FOLLOW_WAYPOINT_PATH_AS_TEAM_EXACT, cmdSource)
    parms.m_waypoint = way
    this.aiDoCommand(parms)
  }

  aiFollowExitProductionPath(path: (Coord3D)[] | null, ignoreObject: Object | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_FOLLOW_EXITPRODUCTION_PATH, cmdSource)
    parms.m_coords = path!.map(pos => pos.clone())
    parms.m_obj = ignoreObject
    this.aiDoCommand(parms)
  }

  aiFollowPath(path: (Coord3D)[] | null, ignoreObject: Object | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_FOLLOW_PATH, cmdSource)
    parms.m_coords = path!.map(pos => pos.clone())
    parms.m_obj = ignoreObject
    this.aiDoCommand(parms)
  }

  aiFollowPathAppend(pos: Coord3D | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_FOLLOW_PATH_APPEND, cmdSource)
    parms.m_pos.set(pos!)
    this.aiDoCommand(parms)
  }

  aiAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_ATTACK_OBJECT, cmdSource)
    parms.m_obj = victim
    parms.m_intValue = maxShotsToFire
    this.aiDoCommand(parms)
  }

  aiForceAttackObject(victim: Object | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_FORCE_ATTACK_OBJECT, cmdSource)
    parms.m_obj = victim
    parms.m_intValue = maxShotsToFire
    this.aiDoCommand(parms)
  }

  aiGuardRetaliate(victim: Object | null, pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_GUARD_RETALIATE, cmdSource)
    parms.m_obj = victim
    parms.m_pos.set(pos!)
    parms.m_intValue = maxShotsToFire
    this.aiDoCommand(parms)
  }

  aiAttackTeam(team: Team | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_ATTACK_TEAM, cmdSource)
    parms.m_team = team
    parms.m_intValue = maxShotsToFire
    this.aiDoCommand(parms)
  }

  aiAttackPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_ATTACK_POSITION, cmdSource)
    parms.m_pos.set(pos!)
    parms.m_intValue = maxShotsToFire
    this.aiDoCommand(parms)
  }

  aiAttackMoveToPosition(pos: Coord3D | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_ATTACKMOVE_TO_POSITION, cmdSource)
    parms.m_pos.set(pos!)
    parms.m_intValue = maxShotsToFire
    this.aiDoCommand(parms)
  }

  aiAttackFollowWaypointPath(way: Waypoint | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_ATTACKFOLLOW_WAYPOINT_PATH, cmdSource)
    parms.m_waypoint = way
    parms.m_intValue = maxShotsToFire
    this.aiDoCommand(parms)
  }

  aiAttackFollowWaypointPathAsTeam(way: Waypoint | null, maxShotsToFire: number, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_ATTACKFOLLOW_WAYPOINT_PATH_AS_TEAM, cmdSource)
    parms.m_waypoint = way
    parms.m_intValue = maxShotsToFire
    this.aiDoCommand(parms)
  }

  aiHunt(cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_HUNT, cmdSource)
    this.aiDoCommand(parms)
  }

  aiAttackArea(areaToGuard: PolygonTrigger | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_ATTACK_AREA, cmdSource)
    parms.m_polygon = areaToGuard
    this.aiDoCommand(parms)
  }

  aiRepair(obj: Object | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_REPAIR, cmdSource)
    parms.m_obj = obj
    this.aiDoCommand(parms)
  }

  aiResumeConstruction(obj: Object | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_RESUME_CONSTRUCTION, cmdSource)
    parms.m_obj = obj
    this.aiDoCommand(parms)
  }

  aiGetHealed(healDepot: Object | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_GET_HEALED, cmdSource)
    parms.m_obj = healDepot
    this.aiDoCommand(parms)
  }

  aiGetRepaired(repairDepot: Object | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_GET_REPAIRED, cmdSource)
    parms.m_obj = repairDepot
    this.aiDoCommand(parms)
  }

  aiEnter(obj: Object | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_ENTER, cmdSource)
    parms.m_obj = obj
    this.aiDoCommand(parms)
  }

  aiDock(obj: Object | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_DOCK, cmdSource)
    parms.m_obj = obj
    this.aiDoCommand(parms)
  }

  aiExit(objectToExit: Object | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_EXIT, cmdSource)
    parms.m_obj = objectToExit
    this.aiDoCommand(parms)
  }

  aiExitInstantly(objectToExit: Object | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_EXIT_INSTANTLY, cmdSource)
    parms.m_obj = objectToExit
    this.aiDoCommand(parms)
  }

  aiEvacuate(exposeStealthUnits: boolean, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_EVACUATE, cmdSource)
    parms.m_intValue = exposeStealthUnits ? 1 : 0
    this.aiDoCommand(parms)
  }

  aiEvacuateInstantly(exposeStealthUnits: boolean, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_EVACUATE_INSTANTLY, cmdSource)
    parms.m_intValue = exposeStealthUnits ? 1 : 0
    this.aiDoCommand(parms)
  }

  aiExecuteRailedTransport(cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_EXECUTE_RAILED_TRANSPORT, cmdSource)
    this.aiDoCommand(parms)
  }

  aiGoProne(damageInfo: DamageInfo | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_GO_PRONE, cmdSource)
    parms.m_damage.set(damageInfo!)
    this.aiDoCommand(parms)
  }

  aiGuardPosition(pos: Coord3D | null, guardMode: GuardMode, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_GUARD_POSITION, cmdSource)
    parms.m_pos.set(pos!)
    parms.m_intValue = guardMode
    this.aiDoCommand(parms)
  }

  aiGuardObject(objToGuard: Object | null, guardMode: GuardMode, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_GUARD_OBJECT, cmdSource)
    parms.m_obj = objToGuard
    parms.m_intValue = guardMode
    this.aiDoCommand(parms)
  }

  aiGuardArea(areaToGuard: PolygonTrigger | null, guardMode: GuardMode, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_GUARD_AREA, cmdSource)
    parms.m_polygon = areaToGuard
    parms.m_intValue = guardMode
    this.aiDoCommand(parms)
  }

  aiGuardTunnelNetwork(guardMode: GuardMode, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_GUARD_TUNNEL_NETWORK, cmdSource)
    parms.m_intValue = guardMode
    this.aiDoCommand(parms)
  }

  aiHackInternet(cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_HACK_INTERNET, cmdSource)
    this.aiDoCommand(parms)
  }

  aiFaceObject(target: Object | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_FACE_OBJECT, cmdSource)
    parms.m_obj = target
    this.aiDoCommand(parms)
  }

  aiFacePosition(pos: Coord3D | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_FACE_POSITION, cmdSource)
    parms.m_pos.set(pos!)
    this.aiDoCommand(parms)
  }

  aiRappelInto(target: Object | null, pos: Coord3D, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_RAPPEL_INTO, cmdSource)
    parms.m_obj = target
    parms.m_pos.set(pos)
    this.aiDoCommand(parms)
  }

  aiCombatDrop(target: Object | null, pos: Coord3D, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_COMBATDROP, cmdSource)
    parms.m_obj = target
    parms.m_pos.set(pos)
    this.aiDoCommand(parms)
  }

  aiDoCommandButton(commandButton: CommandButton | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_COMMANDBUTTON, cmdSource)
    parms.m_commandButton = commandButton
    this.aiDoCommand(parms)
  }

  aiDoCommandButtonAtPosition(commandButton: CommandButton | null, pos: Coord3D | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_COMMANDBUTTON_POS, cmdSource)
    parms.m_pos.set(pos!)
    parms.m_commandButton = commandButton
    this.aiDoCommand(parms)
  }

  aiDoCommandButtonAtObject(commandButton: CommandButton | null, obj: Object | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_COMMANDBUTTON_OBJ, cmdSource)
    parms.m_obj = obj
    parms.m_commandButton = commandButton
    this.aiDoCommand(parms)
  }

  aiMoveAwayFromUnit(obj: Object | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_MOVE_AWAY_FROM_UNIT, cmdSource)
    parms.m_obj = obj
    this.aiDoCommand(parms)
  }

  aiWander(way: Waypoint | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_WANDER, cmdSource)
    parms.m_waypoint = way
    this.aiDoCommand(parms)
  }

  aiWanderInPlace(cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_WANDER_IN_PLACE, cmdSource)
    this.aiDoCommand(parms)
  }

  aiPanic(way: Waypoint | null, cmdSource: CommandSourceType): void {
    const parms = new AICommandParms(AICommandType.AICMD_PANIC, cmdSource)
    parms.m_waypoint = way
    this.aiDoCommand(parms)
  }
}
