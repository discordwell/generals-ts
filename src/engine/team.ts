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

// Translated to TypeScript and changed: Team.h and Team.cpp.

import {
  AIGroup, AttitudeType, Coord3D, DLINK_ITERATOR, DamageInfo, DamageType, DeathType, Dict, DisabledType, DistanceCalculationType, G, GameDifficulty, KEYNAME, KINDOFMASK_NONE, KindOfMaskType,
  KindOfType, LOGICFRAMES_PER_SECOND, LocomotorSurfaceType, MAX_GENERIC_SCRIPTS, MemoryPool, type MemoryPoolObject, NAMEKEY, NameKeyType, Object, ObjectID, ObjectStatusTypes, PLAYER_INDEX_INVALID, PartitionFilterAlive,
  PartitionFilterRelationship, PartitionFilterRelationship_RelationshipAllowTypes, PartitionFilterSameMapStatus, Player, PlayerRelationMap, PlayerType, PolygonTrigger, type Ref, Relationship, Script,
  SidesList, Snapshot, SubsystemInterface, TEAM_ID_INVALID, TEAM_PROTOTYPE_ID_INVALID, TeamPrototype_TeamPrototypeFlags, TeamTemplateInfo_MAX_UNIT_TYPES,
  TheKey_teamAggressiveness, TheKey_teamAllClearScript, TheKey_teamAttackCommonTarget, TheKey_teamAutoReinforce, TheKey_teamAvoidThreats, TheKey_teamDestroyedThreshold, TheKey_teamEnemySightedScript,
  TheKey_teamExecutesActionsOnCreate, TheKey_teamGenericScriptHook, TheKey_teamHome, TheKey_teamInitialIdleFrames, TheKey_teamIsAIRecruitable, TheKey_teamIsBaseDefense, TheKey_teamIsPerimeterDefense,
  TheKey_teamIsSingleton, TheKey_teamMaxInstances, TheKey_teamName, TheKey_teamOnCreateScript, TheKey_teamOnDestroyedScript, TheKey_teamOnIdleScript, TheKey_teamOnUnitDestroyedScript, TheKey_teamOwner,
  TheKey_teamProductionCondition, TheKey_teamProductionPriority, TheKey_teamProductionPriorityFailureDecrease, TheKey_teamProductionPrioritySuccessIncrease, TheKey_teamReinforcementOrigin,
  TheKey_teamStartsFull, TheKey_teamTransport, TheKey_teamTransportsExit, TheKey_teamTransportsReturn, TheKey_teamUnitMaxCount1, TheKey_teamUnitMaxCount2, TheKey_teamUnitMaxCount3,
  TheKey_teamUnitMaxCount4, TheKey_teamUnitMaxCount5, TheKey_teamUnitMaxCount6, TheKey_teamUnitMaxCount7, TheKey_teamUnitMinCount1, TheKey_teamUnitMinCount2, TheKey_teamUnitMinCount3,
  TheKey_teamUnitMinCount4, TheKey_teamUnitMinCount5, TheKey_teamUnitMinCount6, TheKey_teamUnitMinCount7, TheKey_teamUnitType1, TheKey_teamUnitType2, TheKey_teamUnitType3, TheKey_teamUnitType4,
  TheKey_teamUnitType5, TheKey_teamUnitType6, TheKey_teamUnitType7, TheKey_teamVeterancy,
  ThingTemplate, VeterancyLevel, Waypoint, Xfer, XferMode, XferType, ref, refTo, sum2, toInt, RTS,
} from './all.ts'

const fround = Math.fround

/** callback type for iterating objects */
export type ObjectIterateFunc = (obj: Object, userData: any) => void

export class TeamRelationMap extends Snapshot {
  m_map: Map<number, Relationship> = new Map()

  override destroy(): void {
    // make sure the data is clear
    this.m_map.clear()
    super.destroy()
  }

  override crc(_xfer: Xfer): void {}

  /** Version 1: Initial version */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    const teamRelationCount = ref(this.m_map.size & 0xffff)
    xfer.xferUnsignedShort(teamRelationCount)

    const teamID = ref(0)
    const r = ref<Relationship>(0)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      // the C++ has a hash map: docs/order.md settles the order
      for (const [id, relationship] of [...this.m_map].sort((a, b) => a[0] - b[0])) {
        teamID.value = id
        xfer.xferUser_Ref(teamID, XferType.UnsignedInt)

        r.value = relationship
        xfer.xferUser_Ref(r as Ref<number>, XferType.Enum)
      }
    } else {
      for (let i = 0; i < teamRelationCount.value; ++i) {
        xfer.xferUser_Ref(teamID, XferType.UnsignedInt)
        xfer.xferUser_Ref(r as Ref<number>, XferType.Enum)
        this.m_map.set(teamID.value, r.value)
      }
    }
  }

  override loadPostProcess(): void {}
}

function locoSetMatches(lstm: number, surfaceBitFlags: number): boolean {
  surfaceBitFlags = (surfaceBitFlags & 0x01) | ((surfaceBitFlags & 0x02) << 2)
  return (surfaceBitFlags & lstm) !== 0
}

export class TCreateUnitsInfo {
  minUnits = 0
  maxUnits = 0
  unitThingName = ''
}

/** The dict's keys for the quantities of units: in the C++ the block that reads them stands there seven times. */
const unitKeys = [
  [TheKey_teamUnitMinCount1, TheKey_teamUnitMaxCount1, TheKey_teamUnitType1],
  [TheKey_teamUnitMinCount2, TheKey_teamUnitMaxCount2, TheKey_teamUnitType2],
  [TheKey_teamUnitMinCount3, TheKey_teamUnitMaxCount3, TheKey_teamUnitType3],
  [TheKey_teamUnitMinCount4, TheKey_teamUnitMaxCount4, TheKey_teamUnitType4],
  [TheKey_teamUnitMinCount5, TheKey_teamUnitMaxCount5, TheKey_teamUnitType5],
  [TheKey_teamUnitMinCount6, TheKey_teamUnitMaxCount6, TheKey_teamUnitType6],
  [TheKey_teamUnitMinCount7, TheKey_teamUnitMaxCount7, TheKey_teamUnitType7],
] as const

/** This is the info for creating reinforcement and AI teams. */
export class TeamTemplateInfo extends Snapshot {
  m_unitsInfo: TCreateUnitsInfo[] = Array.from({ length: TeamTemplateInfo_MAX_UNIT_TYPES }, () => new TCreateUnitsInfo())
  m_numUnitsInfo = 0
  m_homeLocation = new Coord3D()
  m_hasHomeLocation = false
  m_scriptOnCreate: string
  m_scriptOnIdle: string
  m_initialIdleFrames: number
  m_scriptOnEnemySighted: string
  m_scriptOnAllClear: string
  m_scriptOnUnitDestroyed: string
  m_scriptOnDestroyed: string
  m_destroyedThreshold: number
  m_isAIRecruitable: boolean
  m_isBaseDefense: boolean
  m_isPerimeterDefense: boolean
  m_automaticallyReinforce: boolean
  m_transportsReturn: boolean
  m_avoidThreats: boolean
  m_attackCommonTarget: boolean
  m_maxInstances: number
  m_productionPriority: number
  m_productionPrioritySuccessIncrease: number
  m_productionPriorityFailureDecrease: number
  m_initialTeamAttitude: AttitudeType
  m_transportUnitType: string
  m_startReinforceWaypoint: string
  m_teamStartsFull: boolean
  m_transportsExit: boolean
  m_veterancy: VeterancyLevel
  m_productionCondition: string
  m_executeActions: boolean
  m_teamGenericScripts: string[] = Array.from({ length: MAX_GENERIC_SCRIPTS }, () => '')

