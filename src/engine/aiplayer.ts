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

// Translated to TypeScript and changed: AIPlayer.h and AIPlayer.cpp.

import { AIPlayer_MAX_STRUCTURES_TO_REPAIR, AllowPlayerRelationship, BodyDamageType, BuildAssistant_LocalLegalToBuildOptions, BuildListInfo, CommandSourceType, Coord2D, Coord3D, Dict, DistanceCalculationType, DLINK_ITERATOR, DozerTask, format, G, GameDifficulty, GameLogicRandomValue, GuardMode, INVALID_SKILLSET_SELECTION, KEYNAME, KINDOFMASK_NONE, KindOfType, LegalBuildCode, LOGICFRAMES_PER_SECOND, MAKE_KINDOF_MASK, MAKE_OBJECT_STATUS_MASK, MAX_COMMANDS_PER_SET, Object, ObjectID, ObjectStatusTypes, PartitionFilterAcceptByKindOf, PartitionFilterAlive, PartitionFilterInsignificantBuildings, PartitionFilterOnMap, PartitionFilterPlayer, PartitionFilterPlayerAffiliation, PartitionFilterRejectByKindOf, PartitionFilterRejectByObjectStatus, PATHFIND_CELL_SIZE_F, Player, REAL_TO_INT, REAL_TO_INT_CEIL, RebuildHoleBehavior, type Ref, ref, refTo, Region2D, Region3D, Relationship, RTS, Snapshot, SpecialPowerTemplate, SpecialPowerType, sqr, StaticNameKey, SupplyWarehouseDockUpdate, Team, TEAM_ID_INVALID, TeamPrototype, TheKey_objectInitialHealth, TheKey_objectName, TheKey_objectScriptAttachment, TheKey_objectUnsellable, ThingTemplate, TSkillSet, UpgradeType, Waypoint, Xfer, XferMode, XferType } from './all.ts'

const fround = Math.fround
const { INVALID_ID } = ObjectID
const { CMD_FROM_PLAYER, CMD_FROM_SCRIPT, CMD_FROM_AI } = CommandSourceType
const { LBC_OK } = LegalBuildCode
const { NO_ENEMY_OBJECT_OVERLAP, CLEAR_PATH, TERRAIN_RESTRICTIONS, NO_OBJECT_OVERLAP } = BuildAssistant_LocalLegalToBuildOptions

const SUPPLY_CENTER_CLOSE_DIST = 20 * PATHFIND_CELL_SIZE_F

const key_centerUpdate = new StaticNameKey('SupplyCenterDockUpdate')
const key_warehouseUpdate = new StaticNameKey('SupplyWarehouseDockUpdate')

/**
 * When a team is selected for training, a list of these
 * "work orders" are created, one for each member of the team.
 * This pairs team members with production buildings to keep
 * track of who is building what, and allows us to track if
 * a building was destroyed while in the process of training a unit.
 */
export class WorkOrder extends Snapshot {
  m_thing: ThingTemplate | null = null
  /** ID of object that is building this, or zero if no-one is */
  m_factoryID: ObjectID = INVALID_ID
  m_next: WorkOrder | null = null
  m_numCompleted: number = 0
  m_numRequired: number = 1
  /** True if part of minimum requirement. */
  m_required: boolean = false
  m_isResourceGatherer: boolean = false

  /** return true if nothing is yet building this unit */
  isWaitingToBuild(): boolean {
    if (this.m_factoryID !== INVALID_ID) return false
    if (this.m_numCompleted >= this.m_numRequired) return false
    return true
  }

  /** Verify factoryID still refers to an active object */
  validateFactory(thisPlayer: Player | null): void {
    if (this.m_factoryID === INVALID_ID) return
    const factory = G.TheGameLogic!.findObjectByID(this.m_factoryID)
    if (factory === null) {
      this.m_factoryID = INVALID_ID
      return
    }
    if (factory.getControllingPlayer() !== thisPlayer) {
      this.m_factoryID = INVALID_ID
    }
  }

  override crc(_xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // thing template
    const thingTemplateName = ref(this.m_thing ? this.m_thing.getName() : '')
    xfer.xferAsciiString(thingTemplateName)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) this.m_thing = G.TheThingFactory!.findTemplate(thingTemplateName.value)

    xfer.xferObjectID(refTo(this, 'm_factoryID'))
    xfer.xferInt(refTo(this, 'm_numCompleted'))
    xfer.xferInt(refTo(this, 'm_numRequired'))
    xfer.xferBool(refTo(this, 'm_required'))
    xfer.xferBool(refTo(this, 'm_isResourceGatherer'))
  }

  override loadPostProcess(): void {}
}

export class TeamInQueue extends Snapshot {
  m_dlink_TeamBuildQueue: TeamInQueue_DLINK_TeamBuildQueue = new TeamInQueue_DLINK_TeamBuildQueue()
  m_dlink_TeamReadyQueue: TeamInQueue_DLINK_TeamReadyQueue = new TeamInQueue_DLINK_TeamReadyQueue()
  /** list of work orders */
  m_workOrders: WorkOrder | null = null
  /** True if the team is specifically requested. */
  m_priorityBuild: boolean = false
  /** the team that units built by the m_workOrders go into */
  m_team: Team | null = null
  m_nextTeamInQueue: TeamInQueue | null = null
  /** Frame we started building. */
  m_frameStarted: number = 0
  /** Has it been sent to it's start location? */
  m_sentToStartLocation: boolean = false
  /** True if we are to quit queueing units (usually because we ran out of build time.) */
  m_stopQueueing: boolean = false
  /** True if it is a unit to reinforce an existing team. */
  m_reinforcement: boolean = false
  m_reinforcementID: ObjectID = INVALID_ID

  override destroy(): void {
    let next: WorkOrder | null
    for (let order = this.m_workOrders; order; order = next) {
      next = order.m_next
      order.destroy()
    }
    // If we have a team, activate it.  If it is empty, Team.cpp will remove empty active teams.
    if (this.m_team) this.m_team.setActive()
    this.m_workOrders = null
    super.destroy()
  }

  dlink_prev_TeamBuildQueue(): TeamInQueue | null { return this.m_dlink_TeamBuildQueue.m_prev }
  dlink_next_TeamBuildQueue(): TeamInQueue | null { return this.m_dlink_TeamBuildQueue.m_next }
  dlink_swapLinks_TeamBuildQueue(): void {
    const originalNext = this.m_dlink_TeamBuildQueue.m_next
    this.m_dlink_TeamBuildQueue.m_next = this.m_dlink_TeamBuildQueue.m_prev
    this.m_dlink_TeamBuildQueue.m_prev = originalNext
  }
  dlink_isInList_TeamBuildQueue(pListHead: Ref<TeamInQueue | null>): boolean {
    return pListHead.value === this || this.m_dlink_TeamBuildQueue.m_prev !== null || this.m_dlink_TeamBuildQueue.m_next !== null
  }
  dlink_prependTo_TeamBuildQueue(pListHead: Ref<TeamInQueue | null>): void {
    this.m_dlink_TeamBuildQueue.m_next = pListHead.value
    if (pListHead.value) pListHead.value.m_dlink_TeamBuildQueue.m_prev = this
    pListHead.value = this
  }
  dlink_removeFrom_TeamBuildQueue(pListHead: Ref<TeamInQueue | null>): void {
    if (this.m_dlink_TeamBuildQueue.m_next) this.m_dlink_TeamBuildQueue.m_next.m_dlink_TeamBuildQueue.m_prev = this.m_dlink_TeamBuildQueue.m_prev
    if (this.m_dlink_TeamBuildQueue.m_prev) this.m_dlink_TeamBuildQueue.m_prev.m_dlink_TeamBuildQueue.m_next = this.m_dlink_TeamBuildQueue.m_next
    else pListHead.value = this.m_dlink_TeamBuildQueue.m_next
    this.m_dlink_TeamBuildQueue.m_prev = null
    this.m_dlink_TeamBuildQueue.m_next = null
  }

  dlink_prev_TeamReadyQueue(): TeamInQueue | null { return this.m_dlink_TeamReadyQueue.m_prev }
  dlink_next_TeamReadyQueue(): TeamInQueue | null { return this.m_dlink_TeamReadyQueue.m_next }
  dlink_swapLinks_TeamReadyQueue(): void {
    const originalNext = this.m_dlink_TeamReadyQueue.m_next
    this.m_dlink_TeamReadyQueue.m_next = this.m_dlink_TeamReadyQueue.m_prev
    this.m_dlink_TeamReadyQueue.m_prev = originalNext
  }
  dlink_isInList_TeamReadyQueue(pListHead: Ref<TeamInQueue | null>): boolean {
    return pListHead.value === this || this.m_dlink_TeamReadyQueue.m_prev !== null || this.m_dlink_TeamReadyQueue.m_next !== null
  }
  dlink_prependTo_TeamReadyQueue(pListHead: Ref<TeamInQueue | null>): void {
    this.m_dlink_TeamReadyQueue.m_next = pListHead.value
    if (pListHead.value) pListHead.value.m_dlink_TeamReadyQueue.m_prev = this
    pListHead.value = this
  }
  dlink_removeFrom_TeamReadyQueue(pListHead: Ref<TeamInQueue | null>): void {
    if (this.m_dlink_TeamReadyQueue.m_next) this.m_dlink_TeamReadyQueue.m_next.m_dlink_TeamReadyQueue.m_prev = this.m_dlink_TeamReadyQueue.m_prev
    if (this.m_dlink_TeamReadyQueue.m_prev) this.m_dlink_TeamReadyQueue.m_prev.m_dlink_TeamReadyQueue.m_next = this.m_dlink_TeamReadyQueue.m_next
    else pListHead.value = this.m_dlink_TeamReadyQueue.m_next
    this.m_dlink_TeamReadyQueue.m_prev = null
    this.m_dlink_TeamReadyQueue.m_next = null
  }

  override crc(_xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // xfer work order count
    const workOrderCount = ref(0)
    for (let workOrder = this.m_workOrders; workOrder; workOrder = workOrder.m_next) workOrderCount.value = (workOrderCount.value + 1) & 0xffff
    xfer.xferUnsignedShort(workOrderCount)

    // xfer work orders
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      for (let workOrder = this.m_workOrders; workOrder; workOrder = workOrder.m_next) xfer.xferSnapshot(workOrder)
    } else {
      // sanity
      if (this.m_workOrders !== null) throw new Error('SC_INVALID_DATA')

      // load all work orders
      for (let i = 0; i < workOrderCount.value; ++i) {
        const workOrder = new WorkOrder()

        // attach to list at the end
        workOrder.m_next = null
        if (this.m_workOrders === null) this.m_workOrders = workOrder
        else {
          let last: WorkOrder = this.m_workOrders
          while (last.m_next !== null) last = last.m_next
          last.m_next = workOrder
        }

        // load work order data
        xfer.xferSnapshot(workOrder)
      }
    }

    // xfer the rest of the team in queue data
    xfer.xferBool(refTo(this, 'm_priorityBuild'))
    const teamID = ref<number>(this.m_team ? this.m_team.getID() : TEAM_ID_INVALID)
    xfer.xferUser_Ref(teamID, XferType.UnsignedInt)
    if (xfer.getXferMode() === XferMode.XFER_LOAD) this.m_team = G.TheTeamFactory!.findTeamByID(teamID.value)
    xfer.xferInt(refTo(this, 'm_frameStarted'))
    xfer.xferBool(refTo(this, 'm_sentToStartLocation'))
    xfer.xferBool(refTo(this, 'm_stopQueueing'))
    xfer.xferBool(refTo(this, 'm_reinforcement'))
    xfer.xferObjectID(refTo(this, 'm_reinforcementID'))
  }

  override loadPostProcess(): void {}

  /** Returns true if the team is finished building. */
  isAllBuilt(): boolean {
    let stillBuilding = false
    for (let order = this.m_workOrders; order; order = order.m_next) {
      if (order.m_numRequired > order.m_numCompleted) {
        stillBuilding = true
      }
    }
    return !stillBuilding
  }

  /** Returns true if the team has run out of build time. */
  isBuildTimeExpired(): boolean {
    const initialIdleFrames = this.m_team!.getPrototype()!.getTemplateInfo()!.m_initialIdleFrames
    if (initialIdleFrames < 1) {
      return false // Unlimited time.
    }
    if (G.TheGameLogic!.getFrame() > (this.m_frameStarted + initialIdleFrames) >>> 0) {
      return true
    }
    return false
  }

  /** Returns true if the team has started building at least the minimum number of units. */
  isMinimumBuilt(): boolean {
    for (let order = this.m_workOrders; order; order = order.m_next) {
      let count = order.m_numCompleted
      if (order.m_factoryID !== INVALID_ID) {
        count++ // we have one building.
      }
      if (order.m_numRequired > count) {
        if (order.m_required) {
          return false // required units not built.
        }
      }
    }
    return true
  }

  /** Returns true if the team includes a dozer unit. */
  includesADozer(): boolean {
    for (let order = this.m_workOrders; order; order = order.m_next) {
      // GLA dozers (workers) are also resource gatherers, so make sure it isn't a gatherer. jba.
      if (order.m_thing!.isKindOf(KindOfType.KINDOF_DOZER) && !order.m_isResourceGatherer) {
        return true
      }
    }
    return false
  }

  /** Returns true if all units in factories have finished building. */
  areBuildsComplete(): boolean {
    for (let order = this.m_workOrders; order; order = order.m_next) {
      if (order.m_factoryID !== INVALID_ID) {
        return false // we have one building.
      }
    }
    return true
  }

  /** Disbands the team (moves units into the default team). */
  disband(): void {
    const newTeam = this.m_team!.getPrototype()!.getControllingPlayer()!.getDefaultTeam()
    G.TheScriptEngine!.AppendDebugMessage(`${this.m_team!.getPrototype()!.getName()} - team disbanded, build time expired.`, false)
    if (this.m_team !== newTeam) {
      this.m_team!.transferUnitsTo(newTeam)
      if (!this.m_team!.getPrototype()!.getIsSingleton()) {
        this.m_team!.destroy()
      }
      this.m_team = null
    }
  }

  /** Stops building new units, just finishes current. */
  stopQueueing(): void { this.m_stopQueueing = true }
}

export class TeamInQueue_DLINK_TeamBuildQueue {
  m_prev: TeamInQueue | null = null
  m_next: TeamInQueue | null = null
}

export class TeamInQueue_DLINK_TeamReadyQueue {
  m_prev: TeamInQueue | null = null
  m_next: TeamInQueue | null = null
}

function deleteQueue(o: TeamInQueue | null): void {
  if (o) {
    o.destroy()
  }
}

/**
 * The computer-controlled opponent.
 */
export class AIPlayer extends Snapshot {
  /** List of teams being build */
  m_dlinkhead_TeamBuildQueue: AIPlayer_DLINKHEAD_TeamBuildQueue = new AIPlayer_DLINKHEAD_TeamBuildQueue()
  /** List of teams built, waiting to reach rally point. */
  m_dlinkhead_TeamReadyQueue: AIPlayer_DLINKHEAD_TeamReadyQueue = new AIPlayer_DLINKHEAD_TeamReadyQueue()
  /** the Player we represent */
  m_player: Player
  /** True if the team select timer has expired. */
  m_readyToBuildTeam: boolean = false
  /** True if the buildDelay timer has expired. */
  m_readyToBuildStructure: boolean = false
  /** Counts out the time between teams, as specified by ini. Important - don't start building teams until frame 1. */
  m_teamTimer: number = 2
  /** Counts out the time between structures, as specified by ini. Important - don't start building structures until frame 1. */
  m_structureTimer: number = 2
  /** How many seconds to delay between teams. */
  m_teamSeconds: number = 10
  /** Delay for building in case we are resource or prereq. limited. */
  m_buildDelay: number = 0
  /** Delay for teams in case we are resource or factory prereq. limited. */
  m_teamDelay: number = 0
  /** When we built the last building. */
  m_frameLastBuildingBuilt: number
  m_difficulty: GameDifficulty
  m_skillsetSelector: number = INVALID_SKILLSET_SELECTION
  /** Center of the initial build list of structures. */
  m_baseCenter: Coord3D = new Coord3D()
  /** True if baseCenter is valid. */
  m_baseCenterSet: boolean = false
  /** Radius of the initial build list of structures. */
  m_baseRadius: number = 0
  m_structuresToRepair: Int32Array = new Int32Array(AIPlayer_MAX_STRUCTURES_TO_REPAIR)
  m_repairDozer: ObjectID = INVALID_ID
  m_repairDozerOrigin: Coord3D = new Coord3D()
  m_structuresInQueue: number = 0
  m_dozerQueuedForRepair: boolean = false
  /** the repair dozer is trying to repair the bridge. */
  m_dozerIsRepairing: boolean = false
  m_bridgeTimer: number = 0
  m_supplySourceAttackCheckFrame: number = 0
  m_attackedSupplyCenter: ObjectID = INVALID_ID
  m_curWarehouseID: ObjectID = INVALID_ID