  constructor(d: Dict) {
    super()
    const exists = ref(false)
    for (const [minCount, maxCount, unitType] of unitKeys) {
      const min = d.getInt(minCount.key(), exists)
      const max = d.getInt(maxCount.key(), exists)
      const templateName = d.getAsciiString(unitType.key(), exists)
      if (max > 0 && exists.value) {
        const info = this.m_unitsInfo[this.m_numUnitsInfo]
        info.minUnits = min
        info.maxUnits = max
        info.unitThingName = templateName
        this.m_numUnitsInfo++
      }
    }

    const waypoint = d.getAsciiString(TheKey_teamHome.key(), exists)
    if (exists.value) {
      for (let way = G.TheTerrainLogic!.getFirstWaypoint(); way; way = way.getNext()) {
        if (way.getName() === waypoint) {
          this.m_homeLocation.set(way.getLocation()!)
          this.m_hasHomeLocation = true
        }
      }
    }

    this.m_scriptOnCreate = d.getAsciiString(TheKey_teamOnCreateScript.key(), exists)
    this.m_isAIRecruitable = d.getBool(TheKey_teamIsAIRecruitable.key(), exists)
    if (!exists.value) {
      this.m_isAIRecruitable = false
    }
    this.m_isBaseDefense = d.getBool(TheKey_teamIsBaseDefense.key(), exists)
    this.m_isPerimeterDefense = d.getBool(TheKey_teamIsPerimeterDefense.key(), exists)
    this.m_automaticallyReinforce = d.getBool(TheKey_teamAutoReinforce.key(), exists)

    const interact = d.getInt(TheKey_teamAggressiveness.key(), exists)
    this.m_initialTeamAttitude = AttitudeType.AI_NORMAL
    if (exists.value) {
      this.m_initialTeamAttitude = interact as AttitudeType
    }

    this.m_transportsReturn = d.getBool(TheKey_teamTransportsReturn.key(), exists)
    this.m_avoidThreats = d.getBool(TheKey_teamAvoidThreats.key(), exists)

    this.m_attackCommonTarget = d.getBool(TheKey_teamAttackCommonTarget.key(), exists)

    this.m_maxInstances = d.getInt(TheKey_teamMaxInstances.key(), exists)

    this.m_scriptOnIdle = d.getAsciiString(TheKey_teamOnIdleScript.key(), exists)
    this.m_initialIdleFrames = d.getInt(TheKey_teamInitialIdleFrames.key(), exists)
    this.m_scriptOnEnemySighted = d.getAsciiString(TheKey_teamEnemySightedScript.key(), exists)
    this.m_scriptOnAllClear = d.getAsciiString(TheKey_teamAllClearScript.key(), exists)
    this.m_scriptOnDestroyed = d.getAsciiString(TheKey_teamOnDestroyedScript.key(), exists)
    this.m_destroyedThreshold = d.getReal(TheKey_teamDestroyedThreshold.key(), exists)
    this.m_scriptOnUnitDestroyed = d.getAsciiString(TheKey_teamOnUnitDestroyedScript.key(), exists)

    this.m_productionPriority = d.getInt(TheKey_teamProductionPriority.key(), exists)
    this.m_productionPrioritySuccessIncrease = d.getInt(TheKey_teamProductionPrioritySuccessIncrease.key(), exists)
    this.m_productionPriorityFailureDecrease = d.getInt(TheKey_teamProductionPriorityFailureDecrease.key(), exists)

    // Production scripts stuff
    this.m_productionCondition = d.getAsciiString(TheKey_teamProductionCondition.key(), exists)
    this.m_executeActions = d.getBool(TheKey_teamExecutesActionsOnCreate.key(), exists)

    // Which scripts to attempt during run?
    for (let i = 0; i < MAX_GENERIC_SCRIPTS; ++i) {
      const keyName = `${KEYNAME(TheKey_teamGenericScriptHook.key())}${i}`
      this.m_teamGenericScripts[i] = d.getAsciiString(NAMEKEY(keyName), exists)
      if (!exists.value) {
        this.m_teamGenericScripts[i] = ''
      }
    }

    // reinforcement team info.
    this.m_transportUnitType = d.getAsciiString(TheKey_teamTransport.key(), exists)
    this.m_transportsExit = d.getBool(TheKey_teamTransportsExit.key(), exists)
    this.m_teamStartsFull = d.getBool(TheKey_teamStartsFull.key(), exists)
    this.m_startReinforceWaypoint = d.getAsciiString(TheKey_teamReinforcementOrigin.key(), exists)
    this.m_veterancy = d.getInt(TheKey_teamVeterancy.key(), exists) as VeterancyLevel
  }

  override crc(_xfer: Xfer): void {}

  /** Version 1: Initial version */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // xfer the production priority
    xfer.xferInt(refTo(this, 'm_productionPriority'))
  }

  override loadPostProcess(): void {}
}

/** The questions about areas below ask only of these. The C++ says it in each of the seven. */
function isConsidered(obj: Object, whichToConsider: number): boolean {
  const ai = obj.getAIUpdateInterface()
  // things without ai should consider themselves ground units
  if (!locoSetMatches(ai ? ai.getLocomotorSet().getValidSurfaces() : LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND, whichToConsider)) return false

  // don't consider dead things.
  if (obj.isEffectivelyDead()) return false

  return !obj.isKindOf(KindOfType.KINDOF_INERT)
}

// Made once for all calls. Nothing that runs while they are in use comes back to them.
const scratch = {
  kindOf: null as KindOfMaskType | null,
  filters: null as [PartitionFilterRelationship, PartitionFilterAlive, PartitionFilterSameMapStatus] | null,
}

const TeamPool = new MemoryPool<MemoryPoolObject>(() => ({ m_owningBlob: null }), 128, 32)

export class Team extends Snapshot {
  /** Its place in memory. Who attacks remembers the team of his victim by it, also when that team is gone: a new team in the same place is the same one to him. */
  readonly m_address = TeamPool.allocateBlock()
  m_proto: TeamPrototype | null
  m_id: number
  m_dlinkhead_TeamMemberList = new Team_DLINKHEAD_TeamMemberList()
  m_dlink_TeamInstanceList = new Team_DLINK_TeamInstanceList()
  m_state = ''
  m_enteredOrExited = false
  m_active = false
  m_created = false
  m_checkEnemySighted = false
  m_seeEnemy = false
  m_prevSeeEnemy = false
  m_wasIdle = false
  m_destroyThreshold = 0
  m_curUnits = 0
  m_currentWaypoint: Waypoint | null = null
  m_shouldAttemptGenericScript: boolean[] = Array.from({ length: MAX_GENERIC_SCRIPTS }, () => false)
  m_isRecruitablitySet = false
  m_isRecruitable = false
  m_commonAttackTarget: ObjectID = ObjectID.INVALID_ID
  m_teamRelations: TeamRelationMap
  m_playerRelations: PlayerRelationMap
  m_xferMemberIDList: ObjectID[] = []

  constructor(proto: TeamPrototype | null, id: number) {
    super()
    this.m_proto = proto
    this.m_id = id

    // allocate new relation map pools
    this.m_playerRelations = new PlayerRelationMap()
    this.m_teamRelations = new TeamRelationMap()

    if (proto) {
      proto.prependTo_TeamInstanceList(this)
      if (proto.getTemplateInfo().m_scriptOnAllClear !== '' || proto.getTemplateInfo().m_scriptOnEnemySighted !== '') {
        this.m_checkEnemySighted = true // Only keep track of enemy sighted if there is a script that cares.
      }

      G.TheScriptEngine!.AppendDebugMessage(`${proto.getName()} - creating team instance.`, false)
    }

    for (let i = 0; i < MAX_GENERIC_SCRIPTS; ++i) {
      this.m_shouldAttemptGenericScript[i] = true
    }
  }

  override destroy(): void {
    G.TheScriptEngine!.notifyOfTeamDestruction(this)

    // Tell the players a team is going away.
    for (let i = 0; i < G.ThePlayerList!.getPlayerCount(); i++) {
      const plyr = G.ThePlayerList!.getNthPlayer(i)
      if (plyr) {
        plyr.preTeamDestroy(this)
      }
    }

    let tm: Object | null
    while ((tm = this.getFirstItemIn_TeamMemberList()) !== null) {
      tm.setTeam(null)
    }

    if (this.m_proto && this.m_proto.isInList_TeamInstanceList(this)) this.m_proto.removeFrom_TeamInstanceList(this)

    // delete the relation maps (the destructor clears the actual map if any data is present)
    this.m_teamRelations.destroy()
    this.m_playerRelations.destroy()

    // make sure the xfer list is clear
    this.m_xferMemberIDList.length = 0

    super.destroy()
    TeamPool.freeBlock(this.m_address)
  }

  // MAKE_DLINK_HEAD(Object, TeamMemberList)
  iterate_TeamMemberList(): DLINK_ITERATOR<Object> {
    return new DLINK_ITERATOR<Object>(this.m_dlinkhead_TeamMemberList.m_head, Object.prototype.dlink_next_TeamMemberList)
  }
  getFirstItemIn_TeamMemberList(): Object | null {
    return this.m_dlinkhead_TeamMemberList.m_head
  }
  isInList_TeamMemberList(o: Object): boolean {
    return o.dlink_isInList_TeamMemberList(this.m_dlinkhead_TeamMemberList)
  }
  prependTo_TeamMemberList(o: Object): void {
    if (!this.isInList_TeamMemberList(o)) o.dlink_prependTo_TeamMemberList(this.m_dlinkhead_TeamMemberList)
  }
  removeFrom_TeamMemberList(o: Object): void {
    if (this.isInList_TeamMemberList(o)) o.dlink_removeFrom_TeamMemberList(this.m_dlinkhead_TeamMemberList)
  }
  removeAll_TeamMemberList(p: ((o: Object) => void) | null = null): void {
    while (this.m_dlinkhead_TeamMemberList.m_head) {
      const tmp = this.m_dlinkhead_TeamMemberList.m_head
      this.removeFrom_TeamMemberList(tmp)
      if (p) p(tmp)
    }
  }
  reverse_TeamMemberList(): void {
    let cur = this.m_dlinkhead_TeamMemberList.m_head
    let prev: Object | null = null
    while (cur) {
      const originalNext: Object | null = cur.dlink_next_TeamMemberList()
      cur.dlink_swapLinks_TeamMemberList()
      prev = cur
      cur = originalNext
    }
    this.m_dlinkhead_TeamMemberList.m_head = prev
  }

  // MAKE_DLINK(Team, TeamInstanceList)
  dlink_prev_TeamInstanceList(): Team | null {
    return this.m_dlink_TeamInstanceList.m_prev
  }
  dlink_next_TeamInstanceList(): Team | null {
    return this.m_dlink_TeamInstanceList.m_next
  }
  dlink_swapLinks_TeamInstanceList(): void {
    const originalNext = this.m_dlink_TeamInstanceList.m_next
    this.m_dlink_TeamInstanceList.m_next = this.m_dlink_TeamInstanceList.m_prev
    this.m_dlink_TeamInstanceList.m_prev = originalNext
  }
  dlink_isInList_TeamInstanceList(pListHead: Ref<Team | null>): boolean {
    return pListHead.value === this || this.m_dlink_TeamInstanceList.m_prev !== null || this.m_dlink_TeamInstanceList.m_next !== null
  }
  dlink_prependTo_TeamInstanceList(pListHead: Ref<Team | null>): void {
    this.m_dlink_TeamInstanceList.m_next = pListHead.value
    if (pListHead.value) pListHead.value.m_dlink_TeamInstanceList.m_prev = this
    pListHead.value = this
  }
  dlink_removeFrom_TeamInstanceList(pListHead: Ref<Team | null>): void {
    if (this.m_dlink_TeamInstanceList.m_next) this.m_dlink_TeamInstanceList.m_next.m_dlink_TeamInstanceList.m_prev = this.m_dlink_TeamInstanceList.m_prev
    if (this.m_dlink_TeamInstanceList.m_prev) this.m_dlink_TeamInstanceList.m_prev.m_dlink_TeamInstanceList.m_next = this.m_dlink_TeamInstanceList.m_next
    else pListHead.value = this.m_dlink_TeamInstanceList.m_next
    this.m_dlink_TeamInstanceList.m_prev = null
    this.m_dlink_TeamInstanceList.m_next = null
  }

  /** return the prototype used to create this team */
  getPrototype(): TeamPrototype | null {
    return this.m_proto
  }

  setID(id: number): void {
    this.m_id = id
  }
  getID(): number {
    return this.m_id
  }

  getState(): string {
    return this.m_state
  }
  getName(): string {
    return this.m_proto!.getName()
  }
  setState(state: string): void {
    this.m_state = state
  }
  setRecruitable(recruitable: boolean): void {
    this.m_isRecruitablitySet = true
    this.m_isRecruitable = recruitable
  }

  /** Set the team as active.  A team is considered created when set active. */
  setActive(): void {
    if (!this.m_active) {
      this.m_created = true
      this.m_active = true
    }
  }
  isActive(): boolean {
    return this.m_active
  }
  /** Is this team just created?  (stays true one logic frame.) */
  isCreated(): boolean {
    return this.m_created
  }
  /** Note that a team member entered or exited a trigger area. */
  setEnteredExited(): void {
    this.m_enteredOrExited = true
  }
  didEnterOrExit(): boolean {
    return this.m_enteredOrExited
  }

  /** the current waypoint for a team following a waypoint path. */
  getCurrentWaypoint(): Waypoint | null {
    return this.m_currentWaypoint
  }
  setCurrentWaypoint(way: Waypoint | null): void {
    this.m_currentWaypoint = way
  }

  getControllingPlayer(): Player | null {
    return this.m_proto!.getControllingPlayer()
  }