  constructor(p: Player) {
    super()
    this.m_player = p
    this.m_frameLastBuildingBuilt = G.TheGameLogic!.getFrame()
    p.setCanBuildUnits(false) // turn off ai production by default.

    this.m_structuresToRepair.fill(INVALID_ID)
    this.m_difficulty = G.TheScriptEngine!.getGlobalDifficulty()
    this.m_teamSeconds = REAL_TO_INT(G.TheAI!.getAiData()!.m_teamSeconds)
  }

  override destroy(): void {
    this.clearTeamsInQueue()
    super.destroy()
  }

  /** Invoked when a structure I am building is finished building. */
  onStructureProduced(_factory: Object | null, bldg: Object): void {
    this.m_teamDelay = 0 // Cause the update queues & selection to happen immediately.
    this.m_buildDelay = 0 // Cause
    /* Find the info building this. */
    for (let info = this.m_player.getBuildList(); info; info = info.getNext()) {
      if (info.getObjectID() !== bldg.getID()) continue
      const d = new Dict()
      d.setAsciiString(TheKey_objectName.key(), info.getBuildingName())
      d.setAsciiString(TheKey_objectScriptAttachment.key(), info.getScript())
      d.setInt(TheKey_objectInitialHealth.key(), info.getHealth())
      d.setBool(TheKey_objectUnsellable.key(), info.getUnsellable())

      info.setUnderConstruction(false)
      bldg.updateObjValuesFromMapProperties(d)
      // clear the under construction status
      bldg.clearStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION, ObjectStatusTypes.OBJECT_STATUS_RECONSTRUCTING))

      // UnderConstruction just cleared, so update our upgrades
      if (!RTS.GENERALS) bldg.updateUpgradeModules()