  setControllingPlayer(newController: Player | null): void {
    // null is not allowed, but is caught by TeamPrototype::setControllingPlayer()
    this.m_proto!.setControllingPlayer(newController)

    // This function is used by one script, and it is kind of odd.  The actual units
    // are not getting captured, the team they are on is being reassigned to a new player.
    // The Team doesn't change, it just starts to return a different answer when you ask for
    // the controlling player.  I don't want to make the major change of onCapture on everyone,
    // so I will do the minor fix for the specific bug, which is harmless even when misused.

    // Tell all members to redo their looking status, as their Player has changed, but they don't know.
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      obj.handlePartitionCellMaintenance()
    }
  }

  setAttackPriorityName(name: string): void {
    if (this.m_proto) this.m_proto.setAttackPriorityName(name)
  }

  /** fill pAIGroup with the members of this team as a Group. */
  getTeamAsAIGroup(pAIGroup: AIGroup | null): void {
    if (!pAIGroup) {
      return
    }

    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      pAIGroup.add(obj)
    }
  }

  /** Get the count of live things that are either alive or are buildings. */
  getTargetableCount(): number {
    let retVal = 0
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      if (obj.isEffectivelyDead() || (obj.getAIUpdateInterface() === null && !obj.isKindOf(KindOfType.KINDOF_STRUCTURE))) {
        continue
      }

      ++retVal
    }

    return retVal
  }

  getRelationship(that: Team | null): Relationship {
    // do we have an override for that particular team? if so, return it.
    if (this.m_teamRelations.m_map.size !== 0 && that !== null) {
      const it = this.m_teamRelations.m_map.get(that.getID())
      if (it !== undefined) {
        return it
      }
    }

    // hummm... well, do we have an override for that team's player?
    if (this.m_playerRelations.m_map.size !== 0 && that !== null) {
      const thatPlayer = that.getControllingPlayer()
      if (thatPlayer !== null) {
        const it = this.m_playerRelations.m_map.get(thatPlayer.getPlayerIndex())
        if (it !== undefined) {
          return it
        }
      }
    }

    // nope -- go with our Player's view on the matter.
    return this.getControllingPlayer()!.getRelationship(that)
  }

  setTeamTargetObject(target: Object | null): void {
    if (target === null) {
      this.m_commonAttackTarget = ObjectID.INVALID_ID
      return
    }
    // Only ai players do common attack.
    if (this.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER) {
      if (this.getControllingPlayer()!.getPlayerDifficulty() === GameDifficulty.DIFFICULTY_EASY) {
        return // we don't do this for easy.  jba.
      }
      this.m_commonAttackTarget = target.getID()
    }
  }

  getTeamTargetObject(): Object | null {
    if (this.m_commonAttackTarget === ObjectID.INVALID_ID) {
      return null
    }
    let target = G.TheGameLogic!.findObjectByID(this.m_commonAttackTarget)
    if (target) {
      // If the enemy unit is stealthed and not detected, then we can't attack it!
      if (
        target.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) &&
        !target.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) &&
        !target.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED)
      ) {
        target = null
      }
    }
    if (target && target.isEffectivelyDead()) {
      target = null
    }
    if (target && target.getContainedBy()) {
      target = null // target entered a building or vehicle, so stop targeting.
    }
    if (!RTS.GENERALS && target && target.isKindOf(KindOfType.KINDOF_AIRCRAFT)) {
      // It is just generally bad to have an aircraft as the team target.
      // Let team members acquire aircraft individually.  jba. [8/27/2003]
      target = null
    }
    if (target === null) {
      this.m_commonAttackTarget = ObjectID.INVALID_ID
    }
    return target
  }

  setOverrideTeamRelationship(teamID: number, r: Relationship): void {
    if (teamID !== TEAM_ID_INVALID) {
      this.m_teamRelations.m_map.set(teamID, r)
    }
  }

  removeOverrideTeamRelationship(teamID: number): boolean {
    if (this.m_teamRelations.m_map.size !== 0) {
      if (teamID === TEAM_ID_INVALID) {
        this.m_teamRelations.m_map.clear()
        return true
      } else {
        return this.m_teamRelations.m_map.delete(teamID)
      }
    }
    return false
  }

  setOverridePlayerRelationship(playerIndex: number, r: Relationship): void {
    if (playerIndex !== PLAYER_INDEX_INVALID) {
      this.m_playerRelations.m_map.set(playerIndex, r)
    }
  }

  removeOverridePlayerRelationship(playerIndex: number): boolean {
    if (this.m_playerRelations.m_map.size !== 0) {
      if (playerIndex === PLAYER_INDEX_INVALID) {
        this.m_playerRelations.m_map.clear()
        return true
      } else {
        return this.m_playerRelations.m_map.delete(playerIndex)
      }
    }
    return false
  }

  /** Adds to `counts` how many objects match each of `things`. */
  countObjectsByThingTemplate(numTmplates: number, things: readonly (ThingTemplate | null)[], ignoreDead: boolean, counts: number[], ignoreUnderConstruction = true): void {
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      const objtmpl = obj.getTemplate()!
      for (let i = 0; i < numTmplates; ++i) {
        if (!objtmpl.isEquivalentTo(things[i])) {
          continue
        }

        if (ignoreDead && obj.isEffectivelyDead()) continue

        if (ignoreUnderConstruction && obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) continue

        counts[i] += 1
        break // from 'next i', NOT 'next object'
      }
    }
  }

  countBuildings(): number {
    let retVal = 0
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      const objtmpl = obj.getTemplate()
      if (!objtmpl) {
        continue
      }
      if (objtmpl.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
        ++retVal
      }
    }
    return retVal
  }

  countObjects(setMask: KindOfMaskType, clearMask: KindOfMaskType): number {
    let retVal = 0
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      const objtmpl = obj.getTemplate()
      if (!objtmpl) {
        continue
      }
      if (objtmpl.isKindOfMulti(setMask, clearMask)) {
        ++retVal
      }
    }
    return retVal
  }

  healAllObjects(): void {
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      obj.healCompletely()
    }
  }

  iterateObjects(func: ObjectIterateFunc, userData: any): void {
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      func(obj, userData)
    }
  }

  hasAnyBuildings(): boolean {
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      if (obj.isEffectivelyDead()) continue

      if (obj.isDestroyed()) continue

      if (obj.isKindOf(KindOfType.KINDOF_STRUCTURE)) return true
    }
    return false
  }

  hasAnyBuildings_KindOfMaskType(kindOf: KindOfMaskType): boolean {
    // handed over as a copy
    scratch.kindOf ??= new KindOfMaskType()
    scratch.kindOf.assign(kindOf)
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      if (obj.isEffectivelyDead()) continue

      if (obj.isDestroyed()) continue

      scratch.kindOf.set(KindOfType.KINDOF_STRUCTURE)
      if (obj.isKindOfMulti(scratch.kindOf, KINDOFMASK_NONE)) return true
    }
    return false
  }

  hasAnyUnits(): boolean {
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      if (obj.isEffectivelyDead()) continue

      if (obj.isDestroyed()) continue

      // If it's a structure, it's not  a unit.
      if (obj.isKindOf(KindOfType.KINDOF_STRUCTURE)) continue

      // If it's a projectile, it's not  a unit.
      if (obj.isKindOf(KindOfType.KINDOF_PROJECTILE)) continue

      // If it's a mine, it's not  a unit.
      if (obj.isKindOf(KindOfType.KINDOF_MINE)) continue

      return true
    }
    return false
  }

  isIdle(): boolean {
    let idle = true // assume idle.
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      const ai = obj.getAIUpdateInterface()
      if (!ai) continue // Non-ai things are idle.

      if (obj.isEffectivelyDead()) continue

      if (!ai.isIdle()) {
        idle = false
        break
      }
    }
    return idle
  }

  hasAnyObjects(): boolean {
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      if (obj.isEffectivelyDead()) continue

      if (obj.isDestroyed()) continue

      if (obj.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
        continue // shell & missiles don't count. jba.
      }

      if (obj.isKindOf(KindOfType.KINDOF_INERT)) {
        // inert stuff doesn't count.  This is for radiation fields, which are living
        // so they can be attacked by ambulances.
        continue
      }

      if (obj.isKindOf(KindOfType.KINDOF_MINE)) {
        // Mines don't count.
        continue
      }

      return true
    }
    return false
  }

  /** Clears m_enteredExited, checks & clears m_created. */
  updateState(): void {
    this.m_enteredOrExited = false
    if (!this.m_active) {
      return
    }
    const pInfo = this.m_proto!.getTemplateInfo()
    if (this.m_created) {
      this.m_created = false
      // Run the on create script, if any.
      if (pInfo.m_scriptOnCreate !== '') {
        G.TheScriptEngine!.runScript(pInfo.m_scriptOnCreate, this)
      }

      // Set up info for the onDestroyed script, if needed.
      if (pInfo.m_scriptOnDestroyed !== '') {
        for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
          this.m_curUnits++
        }
        this.m_destroyThreshold = toInt(fround(this.m_curUnits - fround(this.m_curUnits * pInfo.m_destroyedThreshold)))
        if (this.m_destroyThreshold > this.m_curUnits - 1) this.m_destroyThreshold = this.m_curUnits - 1
        if (this.m_destroyThreshold < 0) this.m_destroyThreshold = 0
      }
    }

    // Do enemy sighted/on clear checks.
    if (this.m_checkEnemySighted) {
      this.m_prevSeeEnemy = this.m_seeEnemy
      this.m_seeEnemy = false
      let anyAliveInTeam = false // If we're all dead, don't do all clear.
      // only consider enemies.
      const filters = (scratch.filters ??= [
        new PartitionFilterRelationship(null, PartitionFilterRelationship_RelationshipAllowTypes.ALLOW_ENEMIES),
        new PartitionFilterAlive(), // and only stuff that is not dead
        new PartitionFilterSameMapStatus(null),
      ])
      for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
        if (obj.isEffectivelyDead()) continue

        filters[0].m_obj = obj
        filters[2].m_obj = obj

        const visionRange = obj.getVisionRange()
        anyAliveInTeam = true
        const pObj = G.ThePartitionManager!.getClosestObject(obj, visionRange, DistanceCalculationType.FROM_CENTER_2D, filters)
        if (pObj) {
          this.m_seeEnemy = true
          break
        }
      }
      if (anyAliveInTeam) {
        if (this.m_prevSeeEnemy !== this.m_seeEnemy) {
          if (this.m_seeEnemy) {
            // fire onEnemySighted
            G.TheScriptEngine!.runScript(pInfo.m_scriptOnEnemySighted, this)
          } else {
            // fire on all clear.
            G.TheScriptEngine!.runScript(pInfo.m_scriptOnAllClear, this)
          }
        }
      }
    }

    // Do onDestroyed checks.
    if (pInfo.m_scriptOnDestroyed !== '') {
      const prevUnits = this.m_curUnits
      this.m_curUnits = 0
      for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
        if (obj.isEffectivelyDead()) continue

        this.m_curUnits++
      }
      if (this.m_curUnits !== prevUnits && this.m_curUnits <= this.m_destroyThreshold) {
        G.TheScriptEngine!.runScript(pInfo.m_scriptOnDestroyed, this)
        this.m_destroyThreshold = -1 // don't trigger again.
      }
    }

    // Do onIdle checks.
    if (pInfo.m_scriptOnIdle !== '') {
      let isIdle = true
      let anyAliveInTeam = false // If we're all dead, don't do all clear.
      for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
        if (obj.isEffectivelyDead()) {
          continue
        }
        const ai = obj.getAIUpdateInterface()
        if (!ai) continue
        anyAliveInTeam = true
        if (!ai.isIdle()) {
          isIdle = false
        }
      }
      if (anyAliveInTeam && isIdle && this.m_wasIdle) {
        G.TheScriptEngine!.runScript(pInfo.m_scriptOnIdle, this)
      }
      this.m_wasIdle = isIdle
    }
  }

  notifyTeamOfObjectDeath(): void {
    const pInfo = this.m_proto!.getTemplateInfo()

    if (pInfo.m_scriptOnUnitDestroyed === '') {
      return
    }

    G.TheScriptEngine!.runScript(pInfo.m_scriptOnUnitDestroyed, this)
  }

  /** All members entered the area */
  didAllEnter(pTrigger: PolygonTrigger | null, whichToConsider: number): boolean {
    // If any units entered or exited, they set this flag.
    if (!this.m_enteredOrExited) return false

    let entered = false
    let outside = false
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      if (!isConsidered(obj, whichToConsider)) continue

      if (obj.didEnter(pTrigger)) {
        entered = true
      } else {
        if (!obj.isInside(pTrigger)) {
          outside = true
        }
      }
    }
    return entered && !outside
  }

  /** One member entered the area */
  didPartialEnter(pTrigger: PolygonTrigger | null, whichToConsider: number): boolean {
    // If any units entered or exited, they set this flag.
    if (!this.m_enteredOrExited) return false

    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      if (!isConsidered(obj, whichToConsider)) continue

      if (obj.didEnter(pTrigger)) {
        return true
      }
    }
    return false
  }

  /** One member exited the area */
  didPartialExit(pTrigger: PolygonTrigger | null, whichToConsider: number): boolean {
    // If any units entered or exited, they set this flag.
    if (!this.m_enteredOrExited) return false

    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      if (!isConsidered(obj, whichToConsider)) continue

      if (obj.didExit(pTrigger)) {
        return true
      }
    }
    return false
  }

  /** All members exited the area */
  didAllExit(pTrigger: PolygonTrigger | null, whichToConsider: number): boolean {
    // If any units entered or exited, they set this flag.
    if (!this.m_enteredOrExited) return false

    let anyConsidered = false
    let exited = false
    let inside = false
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      if (!isConsidered(obj, whichToConsider)) continue

      if (obj.didExit(pTrigger)) {
        exited = true
      } else {
        if (obj.isInside(pTrigger)) {
          inside = true
        }
      }

      // We need this in order to prevent this from returning a false positive
      anyConsidered = true
    }
    return anyConsidered && exited && !inside
  }

  /** All members are inside the area */
  allInside(pTrigger: PolygonTrigger | null, whichToConsider: number): boolean {
    // empty teams are not inside.
    if (!this.hasAnyObjects()) {
      return false
    }

    let anyConsidered = false
    let anyOutside = false
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      if (!isConsidered(obj, whichToConsider)) continue

      if (!obj.isInside(pTrigger)) {
        anyOutside = true
      }

      // We need this in order to prevent this from returning a false positive
      anyConsidered = true
    }
    return anyConsidered && !anyOutside
  }

  /** No members are in the area. */
  noneInside(pTrigger: PolygonTrigger | null, whichToConsider: number): boolean {
    let anyConsidered = false
    let anyInside = false
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      if (!isConsidered(obj, whichToConsider)) continue

      if (obj.isInside(pTrigger)) {
        anyInside = true
      }

      // We need this in order to prevent this from returning a false positive
      anyConsidered = true
    }
    return anyConsidered && !anyInside
  }

  /** One or more in, one or more out. */
  someInsideSomeOutside(pTrigger: PolygonTrigger | null, whichToConsider: number): boolean {
    let anyConsidered = false
    let anyInside = false
    let anyOutside = false
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      if (!isConsidered(obj, whichToConsider)) continue

      if (obj.isInside(pTrigger)) {
        anyInside = true
      } else {
        anyOutside = true
      }

      anyConsidered = true
    }
    return anyConsidered && anyInside && anyOutside
  }

  getEstimateTeamPosition(): Coord3D | null {
    // this doesn't actually calculate the team position, but rather estimates it by
    // returning the position of the first member of the team
    const obj = this.getFirstItemIn_TeamMemberList()
    if (!obj) return null

    return obj.getPosition()
  }

  deleteTeam(ignoreDead = false): void {
    // First off, if this Team is the Player's default team, we need to Evacuate everyone or else
    // Garrisoned buildings will fall victim to this deletion as well, since they were added to the
    // Default when captured.  Design intends with this script to kill the people out from inside.
    // If the thing is a transport, everything will still work, as the issue at hand is the container's
    // wanting to change sides when emptied.  The bug is that the people in the Garrisoned building
    // are deleted, and that changes the Team of the building, and then the DLink walks down the new team
    // and deletes the wrong stuff.  Like every tree and civialian building on the map.
    // Of course, to prevent the exact same DLINK jumping bug, I must first record what guys I am going to
    // Evacuate, or else after the first occupied building is emptied, he will move his Next into the
    // same damn wrong team.
    if (this === this.getControllingPlayer()!.getDefaultTeam()) {
      const guysToMakeEvacuate: Object[] = []
      for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
        if (obj.getContain() && obj.getContain()!.getContainCount() > 0) {
          guysToMakeEvacuate.push(obj)
        }
      }

      for (const obj of guysToMakeEvacuate) {
        if (obj.getContain()) {
          obj.getContain()!.removeAllContained()
        }
      }
    }

    // this doesn't actually delete the team, it deletes the members of the team.
    // the team itself will be deleted in updateState.
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      if (ignoreDead && obj.isEffectivelyDead()) continue

      G.TheGameLogic!.destroyObject(obj)
    }
  }

  /** Transfer our units to new team. */
  transferUnitsTo(newTeam: Team | null): void {
    if (this === newTeam) return
    if (newTeam === null) return
    let obj: Object | null
    while ((obj = this.getFirstItemIn_TeamMemberList()) !== null) {
      obj.setTeam(newTeam)
    }
  }

  /** Try to recruit a unit from other teams of this player. */
  tryToRecruit(tTemplate: ThingTemplate | null, teamHome: Coord3D, maxDist: number): Object | null {
    const myPlayer = this.getControllingPlayer()!
    let distSqr = fround(maxDist * maxDist)
    let recruit: Object | null = null
    for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
      if (!obj.getTemplate()!.isEquivalentTo(tTemplate)) {
        // it might be ok, if tTemplate is really just a "build-variations" template...
        if (!isInBuildVariations(tTemplate!, obj.getTemplate()!)) continue
      }
      if (obj.getControllingPlayer() !== myPlayer) continue
      const team = obj.getTeam()!
      let isDefaultTeam = false
      if (team === myPlayer.getDefaultTeam()) {
        isDefaultTeam = true
      }
      if (!team.isActive()) {
        continue // Team is building, so don't steal it's members yet.
      }
      if (team.getPrototype()!.getTemplateInfo().m_productionPriority >= this.getPrototype()!.getTemplateInfo().m_productionPriority) {
        continue
      }
      let teamIsRecruitable = isDefaultTeam // Default team always recruitable.
      if (team.getPrototype()!.getTemplateInfo().m_isAIRecruitable) {
        teamIsRecruitable = true
      }
      // Check & see if individual team has been marked for recruitability.
      if (team.m_isRecruitablitySet) {
        teamIsRecruitable = team.m_isRecruitable
      }
      if (!teamIsRecruitable) {
        continue
      }
      if (obj.getAIUpdateInterface() && !obj.getAIUpdateInterface()!.isRecruitable()) {
        continue // can't recruit this unit.
      }
      if (obj.isDisabledByType(DisabledType.DISABLED_HELD)) {
        continue // Don't recruit held units.
      }
      const dx = fround(teamHome.x - obj.getPosition()!.x)
      const dy = fround(teamHome.y - obj.getPosition()!.y)

      if (isDefaultTeam && recruit === null) {
        recruit = obj
        distSqr = sum2(dx, dx, dy, dy)
      }

      if (sum2(dx, dx, dy, dy) > distSqr) {
        continue
      }
      distSqr = sum2(dx, dx, dy, dy)
      recruit = obj
    }
    return recruit
  }

  evacuateTeam(): void {
    const objectsToProcess: Object[] = []

    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      if (obj.isDestroyed() || obj.isEffectivelyDead()) {
        continue
      }

      const cmi = obj.getContain()
      let numContained = 0
      if (cmi !== null) {
        numContained = cmi.getContainCount()
      }
      if (numContained > 0) {
        objectsToProcess.push(obj)
      }
    }

    // evacuate any containers
    for (const obj of objectsToProcess) {
      const cmi = obj.getContain()
      if (cmi) {
        cmi.removeAllContained()
      }
    }
  }

  killTeam(): void {
    const objectsToProcess: Object[] = []

    this.evacuateTeam()

    // beacons are effectively dead, so we need to destroy via a non-kill() method
    // The neutral player has no template: Electronic Arts' code crashes there.
    const playerTemplate = this.getControllingPlayer()!.getPlayerTemplate()
    const beaconTemplate = playerTemplate ? G.TheThingFactory!.findTemplate(playerTemplate.getBeaconTemplate()) : null

    // now find objects to kill
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      if (obj.isDestroyed() || (obj.isEffectivelyDead() && !obj.getTemplate()!.isEquivalentTo(beaconTemplate))) {
        continue
      }
      const objTeam = obj.getTeam()
      // the object's team could change after having all the passengers get out.
      if (objTeam === this) {
        objectsToProcess.push(obj)
      }
    }

    // and finally, kill things
    for (const obj of objectsToProcess) {
      if (obj.isKindOf(KindOfType.KINDOF_TECH_BUILDING)) obj.setTeam(G.ThePlayerList!.getNeutralPlayer()!.getDefaultTeam())
      else obj.kill()
    }
  }

  damageTeamMembers(amount: number): boolean {
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      if (obj.isEffectivelyDead()) continue

      if (obj.isDestroyed()) continue

      // do max amount of damage to object
      if (amount < 0.0) {
        obj.kill()
      } else {
        const damageInfo = new DamageInfo()

        damageInfo.in.m_damageType = DamageType.DAMAGE_UNRESISTABLE
        damageInfo.in.m_deathType = DeathType.DEATH_NORMAL
        damageInfo.in.m_sourceID = ObjectID.INVALID_ID
        damageInfo.in.m_amount = amount
        obj.attemptDamage(damageInfo)
      }
    }
    return false
  }

  /** Does nothing: in the C++ too, the loop over the members ends before it gives an order. */
  moveTeamTo(_destination: Coord3D): void {}

  hasAnyBuildFacility(): boolean {
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      const objtmpl = obj.getTemplate()!
      if (objtmpl.isBuildFacility()) return true
    }
    return false
  }

  updateGenericScripts(): void {
    for (let i = 0; i < MAX_GENERIC_SCRIPTS; ++i) {
      if (this.m_shouldAttemptGenericScript[i]) {
        // Does the condition succeed? If so, run it. If it is a run once script, also mark that we
        // shouldn't run it again.
        const script = this.m_proto!.getGenericScript(i)
        if (script) {
          if (G.TheScriptEngine!.evaluateConditions(script, this)) {
            // It was successful.
            if (script.isOneShot()) {
              this.m_shouldAttemptGenericScript[i] = false
            }
            G.TheScriptEngine!.friend_executeAction(script.getAction(), this)
            G.TheScriptEngine!.AppendDebugMessage(`Generic script '${script.getName()}' run on team ${this.getName()}`, false)
          }
        } else {
          this.m_shouldAttemptGenericScript[i] = false
        }
      }
    }
  }

  override crc(_xfer: Xfer): void {}

  /** Version 1: Initial version */
  override xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // xfer id, this is a sanity check as team id m_id should always be valid at this point
    const teamID = ref(this.m_id)
    xfer.xferUser_Ref(teamID, XferType.UnsignedInt)
    if (teamID.value !== this.m_id) throw new Error('SC_INVALID_DATA')

    // member list count and data
    const memberID = ref<ObjectID>(0)
    const memberCount = ref(0)
    for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) memberCount.value = (memberCount.value + 1) & 0xffff
    xfer.xferUnsignedShort(memberCount)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      // save all member info
      for (let obj = this.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
        memberID.value = obj.getID()
        xfer.xferObjectID(memberID)
      }
    } else {
      // load all members
      for (let i = 0; i < memberCount.value; ++i) {
        xfer.xferObjectID(memberID)

        // put on pending list for later processing
        this.m_xferMemberIDList.push(memberID.value)
      }
    }

    xfer.xferAsciiString(refTo(this, 'm_state'))
    xfer.xferBool(refTo(this, 'm_enteredOrExited'))
    xfer.xferBool(refTo(this, 'm_active'))
    xfer.xferBool(refTo(this, 'm_created'))
    xfer.xferBool(refTo(this, 'm_checkEnemySighted'))
    xfer.xferBool(refTo(this, 'm_seeEnemy'))
    xfer.xferBool(refTo(this, 'm_prevSeeEnemy'))
    xfer.xferBool(refTo(this, 'm_wasIdle'))
    xfer.xferInt(refTo(this, 'm_destroyThreshold'))
    xfer.xferInt(refTo(this, 'm_curUnits'))

    // waypoint
    const currentWaypointID = ref<number>(this.m_currentWaypoint ? this.m_currentWaypoint.getID() : 0)
    xfer.xferUnsignedInt(currentWaypointID)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) this.m_currentWaypoint = G.TheTerrainLogic!.getWaypointByID(currentWaypointID.value)

    const shouldAttemptGenericScriptCount = ref<number>(MAX_GENERIC_SCRIPTS)
    xfer.xferUnsignedShort(shouldAttemptGenericScriptCount)
    if (shouldAttemptGenericScriptCount.value !== MAX_GENERIC_SCRIPTS) throw new Error('SC_INVALID_DATA')

    for (let i = 0; i < shouldAttemptGenericScriptCount.value; ++i) xfer.xferBool(refTo(this.m_shouldAttemptGenericScript, i))

    xfer.xferBool(refTo(this, 'm_isRecruitablitySet'))
    xfer.xferBool(refTo(this, 'm_isRecruitable'))
    xfer.xferObjectID(refTo(this, 'm_commonAttackTarget'))
    xfer.xferSnapshot(this.m_teamRelations)
    xfer.xferSnapshot(this.m_playerRelations)
  }

  override loadPostProcess(): void {
    for (const it of this.m_xferMemberIDList) {
      const obj = G.TheGameLogic!.findObjectByID(it)
      if (obj === null) throw new Error('SC_INVALID_DATA')

      // The objects set their team during their own xfer function, which puts them on the team.
      // Here we only check that all the objects that should be on the team are in fact on the team.
      if (this.isInList_TeamMemberList(obj) === false) throw new Error('SC_INVALID_DATA')
    }

    // we're done with the xfer list now
    this.m_xferMemberIDList.length = 0
  }
}

function isInBuildVariations(ttWithVariations: ThingTemplate, b: ThingTemplate): boolean {
  for (const it of ttWithVariations.getBuildVariations()) {
    if (b.getName() === it) return true
  }
  return false
}

export class Team_DLINKHEAD_TeamMemberList {
  m_head: Object | null = null
  /** `Object **pListHead` is a Ref: the head itself. */
  get value(): Object | null {
    return this.m_head
  }
  set value(o: Object | null) {
    this.m_head = o
  }
}

export class Team_DLINK_TeamInstanceList {
  m_prev: Team | null = null
  m_next: Team | null = null
}

function deleteTeamCallback(o: Team | null): void {
  if (o) {
    G.TheTeamFactory!.teamAboutToBeDeleted(o)
    o.destroy()
  }
}

/** What is the same in all instances of a given Team (e.g., alliance info). */
export class TeamPrototype extends Snapshot {
  m_factory: TeamFactory | null
  m_owningPlayer: Player | null
  m_id: number
  m_name: string
  m_flags: number
  m_productionConditionAlwaysFalse = false
  m_productionConditionScript: Script | null = null
  m_retrievedGenericScripts = false
  m_genericScriptsToRun: (Script | null)[] = Array.from({ length: MAX_GENERIC_SCRIPTS }, () => null)
  m_teamTemplate: TeamTemplateInfo
  m_attackPriorityName = ''
  m_dlinkhead_TeamInstanceList = new TeamPrototype_DLINKHEAD_TeamInstanceList()