      G.TheScriptEngine!.addObjectToCache(bldg)
      G.TheScriptEngine!.runObjectScript(info.getScript(), bldg)
      if (G.TheWritableGlobalData!.m_debugAI) {
        G.TheScriptEngine!.AppendDebugMessage(`${bldg.getTemplate()!.getName()} - Building completed.`, false)
      }
      this.checkForSupplyCenter(info, bldg)
      return
    }

    // Look in build list & see if this is spawned from a hole.
    for (let info = this.m_player.getBuildList(); info; info = info.getNext()) {
      const bldgPlan = G.TheThingFactory!.findTemplate(info.getTemplateName())
      if (!bldgPlan) {
        continue
      }
      if (!bldgPlan.isEquivalentTo(bldg.getTemplate())) {
        continue // not the same kind of building we're looking for.
      }
      // check for hole.
      if (info.getObjectID() !== INVALID_ID) {
        // used to have a building.
        const obj = G.TheGameLogic!.findObjectByID(info.getObjectID())
        if (obj !== null) {
          if (obj.isKindOf(KindOfType.KINDOF_REBUILD_HOLE)) {
            const rhbi = RebuildHoleBehavior.getRebuildHoleBehaviorInterfaceFromObject(obj)
            if (rhbi) {
              const spawnedID = rhbi.getReconstructedBuildingID()
              if (bldg.getID() === spawnedID) {
                info.setObjectID(bldg.getID())
                return
              }
            }
          }
        }
      }
    }
  }

  /** See if the building is a supply center, and see how many supply trucks we want. */
  checkForSupplyCenter(info: BuildListInfo, bldg: Object): void {
    // if it is a supply center, I must have boxes
    const centerModule = bldg.findUpdateModule(key_centerUpdate.key())
    if (centerModule) {
      info.setSupplyBuilding(true)
      let desiredGatherers = 0
      let resInfo = G.TheAI!.getAiData()!.m_sideInfo
      while (resInfo) {
        if (resInfo.m_side === this.m_player.getSide()) {
          const difficulty = this.m_difficulty
          if (difficulty === GameDifficulty.DIFFICULTY_EASY) {
            desiredGatherers = resInfo.m_easy
          }
          if (difficulty === GameDifficulty.DIFFICULTY_NORMAL) {
            desiredGatherers = resInfo.m_normal
          }
          if (difficulty === GameDifficulty.DIFFICULTY_HARD) {
            desiredGatherers = resInfo.m_hard
          }
        }
        resInfo = resInfo.m_next
      }
      info.setSupplyBuilding(true)
      info.setCurrentGatherers(-1)
      info.setDesiredGatherers(desiredGatherers + 1) // get a freebie with the supply depots.
    }
  }

  /** Queue up a supply truck to be built. */
  queueSupplyTruck(): void {
    let truckInQueue = false
    for (let team = this.getFirstItemIn_TeamBuildQueue(); team; team = team.dlink_next_TeamBuildQueue()) {
      for (let order = team.m_workOrders; order; order = order.m_next) {
        // GLA dozers (workers) are also resource gatherers, so make sure it isn't a worker. jba.
        if (order.m_isResourceGatherer) {
          truckInQueue = true
        }
      }
    }

    if (truckInQueue) {
      return // already building a supply truck.
    }
    let totalHarvesters = 0

    // See how many harvesters we have servicing this supply src.
    // Scan my units.
    for (const proto of this.m_player.getPlayerTeams()!) {
      for (let team = proto!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        for (let obj = team.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
          if (!obj.isKindOf(KindOfType.KINDOF_HARVESTER)) continue
          if (!obj.getAI()) continue

          const supplyTruckAI = obj.getAI()!.getSupplyTruckAIInterface()
          if (supplyTruckAI) {
            totalHarvesters++
          }
        }
      }
    }

    /* Find the info building this. */
    for (let info = this.m_player.getBuildList(); info; info = info.getNext()) {
      if (info.isSupplyBuilding() === false) continue
      const desiredGatherers = info.getDesiredGatherers()
      const curGatherers = info.getCurrentGatherers()

      if (curGatherers >= desiredGatherers) {
        // Check & see if any have died.
        const supplyCenter = G.TheGameLogic!.findObjectByID(info.getObjectID())
        // Check for supplies.
        if (supplyCenter) {
          if (supplyCenter.isKindOf(KindOfType.KINDOF_REBUILD_HOLE)) {
            continue // don't consider rebuild holes.
          }
          // Make sure we have a supplies near it.
          const center = supplyCenter.getPosition()!.clone()
          const radius = fround(SUPPLY_CENTER_CLOSE_DIST + supplyCenter.getGeometryInfo().getBoundingCircleRadius())

          const f1 = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_SUPPLY_SOURCE), KINDOFMASK_NONE)
          const f2 = new PartitionFilterPlayer(this.m_player, false) // Only find other.
          const filterMapStatus = new PartitionFilterOnMap()

          const filters = [f1, f2, filterMapStatus]

          const supplySource = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(center, radius, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, filters)
          if (!supplySource) {
            // No supplies.
            continue
          }
          const warehouseModule = supplySource.findUpdateModule(key_warehouseUpdate.key()) as SupplyWarehouseDockUpdate | null
          if (warehouseModule) {
            const availableCash = Math.imul(warehouseModule.getBoxesStored(), G.TheWritableGlobalData!.m_baseValuePerSupplyBox)
            if (availableCash <= 0) continue
            if (this.m_player.getRelationship(supplySource.getTeam()) === Relationship.ENEMIES) {
              continue
            }
          }
          // Ok, it has supplies available near it.
          this.checkForSupplyCenter(info, supplyCenter)
          let curGatherers = 0
          // See how many harvesters we have servicing this supply src.
          // Scan my units.
          for (const proto of this.m_player.getPlayerTeams()!) {
            for (let team = proto!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
              for (let obj = team.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
                if (!obj.isKindOf(KindOfType.KINDOF_HARVESTER)) continue
                if (!obj.getAI()) continue

                const supplyTruckAI = obj.getAI()!.getSupplyTruckAIInterface()
                if (supplyTruckAI) {
                  const dock = supplyTruckAI.getPreferredDockID()
                  if (dock === supplyCenter.getID()) {
                    curGatherers++
                    if (!supplyTruckAI.isCurrentlyFerryingSupplies()) {
                      // Note - although this is the ai, we are sending in CMD_FROM_PLAYER.
                      // This causes the dock object to stick in the docking interface.
                      // The supply truck ai issues dock commands, and they become confused.
                      // Thus, player.  jba.  ;(
                      obj.getAI()!.aiDock(supplyCenter, CMD_FROM_PLAYER)
                    }
                  }
                }
              }
            }
          }
          info.setCurrentGatherers(curGatherers)
        }
      } else {
        /* See if we have any "loose" harvesters (cause my supply center got nuked.) */
        for (const proto of this.m_player.getPlayerTeams()!) {
          for (let team = proto!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
            for (let obj = team.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
              if (!obj.isKindOf(KindOfType.KINDOF_HARVESTER)) continue
              if (!obj.getAI()) continue

              const supplyTruckAI = obj.getAI()!.getSupplyTruckAIInterface()
              if (supplyTruckAI) {
                const dock = supplyTruckAI.getPreferredDockID()
                if (G.TheGameLogic!.findObjectByID(dock) !== null) continue
                if (supplyTruckAI.isCurrentlyFerryingSupplies() || supplyTruckAI.isForcedIntoWantingState()) {
                  // This thinks he is a gatherer, but doesn't have a preferred dock id.
                  const center = G.TheGameLogic!.findObjectByID(info.getObjectID())
                  if (center) {
                    info.setCurrentGatherers(info.getCurrentGatherers() + 1)
                    // CMD_FROM_PLAYER as above.
                    obj.getAI()!.aiDock(center, CMD_FROM_PLAYER)
                    return
                  }
                }
              }
            }
          }
        }
        if (totalHarvesters >= Math.imul(desiredGatherers, 3)) {
          continue // we got lotsa gatherers.
        }
        const canBuildUnits = this.m_player.getCanBuildUnits()
        // If we need a supply truck thingy, turn on unit building for a moment.
        this.m_player.setCanBuildUnits(true)
        let tTemplate = G.TheThingFactory!.firstTemplate()
        while (tTemplate) {
          const isSupplyTruck = tTemplate.isKindOf(KindOfType.KINDOF_HARVESTER)
          if (isSupplyTruck) {
            const factory = this.findFactory(tTemplate, false)
            if (factory) {
              // we can build one.
              const order = new WorkOrder()
              order.m_thing = tTemplate
              order.m_factoryID = INVALID_ID
              order.m_numRequired = 1
              order.m_required = true
              order.m_isResourceGatherer = true
              // prepend to head of list
              order.m_next = null
              const team = new TeamInQueue()
              // Put in front of queue.
              this.prependTo_TeamBuildQueue(team)
              team.m_priorityBuild = true
              team.m_workOrders = order
              team.m_frameStarted = G.TheGameLogic!.getFrame()
              // Stick it on the default team
              team.m_team = this.m_player.getDefaultTeam()
              G.TheScriptEngine!.AppendDebugMessage(`Supply truck - building one at the ${factory.getTemplate()!.getName()}`, false)
              this.m_teamDelay = 0
              if (info.getCurrentGatherers() === -1) {
                // First one is automatic. jba.
                order.m_factoryID = factory.getID()
                info.setCurrentGatherers(0)
              } else {
                this.startTraining(order, team.m_priorityBuild, team.m_team!.getName())
              }
              break
            }
          }
          tTemplate = tTemplate.friend_getNextTemplate()
        }
        this.m_player.setCanBuildUnits(canBuildUnits)
      }
    }
  }

  /** Clear the current work order */
  clearTeamsInQueue(): void {
    this.removeAll_TeamBuildQueue(deleteQueue)
    this.removeAll_TeamReadyQueue(deleteQueue)
  }

  /** Build a base buiding. */
  buildStructureNow(bldgPlan: ThingTemplate, info: BuildListInfo): Object | null {
    // inst-construct the building
    const bldg = G.TheBuildAssistant!.buildObjectNow(null, bldgPlan, info.getLocation(), info.getAngle(), this.m_player)

    // store the object with the build order
    if (bldg) {
      const d = new Dict()
      d.setAsciiString(TheKey_objectName.key(), info.getBuildingName())
      d.setAsciiString(TheKey_objectScriptAttachment.key(), info.getScript())
      d.setInt(TheKey_objectInitialHealth.key(), info.getHealth())
      d.setBool(TheKey_objectUnsellable.key(), info.getUnsellable())

      bldg.updateObjValuesFromMapProperties(d)

      info.setObjectID(bldg.getID())
      info.setObjectTimestamp(G.TheGameLogic!.getFrame() + 1) // has to be non-zero, so just add 1.

      // clear the under construction status
      bldg.clearStatus(MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION, ObjectStatusTypes.OBJECT_STATUS_RECONSTRUCTING))

      // UnderConstruction just cleared, so update our upgrades
      if (!RTS.GENERALS) bldg.updateUpgradeModules()

      if (G.TheWritableGlobalData!.m_debugAI) {
        G.TheScriptEngine!.AppendDebugMessage(`${bldgPlan.getName()} - Building completed.`, false)
      }
      G.TheScriptEngine!.addObjectToCache(bldg)
      G.TheScriptEngine!.runObjectScript(info.getScript(), bldg)
      this.checkForSupplyCenter(info, bldg)
      // The C++ means to move the rally point by info's offset here and in buildStructureWithDozer. But it says `gotOffset;` for `gotOffset = true;`,
      // so nothing is set. The question stays, since it can be the first that asks a model for its bones.
      const exitInterface = bldg.getObjectExitInterface()
      if (exitInterface) exitInterface.getNaturalRallyPoint(new Coord3D())
    }
    return bldg
  }

  /** Build a base buiding. */
  buildStructureWithDozer(bldgPlan: ThingTemplate, info: BuildListInfo): Object | null {
    // Find a dozer.
    const dozer = this.findDozer(info.getLocation()!)
    if (dozer === null) {
      return null
    }
    // Check available funds.
    const money = this.m_player.getMoney()!
    if (money.countMoney() < bldgPlan.calcCostToBuild(this.m_player) >>> 0) {
      return null
    }
    // construct the building
    const pos = info.getLocation()!.clone()
    pos.z = fround(pos.z + G.TheTerrainLogic!.getGroundHeight(pos.x, pos.y))
    if (!dozer.getAIUpdateInterface()) {
      return null
    }
    const angle = info.getAngle()
    if (G.TheBuildAssistant!.isLocationLegalToBuild(pos, bldgPlan, angle, NO_ENEMY_OBJECT_OVERLAP, dozer, this.m_player) !== LBC_OK) {
      // If there's enemy units or structures, don't build/rebuild.
      G.TheTerrainVisual!.removeAllBibs() // isLocationLegalToBuild adds bib feedback, turn it off.  jba.
      return null
    }

    // validate the the position to build at is valid
    if (G.TheBuildAssistant!.isLocationLegalToBuild(pos, bldgPlan, angle, CLEAR_PATH | TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, dozer, this.m_player) !== LBC_OK) {
      // Warn.
      G.TheScriptEngine!.AppendDebugMessage(`${bldgPlan.getName()} - Dozer unable to place.  Attempting to adjust position.`, false)
      // try to fix.
      let valid = false
      // Wiggle it a little :)
      let limit = 10 * PATHFIND_CELL_SIZE_F
      if (this.isSkirmishAI()) {
        limit = 120 * PATHFIND_CELL_SIZE_F
      }
      const newPos = pos.clone()
      for (let posOffset = 0; posOffset < limit; posOffset = fround(posOffset + 2 * PATHFIND_CELL_SIZE_F)) {
        if (this.isSkirmishAI()) {
          posOffset = fround(posOffset + 2 * PATHFIND_CELL_SIZE_F)
        }
        const offset = fround(posOffset / 2)
        let xPos: number, yPos: number
        yPos = fround(pos.y - offset)
        for (xPos = fround(pos.x - offset); xPos <= fround(pos.x + offset); xPos = fround(xPos + PATHFIND_CELL_SIZE_F)) {
          if (this.isSkirmishAI()) xPos = fround(xPos + PATHFIND_CELL_SIZE_F)
          newPos.x = xPos
          newPos.y = yPos
          valid = G.TheBuildAssistant!.isLocationLegalToBuild(newPos, bldgPlan, angle, CLEAR_PATH | TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, dozer, this.m_player) === LBC_OK
          if (valid) break
          newPos.y = fround(yPos + posOffset)
          // No break behind this one in the C++: a good place here is lost unless it is the last of its row.
          valid = G.TheBuildAssistant!.isLocationLegalToBuild(newPos, bldgPlan, angle, CLEAR_PATH | TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, dozer, this.m_player) === LBC_OK
        }
        if (valid) break
        xPos = fround(pos.x - offset)
        for (yPos = fround(pos.y - offset); yPos <= fround(pos.y + offset); yPos = fround(yPos + PATHFIND_CELL_SIZE_F)) {
          if (this.isSkirmishAI()) yPos = fround(yPos + PATHFIND_CELL_SIZE_F)
          newPos.x = xPos
          newPos.y = yPos
          valid = G.TheBuildAssistant!.isLocationLegalToBuild(newPos, bldgPlan, angle, CLEAR_PATH | TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, dozer, this.m_player) === LBC_OK
          if (valid) break
          newPos.x = fround(xPos + posOffset)
          valid = G.TheBuildAssistant!.isLocationLegalToBuild(newPos, bldgPlan, angle, CLEAR_PATH | TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, dozer, this.m_player) === LBC_OK
        }
        if (valid) break
      }
      if (valid) pos.set(newPos)
      if (!valid) {
        valid = G.TheBuildAssistant!.isLocationLegalToBuild(pos, bldgPlan, angle, NO_ENEMY_OBJECT_OVERLAP, dozer, this.m_player) === LBC_OK
        if (!valid) {
          return null
        }
      }
    }

    G.TheTerrainVisual!.removeAllBibs() // isLocationLegalToBuild adds bib feedback, turn it off.  jba.
    if (!G.TheAI!.pathfinder()!.clientSafeQuickDoesPathExist(dozer.getAI()!.getLocomotorSet(), dozer.getPosition(), pos)) {
      G.TheScriptEngine!.AppendDebugMessage(`${bldgPlan.getName()} - Dozer unable to reach building.  Teleporting.`, false)
      dozer.setPosition(pos)
    }

    const bldg = G.TheBuildAssistant!.buildObjectNow(dozer, bldgPlan, pos, angle, this.m_player)

    // store the object with the build order
    if (bldg) {
      const exitInterface = bldg.getObjectExitInterface()
      if (exitInterface) exitInterface.getNaturalRallyPoint(new Coord3D())
      info.setObjectID(bldg.getID())
      info.setObjectTimestamp(G.TheGameLogic!.getFrame() + 1) // Has to be non-zero, so add 1.
      info.setUnderConstruction(true)

      if (G.TheWritableGlobalData!.m_debugAI) {
        G.TheScriptEngine!.AppendDebugMessage(`${bldgPlan.getName()} - Building started.`, false)
      }
    }
    G.TheTerrainVisual!.removeAllBibs() // isLocationLegalToBuild adds bib feedback, turn it off.  jba.
    return bldg
  }

  /** Build our base. */
  processBaseBuilding(): void {
    //
    // Refresh base buildings. Scan through list, if a building is missing,
    // rebuild it, unless it's rebuild count is zero.
    //
    if (this.m_readyToBuildStructure) {
      for (let info = this.m_player.getBuildList(); info; info = info.getNext()) {
        const name = info.getTemplateName()
        if (name === '') continue
        const bldgPlan = G.TheThingFactory!.findTemplate(name)
        if (!bldgPlan) {
          continue
        }
        // check for hole.
        if (info.getObjectID() !== INVALID_ID) {
          // used to have a building.
          const bldg = G.TheGameLogic!.findObjectByID(info.getObjectID())
          if (bldg === null) {
            // got destroyed.
            const priorID = info.getObjectID()
            info.setObjectID(INVALID_ID)
            info.setObjectTimestamp(G.TheGameLogic!.getFrame() + 1)
            // Scan for a GLA hole.	KINDOF_REBUILD_HOLE
            for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
              if (!obj.isKindOf(KindOfType.KINDOF_REBUILD_HOLE)) continue
              const rhbi = RebuildHoleBehavior.getRebuildHoleBehaviorInterfaceFromObject(obj)
              if (rhbi) {
                const spawnerID = rhbi.getSpawnerID()
                if (priorID === spawnerID) {
                  info.setObjectID(obj.getID())
                }
              }
            }
          } else {
            if (bldg.getControllingPlayer() === this.m_player) {
              // Check for built or dozer missing.
              if (bldg.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
                // make sure dozer is working on him.
                const builder = bldg.getBuilderID()
                let myDozer = G.TheGameLogic!.findObjectByID(builder)
                if (myDozer === null) {
                  myDozer = this.findDozer(bldg.getPosition()!)
                  if (myDozer === null || myDozer.getAI() === null) {
                    continue
                  }
                  myDozer.getAI()!.aiResumeConstruction(bldg, CMD_FROM_AI)
                } else {
                  // make sure he is building.
                  myDozer.getAI()!.aiResumeConstruction(bldg, CMD_FROM_AI)
                }
              }
            } else {
              // oops, got captured.
              info.setObjectID(INVALID_ID)
              info.setObjectTimestamp(G.TheGameLogic!.getFrame() + 1)
            }
          }
        }
        if (info.getObjectID() === INVALID_ID && info.getObjectTimestamp() > 0) {
          // this object was built at some time, and got destroyed at or near objectTimestamp.
          // Wait a few seconds before initiating a rebuild.
          if ((info.getObjectTimestamp() + Math.imul(G.TheAI!.getAiData()!.m_rebuildDelaySeconds, LOGICFRAMES_PER_SECOND)) >>> 0 > G.TheGameLogic!.getFrame()) {
            continue
          } else {
            info.setObjectTimestamp(0) // ready to build.
          }
        }
        // check if this building has any "rebuilds" left
        if (info.isBuildable()) {
          let bldg = G.TheGameLogic!.findObjectByID(info.getObjectID())

          if (bldg === null) {
            // dozer-construct the building
            bldg = this.buildStructureWithDozer(bldgPlan, info)
            // store the object with the build order
            if (bldg) {
              info.setObjectID(bldg.getID())
              info.decrementNumRebuilds()

              this.m_readyToBuildStructure = false
              this.m_structureTimer = REAL_TO_INT(fround(G.TheAI!.getAiData()!.m_structureSeconds * LOGICFRAMES_PER_SECOND))
              if (this.m_player.getMoney()!.countMoney() < G.TheAI!.getAiData()!.m_resourcesPoor >>> 0) {
                this.m_structureTimer = REAL_TO_INT(fround(fround(this.m_structureTimer) / G.TheAI!.getAiData()!.m_structuresPoorMod))
              } else if (this.m_player.getMoney()!.countMoney() > G.TheAI!.getAiData()!.m_resourcesWealthy >>> 0) {
                this.m_structureTimer = REAL_TO_INT(fround(fround(this.m_structureTimer) / G.TheAI!.getAiData()!.m_structuresWealthyMod))
              }
              this.m_frameLastBuildingBuilt = G.TheGameLogic!.getFrame()
              // only build one building per delay loop
              break
            }
          }
        }
      }
    }
  }

  /** A team is about to be destroyed */
  aiPreTeamDestroy(deletedTeam: Team | null): void {
    for (let team = this.getFirstItemIn_TeamBuildQueue(); team; team = team && team.dlink_next_TeamBuildQueue()) {
      if (team.m_team === deletedTeam) {
        // The members of the team all got killed before we could finish building the team.
        this.removeFrom_TeamBuildQueue(team)
        team.destroy()
        team = this.getFirstItemIn_TeamBuildQueue()
      }
    }
    for (let team = this.getFirstItemIn_TeamReadyQueue(); team; team = team && team.dlink_next_TeamReadyQueue()) {
      if (team.m_team === deletedTeam) {
        // The members of the team all got killed before we could activate the team.
        this.removeFrom_TeamReadyQueue(team)
        team.destroy()
        team = this.getFirstItemIn_TeamReadyQueue()
      }
    }
  }

  /** Guard supply center */
  guardSupplyCenter(team: Team, minSupplies: number): void {
    this.m_supplySourceAttackCheckFrame = 0 // force check.
    let warehouse: Object | null = null
    if (this.isSupplySourceAttacked()) {
      warehouse = G.TheGameLogic!.findObjectByID(this.m_attackedSupplyCenter)
    }
    if (warehouse === null) {
      warehouse = this.findSupplyCenter(minSupplies)
    }
    if (warehouse) {
      const theGroup = G.TheAI!.createGroup()
      if (!theGroup) {
        return
      }
      team.getTeamAsAIGroup(theGroup)
      const location = warehouse.getPosition()!.clone()
      // It's probably a defensive move - position towards the enemy.
      const bounds = new Region2D()
      const enemyNdx = G.TheScriptEngine!.getSkirmishEnemyPlayer()!.getPlayerIndex()
      AIPlayer.getPlayerStructureBounds(bounds, enemyNdx)
      const offset = new Coord3D()
      offset.x = fround(location.x - fround(fround(bounds.lo.x + bounds.hi.x) * 0.5))
      offset.y = fround(location.y - fround(fround(bounds.lo.y + bounds.hi.y) * 0.5))
      offset.normalize()
      const radius = fround(warehouse.getGeometryInfo().getBoundingCircleRadius() * fround(0.8))

      location.x = fround(location.x - fround(offset.x * radius))
      location.y = fround(location.y - fround(offset.y * radius))
      theGroup.groupGuardPosition(location, GuardMode.GUARDMODE_NORMAL, CMD_FROM_SCRIPT)
    }
  }

  /** Is a supply source attacked? */
  isSupplySourceAttacked(): boolean {
    const SCAN_RATE = 10 // don't scan more often than every 10 seconds.
    const curFrame = G.TheGameLogic!.getFrame()
    if (curFrame === 0) {
      this.m_supplySourceAttackCheckFrame = curFrame + SCAN_RATE
      return false // can't be attacked on first frame.
    }
    this.m_attackedSupplyCenter = INVALID_ID
    if (curFrame < this.m_supplySourceAttackCheckFrame) {
      return false
    }
    if ((this.m_player.getAttackedFrame() + SCAN_RATE) >>> 0 < curFrame) {
      return false // haven't been attacked recently.
    }
    this.m_supplySourceAttackCheckFrame = curFrame + SCAN_RATE

    // Scan my units.
    for (const proto of this.m_player.getPlayerTeams()!) {
      for (let team = proto!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        for (let obj = team.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
          if (!obj.isKindOf(KindOfType.KINDOF_CASH_GENERATOR) && !obj.isKindOf(KindOfType.KINDOF_DOZER) && !obj.isKindOf(KindOfType.KINDOF_HARVESTER)) {
            continue
          }
          // check for attacked.
          const body = obj.getBodyModule()
          if (body) {
            const info = body.getLastDamageInfo()
            if (info) {
              if (info.out.m_noEffect) {
                continue
              }
              // A body that was never damaged has 0xffffffff here, and the sum starts again at 0: in the first frames it counts as attacked.
              if ((body.getLastDamageTimestamp() + SCAN_RATE) >>> 0 > curFrame) {
                // winner.
                this.m_attackedSupplyCenter = obj.getID()
                return true
              }
            }
          }
        }
      }
    }
    return false
  }

  /** Is the nearest supply source safe? */
  isSupplySourceSafe(minSupplies: number): boolean {
    const warehouse = this.findSupplyCenter(minSupplies)
    if (warehouse === null) return true // it's safe cause it doesn't exist.
    return this.isLocationSafe(warehouse.getPosition(), warehouse.getTemplate())
  }

  /** Is this location safe for building this thing? */
  isLocationSafe(pos: Coord3D | null, tthing: ThingTemplate | null): boolean {
    if (tthing === null) return false

    // See if we have enemies.
    let radius = G.TheAI!.getAiData()!.m_supplyCenterSafeRadius
    radius = fround(radius + tthing.getTemplateGeometryInfo().getBoundingCircleRadius())

    // only consider enemies.
    const filterTeam = new PartitionFilterPlayerAffiliation(this.m_player, AllowPlayerRelationship.ALLOW_ALLIES | AllowPlayerRelationship.ALLOW_NEUTRAL, false)

    // and only stuff that is not dead
    const filterAlive = new PartitionFilterAlive()

    // and only stuff that isn't stealthed (and not detected)
    // (note that stealthed allies aren't hidden from us, but we're only looking for enemies here)
    const filterStealth = new PartitionFilterRejectByObjectStatus(
      MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_STEALTHED),
      MAKE_OBJECT_STATUS_MASK(ObjectStatusTypes.OBJECT_STATUS_DETECTED, ObjectStatusTypes.OBJECT_STATUS_DISGUISED),
    )

    // (optional) only stuff that is significant
    const filterInsignificant = new PartitionFilterInsignificantBuildings(true, false)

    const filterHarvesters = new PartitionFilterRejectByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_HARVESTER), KINDOFMASK_NONE)

    const filterDozer = new PartitionFilterRejectByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_DOZER), KINDOFMASK_NONE)

    const filters = [filterTeam, filterAlive, filterStealth, filterInsignificant, filterHarvesters, filterDozer]

    const enemy = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(pos, radius, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, filters)
    if (enemy !== null) {
      return false
    }
    return true
  }

  /** Invoked when a unit I am training comes into existence */
  onUnitProduced(factory: Object | null, unit: Object): void {
    let found = false
    let supplyTruck = true // Not set in the C++. See docs/order.md: a new dozer neither becomes the one that repairs nor makes the computer build at once.

    // factory could be NULL at the start of the game.
    if (factory === null) {
      return
    }

    for (let team = this.getFirstItemIn_TeamBuildQueue(); team; team = team.dlink_next_TeamBuildQueue()) {
      // find work order entry and delete it
      if (found) break
      for (let order = team.m_workOrders; order; order = order.m_next) {
        if (order.m_factoryID === factory.getID() && order.m_numCompleted < order.m_numRequired && unit.getTemplate()!.isEquivalentTo(order.m_thing)) {
          // found associated order, mark it complete.
          order.m_numCompleted++
          // put new unit into the team under construction
          if (team.m_team) unit.setTeam(team.m_team)
          if (team.m_reinforcement) {
            team.m_reinforcementID = unit.getID()
          }
          const ai = unit.getAIUpdateInterface()
          if (team.m_team!.getPrototype()!.getTemplateInfo()!.m_hasHomeLocation) {
            if (ai) {
              const path = [ai.getGoalPosition()!.clone(), team.m_team!.getPrototype()!.getTemplateInfo()!.m_homeLocation.clone()]
              ai.aiFollowExitProductionPath(path, null, CMD_FROM_AI)
            }
          }

          order.m_factoryID = INVALID_ID // no longer using this factory.
          if (ai) {
            // tell it to start gathering resources.
            // Here is the special bit for this exit style, force wanting on SupplyTruck types
            const supplyTruckAI = ai.getSupplyTruckAIInterface()
            if (supplyTruckAI) {
              if (order.m_isResourceGatherer) {
                supplyTruck = true
              } else {
                supplyTruck = false
              }
              supplyTruckAI.setForceWantingState(supplyTruck)
              if (supplyTruck) {
                // assign to a supply depot.
                for (let info = this.m_player.getBuildList(); info; info = info.getNext()) {
                  if (info.isSupplyBuilding() && info.getDesiredGatherers() > 0 && info.getDesiredGatherers() > info.getCurrentGatherers()) {
                    const obj = G.TheGameLogic!.findObjectByID(info.getObjectID())
                    if (obj) {
                      info.setCurrentGatherers(info.getCurrentGatherers() + 1)
                      // CMD_FROM_PLAYER as in queueSupplyTruck.
                      ai.aiDock(obj, CMD_FROM_PLAYER)
                    }
                  }
                }
              }
            }
          }
          found = true
          break
        }
      }
    }
    if (!supplyTruck && unit.isKindOf(KindOfType.KINDOF_DOZER)) {
      if (this.m_dozerQueuedForRepair) {
        this.m_repairDozer = unit.getID()
        this.m_dozerQueuedForRepair = false
      } else {
        this.m_buildDelay = 0
        this.m_structureTimer = 1
      }
    }

    this.m_teamDelay = 0 // Cause the update queues & selection to happen immediately.
  }

  /** Find a good spot to fire a superweapon. */
  computeSuperweaponTarget(power: SpecialPowerTemplate, retPos: Coord3D, playerNdx: number, weaponRadius: number): boolean {
    const bounds = new Region2D()
    AIPlayer.getPlayerStructureBounds(bounds, playerNdx)

    if (!RTS.GENERALS && bounds.hi.x === 0 && bounds.lo.x === 0 && bounds.hi.y === 0 && bounds.lo.y === 0) {
      const bounds3D = new Region3D()
      // Degenerate bounds because he has no buildings.  Don't give up, scan the whole map for the leftovers.
      G.TheTerrainLogic!.getExtent(bounds3D)
      bounds.hi.x = bounds3D.hi.x
      bounds.lo.x = bounds3D.lo.x
      bounds.hi.y = bounds3D.hi.y
      bounds.lo.y = bounds3D.lo.y
    }

    if (weaponRadius < 1) {
      weaponRadius = 1 // sanity to avoid divide by 0.
    }

    bounds.lo.x = fround(bounds.lo.x + weaponRadius)
    bounds.hi.x = fround(bounds.hi.x - weaponRadius)
    if (bounds.hi.x < bounds.lo.x) {
      bounds.hi.x = bounds.lo.x = fround(fround(bounds.hi.x + bounds.lo.x) / 2)
    }
    if (bounds.hi.y < bounds.lo.y) {
      bounds.hi.y = bounds.lo.y = fround(fround(bounds.hi.y + bounds.lo.y) / 2)
    }

    let xCount = REAL_TO_INT_CEIL(fround(bounds.width() / weaponRadius)) + 1
    let yCount = REAL_TO_INT_CEIL(fround(bounds.height() / weaponRadius)) + 1

    if (xCount > 10) xCount = 10
    if (yCount > 10) yCount = 10

    let cash = -1
    const pos = new Coord3D()
    const bestPos = new Coord3D()
    let xDelta: number, yDelta: number, xStart: number, yStart: number

    let targetMilitaryUnits = true
    if (power.getSpecialPowerType() === SpecialPowerType.SPECIAL_SNEAK_ATTACK) {
      // Military units will have a negative effect on where to drop the special power.
      // We want to target rich areas that are poorly defended or undefended.
      targetMilitaryUnits = false
    }

    // Randomize which way we iterate the grid. We don't always want to start in the bottom left corner incase
    // of a bad calculation, it'll would always end up there.
    switch (RTS.GENERALS ? 1 : GameLogicRandomValue(1, 4)) {
      case 1:
        // x min to max, y min to max
        xDelta = 1, yDelta = 1
        xStart = 0, yStart = 0
        break
      case 2:
        // x max to min, y min to max
        xDelta = -1, yDelta = 1
        xStart = xCount, yStart = 0
        break
      case 3:
        // x min to max, y max to min
        xDelta = 1, yDelta = -1
        xStart = 0, yStart = yCount
        break
      case 4:
      default:
        // x max to min, y max to min
        xDelta = -1, yDelta = -1
        xStart = xCount, yStart = yCount
        break
    }

    // Calculate the generally best position
    let success = false
    let xIndex = xStart
    for (let x = 0; x < xCount; x++, xIndex += xDelta) {
      let yIndex = yStart
      for (let y = 0; y < yCount; y++, yIndex += yDelta) {
        pos.x = fround(bounds.lo.x + fround(fround(bounds.width() * xIndex) / xCount))
        pos.y = fround(bounds.lo.y + fround(fround(bounds.height() * yIndex) / yCount))
        pos.z = 0
        const curCash = AIPlayer.getPlayerSuperweaponValue(pos, playerNdx, fround(2 * weaponRadius), targetMilitaryUnits)
        if (curCash > cash) {
          cash = curCash
          bestPos.set(pos)
          success = true
        }
      }
    }
    // The original goes on with a bestPos that nobody has set. The reference gives up.
    if (!success) return false

    // Fine tune that position by looking at a even smaller radius.
    const veryBestPos = new Coord3D()
    xCount = 11
    yCount = 11
    cash = -1
    let count = 0
    for (let x = 0; x < xCount; x++) {
      for (let y = 0; y < yCount; y++) {
        pos.x = fround(bestPos.x + fround((x - 5) * fround(weaponRadius / 10)))
        // Zero Hour has x here too: it only looks along the diagonal, eleven times at each place.
        pos.y = fround(bestPos.y + fround(((RTS.GENERALS ? y : x) - 5) * fround(weaponRadius / 10)))
        pos.z = 0
        const curCash = AIPlayer.getPlayerSuperweaponValue(pos, playerNdx, weaponRadius, targetMilitaryUnits)
        if (curCash > cash) {
          cash = curCash
          veryBestPos.set(pos)
          count = 1
        } else if (curCash === cash) {
          veryBestPos.x = fround(veryBestPos.x + pos.x)
          veryBestPos.y = fround(veryBestPos.y + pos.y)
          count++
        }
      }
    }
    if (count > 1) {
      veryBestPos.x = fround(veryBestPos.x / count)
      veryBestPos.y = fround(veryBestPos.y / count)
    }
    veryBestPos.z = G.TheTerrainLogic!.getGroundHeight(veryBestPos.x, veryBestPos.y)
    retPos.set(veryBestPos)

    success = cash > -1
    return success
  }

  /** Get the target value for structures in an area. */
  static getPlayerSuperweaponValue(center: Coord3D, playerNdx: number, radius: number, includeMilitaryUnits = true): number {
    if (radius < 4 * PATHFIND_CELL_SIZE_F) {
      radius = 4 * PATHFIND_CELL_SIZE_F
    }
    let cash = 0
    const radSqr = sqr(radius)

    const pPlayer = G.ThePlayerList!.getNthPlayer(playerNdx)
    if (pPlayer === null) return 0
    for (const proto of pPlayer.getPlayerTeams()!) {
      for (let team = proto!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        for (let pObj = team.getFirstItemIn_TeamMemberList(); pObj; pObj = pObj.dlink_next_TeamMemberList()) {
          let applyNegValue = false
          if (!includeMilitaryUnits) {
            if (pObj.isKindOf(KindOfType.KINDOF_FS_BASE_DEFENSE) || pObj.isKindOf(KindOfType.KINDOF_TECH_BASE_DEFENSE)) {
              // Hostile structure
              applyNegValue = true
            } else if (pObj.isKindOf(KindOfType.KINDOF_VEHICLE) || pObj.isKindOf(KindOfType.KINDOF_INFANTRY)) {
              if (!pObj.isKindOf(KindOfType.KINDOF_DOZER) && !pObj.isKindOf(KindOfType.KINDOF_HARVESTER)) {
                // Hostile unit.
                applyNegValue = true
              }
            }
          } else if (pObj.isKindOf(KindOfType.KINDOF_AIRCRAFT)) {
            if (pObj.isSignificantlyAboveTerrain()) {
              continue // Don't target flying aircraft.  OK if in the airstrip.
            }
          }
          const pos = pObj.getPosition()!
          const dx = fround(center.x - pos.x)
          const dy = fround(center.y - pos.y)
          if (fround(fround(dx * dx) + fround(dy * dy)) < radSqr) {
            const dist = fround(Math.sqrt(fround(fround(dx * dx) + fround(dy * dy))))
            const factor = fround(1 - fround(dist / fround(2 * radius))) // 1.0 in center, 0.5 on edges.
            let value = fround(pObj.getTemplate()!.calcCostToBuild(pPlayer))
            if (pObj.isKindOf(KindOfType.KINDOF_COMMANDCENTER)) {
              if (!includeMilitaryUnits) value = fround(value * 5) // Command centers are prime targets for sneak attacks.
              else value = fround(value / 10) // Command centers cannot be killed by any superweapon, so we don't want to target them as highly. jba.
            }
            if (RTS.GENERALS ? value > 3000 : pObj.isKindOf(KindOfType.KINDOF_FS_SUPERWEAPON)) {
              if (!includeMilitaryUnits) value = fround(value * 5) // Superweapons are prime targets for sneak attacks.
              else value = fround(value / 10) // Superweapons cannot be killed by any superweapon, so we don't want to target them as highly. jba.
            }
            if (applyNegValue) {
              cash = fround(cash - fround(fround(factor * value) * 5)) // Extremely undesired
            } else {
              cash = fround(cash + fround(factor * value))
            }
          }
        }
      }
    }
    return REAL_TO_INT(cash)
  }

  /**
   * Search the computer player's buildings for one that can build the given request
   * and start training the unit.
   * If busyOK is true, it will queue a unit even if one is building.  This lets
   * script invoked teams "push" to the front of the queue.
   */
  startTraining(order: WorkOrder, busyOK: boolean, teamName: string): boolean {
    const factory = this.findFactory(order.m_thing, busyOK)
    if (factory) {
      const pu = factory.getProductionUpdateInterface()
      if (pu && pu.queueCreateUnit(order.m_thing, pu.requestUniqueUnitID())) {
        order.m_factoryID = factory.getID()
        if (G.TheWritableGlobalData!.m_debugAI) {
          G.TheScriptEngine!.AppendDebugMessage(`Queuing ${order.m_thing!.getName()} for ${teamName}`, false)
        }
        return true
      }
    }

    return false
  }

  /**
   * Search the computer player's buildings for one that can build the given request.
   * If busyOK is true, it will return a busy factory if there are no idle ones.  This is
   * used for script invoked teams "push" to the front of the queue.
   */
  findFactory(thing: ThingTemplate | null, busyOK: boolean): Object | null {
    let busyFactory: Object | null = null // We prefer a factory that isn't busy.
    for (let info = this.m_player.getBuildList(); info; info = info.getNext()) {
      const factory = G.TheGameLogic!.findObjectByID(info.getObjectID())
      if (factory) {
        if (factory.getControllingPlayer() !== this.m_player) {
          info.setObjectID(INVALID_ID)
          continue
        }
        // ignore buildings that are under construction.
        if (factory.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) continue
        // also ignore buildings that are being sold.
        if (factory.testStatus(ObjectStatusTypes.OBJECT_STATUS_SOLD)) continue
        const pu = factory.getProductionUpdateInterface()
        // If it doesn't produce, continue.
        if (!pu) continue
        // if we can't create the unit do nothing
        if (G.TheBuildAssistant!.isPossibleToMakeUnit(factory, thing) === false) continue
        // If the factory is not busy, return it.
        const busy = pu.getProductionCount() > 0
        if (!busy) return factory // found a not busy factory.
        if (busyOK) busyFactory = factory
      }
    }
    // We didn't find an idle factory, so return the busy one.
    if (busyOK) return busyFactory
    return null
  }

  /** Return true if team can be considered for building */
  isPossibleToBuildTeam(proto: TeamPrototype, requireIdleFactory: boolean, notEnoughMoney: Ref<boolean>): boolean {
    /* Make sure we have at least one idle factory, and factories for all unit types. */
    let anyIdle = false
    let cost = 0
    notEnoughMoney.value = false
    for (let i = 0; i < proto.getTemplateInfo()!.m_numUnitsInfo; i++) {
      const unitInfo = proto.getTemplateInfo()!.m_unitsInfo
      const thing = G.TheThingFactory!.findTemplate(unitInfo[i]!.unitThingName)
      if (thing) {
        const thingCost = thing.calcCostToBuild(this.m_player)
        if (null === this.findFactory(thing, true)) {
          // Couldn't find a factory.
          return false
        }
        if (null !== this.findFactory(thing, false)) {
          // Found an idle factory.
          anyIdle = true
        }
        cost = REAL_TO_INT(fround(fround(cost) + fround(fround(thingCost) * fround(fround(unitInfo[i]!.maxUnits + unitInfo[i]!.minUnits) / 2))))
      }
    }
    cost = REAL_TO_INT(fround(fround(cost) * G.TheAI!.getAiData()!.m_teamResourcesToBuild))
    if (this.m_player.getMoney()!.countMoney() < cost >>> 0) {
      notEnoughMoney.value = true
      return false // too expensive
    }
    if (anyIdle) {
      return true
    }
    if (!requireIdleFactory) {
      // Doesn't require an idle factory, so we're ok.
      return true
    }
    return false
  }

  /** Check if this team is buildable, doesn't exceed maximum limits, meets conditions, and isn't under construction. */
  isAGoodIdeaToBuildTeam(proto: TeamPrototype): boolean {
    // Check condition.
    if (!proto.evaluateProductionCondition()) {
      return false
    }
    // check build limit
    if (proto.countTeamInstances() >= proto.getTemplateInfo()!.m_maxInstances) {
      if (G.TheWritableGlobalData!.m_debugAI) {
        G.TheScriptEngine!.AppendDebugMessage(`Team ${proto.getName()} not chosen - ${proto.countTeamInstances()} already exist.`, false)
      }
      return false // Max already built.
    }

    for (let team = this.getFirstItemIn_TeamBuildQueue(); team; team = team.dlink_next_TeamBuildQueue()) {
      if (team.m_team!.getPrototype() === proto) {
        return false // currently building one of these.
      }
    }
    const needMoney = ref(false)
    if (!this.isPossibleToBuildTeam(proto, true, needMoney)) {
      if (G.TheWritableGlobalData!.m_debugAI) {
        if (needMoney.value) {
          G.TheScriptEngine!.AppendDebugMessage(`Team ${proto.getName()} not chosen - Not enough money.`, false)
        } else {
          G.TheScriptEngine!.AppendDebugMessage(`Team ${proto.getName()} not chosen - Factory/tech missing or busy.`, false)
        }
      }
      return false
    }
    return true
  }

  /** See if any existing teams need reinforcements, and have higher priority. */
  selectTeamToReinforce(minPriority: number): boolean {
    // Find a high production priority team that needs reinforcements.
    let curTeam: Team | null = null
    let curPriority = minPriority // Don't reinforce a team unless it is above min priority.
    let curThing: ThingTemplate | null = null
    for (const proto of this.m_player.getPlayerTeams()!) {
      let busy = false
      for (let team = this.getFirstItemIn_TeamBuildQueue(); team; team = team.dlink_next_TeamBuildQueue()) {
        if (team.m_team!.getPrototype() === proto) {
          busy = true // currently building one of these.
        }
      }
      if (busy) continue
      if (proto!.getTemplateInfo()!.m_automaticallyReinforce && proto!.getTemplateInfo()!.m_productionPriority > curPriority) {
        // Check the team instances.
        for (let team = proto!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
          if (team.hasAnyUnits() === false) {
            continue // empty.
          }
          const unitInfo = team.getPrototype()!.getTemplateInfo()!.m_unitsInfo
          for (let i = 0; i < team.getPrototype()!.getTemplateInfo()!.m_numUnitsInfo; i++) {
            if (unitInfo[i]!.maxUnits < 1) continue
            const thing = G.TheThingFactory!.findTemplate(unitInfo[i]!.unitThingName)
            if (thing === null) continue
            const count = [0]
            team.countObjectsByThingTemplate(1, [thing], false, count)
            if (count[0]! < unitInfo[i]!.maxUnits) {
              // See if there is a factory available.
              if (null !== this.findFactory(thing, false)) {
                curTeam = team
                curPriority = proto!.getTemplateInfo()!.m_productionPriority
                curThing = thing
              }
            }
          }
        }
      }
    }
    if (curTeam && curThing) {
      /* We have something to build. */
      const teamQ = new TeamInQueue()
      // Put in front of queue.
      this.prependTo_TeamBuildQueue(teamQ)
      teamQ.m_priorityBuild = false
      teamQ.m_reinforcement = true

      const order = new WorkOrder()
      order.m_thing = curThing
      order.m_factoryID = INVALID_ID
      order.m_numRequired = 1
      order.m_required = true
      // prepend to head of list
      order.m_next = null
      teamQ.m_workOrders = order
      teamQ.m_frameStarted = G.TheGameLogic!.getFrame()
      teamQ.m_team = curTeam

      G.TheScriptEngine!.AppendDebugMessage(`${curTeam.getPrototype()!.getName()} - AutoReinforcing one ${curThing.getName()}`, false)

      // start the creation of a new unit
      const origin = curTeam.getPrototype()!.getTemplateInfo()!.m_homeLocation.clone()
      if (curTeam.getFirstItemIn_TeamMemberList()) {
        origin.set(curTeam.getFirstItemIn_TeamMemberList()!.getPosition()!)
      }
      const unit = curTeam.tryToRecruit(curThing, origin, G.TheAI!.getAiData()!.m_maxRecruitDistance)
      if (unit) {
        order.m_numCompleted = 1

        G.TheScriptEngine!.AppendDebugMessage(`Team '${curTeam.getPrototype()!.getName()}' recruits ${curThing.getName()} from team '${unit.getTeam()!.getPrototype()!.getName()}'`, false)

        unit.setTeam(curTeam)

        teamQ.m_reinforcementID = unit.getID()

        const ai = unit.getAIUpdateInterface()
        if (ai) {
          ai.aiIdle(CMD_FROM_AI)
        }
      } else {
        this.startTraining(order, teamQ.m_priorityBuild, teamQ.m_team.getName())
      }
      this.m_teamDelay = 0
      return true
    }
    return false
  }

  /** Determine the next team to build.  Return true if one was selected. */
  selectTeamToBuild(): boolean {
    // find the highest priority of all teams
    const invalidPri = -99999
    let hiPri = invalidPri
    // collect all teams that are possible to build, and are at the highest priority
    const candidateList1: TeamPrototype[] = []
    for (const t of this.m_player.getPlayerTeams()!) {
      if (this.isAGoodIdeaToBuildTeam(t!)) {
        candidateList1.push(t!)
        const pri = t!.getTemplateInfo()!.m_productionPriority

        if (pri > hiPri) {
          hiPri = pri
        }
      }
    }

    if (this.selectTeamToReinforce(hiPri)) {
      return true
    }

    // check if no team prototypes are valid for production
    if (hiPri === invalidPri) return false

    if (G.TheWritableGlobalData!.m_debugAI) {
      G.TheScriptEngine!.AppendDebugMessage('**AI** Selecting team to build', false)
    }

    // collect all teams that are possible to build, and are at the highest priority
    const candidateList: TeamPrototype[] = []
    let count = 0
    for (const t of candidateList1) {
      if (t.getTemplateInfo()!.m_productionPriority === hiPri) {
        candidateList.push(t)
        count++
      }
    }

    // pick a random team from the hi-priority set
    const which = GameLogicRandomValue(0, count - 1)

    let teamProto: TeamPrototype | null = null
    let i = 0
    for (const t of candidateList) {
      if (i === which) {
        teamProto = t
        break
      }

      i++
    }
    if (teamProto) {
      if (!teamProto.getTemplateInfo()!.m_hasHomeLocation && !this.isSkirmishAI()) {
        G.TheScriptEngine!.AppendDebugMessage(`Error : team '${teamProto.getName()}' has no Home Position (or Origin).`, false)
      }
      // Build it at low priority, as we have selected it automagically.
      this.buildSpecificAITeam(teamProto, false)
      this.m_readyToBuildTeam = false
      this.m_teamTimer = Math.imul(this.m_teamSeconds, LOGICFRAMES_PER_SECOND)
      if (this.m_player.getMoney()!.countMoney() < G.TheAI!.getAiData()!.m_resourcesPoor >>> 0) {
        this.m_teamTimer = REAL_TO_INT(fround(fround(this.m_teamTimer) / G.TheAI!.getAiData()!.m_teamPoorMod))
      } else if (this.m_player.getMoney()!.countMoney() > G.TheAI!.getAiData()!.m_resourcesWealthy >>> 0) {
        this.m_teamTimer = REAL_TO_INT(fround(fround(this.m_teamTimer) / G.TheAI!.getAiData()!.m_teamWealthyMod))
      }
      return true
    }
    return false
  }

  /** Build a specific building. */
  buildSpecificAIBuilding(thingName: string): void {
    G.TheScriptEngine!.AppendDebugMessage(`Error : Solo ai doesn't support BuildSpecificBuilding. '${thingName}' not built.`, false)
  }

  /** Build an upgrade. */
  buildUpgrade(upgrade: string): void {
    const curUpgrade = G.TheUpgradeCenter!.findUpgrade(upgrade)
    if (curUpgrade === null) {
      G.TheScriptEngine!.AppendDebugMessage(`Upgrade ${upgrade} does not exist.  Ignoring request.`, false)
      return
    }
    if (curUpgrade.getUpgradeType() === UpgradeType.UPGRADE_TYPE_OBJECT) {
      G.TheScriptEngine!.AppendDebugMessage(`Player build upgrade: Upgrade ${upgrade} is an object, not a player upgrade.  Ignoring request.`, false)
      return
    }
    // See if it is in progress.
    if (this.m_player.hasUpgradeInProduction(curUpgrade)) {
      G.TheScriptEngine!.AppendDebugMessage(`${KEYNAME(this.m_player.getPlayerNameKey())} already has upgrade ${upgrade} queued.  Ignoring request.`, false)
      return
    }
    // See if it is in progress.
    if (this.m_player.hasUpgradeComplete(curUpgrade)) {
      G.TheScriptEngine!.AppendDebugMessage(`${KEYNAME(this.m_player.getPlayerNameKey())} already has upgrade ${upgrade} completed.  Ignoring request.`, false)
      return
    }

    // No money.
    if (G.TheUpgradeCenter!.canAffordUpgrade(this.m_player, curUpgrade) === false) {
      G.TheScriptEngine!.AppendDebugMessage(`${KEYNAME(this.m_player.getPlayerNameKey())} lacks money to build upgrade ${upgrade} at this time.  Ignoring request.`, false)
      return
    }
    // Find a production queue.
    for (let info = this.m_player.getBuildList(); info; info = info.getNext()) {
      const factory = G.TheGameLogic!.findObjectByID(info.getObjectID())
      if (factory) {
        if (factory.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) continue
        if (factory.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_SOLD)) continue
        let canUpgradeHere = false
        const commandSet = G.TheControlBar!.findCommandSet(factory.getCommandSetString())
        if (commandSet === null) continue
        for (let j = 0; j < MAX_COMMANDS_PER_SET; j++) {
          // Get the command button.
          const commandButton = commandSet.getCommandButton(j)
          if (commandButton === null) continue
          if (commandButton.getName() === '') continue
          if (commandButton.getUpgradeTemplate() === null) continue
          if (commandButton.getUpgradeTemplate()!.getUpgradeName() === curUpgrade.getUpgradeName()) {
            canUpgradeHere = true
          }
        }
        if (!canUpgradeHere) continue
        const pu = factory.getProductionUpdateInterface()
        // If it doesn't produce, continue.
        if (!pu) continue
        // Try to queue it.
        if (pu.queueUpgrade(curUpgrade)) {
          G.TheScriptEngine!.AppendDebugMessage(`${KEYNAME(this.m_player.getPlayerNameKey())} queues ${curUpgrade.getUpgradeName()} at ${factory.getTemplate()!.getName()}`, false)
          return
        }
      }
    }

    G.TheScriptEngine!.AppendDebugMessage(`${KEYNAME(this.m_player.getPlayerNameKey())} lacks factory to build upgrade ${upgrade} at this time.  Ignoring request.`, false)
  }

  /** Build a supply center near a supply source with minimumCash or more resources. */
  buildBySupplies(minimumCash: number, thingName: string): void {
    const tTemplate = G.TheThingFactory!.findTemplate(thingName)
    if (!tTemplate) return

    let bestSupplyWarehouse = this.findSupplyCenter(minimumCash)
    if (!tTemplate.isKindOf(KindOfType.KINDOF_CASH_GENERATOR)) {
      // Build by the current warehouse.
      const curWarehouse = G.TheGameLogic!.findObjectByID(this.m_curWarehouseID)
      if (curWarehouse) {
        bestSupplyWarehouse = curWarehouse
      }
    }

    if (bestSupplyWarehouse) {
      const location = bestSupplyWarehouse.getPosition()!.clone()
      // offset back towards the base.
      const offset = new Coord2D()
      offset.x = fround(location.x - this.m_baseCenter.x)
      offset.y = fround(location.y - this.m_baseCenter.y)
      offset.normalize()
      let radius = 3 * PATHFIND_CELL_SIZE_F
      if (!tTemplate.isKindOf(KindOfType.KINDOF_CASH_GENERATOR)) {
        // It's probably a defensive structure - build towards the enemy.
        const bounds = new Region2D()
        const enemyNdx = G.TheScriptEngine!.getSkirmishEnemyPlayer()!.getPlayerIndex()
        AIPlayer.getPlayerStructureBounds(bounds, enemyNdx)
        offset.x = fround(location.x - fround(fround(bounds.lo.x + bounds.hi.x) * 0.5))
        offset.y = fround(location.y - fround(fround(bounds.lo.y + bounds.hi.y) * 0.5))
        offset.normalize()
        radius = bestSupplyWarehouse.getGeometryInfo().getBoundingCircleRadius()
      }
      location.x = fround(location.x - fround(offset.x * radius))
      location.y = fround(location.y - fround(offset.y * radius))
      const angle = tTemplate.getPlacementViewAngle()

      // validate the the position to build at is valid
      let valid = false
      const newPos = location.clone()
      if (G.TheBuildAssistant!.isLocationLegalToBuild(location, tTemplate, angle, NO_OBJECT_OVERLAP, null, this.m_player) !== LBC_OK) {
        // Warn.
        const warehouseLocation = bestSupplyWarehouse.getPosition()!
        G.TheScriptEngine!.AppendDebugMessage(format(' %s - buildBySupplies unable to place near dock at (%.2f,%.2f).  Attempting to adjust position.', tTemplate.getName(), warehouseLocation.x, warehouseLocation.y), false)
        // try to fix.
        // Wiggle it a little :)
        for (let posOffset = 0; posOffset < 2 * SUPPLY_CENTER_CLOSE_DIST; posOffset = fround(posOffset + 2 * PATHFIND_CELL_SIZE_F)) {
          const offset = fround(posOffset / 2)
          let xPos: number, yPos: number
          yPos = fround(location.y - offset)
          for (xPos = fround(location.x - offset); xPos <= fround(location.x + offset); xPos = fround(xPos + PATHFIND_CELL_SIZE_F)) {
            newPos.x = xPos
            newPos.y = yPos
            valid = G.TheBuildAssistant!.isLocationLegalToBuild(newPos, tTemplate, angle, CLEAR_PATH | TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, null, this.m_player) === LBC_OK
            if (valid) break
            newPos.y = fround(yPos + posOffset)
            valid = G.TheBuildAssistant!.isLocationLegalToBuild(newPos, tTemplate, angle, CLEAR_PATH | TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, null, this.m_player) === LBC_OK
            if (valid && !RTS.GENERALS) break // Generals goes on, and the last place on the line counts.
          }
          if (valid) break
          xPos = fround(location.x - offset)
          for (yPos = fround(location.y - offset); yPos <= fround(location.y + offset); yPos = fround(yPos + PATHFIND_CELL_SIZE_F)) {
            newPos.x = xPos
            newPos.y = yPos
            valid = G.TheBuildAssistant!.isLocationLegalToBuild(newPos, tTemplate, angle, CLEAR_PATH | TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, null, this.m_player) === LBC_OK
            if (valid) break
            newPos.x = fround(xPos + posOffset)
            valid = G.TheBuildAssistant!.isLocationLegalToBuild(newPos, tTemplate, angle, CLEAR_PATH | TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, null, this.m_player) === LBC_OK
            if (valid && !RTS.GENERALS) break // Generals goes on, and the last place on the line counts.
          }
          if (valid) break
        }
      }
      if (valid) {
        location.set(newPos)
      }
      G.TheTerrainVisual!.removeAllBibs() // isLocationLegalToBuild adds bib feedback, turn it off.  jba.
      location.z = 0 // All build list locations are ground relative.
      this.m_player.addToPriorityBuildList(thingName, location, angle)
      this.m_curWarehouseID = bestSupplyWarehouse.getID()
    }
  }

  /** Calculates the closest construction zone location based on a template. */
  calcClosestConstructionZoneLocation(constructTemplate: ThingTemplate | null, location: Coord3D | null): boolean {
    if (!constructTemplate || !location) {
      return false
    }

    let success = false

    const angle = constructTemplate.getPlacementViewAngle()

    // validate the the position to build at is valid
    let valid = false // It stays false where the first place is good, so that this fails there.
    const newPos = location.clone()
    if (G.TheBuildAssistant!.isLocationLegalToBuild(location, constructTemplate, angle, NO_OBJECT_OVERLAP, null, this.m_player) !== LBC_OK) {
      // Warn.
      G.TheScriptEngine!.AppendDebugMessage(`${constructTemplate.getName()} - calcClosestConstructionZoneLocation unable to place.  Attempting to adjust position.`, false)
      // try to fix.
      // Wiggle it a little :)
      for (let posOffset = 0; posOffset < 2 * SUPPLY_CENTER_CLOSE_DIST; posOffset = fround(posOffset + 2 * PATHFIND_CELL_SIZE_F)) {
        const offset = fround(posOffset / 2)
        let xPos: number, yPos: number
        yPos = fround(location.y - offset)
        for (xPos = fround(location.x - offset); xPos <= fround(location.x + offset); xPos = fround(xPos + PATHFIND_CELL_SIZE_F)) {
          newPos.x = xPos
          newPos.y = yPos
          valid = G.TheBuildAssistant!.isLocationLegalToBuild(newPos, constructTemplate, angle, CLEAR_PATH | TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, null, this.m_player) === LBC_OK
          if (valid) break

          newPos.y = fround(yPos + posOffset)
          valid = G.TheBuildAssistant!.isLocationLegalToBuild(newPos, constructTemplate, angle, CLEAR_PATH | TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, null, this.m_player) === LBC_OK
        }

        if (valid) break

        xPos = fround(location.x - offset)
        for (yPos = fround(location.y - offset); yPos <= fround(location.y + offset); yPos = fround(yPos + PATHFIND_CELL_SIZE_F)) {
          newPos.x = xPos
          newPos.y = yPos
          valid = G.TheBuildAssistant!.isLocationLegalToBuild(newPos, constructTemplate, angle, CLEAR_PATH | TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, null, this.m_player) === LBC_OK
          if (valid) break

          newPos.x = fround(xPos + posOffset)
          valid = G.TheBuildAssistant!.isLocationLegalToBuild(newPos, constructTemplate, angle, CLEAR_PATH | TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, null, this.m_player) === LBC_OK
        }

        if (valid) break
      }
    }
    if (valid) {
      // We succeeded in calculating the best position.
      location.set(newPos)
      success = true
    } else {
      // We failed to calculate a position, so zero out the position.
      location.zero()
      success = false
    }

    G.TheTerrainVisual!.removeAllBibs() // isLocationLegalToBuild adds bib feedback, turn it off.  jba.

    return success
  }

  /** Build a specific building nearest specified team. */
  buildSpecificBuildingNearestTeam(thingName: string, team: Team | null): void {
    const tTemplate = G.TheThingFactory!.findTemplate(thingName)

    if (!tTemplate || !team) {
      // Assert will already happen in the failed findTemplate call.
      return
    }

    // From the team's location, find the most valid build location.
    const location = team.getEstimateTeamPosition()
    if (!location) {
      return
    }

    const angle = tTemplate.getPlacementViewAngle()

    // validate the the position to build at is valid
    let valid = false // As above: where the first place is good, nothing is built.
    const newPos = location.clone()
    if (G.TheBuildAssistant!.isLocationLegalToBuild(location, tTemplate, angle, NO_OBJECT_OVERLAP, null, this.m_player) !== LBC_OK) {
      // Warn.
      G.TheScriptEngine!.AppendDebugMessage(`${tTemplate.getName()} - buildSpecificBuildingNearestTeam unable to place.  Attempting to adjust position.`, false)
      // try to fix.
      // Wiggle it a little :)
      for (let posOffset = 0; posOffset < 2 * SUPPLY_CENTER_CLOSE_DIST; posOffset = fround(posOffset + 2 * PATHFIND_CELL_SIZE_F)) {
        const offset = fround(posOffset / 2)
        let xPos: number, yPos: number
        yPos = fround(location.y - offset)
        for (xPos = fround(location.x - offset); xPos <= fround(location.x + offset); xPos = fround(xPos + PATHFIND_CELL_SIZE_F)) {
          newPos.x = xPos
          newPos.y = yPos
          valid = G.TheBuildAssistant!.isLocationLegalToBuild(newPos, tTemplate, angle, CLEAR_PATH | TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, null, this.m_player) === LBC_OK
          if (valid) break

          newPos.y = fround(yPos + posOffset)
          valid = G.TheBuildAssistant!.isLocationLegalToBuild(newPos, tTemplate, angle, CLEAR_PATH | TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, null, this.m_player) === LBC_OK
        }

        if (valid) break

        xPos = fround(location.x - offset)
        for (yPos = fround(location.y - offset); yPos <= fround(location.y + offset); yPos = fround(yPos + PATHFIND_CELL_SIZE_F)) {
          newPos.x = xPos
          newPos.y = yPos
          valid = G.TheBuildAssistant!.isLocationLegalToBuild(newPos, tTemplate, angle, CLEAR_PATH | TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, null, this.m_player) === LBC_OK
          if (valid) break

          newPos.x = fround(xPos + posOffset)
          valid = G.TheBuildAssistant!.isLocationLegalToBuild(newPos, tTemplate, angle, CLEAR_PATH | TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, null, this.m_player) === LBC_OK
        }

        if (valid) break
      }
    }
    if (valid) {
      newPos.z = 0 // All build list locations are ground relative.
      this.m_player.addToPriorityBuildList(thingName, newPos, angle)
    }

    G.TheTerrainVisual!.removeAllBibs() // isLocationLegalToBuild adds bib feedback, turn it off.  jba.
  }

  /** Find a supply center we haven't built a supply depot near yet. */
  findSupplyCenter(minimumCash: number): Object | null {
    let bestSupplyWarehouse: Object | null = null
    let bestDistSqr = 0
    const enemyCenter = new Coord3D()
    const enemy = this.getAiEnemy()
    if (enemy) {
      const bounds = new Region2D()
      AIPlayer.getPlayerStructureBounds(bounds, enemy.getPlayerIndex())
      enemyCenter.set_Real_Real_Real(fround(fround(bounds.lo.x + bounds.hi.x) * 0.5), fround(fround(bounds.lo.y + bounds.hi.y) * 0.5), 0)
    }

    do {
      for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
        if (!obj.isKindOf(KindOfType.KINDOF_STRUCTURE)) continue
        if (!obj.isKindOf(KindOfType.KINDOF_SUPPLY_SOURCE)) continue
        const warehouseModule = obj.findUpdateModule(key_warehouseUpdate.key()) as SupplyWarehouseDockUpdate | null
        if (warehouseModule) {
          const availableCash = Math.imul(warehouseModule.getBoxesStored(), G.TheWritableGlobalData!.m_baseValuePerSupplyBox)
          if (availableCash < minimumCash) continue
          if (this.m_player.getRelationship(obj.getTeam()) === Relationship.ENEMIES) {
            continue
          }

          // Make sure we don't have a supply center near it.
          const center = obj.getPosition()!.clone()
          const radius = fround(SUPPLY_CENTER_CLOSE_DIST + obj.getGeometryInfo().getBoundingCircleRadius())

          const f1 = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_CASH_GENERATOR), KINDOFMASK_NONE)
          const f2 = new PartitionFilterPlayer(this.m_player, true) // Only find your own units.
          const filterMapStatus = new PartitionFilterOnMap()

          const filters = [f1, f2, filterMapStatus]

          const supplyCenter = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(center, radius, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, filters)
          if (supplyCenter) {
            // We already have a supply center.
            continue
          }

          let dx = fround(obj.getPosition()!.x - this.m_baseCenter.x)
          let dy = fround(obj.getPosition()!.y - this.m_baseCenter.y)
          const distSqr = fround(fround(dx * dx) + fround(dy * dy))
          if (enemy) {
            // make sure this isn't closer to our enemy than us.
            dx = fround(obj.getPosition()!.x - enemyCenter.x)
            dy = fround(obj.getPosition()!.y - enemyCenter.y)
            if (distSqr * 0.4 > fround(fround(fround(dx * dx) + fround(dy * dy)) * fround(0.6))) {
              // closer than 60/40 to enemy than to us, probably not a good candidate for expansion.
              continue
            }
          }

          if (bestSupplyWarehouse === null) {
            bestSupplyWarehouse = obj
            bestDistSqr = distSqr
          } else if (bestDistSqr > distSqr) {
            bestSupplyWarehouse = obj
            bestDistSqr = distSqr
          }
        }
      }
      if (bestSupplyWarehouse) break
      minimumCash = (minimumCash / 2) | 0
    } while (minimumCash > 100)

    return bestSupplyWarehouse
  }

  /** Build a base defense. */
  buildAIBaseDefense(_flank: boolean): void {
    G.TheScriptEngine!.AppendDebugMessage("Error : Solo ai doesn't support buildAIBaseDefense. '", false)
  }

  /** Build a base defense. */
  buildAIBaseDefenseStructure(_thingName: string, _flank: boolean): void {
    G.TheScriptEngine!.AppendDebugMessage("Error : Solo ai doesn't support buildAIBaseDefenseStructure. '", false)
  }

  /** Solo AI attacks based on scripting.  Only skirmish auto-acquires an enemy at this point.  jba. */
  isSkirmishAI(): boolean { return false }
  getAiEnemy(): Player | null { return null }
  checkBridges(_unit: Object | null, _way: Waypoint | null): boolean { return false }

  /** Repair a bridge or other structure. */
  repairStructure(structure: ObjectID): void {
    const structureObj = G.TheGameLogic!.findObjectByID(structure)
    if (structureObj === null) return
    if (structureObj.getBodyModule() === null) return
    // If the structure is not noticably damaged, don't bother.
    const structureState = structureObj.getBodyModule()!.getDamageState()
    if (structureState === BodyDamageType.BODY_PRISTINE) {
      return
    }
    for (let i = 0; i < this.m_structuresInQueue; i++) {
      if (this.m_structuresToRepair[i] === structureObj.getID()) {
        return
      }
    }
    if (this.m_structuresInQueue === AIPlayer_MAX_STRUCTURES_TO_REPAIR) {
      return
    }
    this.m_structuresToRepair[this.m_structuresInQueue] = structureObj.getID()
    this.m_structuresInQueue++
  }

  /** select a skillset for the player. */
  selectSkillset(skillset: number): void {
    this.m_skillsetSelector = skillset
  }

  /** Do per frame work (if any) repairing bridges. */
  updateBridgeRepair(): void {
    if (this.m_structuresInQueue === 0) return
    // Check once a second.
    this.m_bridgeTimer--
    if (this.m_bridgeTimer > 0) return
    this.m_bridgeTimer = LOGICFRAMES_PER_SECOND
    let bridgeObj: Object | null = null
    while (bridgeObj === null && this.m_structuresInQueue > 0) {
      bridgeObj = G.TheGameLogic!.findObjectByID(this.m_structuresToRepair[0]!)
      if (bridgeObj === null) {
        for (let i = 0; i < this.m_structuresInQueue - 1; i++) {
          this.m_structuresToRepair[i] = this.m_structuresToRepair[i + 1]!
        }
        this.m_structuresInQueue--
      }
    }
    if (this.m_structuresInQueue === 0) return

    // Got a bridge to repair.
    let dozer: Object | null = null
    const bridgePos = bridgeObj!.getPosition()!.clone()
    const bridgeState = bridgeObj!.getBodyModule()!.getDamageState()
    if (this.m_repairDozer === INVALID_ID) {
      this.m_dozerIsRepairing = false
      // Need a dozer.
      if (this.m_dozerQueuedForRepair) {
        return // we're waiting for one.
      }
      dozer = this.findDozer(bridgePos)
      if (dozer) {
        this.m_repairDozer = dozer.getID()
        this.m_repairDozerOrigin.set(dozer.getPosition()!)
        dozer.getAI()!.aiRepair(bridgeObj, CMD_FROM_AI)
        this.m_dozerIsRepairing = true
        return
      }
      this.queueDozer()
      this.m_dozerQueuedForRepair = true
      return
    }

    dozer = G.TheGameLogic!.findObjectByID(this.m_repairDozer)
    if (dozer === null) {
      this.m_repairDozer = INVALID_ID // we got killed.
      this.m_bridgeTimer = 0
      return // Just try to find a dozer next frame.
    }

    const dozerAI = dozer.getAI()!.getDozerAIInterface()
    if (dozerAI === null) {
      return
    }
    if (this.m_dozerIsRepairing) {
      if (!dozerAI.isAnyTaskPending()) {
        // should be done repairing.
        if (bridgeState === BodyDamageType.BODY_PRISTINE) {
          // we're done.
          for (let i = 0; i < this.m_structuresInQueue - 1; i++) {
            this.m_structuresToRepair[i] = this.m_structuresToRepair[i + 1]!
          }
          this.m_structuresInQueue--
          this.m_dozerIsRepairing = false
          if (this.m_structuresInQueue === 0) {
            // Go home.
            const pos = this.m_baseCenter.clone()
            if (!this.m_baseCenterSet) {
              pos.set(this.m_repairDozerOrigin)
            }
            const ai = dozer.getAI()!
            G.TheAI!.pathfinder()!.adjustToPossibleDestination(dozer, ai.getLocomotorSet(), pos)
            dozer.getAI()!.aiMoveToPosition(pos, CMD_FROM_AI)
            return
          }
        }
      } else {
        // dozer should be working on the bridge.
        return
      }
    }
    dozer.getAI()!.aiRepair(bridgeObj, CMD_FROM_AI)
    this.m_dozerIsRepairing = true
  }

  /** Build a specific team.  If priorityBuild, put at front of queue with priority set. */
  buildSpecificAITeam(teamProto: TeamPrototype | null, priorityBuild: boolean): void {
    //
    // Create "Team in queue" based on team population
    //
    if (teamProto) {
      if (!this.m_player.getCanBuildUnits()) {
        G.TheScriptEngine!.AppendDebugMessage(`Can't build team '${teamProto.getName()}' because build units is disabled.`, false)
        return
      }
      if (priorityBuild && teamProto.getIsSingleton()) {
        const singletonTeam = G.TheTeamFactory!.findTeam(teamProto.getName())
        if (singletonTeam && singletonTeam.hasAnyObjects()) {
          G.TheScriptEngine!.AppendDebugMessage("Unable to build singleton team '' because team already exists.", false)
          return
        }
      }
      // Check & make sure we have factories.
      const needMoney = ref(false)
      if (!this.isPossibleToBuildTeam(teamProto, false, needMoney)) {
        if (needMoney.value) {
          // Queue it up anyway.
          G.TheScriptEngine!.AppendDebugMessage(`Note - queueing team '${teamProto.getName()}' but there is enough money.`, false)
        } else {
          // Tech tree doesn't work.
          G.TheScriptEngine!.AppendDebugMessage(`Unable to build team '${teamProto.getName()}' because required factories/tech don't exist.`, false)
          return
        }
      }
      const unitInfo = teamProto.getTemplateInfo()!.m_unitsInfo
      let orders: WorkOrder | null = null
      // Queue up optional units.
      for (let i = 0; i < teamProto.getTemplateInfo()!.m_numUnitsInfo; i++) {
        const thing = G.TheThingFactory!.findTemplate(unitInfo[i]!.unitThingName)
        if (thing) {
          const count = unitInfo[i]!.maxUnits - unitInfo[i]!.minUnits
          if (count > 0) {
            const order = new WorkOrder()
            order.m_thing = thing
            order.m_factoryID = INVALID_ID
            order.m_numRequired = count
            // prepend to head of list
            order.m_next = orders
            orders = order
          }
        }
      }
      // Queue up required units.
      for (let i = 0; i < teamProto.getTemplateInfo()!.m_numUnitsInfo; i++) {
        const thing = G.TheThingFactory!.findTemplate(unitInfo[i]!.unitThingName)
        if (thing) {
          const count = unitInfo[i]!.minUnits
          const order = new WorkOrder()
          order.m_thing = thing
          order.m_factoryID = INVALID_ID
          order.m_numRequired = count
          order.m_required = true
          // prepend to head of list
          order.m_next = orders
          orders = order
        }
      }
      if (orders) {
        /* We have something to build. */
        const team = new TeamInQueue()
        if (priorityBuild) {
          // Put in front of queue.
          this.prependTo_TeamBuildQueue(team)
          team.m_priorityBuild = true
        } else {
          // Put in back of queue.
          this.reverse_TeamBuildQueue()
          this.prependTo_TeamBuildQueue(team)
          this.reverse_TeamBuildQueue()
          team.m_priorityBuild = false
        }
        team.m_workOrders = orders
        team.m_frameStarted = G.TheGameLogic!.getFrame()
        // create inactive team to place members into as they are built
        // when team is complete, the team is activated
        team.m_team = G.TheTeamFactory!.createInactiveTeam(teamProto.getName())
        G.TheScriptEngine!.AppendDebugMessage(`${teamProto.getName()} - starting team build.`, false)
        this.m_teamDelay = 0
        if (team.m_team!.getPrototype()!.getTemplateInfo()!.m_executeActions) {
          const script = G.TheScriptEngine!.findScriptByName(team.m_team!.getPrototype()!.getTemplateInfo()!.m_productionCondition)
          if (script && script.getAction()) {
            G.TheScriptEngine!.friend_executeAction(script.getAction(), team.m_team)
          }
        }
      } else {
        if (G.TheWritableGlobalData!.m_debugAI) {
          G.TheScriptEngine!.AppendDebugMessage(`${teamProto.getName()} - contains 0 buildable units.`, false)
        }
      }
    }
  }

  /** Recruit a specific team, within the specific radius of the home position. */
  recruitSpecificAITeam(teamProto: TeamPrototype | null, recruitRadius: number): void {
    if (recruitRadius < 1) recruitRadius = 99999
    //
    // Create "Team in queue" based on team population
    //
    if (teamProto) {
      if (teamProto.getIsSingleton()) {
        const singletonTeam = G.TheTeamFactory!.findTeam(teamProto.getName())
        if (singletonTeam && singletonTeam.hasAnyObjects()) {
          G.TheScriptEngine!.AppendDebugMessage("Unable to recruit singleton team '' because team already exists.", false)
          return
        }
      }
      if (!teamProto.getTemplateInfo()!.m_hasHomeLocation && !this.isSkirmishAI()) {
        G.TheScriptEngine!.AppendDebugMessage(`Error : team '${teamProto.getName()}' has no Home Position (or Origin).`, false)
      }
      // create inactive team to place members into as they are built
      // when team is complete, the team is activated
      const theTeam = G.TheTeamFactory!.createInactiveTeam(teamProto.getName())!
      G.TheScriptEngine!.AppendDebugMessage(`${teamProto.getName()} - Recruiting.`, false)
      const unitInfo = teamProto.getTemplateInfo()!.m_unitsInfo
      let unitsRecruited = 0
      // Recruit.
      for (let i = 0; i < teamProto.getTemplateInfo()!.m_numUnitsInfo; i++) {
        const thing = G.TheThingFactory!.findTemplate(unitInfo[i]!.unitThingName)
        if (thing) {
          let count = unitInfo[i]!.maxUnits
          while (count > 0) {
            const unit = theTeam.tryToRecruit(thing, teamProto.getTemplateInfo()!.m_homeLocation, recruitRadius)
            if (unit) {
              unitsRecruited++

              G.TheScriptEngine!.AppendDebugMessage(`Team '${theTeam.getPrototype()!.getName()}' recruits ${thing.getName()} from team '${unit.getTeam()!.getPrototype()!.getName()}'`, false)

              unit.setTeam(theTeam)

              const ai = unit.getAIUpdateInterface()
              if (ai) {
                ai.aiMoveToPosition(teamProto.getTemplateInfo()!.m_homeLocation, CMD_FROM_AI)
              }
            } else {
              break
            }
            count--
          }
        }
      }
      if (unitsRecruited > 0) {
        /* We have something to build. */
        const team = new TeamInQueue()
        // Put in front of queue.
        this.prependTo_TeamReadyQueue(team)
        team.m_priorityBuild = false
        team.m_workOrders = null
        team.m_frameStarted = G.TheGameLogic!.getFrame()
        team.m_team = theTeam
        G.TheScriptEngine!.AppendDebugMessage(`${teamProto.getName()} - Finished recruiting.`, false)
      } else {
        // disband.
        if (!theTeam.getPrototype()!.getIsSingleton()) {
          theTeam.destroy()
        }
        G.TheScriptEngine!.AppendDebugMessage(`${teamProto.getName()} - Recruited 0 units, disbanding.`, false)
      }
    }
  }

  /** Train our teams. */
  processTeamBuilding(): void {
    // select a new team
    if (this.selectTeamToBuild()) {
      this.queueUnits()
    }
  }

  /** Check the team build list, & queue up units at any idle factories. */
  queueUnits(): void {
    this.queueSupplyTruck()

    // For each member of the current team to build, try to find a faction building to build it.
    //
    for (let team = this.getFirstItemIn_TeamBuildQueue(); team; team = team.dlink_next_TeamBuildQueue()) {
      for (let order = team.m_workOrders; order; order = order.m_next) {
        // check if there is a unit on the map that we can steal (recruit) instead of building
        // @todo: Should this try to alter the home location of the recruiting area to
        // the center of the team, or to the home area of this player?
        const home = team.m_team!.getPrototype()!.getTemplateInfo()!.m_homeLocation.clone()
        let hasHome = false
        if (team.m_team!.getPrototype()!.getTemplateInfo()!.m_hasHomeLocation) {
          hasHome = true
        } else {
          hasHome = this.getBaseCenter(home)
        }
        while (order.isWaitingToBuild()) {
          const unit = team.m_team!.tryToRecruit(order.m_thing, home, G.TheAI!.getAiData()!.m_maxRecruitDistance)
          if (unit) {
            order.m_numCompleted++

            G.TheScriptEngine!.AppendDebugMessage(`Team '${team.m_team!.getPrototype()!.getName()}' recruits ${order.m_thing!.getName()} from team '${unit.getTeam()!.getPrototype()!.getName()}'`, false)

            unit.setTeam(team.m_team)

            const ai = unit.getAIUpdateInterface()!
            if (hasHome) {
              ai.aiMoveToPosition(home, CMD_FROM_AI)
            } else {
              ai.aiIdle(CMD_FROM_AI) // stop, you've been recruited.
            }
          } else {
            break
          }
        }
        if (order.isWaitingToBuild()) {
          // start the creation of a new unit
          this.startTraining(order, team.m_priorityBuild, team.m_team!.getName())
        } else {
          // we are under construction, verify our factory still exists
          order.validateFactory(this.m_player)
        }
      }
    }
  }

  /** See if it's time to build another base building. */
  doBaseBuilding(): void {
    if (this.m_player.getCanBuildBase()) {
      // See if we are ready to start trying a structure.
      if (!this.m_readyToBuildStructure) {
        this.m_structureTimer--
        if (this.m_structureTimer <= 0) {
          this.m_readyToBuildStructure = true
          this.m_buildDelay = 0
        }
      }
      // This timer is to keep from banging on the logic each frame.  If something interesting
      // happens, like a building is added or a unit finished, the timers are shortcut.
      this.m_buildDelay--
      if (this.m_buildDelay < 1) {
        if (this.m_readyToBuildStructure) {
          this.processBaseBuilding()
        }
        if (this.m_buildDelay < 1) { // processBaseBuilding may reset m_buildDelay.
          this.m_buildDelay = 2 * LOGICFRAMES_PER_SECOND // check again in 2 seconds.
        }
        // Note that this timer gets shortcut when a building is completed.
      }
    }
  }

  /** See if any ready teams have finished moving to the rally point. */
  checkReadyTeams(): void {
    // See if any ready teams are gathered at their rally point
    for (let team = this.getFirstItemIn_TeamReadyQueue(); team; team = team && team.dlink_next_TeamReadyQueue()) {
      // If 60 seconds passed, start anyway.
      const timeExpired = (team.m_frameStarted + 60 * LOGICFRAMES_PER_SECOND) >>> 0 < G.TheGameLogic!.getFrame()
      let allIdle = true
      let anyIdle = false
      if (team.m_reinforcement) {
        const obj = G.TheGameLogic!.findObjectByID(team.m_reinforcementID)
        if (obj && obj.getAIUpdateInterface()) {
          allIdle = obj.getAIUpdateInterface()!.isIdle()
          anyIdle = allIdle
        }
      } else {
        allIdle = team.m_team!.isIdle()
        for (let obj = team.m_team!.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
          if (obj.getAI() && obj.getAI()!.isIdle()) {
            anyIdle = true
          }
        }
      }
      if (anyIdle && team.m_team!.getPrototype()!.getTemplateInfo()!.m_executeActions) {
        const script = G.TheScriptEngine!.findScriptByName(team.m_team!.getPrototype()!.getTemplateInfo()!.m_productionCondition)
        if (script && script.getAction()) {
          // we have a start action.  So don't wait for allIdle as the team may be guarding.
          allIdle = true
        }
      }
      if (timeExpired) allIdle = true
      if (allIdle) {
        if (!team.m_sentToStartLocation) {
          team.m_sentToStartLocation = true
        }
        // Start the team up.
        this.removeFrom_TeamReadyQueue(team)
        if (team.m_reinforcement) {
          const obj = G.TheGameLogic!.findObjectByID(team.m_reinforcementID)
          if (obj && obj.getAIUpdateInterface()) {
            obj.getAIUpdateInterface()!.joinTeam()
          }
        } else {
          // mark our completed team as "active" - this will invoke any OnCreate scripts, etc.
          team.m_team!.setActive()
          if (this.isSkirmishAI()) {
            G.TheScriptEngine!.clearTeamFlags()
          }
          if (G.TheWritableGlobalData!.m_debugAI) {
            G.TheScriptEngine!.AppendDebugMessage(`${team.m_team!.getPrototype()!.getName()} - team activated.`, false)
          }
        }
        team.destroy()
        team = this.getFirstItemIn_TeamReadyQueue()
      }
    }
  }

  /** See if any queued teams have finished building, or have run out of time. */
  checkQueuedTeams(): void {
    // See if any teams are expired.
    for (let team = this.getFirstItemIn_TeamBuildQueue(); team; team = team && team.dlink_next_TeamBuildQueue()) {
      if (team.isBuildTimeExpired()) {
        if (team.isMinimumBuilt()) {
          if (team.areBuildsComplete()) {
            // Move to ready queue
            this.removeFrom_TeamBuildQueue(team)
            this.prependTo_TeamReadyQueue(team)
          } else {
            continue
          }
        } else {
          // Disband.
          this.removeFrom_TeamBuildQueue(team)
          team.disband()
          team.destroy()
          if (this.isSkirmishAI()) {
            G.TheScriptEngine!.clearTeamFlags()
          }
        }
        team = this.getFirstItemIn_TeamBuildQueue()
      }
    }

    // See if any teams are ready.
    for (let team = this.getFirstItemIn_TeamBuildQueue(); team; team = team && team.dlink_next_TeamBuildQueue()) {
      if (team.isAllBuilt()) {
        // Move to ready queue
        this.removeFrom_TeamBuildQueue(team)
        this.prependTo_TeamReadyQueue(team)
        team = this.getFirstItemIn_TeamBuildQueue()
        continue
      }
      let anyIdle = false
      for (let obj = team.m_team!.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
        if (obj.getAI() && obj.getAI()!.isIdle()) {
          anyIdle = true
        }
      }
      if (anyIdle) {
        if (team.m_team!.getPrototype()!.getTemplateInfo()!.m_executeActions) {
          const script = G.TheScriptEngine!.findScriptByName(team.m_team!.getPrototype()!.getTemplateInfo()!.m_productionCondition)
          if (script) {
            G.TheScriptEngine!.friend_executeAction(script.getAction(), team.m_team)
          }
        }
      }
    }
  }

  /** See if it is time to start another ai team building. */
  doTeamBuilding(): void {
    // See if any teams are expired.
    if (this.m_player.getCanBuildUnits()) {
      // See if we are ready to start trying a team.
      if (!this.m_readyToBuildTeam) {
        this.m_teamTimer--
        if (this.m_teamTimer <= 0) {
          this.m_readyToBuildTeam = true
          this.m_teamDelay = 0
        }
      }

      // This timer is to keep from banging on the logic each frame.  If something interesting
      // happens, like a building is added or a unit finished, the timers are shortcut.
      this.m_teamDelay--
      if (this.m_teamDelay < 1) {
        this.queueUnits() // update the queues.
        if (this.m_readyToBuildTeam) {
          this.processTeamBuilding()
        }
        this.m_teamDelay = 5 * LOGICFRAMES_PER_SECOND // check again in 5 seconds.
        // Note that this timer gets shortcut when a unit or building is completed.
      }
    }
  }

  /** See if it is time to start another upgrade or skill building. */
  doUpgradesAndSkills(): void {
    if (G.TheGameLogic!.getFrame() < 2) {
      // can't do updates on the first few frames
      return
    }

    const checkScience = this.m_player.getSciencePurchasePoints() > 0
    if (!checkScience) {
      return
    }
    let sideInfo = G.TheAI!.getAiData()!.m_sideInfo
    while (sideInfo) {
      if (sideInfo.m_side === this.m_player.getSide()) {
        break
      }
      sideInfo = sideInfo.m_next
    }
    if (sideInfo === null) return

    if (this.m_skillsetSelector === INVALID_SKILLSET_SELECTION) {
      let limit = 0
      // Pick randomly among the skillsets that have skills.
      // Designers sometimes only define skillset 1 & 2, or some such.  jba.
      if (sideInfo.m_skillSet2.m_numSkills > 0) {
        limit = 1
        if (sideInfo.m_skillSet3.m_numSkills > 0) {
          limit = 2
          if (sideInfo.m_skillSet4.m_numSkills > 0) {
            limit = 3
            if (sideInfo.m_skillSet5.m_numSkills > 0) {
              limit = 4
            }
          }
        }
      }
      if (this.isSkirmishAI()) {
        this.m_skillsetSelector = GameLogicRandomValue(0, limit)
      } else {
        this.m_skillsetSelector = 0 // Non-skirmish default to 0.  jba.
      }
    }

    // SKILLS
    if (this.m_player.getSciencePurchasePoints() > 0) {
      let skillset: TSkillSet
      switch (this.m_skillsetSelector) {
        default:
        case 0: skillset = sideInfo.m_skillSet1; break
        case 1: skillset = sideInfo.m_skillSet2; break
        case 2: skillset = sideInfo.m_skillSet3; break
        case 3: skillset = sideInfo.m_skillSet4; break
        case 4: skillset = sideInfo.m_skillSet5; break
      }
      for (let i = 0; i < skillset.m_numSkills; i++) {
        const science = skillset.m_skills[i]!
        if (this.m_player.isCapableOfPurchasingScience(science)) {
          if (this.m_player.attemptToPurchaseScience(science)) {
            G.TheScriptEngine!.AppendDebugMessage(`${KEYNAME(this.m_player.getPlayerNameKey())} purchases from SkillSet${String.fromCharCode(49 + this.m_skillsetSelector)} ${G.TheScienceStore!.getInternalNameForScience(science)}.`, false)
          }
        }
      }
    }
  }

  /** Perform computer-controlled player AI */
  update(): void {
    this.doBaseBuilding() // See if it's time to build another building.

    this.checkReadyTeams() // See if any teams are ready to start.

    this.checkQueuedTeams() // See if any teams are complete.

    this.doTeamBuilding() // See if it's time to start another team.

    this.doUpgradesAndSkills() // See if it's time to build an upgrade or buy a skill.

    this.updateBridgeRepair() // Handle any bridge repairs.
  }

  /** Find any things that build stuff & add them to the build list.  Then build any initially built buildings. */
  newMap(): void {
    let info = this.m_player.getBuildList()
    // Add any factories placed to the build list.
    for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
      const owner = obj.getControllingPlayer()
      if (owner === this.m_player) {
        // See if it's a factory.
        const pu = obj.getProductionUpdateInterface()
        // If it doesn't produce, continue.
        if (!pu) continue
        this.m_player.addToBuildList(obj)
      }
    }
    this.computeCenterAndRadiusOfBase(this.m_baseCenter, refTo(this, 'm_baseRadius'))

    // Build any with the initially built flag.
    for (/* nothing */; info; info = info.getNext()) {
      const name = info.getTemplateName()
      if (name === '') continue
      const bldgPlan = G.TheThingFactory!.findTemplate(name)
      if (!bldgPlan) {
        continue
      }
      if (info.isInitiallyBuilt()) {
        this.buildStructureNow(bldgPlan, info)
      } else {
        info.incrementNumRebuilds() // the initial build in the normal build list consumes a rebuild, so add one.
      }
    }
  }

  /** Find the center of the base and the radius of buildings. */
  computeCenterAndRadiusOfBase(center: Coord3D, radius: Ref<number>): void {
    const totalPos = new Coord2D()
    let numBldg = 0
    for (let info = this.m_player.getBuildList(); info; info = info.getNext()) {
      const name = info.getTemplateName()
      if (name === '') continue
      const bldgPlan = G.TheThingFactory!.findTemplate(name)
      if (!bldgPlan) {
        continue
      }
      const pos = info.getLocation()!
      totalPos.x = fround(totalPos.x + pos.x)
      totalPos.y = fround(totalPos.y + pos.y)
      numBldg++
    }
    if (numBldg > 0) {
      totalPos.x = fround(totalPos.x / numBldg)
      totalPos.y = fround(totalPos.y / numBldg)
    }

    this.m_baseCenterSet = numBldg > 0
    center.x = totalPos.x
    center.y = totalPos.y

    let maxRadSqr = 0
    //
    for (let info = this.m_player.getBuildList(); info; info = info.getNext()) {
      const name = info.getTemplateName()
      if (name === '') continue
      const bldgPlan = G.TheThingFactory!.findTemplate(name)
      if (!bldgPlan) {
        continue
      }
      const pos = info.getLocation()!
      let dx = fround(pos.x - center.x)
      let dy = fround(pos.y - center.y)
      if (dx < 0) dx = -dx
      if (dy < 0) dy = -dy
      const bldgRadius = fround(bldgPlan.getTemplateGeometryInfo().getBoundingCircleRadius() * fround(0.4))
      dx = fround(dx + bldgRadius)
      dy = fround(dy + bldgRadius)
      const radSqr = fround(fround(dx * dx) + fround(dy * dy))
      if (radSqr > maxRadSqr) maxRadSqr = radSqr
    }
    radius.value = fround(Math.sqrt(maxRadSqr))
  }

  /** Checks to see if we're building a dozer. */
  dozerInQueue(): boolean {
    for (let team = this.getFirstItemIn_TeamBuildQueue(); team; team = team.dlink_next_TeamBuildQueue()) {
      if (team.includesADozer()) {
        return true // dozer is building already.
      }
    }
    return false
  }

  /** Queues up a dozer. */
  queueDozer(): void {
    if (this.dozerInQueue()) return
    // Find a factory that can build a dozer.

    const canBuildUnits = this.m_player.getCanBuildUnits()
    // If we need a dozer, turn on unit building for a moment.
    this.m_player.setCanBuildUnits(true)
    let tTemplate = G.TheThingFactory!.firstTemplate()
    while (tTemplate) {
      if (tTemplate.isKindOf(KindOfType.KINDOF_DOZER)) {
        const factory = this.findFactory(tTemplate, true)
        if (factory) {
          // we can build one.
          const order = new WorkOrder()
          order.m_thing = tTemplate
          order.m_factoryID = INVALID_ID
          order.m_numRequired = 1
          order.m_required = true
          order.m_isResourceGatherer = false
          // prepend to head of list
          order.m_next = null
          const team = new TeamInQueue()
          // Put in front of queue.
          this.prependTo_TeamBuildQueue(team)
          team.m_priorityBuild = true
          team.m_workOrders = order
          team.m_frameStarted = G.TheGameLogic!.getFrame()
          // Stick it on the default team
          team.m_team = this.m_player.getDefaultTeam()
          G.TheScriptEngine!.AppendDebugMessage(`DOZER - building one at the ${factory.getTemplate()!.getName()}`, false)
          this.m_teamDelay = 0
          this.startTraining(order, team.m_priorityBuild, team.m_team!.getName())
          break
        }
      }
      tTemplate = tTemplate.friend_getNextTemplate()
    }
    // restore canbuildunits.
    this.m_player.setCanBuildUnits(canBuildUnits)
  }

  getBaseCenter(pos: Coord3D): boolean {
    pos.set(this.m_baseCenter)
    return this.m_baseCenterSet
  }

  /** Difficulty level for this player. */
  getAIDifficulty(): GameDifficulty { return this.m_difficulty }
  setAIDifficulty(difficulty: GameDifficulty): void { this.m_difficulty = difficulty }

  setTeamDelaySeconds(delay: number): void { this.m_teamSeconds = delay }

  /** Finds a dozer that isn't building or collecting resources. */
  findDozer(pos: Coord3D): Object | null {
    // Add any factories placed to the build list.
    let dozer: Object | null = null
    let needDozer = true
    let closestDozer: Object | null = null
    let closestDistSqr = 0

    for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
      const owner = obj.getControllingPlayer()
      if (owner === this.m_player) {
        // See if it's a dozer.
        if (obj.isKindOf(KindOfType.KINDOF_DOZER)) {
          const ai = obj.getAIUpdateInterface()
          if (ai === null) {
            continue
          }

          const dozerAI = ai.getDozerAIInterface()
          if (dozerAI) {
            // Since workers can be dozers, hmmm....
            const supplyTruckAI = ai.getSupplyTruckAIInterface()
            if (!dozerAI.isAnyTaskPending() && supplyTruckAI) {
              // If it is gathering supplies, don't steal it.
              if (supplyTruckAI.isCurrentlyFerryingSupplies() || supplyTruckAI.isForcedIntoWantingState()) {
                continue
              }
            }
            if (obj.getID() === this.m_repairDozer) {
              continue // don't steal the repair dozer.
            }
            needDozer = false // dozer exists, may be busy.
            if (dozerAI.isTaskPending(DozerTask.DOZER_TASK_BUILD)) {
              continue // already building.
            }
            if (!dozerAI.isAnyTaskPending()) {
              dozer = obj // prefer an idle dozer
            }
            if (dozer === null) {
              dozer = obj // but we'll take one doing stuff.
            }
            if (dozer && !dozerAI.isAnyTaskPending()) {
              // Got a good one, track closest.
              const dx = fround(pos.x - dozer.getPosition()!.x)
              const dy = fround(pos.y - dozer.getPosition()!.y)
              const distSqr = fround(fround(dx * dx) + fround(dy * dy))
              if (closestDozer === null) {
                closestDozer = dozer
                closestDistSqr = distSqr
              } else if (distSqr < closestDistSqr) {
                closestDozer = dozer
                closestDistSqr = distSqr
              }
            }
          }
        }
      }
    }
    if (needDozer) {
      this.queueDozer()
    }
    if (closestDozer) return closestDozer
    return dozer
  }

  override crc(_xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // team build queue count
    const teamBuildQueueCount = ref(0)
    for (let team = this.getFirstItemIn_TeamBuildQueue(); team; team = team.dlink_next_TeamBuildQueue()) teamBuildQueueCount.value = (teamBuildQueueCount.value + 1) & 0xffff
    xfer.xferUnsignedShort(teamBuildQueueCount)

    // team build queue data
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      for (let team = this.getFirstItemIn_TeamBuildQueue(); team; team = team.dlink_next_TeamBuildQueue()) xfer.xferSnapshot(team)
    } else {
      // sanity, the list must be empty
      if (this.getFirstItemIn_TeamBuildQueue() !== null) throw new Error('SC_INVALID_DATA')

      // ready all data
      for (let i = 0; i < teamBuildQueueCount.value; ++i) {
        const teamInQueue = new TeamInQueue()
        this.prependTo_TeamBuildQueue(teamInQueue)
        xfer.xferSnapshot(teamInQueue)
      }

      // the list was loaded in reverse order, reverse the list so it's in the same order as before
      this.reverse_TeamBuildQueue()
    }

    // team ready queue count
    const teamReadyQueueCount = ref(0)
    for (let team = this.getFirstItemIn_TeamReadyQueue(); team; team = team.dlink_next_TeamReadyQueue()) teamReadyQueueCount.value = (teamReadyQueueCount.value + 1) & 0xffff
    xfer.xferUnsignedShort(teamReadyQueueCount)

    // team Ready queue data
    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      for (let team = this.getFirstItemIn_TeamReadyQueue(); team; team = team.dlink_next_TeamReadyQueue()) xfer.xferSnapshot(team)
    } else {
      // sanity, the list must be empty
      if (this.getFirstItemIn_TeamReadyQueue() !== null) throw new Error('SC_INVALID_DATA')

      // read all data
      for (let i = 0; i < teamReadyQueueCount.value; ++i) {
        const teamInQueue = new TeamInQueue()
        this.prependTo_TeamReadyQueue(teamInQueue)
        xfer.xferSnapshot(teamInQueue)
      }

      // reverse the list since it was loaded in reverse order due to the prepend
      this.reverse_TeamReadyQueue()
    }

    // xfer player index ... this is really just for sanity
    const playerIndex = ref(this.m_player.getPlayerIndex())
    xfer.xferUser_Ref(playerIndex, XferType.Int)
    if (playerIndex.value !== this.m_player.getPlayerIndex()) throw new Error('SC_INVALID_DATA')

    // xfer the rest of the ai player data (it's pretty straight forward)
    xfer.xferBool(refTo(this, 'm_readyToBuildTeam'))
    xfer.xferBool(refTo(this, 'm_readyToBuildStructure'))
    xfer.xferInt(refTo(this, 'm_teamTimer'))
    xfer.xferInt(refTo(this, 'm_structureTimer'))

    xfer.xferInt(refTo(this, 'm_buildDelay'))
    xfer.xferInt(refTo(this, 'm_teamDelay'))

    xfer.xferInt(refTo(this, 'm_teamSeconds'))
    xfer.xferObjectID(refTo(this, 'm_curWarehouseID'))

    xfer.xferInt(refTo(this, 'm_frameLastBuildingBuilt'))

    xfer.xferUser_Ref<number>(refTo(this, 'm_difficulty') as Ref<number>, XferType.Enum)
    xfer.xferInt(refTo(this, 'm_skillsetSelector'))

    xfer.xferCoord3D(this.m_baseCenter)
    xfer.xferBool(refTo(this, 'm_baseCenterSet'))
    xfer.xferReal(refTo(this, 'm_baseRadius'))

    xfer.xferUser(this.m_structuresToRepair, 4 * AIPlayer_MAX_STRUCTURES_TO_REPAIR)
    xfer.xferObjectID(refTo(this, 'm_repairDozer'))
    xfer.xferInt(refTo(this, 'm_structuresInQueue'))
    xfer.xferBool(refTo(this, 'm_dozerQueuedForRepair'))
    xfer.xferBool(refTo(this, 'm_dozerIsRepairing'))
    xfer.xferInt(refTo(this, 'm_bridgeTimer'))
  }

  override loadPostProcess(): void {}

  /** Get the bounds for a player's structure. */
  static getPlayerStructureBounds(bounds: Region2D, playerNdx: number, conservative = false): void {
    let firstObject = true
    let firstStructure = true
    bounds.zero()
    const objBounds = new Region2D()

    const pPlayer = G.ThePlayerList!.getNthPlayer(playerNdx)
    if (pPlayer === null) return
    for (const proto of pPlayer.getPlayerTeams()!) {
      for (let team = proto!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        for (let pObj = team.getFirstItemIn_TeamMemberList(); pObj; pObj = pObj.dlink_next_TeamMemberList()) {
          if (pObj.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
            if (conservative && pObj.isKindOf(KindOfType.KINDOF_CONSERVATIVE_BUILDING)) {
              // Kris - Aug 14, 2003
              // Conservative buildings (captured tech buildings, sneak attack buildings are rejected).
              // This was added so base boundaries aren't potentially most of the map. Because sneak
              // attack uses an inverse cost calculation by avoiding defended areas, we need to keep
              // things close to the enemy base.
              continue
            }

            const pos = pObj.getPosition()!
            if (firstObject) {
              objBounds.lo.x = objBounds.hi.x = pos.x
              objBounds.lo.y = objBounds.hi.y = pos.y
              firstObject = false
            } else {
              if (objBounds.lo.x > pos.x) objBounds.lo.x = pos.x
              if (objBounds.lo.y > pos.y) objBounds.lo.y = pos.y
              if (objBounds.hi.x < pos.x) objBounds.hi.x = pos.x
              if (objBounds.hi.y < pos.y) objBounds.hi.y = pos.y
            }
            if (firstStructure) {
              bounds.lo.x = bounds.hi.x = pos.x
              bounds.lo.y = bounds.hi.y = pos.y
              firstStructure = false
            } else {
              if (bounds.lo.x > pos.x) bounds.lo.x = pos.x
              if (bounds.lo.y > pos.y) bounds.lo.y = pos.y
              if (bounds.hi.x < pos.x) bounds.hi.x = pos.x
              if (bounds.hi.y < pos.y) bounds.hi.y = pos.y
            }
          }
        }
      }
    }
    if (!firstStructure) {
      // Player had no structures, so use unit bounds.
      bounds.set(objBounds)
    }
  }

  iterate_TeamBuildQueue(): DLINK_ITERATOR<TeamInQueue> { return new DLINK_ITERATOR<TeamInQueue>(this.m_dlinkhead_TeamBuildQueue.m_head, TeamInQueue.prototype.dlink_next_TeamBuildQueue) }
  getFirstItemIn_TeamBuildQueue(): TeamInQueue | null { return this.m_dlinkhead_TeamBuildQueue.m_head }
  isInList_TeamBuildQueue(o: TeamInQueue): boolean { return o.dlink_isInList_TeamBuildQueue(this.m_dlinkhead_TeamBuildQueue) }
  prependTo_TeamBuildQueue(o: TeamInQueue): void { if (!this.isInList_TeamBuildQueue(o)) o.dlink_prependTo_TeamBuildQueue(this.m_dlinkhead_TeamBuildQueue) }
  removeFrom_TeamBuildQueue(o: TeamInQueue): void { if (this.isInList_TeamBuildQueue(o)) o.dlink_removeFrom_TeamBuildQueue(this.m_dlinkhead_TeamBuildQueue) }
  removeAll_TeamBuildQueue(p: ((o: TeamInQueue) => void) | null = null): void {
    while (this.m_dlinkhead_TeamBuildQueue.m_head) {
      const tmp = this.m_dlinkhead_TeamBuildQueue.m_head
      this.removeFrom_TeamBuildQueue(tmp)
      if (p) p(tmp)
    }
  }
  reverse_TeamBuildQueue(): void {
    let cur = this.m_dlinkhead_TeamBuildQueue.m_head
    let prev: TeamInQueue | null = null
    while (cur) {
      const originalNext: TeamInQueue | null = cur.dlink_next_TeamBuildQueue()
      cur.dlink_swapLinks_TeamBuildQueue()
      prev = cur
      cur = originalNext
    }
    this.m_dlinkhead_TeamBuildQueue.m_head = prev
  }

  iterate_TeamReadyQueue(): DLINK_ITERATOR<TeamInQueue> { return new DLINK_ITERATOR<TeamInQueue>(this.m_dlinkhead_TeamReadyQueue.m_head, TeamInQueue.prototype.dlink_next_TeamReadyQueue) }
  getFirstItemIn_TeamReadyQueue(): TeamInQueue | null { return this.m_dlinkhead_TeamReadyQueue.m_head }
  isInList_TeamReadyQueue(o: TeamInQueue): boolean { return o.dlink_isInList_TeamReadyQueue(this.m_dlinkhead_TeamReadyQueue) }
  prependTo_TeamReadyQueue(o: TeamInQueue): void { if (!this.isInList_TeamReadyQueue(o)) o.dlink_prependTo_TeamReadyQueue(this.m_dlinkhead_TeamReadyQueue) }
  removeFrom_TeamReadyQueue(o: TeamInQueue): void { if (this.isInList_TeamReadyQueue(o)) o.dlink_removeFrom_TeamReadyQueue(this.m_dlinkhead_TeamReadyQueue) }
  removeAll_TeamReadyQueue(p: ((o: TeamInQueue) => void) | null = null): void {
    while (this.m_dlinkhead_TeamReadyQueue.m_head) {
      const tmp = this.m_dlinkhead_TeamReadyQueue.m_head
      this.removeFrom_TeamReadyQueue(tmp)
      if (p) p(tmp)
    }
  }
  reverse_TeamReadyQueue(): void {
    let cur = this.m_dlinkhead_TeamReadyQueue.m_head
    let prev: TeamInQueue | null = null
    while (cur) {
      const originalNext: TeamInQueue | null = cur.dlink_next_TeamReadyQueue()
      cur.dlink_swapLinks_TeamReadyQueue()
      prev = cur
      cur = originalNext
    }
    this.m_dlinkhead_TeamReadyQueue.m_head = prev
  }
}

/** `value` is m_head: so the head itself is what the C++ hands over as `TeamInQueue **`. */
export class AIPlayer_DLINKHEAD_TeamBuildQueue implements Ref<TeamInQueue | null> {
  m_head: TeamInQueue | null = null
  get value(): TeamInQueue | null { return this.m_head }
  set value(o: TeamInQueue | null) { this.m_head = o }
}

export class AIPlayer_DLINKHEAD_TeamReadyQueue implements Ref<TeamInQueue | null> {
  m_head: TeamInQueue | null = null
  get value(): TeamInQueue | null { return this.m_head }
  set value(o: TeamInQueue | null) { this.m_head = o }
}