  constructor(tf: TeamFactory | null, name: string, ownerPlayer: Player | null, isSingleton: boolean, d: Dict, id: number) {
    super()
    this.m_factory = tf
    this.m_owningPlayer = ownerPlayer
    this.m_id = id
    this.m_name = name
    this.m_flags = isSingleton ? TeamPrototype_TeamPrototypeFlags.TEAM_SINGLETON : 0
    this.m_teamTemplate = new TeamTemplateInfo(d)

    if (this.m_factory) this.m_factory.addTeamPrototypeToList(this)

    if (this.m_owningPlayer) this.m_owningPlayer.addTeamToList(this)
  }

  override destroy(): void {
    this.removeAll_TeamInstanceList(deleteTeamCallback)

    if (this.m_owningPlayer) this.m_owningPlayer.removeTeamFromList(this)

    if (this.m_factory) this.m_factory.removeTeamPrototypeFromList(this)

    if (this.m_productionConditionScript) this.m_productionConditionScript.destroy()
    this.m_productionConditionScript = null

    for (let i = 0; i < MAX_GENERIC_SCRIPTS; ++i) {
      const script = this.m_genericScriptsToRun[i]
      if (script) {
        script.destroy()
        this.m_genericScriptsToRun[i] = null
      }
    }

    this.m_teamTemplate.destroy()
    super.destroy()
  }

  getID(): number {
    return this.m_id
  }
  getName(): string {
    return this.m_name
  }
  getIsSingleton(): boolean {
    return (this.m_flags & TeamPrototype_TeamPrototypeFlags.TEAM_SINGLETON) !== 0
  }
  getTemplateInfo(): TeamTemplateInfo {
    return this.m_teamTemplate
  }
  /** this is intended for use ONLY by class Player. */
  friend_setOwningPlayer(p: Player | null): void {
    this.m_owningPlayer = p
  }
  setAttackPriorityName(name: string): void {
    this.m_attackPriorityName = name
  }
  getAttackPriorityName(): string {
    return this.m_attackPriorityName
  }

  // MAKE_DLINK_HEAD(Team, TeamInstanceList)
  iterate_TeamInstanceList(): DLINK_ITERATOR<Team> {
    return new DLINK_ITERATOR<Team>(this.m_dlinkhead_TeamInstanceList.m_head, Team.prototype.dlink_next_TeamInstanceList)
  }
  getFirstItemIn_TeamInstanceList(): Team | null {
    return this.m_dlinkhead_TeamInstanceList.m_head
  }
  isInList_TeamInstanceList(o: Team): boolean {
    return o.dlink_isInList_TeamInstanceList(this.m_dlinkhead_TeamInstanceList)
  }
  prependTo_TeamInstanceList(o: Team): void {
    if (!this.isInList_TeamInstanceList(o)) o.dlink_prependTo_TeamInstanceList(this.m_dlinkhead_TeamInstanceList)
  }
  removeFrom_TeamInstanceList(o: Team): void {
    if (this.isInList_TeamInstanceList(o)) o.dlink_removeFrom_TeamInstanceList(this.m_dlinkhead_TeamInstanceList)
  }
  removeAll_TeamInstanceList(p: ((o: Team) => void) | null = null): void {
    while (this.m_dlinkhead_TeamInstanceList.m_head) {
      const tmp = this.m_dlinkhead_TeamInstanceList.m_head
      this.removeFrom_TeamInstanceList(tmp)
      if (p) p(tmp)
    }
  }
  reverse_TeamInstanceList(): void {
    let cur = this.m_dlinkhead_TeamInstanceList.m_head
    let prev: Team | null = null
    while (cur) {
      const originalNext: Team | null = cur.dlink_next_TeamInstanceList()
      cur.dlink_swapLinks_TeamInstanceList()
      prev = cur
      cur = originalNext
    }
    this.m_dlinkhead_TeamInstanceList.m_head = prev
  }

  getControllingPlayer(): Player | null {
    return this.m_owningPlayer
  }

  findTeamByID(teamID: number): Team | null {
    for (let team = this.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
      if (team.getID() === teamID) return team
    }
    return null
  }

  setControllingPlayer(newController: Player | null): void {
    if (!newController) {
      return
    }

    if (this.m_owningPlayer) this.m_owningPlayer.removeTeamFromList(this)

    this.m_owningPlayer = newController

    // impossible to get here with a null pointer.
    this.m_owningPlayer.addTeamToList(this)
  }

  countObjectsByThingTemplate(numTmplates: number, things: readonly (ThingTemplate | null)[], ignoreDead: boolean, counts: number[], ignoreUnderConstruction = true): void {
    for (let team = this.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
      team.countObjectsByThingTemplate(numTmplates, things, ignoreDead, counts, ignoreUnderConstruction)
    }
  }

  teamAboutToBeDeleted(team: Team | null): void {
    for (let cur = this.getFirstItemIn_TeamInstanceList(); cur; cur = cur.dlink_next_TeamInstanceList()) {
      cur.removeOverrideTeamRelationship(team ? team.getID() : TEAM_ID_INVALID)
    }
  }

  getGenericScript(scriptToRetrieve: number): Script | null {
    if (!this.m_retrievedGenericScripts) {
      this.m_retrievedGenericScripts = true // set this to true so we won't do the lookup again.
      // Go get them from the script engine, and duplicate each one.
      for (let i = 0; i < MAX_GENERIC_SCRIPTS; ++i) {
        let scriptToSave: Script | null = null
        if (this.m_teamTemplate.m_teamGenericScripts[i] !== '') {
          const tmpScript = G.TheScriptEngine!.findScriptByName(this.m_teamTemplate.m_teamGenericScripts[i])
          if (tmpScript) {
            scriptToSave = tmpScript.duplicate()
          }
        }

        // I now own this one. I'm responsible for cleaning it up on destruction.
        this.m_genericScriptsToRun[i] = scriptToSave
      }
    }

    return this.m_genericScriptsToRun[scriptToRetrieve]
  }

  /** Make a team more likely to be selected by the ai for building due to success. */
  increaseAIPriorityForSuccess(): void {
    this.m_teamTemplate.m_productionPriority = (this.m_teamTemplate.m_productionPriority + this.m_teamTemplate.m_productionPrioritySuccessIncrease) | 0
  }

  /** Make a team less likely to be selected by the ai for building due to failure. */
  decreaseAIPriorityForFailure(): void {
    this.m_teamTemplate.m_productionPriority = (this.m_teamTemplate.m_productionPriority - this.m_teamTemplate.m_productionPriorityFailureDecrease) | 0
  }

  countBuildings(): number {
    let retVal = 0
    for (let team = this.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
      retVal += team.countBuildings()
    }
    return retVal
  }

  countObjects(setMask: KindOfMaskType, clearMask: KindOfMaskType): number {
    let retVal = 0
    for (let team = this.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
      retVal += team.countObjects(setMask, clearMask)
    }
    return retVal
  }

  healAllObjects(): void {
    for (let team = this.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
      team.healAllObjects()
    }
  }

  iterateObjects(func: ObjectIterateFunc, userData: any): void {
    for (let team = this.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
      team.iterateObjects(func, userData)
    }
  }

  /** Count the number of teams that have been instanced by this prototype */
  countTeamInstances(): number {
    let count = 0
    for (let team = this.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) count++

    return count
  }

  hasAnyBuildings(): boolean {
    for (let team = this.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
      if (team.hasAnyBuildings()) return true
    }
    return false
  }

  hasAnyBuildings_KindOfMaskType(kindOf: KindOfMaskType): boolean {
    for (let team = this.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
      if (team.hasAnyBuildings_KindOfMaskType(kindOf)) return true
    }
    return false
  }

  hasAnyUnits(): boolean {
    for (let team = this.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
      if (team.hasAnyUnits()) return true
    }
    return false
  }

  hasAnyObjects(): boolean {
    for (let team = this.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
      if (team.hasAnyObjects()) return true
    }
    return false
  }

  updateState(): void {
    for (let team = this.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
      team.updateState()
    }
    /* remove empty teams. */
    let done = false
    while (!done) {
      done = true
      for (let team = this.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        if (team.getFirstItemIn_TeamMemberList() === null) {
          // Team has no members.
          if (this.getIsSingleton()) {
            continue // Don't delete singleton teams, even if they are empty.
          }

          if (team.getControllingPlayer() && team.getControllingPlayer()!.getDefaultTeam() === team) {
            // This is the player's default team, so don't remove it.
            continue
          }

          // don't delete inactive teams - they are under construction
          if (team.isActive() === false) {
            continue
          }

          // So remove it
          G.TheTeamFactory!.teamAboutToBeDeleted(team)
          team.destroy()

          done = false
          break // Not sure what state the iterator is in after deleting a member of the list. jba
        }
      }
    }
  }

  hasAnyBuildFacility(): boolean {
    for (let team = this.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
      if (team.hasAnyBuildFacility()) return true
    }
    return false
  }

  damageTeamMembers(amount: number): void {
    for (let team = this.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
      team.damageTeamMembers(amount)
    }
  }

  moveTeamTo(destination: Coord3D): void {
    for (let team = this.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
      team.moveTeamTo(destination)
    }
  }

  evaluateProductionCondition(): boolean {
    if (this.m_productionConditionAlwaysFalse) {
      // Set if we don't have a script.
      return false
    }
    if (this.m_productionConditionScript) {
      // If we are doing periodic evaluation, check the frame.
      if (G.TheGameLogic!.getFrame() < this.m_productionConditionScript.getFrameToEvaluate()) {
        return false
      }
      const delaySeconds = this.m_productionConditionScript.getDelayEvalSeconds()

      if (delaySeconds > 0) {
        this.m_productionConditionScript.setFrameToEvaluate((G.TheGameLogic!.getFrame() + Math.imul(delaySeconds, LOGICFRAMES_PER_SECOND)) >>> 0)
      }
      return G.TheScriptEngine!.evaluateConditions(this.m_productionConditionScript, null, this.getControllingPlayer())
    }
    // We don't have a script yet, so check for one.
    if (this.m_teamTemplate.m_productionCondition === '') {
      // No script defined.
      this.m_productionConditionAlwaysFalse = true
      return false
    }
    const pScript = G.TheScriptEngine!.findScriptByName(this.m_teamTemplate.m_productionCondition)
    if (pScript) {
      // Check difficulty.
      switch (this.getControllingPlayer()!.getPlayerDifficulty()) {
        case GameDifficulty.DIFFICULTY_EASY:
          if (!pScript.isEasy()) {
            this.m_productionConditionAlwaysFalse = true
            return false
          }
          break
        case GameDifficulty.DIFFICULTY_NORMAL:
          if (!pScript.isNormal()) {
            this.m_productionConditionAlwaysFalse = true
            return false
          }
          break
        case GameDifficulty.DIFFICULTY_HARD:
          if (!pScript.isHard()) {
            this.m_productionConditionAlwaysFalse = true
            return false
          }
          break
      }

      // Make a copy of the script locally, just for paranoia's sake.  We can't be sure
      // exactly what order the teams & scripts will get reset, so be safe.
      this.m_productionConditionScript = pScript.duplicate()
      return G.TheScriptEngine!.evaluateConditions(this.m_productionConditionScript, null, this.getControllingPlayer())
    }
    // Couldn't find a script.
    this.m_productionConditionAlwaysFalse = true
    return false
  }

  override crc(_xfer: Xfer): void {}

  /** Version 1: Initial version */
  override xfer(xfer: Xfer): void {
    const currentVersion = 2
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // owning player index
    const owningPlayerIndex = ref(0)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) owningPlayerIndex.value = this.m_owningPlayer!.getPlayerIndex()
    xfer.xferInt(owningPlayerIndex)
    this.m_owningPlayer = G.ThePlayerList!.getNthPlayer(owningPlayerIndex.value)

    if (version.value >= 2) {
      xfer.xferAsciiString(refTo(this, 'm_attackPriorityName'))
    }

    // production condition
    xfer.xferBool(refTo(this, 'm_productionConditionAlwaysFalse'))

    // team template information
    xfer.xferSnapshot(this.m_teamTemplate)

    // xfer team instance count
    const teamInstanceCount = ref(this.countTeamInstances() & 0xffff)
    xfer.xferUnsignedShort(teamInstanceCount)

    // xfer team instances
    const teamID = ref(0)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      for (let teamInstance = this.getFirstItemIn_TeamInstanceList(); teamInstance; teamInstance = teamInstance.dlink_next_TeamInstanceList()) {
        // write team id
        teamID.value = teamInstance.getID()
        xfer.xferUser_Ref(teamID, XferType.UnsignedInt)

        // write team data
        xfer.xferSnapshot(teamInstance)
      }
    } else {
      for (let i = 0; i < teamInstanceCount.value; ++i) {
        // read team id
        xfer.xferUser_Ref(teamID, XferType.UnsignedInt)

        //
        // find this team, if it's not there create it ... note that there will in fact
        // be some teams in the instance when were are loading as they are creating during
        // the map load.  But since the team ids are reset on the map load, they are
        // created with exactly the same team IDs they had before
        //
        let teamInstance = G.TheTeamFactory!.findTeamByID(teamID.value)
        if (teamInstance === null) {
          // create team
          teamInstance = G.TheTeamFactory!.createTeamOnPrototype(this)

          // restore original ID we read from the file
          teamInstance.setID(teamID.value)
        }

        // xfer team data
        xfer.xferSnapshot(teamInstance)
      }
    }
  }

  override loadPostProcess(): void {}
}

export class TeamPrototype_DLINKHEAD_TeamInstanceList {
  m_head: Team | null = null
  /** `Team **pListHead` is a Ref: the head itself. */
  get value(): Team | null {
    return this.m_head
  }
  set value(o: Team | null) {
    this.m_head = o
  }
}

export class TeamFactory extends SubsystemInterface implements Snapshot {
  /** Always in the order of its keys: that is how the C++ walks its std::map. */
  m_prototypes: Map<NameKeyType, TeamPrototype> = new Map()
  m_uniqueTeamPrototypeID = TEAM_PROTOTYPE_ID_INVALID
  m_uniqueTeamID = TEAM_ID_INVALID

  override destroy(): void {
    this.clear()
    super.destroy()
  }

  override init(): void {
    this.clear()
  }

  override reset(): void {
    this.m_uniqueTeamPrototypeID = TEAM_PROTOTYPE_ID_INVALID
    this.m_uniqueTeamID = TEAM_ID_INVALID
    this.clear()
  }

  override update(): void {}

  clear(): void {
    // must remove it from the map before deleting the TeamProto, since
    // the TeamProto will try to remove itself from the list when it goes away
    const tmp = [...this.m_prototypes.values()]
    this.m_prototypes.clear()
    for (const it of tmp) {
      it.destroy()
    }
  }

  initFromSides(sides: SidesList): void {
    this.clear()

    // create the teams we need.
    for (let i = 0; i < sides.getNumTeams(); i++) {
      const d = sides.getTeamInfo(i)!.getDict()!

      const tname = d.getAsciiString(TheKey_teamName.key())
      const oname = d.getAsciiString(TheKey_teamOwner.key())
      const singleton = d.getBool(TheKey_teamIsSingleton.key())
      this.initTeam(tname, oname, singleton, d)
    }
  }

  /** create a new TeamPrototype and if singleton, a team. */
  initTeam(name: string, owner: string, isSingleton: boolean, d: Dict): void {
    // GeneralsX then looks for a player whose name is `owner`, though his key is another. Electronic Arts' code does not.
    let pOwner = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(owner))
    if (!pOwner) pOwner = G.ThePlayerList!.getNeutralPlayer()
    this.m_uniqueTeamPrototypeID = (this.m_uniqueTeamPrototypeID + 1) >>> 0
    new TeamPrototype(this, name, pOwner, isSingleton, d, this.m_uniqueTeamPrototypeID)
    if (isSingleton) {
      // Create the singleton team.
      this.createInactiveTeam(name)
    }
  }

  addTeamPrototypeToList(team: TeamPrototype): void {
    const nk = NAMEKEY(team.getName())
    if (this.m_prototypes.has(nk)) {
      return // already present
    }

    const larger = [...this.m_prototypes].filter(([key]) => key > nk)
    for (const [key] of larger) this.m_prototypes.delete(key)
    this.m_prototypes.set(nk, team)
    for (const [key, prototype] of larger) this.m_prototypes.set(key, prototype)
  }

  removeTeamPrototypeFromList(team: TeamPrototype): void {
    const nk = NAMEKEY(team.getName())
    this.m_prototypes.delete(nk)
  }

  findTeamPrototype(name: string): TeamPrototype | null {
    const nk = NAMEKEY(name)
    return this.m_prototypes.get(nk) ?? null
  }

  findTeamPrototypeByID(id: number): TeamPrototype | null {
    for (const prototype of this.m_prototypes.values()) {
      if (prototype.getID() === id) return prototype
    }

    // not found
    return null
  }

  findTeamByID(teamID: number): Team | null {
    // simple case
    if (teamID === TEAM_ID_INVALID) return null

    // search all prototypes for the matching team ID
    for (const tp of this.m_prototypes.values()) {
      const team = tp.findTeamByID(teamID)
      if (team) return team
    }

    return null
  }

  /**
   * Creates an inactive team, suitable for adding members to as they are built.
   * Call team->setActive() when all members are added.
   * Null when there is no prototype of that name: Electronic Arts' code throws ERROR_BAD_ARG, which ends the game.
   */
  createInactiveTeam(name: string): Team | null {
    const tp = this.findTeamPrototype(name)
    if (!tp) return null

    let t: Team | null = null
    if (tp.getIsSingleton()) {
      t = tp.getFirstItemIn_TeamInstanceList()
      if (t) {
        if (tp.getTemplateInfo().m_executeActions) {
          const script = G.TheScriptEngine!.findScriptByName(tp.getTemplateInfo().m_productionCondition)
          if (script) {
            G.TheScriptEngine!.friend_executeAction(script.getAction())
          }
        }
        return t
      }
    }

    this.m_uniqueTeamID = (this.m_uniqueTeamID + 1) >>> 0
    t = new Team(tp, this.m_uniqueTeamID)
    if (tp.getTemplateInfo().m_executeActions) {
      const script = G.TheScriptEngine!.findScriptByName(tp.getTemplateInfo().m_productionCondition)
      if (script) {
        G.TheScriptEngine!.friend_executeAction(script.getAction())
      }
    }

    return t
  }

  createTeam(name: string): Team | null {
    const t = this.createInactiveTeam(name)
    if (t) t.setActive()
    return t
  }

  /** create a team given an explicit team prototype rather than a prototype name */
  createTeamOnPrototype(prototype: TeamPrototype | null): Team {
    if (prototype === null) throw new Error('ERROR_BAD_ARG')

    let t: Team | null = null
    if (prototype.getIsSingleton()) {
      t = prototype.getFirstItemIn_TeamInstanceList()
      if (t) return t
    }
    this.m_uniqueTeamID = (this.m_uniqueTeamID + 1) >>> 0
    t = new Team(prototype, this.m_uniqueTeamID)
    t.setActive()
    return t
  }

  /** return the team with the given name, or null if none exists. if multiple instances exist, return one arbitrarily. */
  findTeam(name: string): Team | null {
    const tp = this.findTeamPrototype(name)
    if (tp) {
      let t = tp.getFirstItemIn_TeamInstanceList()
      if (t === null && !tp.getIsSingleton()) {
        t = this.createInactiveTeam(name)
      }
      return t
    }
    return null
  }

  teamAboutToBeDeleted(team: Team | null): void {
    for (const it of this.m_prototypes.values()) {
      it.teamAboutToBeDeleted(team)
    }
    if (G.ThePlayerList) G.ThePlayerList.teamAboutToBeDeleted(team)
  }

  crc(_xfer: Xfer): void {}

  /** Version 1: Initial version */
  xfer(xfer: Xfer): void {
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // unique team ID counter
    xfer.xferUser_Ref(refTo(this, 'm_uniqueTeamID'), XferType.UnsignedInt)

    // how many team prototypes of data do we have to write
    const prototypeCount = ref(this.m_prototypes.size & 0xffff)
    xfer.xferUnsignedShort(prototypeCount)

    //
    // prototypes cannot change in number during run time so the count should be the
    // same as that already loaded into us from a map load
    //
    if (prototypeCount.value !== this.m_prototypes.size) throw new Error('SC_INVALID_DATA')

    // xfer each of the prototype information
    const teamPrototypeID = ref(0)
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      for (const teamPrototype of this.m_prototypes.values()) {
        // xfer prototype id
        teamPrototypeID.value = teamPrototype.getID()
        xfer.xferUser_Ref(teamPrototypeID, XferType.UnsignedInt)

        // xfer prototype data
        xfer.xferSnapshot(teamPrototype)
      }
    } else {
      for (let i = 0; i < prototypeCount.value; ++i) {
        // read prototype ID
        xfer.xferUser_Ref(teamPrototypeID, XferType.UnsignedInt)

        // find the prototype
        const teamPrototype = this.findTeamPrototypeByID(teamPrototypeID.value)
        if (teamPrototype === null) throw new Error('SC_INVALID_DATA')

        // xfer prototype data
        xfer.xferSnapshot(teamPrototype)
      }
    }
  }

  loadPostProcess(): void {
    // set the next unique team and prototype ID to just over the highest one in use
    this.m_uniqueTeamID = 0
    this.m_uniqueTeamPrototypeID = 0
    for (const prototype of this.m_prototypes.values()) {
      // do protype ID check
      if (prototype.getID() >= this.m_uniqueTeamPrototypeID) this.m_uniqueTeamPrototypeID = (prototype.getID() + 1) >>> 0

      // iterate team instances on each prototype and do the team ID check
      for (let team = prototype.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        if (team.getID() >= this.m_uniqueTeamID) this.m_uniqueTeamID = (team.getID() + 1) >>> 0
      }
    }
  }
}
