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

// Translated to TypeScript and changed: AISkirmishPlayer.h and AISkirmishPlayer.cpp.

import { AIPlayer, BuildAssistant_LocalLegalToBuildOptions, BuildListInfo, CanMakeType, CommandSourceType, Coord2D, Coord3D, DisabledType, G, GameLogicRandomValue, HUGE_DIST, KindOfType, LegalBuildCode, LOGICFRAMES_PER_SECOND, Object, ObjectID, ObjectStatusTypes, PI, Player, PlayerType, REAL_TO_INT, RebuildHoleBehavior, ref, refTo, Region2D, Region3D, Relationship, SKIRMISH_BACKDOOR, SKIRMISH_CENTER, SKIRMISH_FLANK, SpecialPowerTemplate, SpecialPowerType, sqr, Team, TeamInQueue, TeamPrototype, ThingTemplate, Waypoint, WorkOrder, WWMath, Xfer } from './all.ts'

const fround = Math.fround
const { INVALID_ID } = ObjectID
const { CMD_FROM_AI } = CommandSourceType
const { TERRAIN_RESTRICTIONS, NO_OBJECT_OVERLAP } = BuildAssistant_LocalLegalToBuildOptions

const HUGE_DIST_SQR = fround(HUGE_DIST * HUGE_DIST)

const acquireEnemy_bounds = new Region2D()
const acquireEnemy_enemyPos = new Coord3D()
const checkBridges_unitPos = new Coord3D()

/**
 * The computer-controlled opponent.
 */
export class AISkirmishPlayer extends AIPlayer {
  /** First is 0. */
  m_curFrontBaseDefense: number = 0
  /** First is 0. */
  m_curFlankBaseDefense: number = 0
  m_curFrontLeftDefenseAngle: number = 0
  m_curFrontRightDefenseAngle: number = 0
  m_curLeftFlankLeftDefenseAngle: number = 0
  m_curLeftFlankRightDefenseAngle: number = 0
  m_curRightFlankLeftDefenseAngle: number = 0
  m_curRightFlankRightDefenseAngle: number = 0
  m_frameToCheckEnemy: number = 0
  m_currentEnemy: Player | null = null

  constructor(p: Player) {
    super(p)
    this.m_frameLastBuildingBuilt = G.TheGameLogic!.getFrame()
    p.setCanBuildUnits(true) // turn on ai production by default.
  }

  override destroy(): void {
    this.clearTeamsInQueue()
    super.destroy()
  }

  /** Build our base. */
  override processBaseBuilding(): void {
    //
    // Refresh base buildings. Scan through list, if a building is missing,
    // rebuild it, unless it's rebuild count is zero.
    //
    if (this.m_readyToBuildStructure) {
      let bldgPlan: ThingTemplate | null = null
      let bldgInfo: BuildListInfo | null = null
      let isPriority = false
      let bldg: Object | null = null
      let powerPlan: ThingTemplate | null = null
      let powerInfo: BuildListInfo | null = null
      const isUnderPowered = !this.m_player!.getEnergy()!.hasSufficientPower()
      let powerUnderConstruction = false
      for (let info = this.m_player!.getBuildList(); info; info = info.getNext()) {
        const name = info.getTemplateName()
        if (name === '') continue
        const curPlan = G.TheThingFactory!.findTemplate(name)
        if (!curPlan) {
          continue
        }
        bldg = G.TheGameLogic!.findObjectByID(info.getObjectID())
        // check for hole.
        if (info.getObjectID() !== INVALID_ID) {
          // used to have a building.
          const bldg = G.TheGameLogic!.findObjectByID(info.getObjectID())
          if (bldg === null) {
            // got destroyed.
            const priorID = info.getObjectID()
            info.setObjectID(INVALID_ID)
            info.setObjectTimestamp((G.TheGameLogic!.getFrame() + 1) >>> 0)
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
                if (bldg.isKindOf(KindOfType.KINDOF_FS_POWER) && !bldg.isKindOf(KindOfType.KINDOF_CASH_GENERATOR)) {
                  powerUnderConstruction = true
                }
                // make sure dozer is working on him.
                const builder = bldg.getBuilderID()
                let myDozer = G.TheGameLogic!.findObjectByID(builder)

                if (myDozer && (myDozer.getControllingPlayer() !== this.m_player || myDozer.isDisabledByType(DisabledType.DISABLED_UNMANNED))) {
                  // I don't expect this dozer to work well with me.
                  myDozer = null
                  bldg.setBuilder(null)
                }

                if (myDozer === null) {
                  this.queueDozer()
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
              info.setObjectTimestamp((G.TheGameLogic!.getFrame() + 1) >>> 0)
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
        if (bldg) {
          continue // already built.
        }
        // Make sure it is safe to build here.
        if (!this.isLocationSafe(info.getLocation(), curPlan)) {
          continue
        }
        if (info.isPriorityBuild()) {
          // Always take priority build, unless we already have priority build.
          if (!isPriority) {
            bldgPlan = curPlan
            bldgInfo = info
            isPriority = true
          }
        }
        if (curPlan.isKindOf(KindOfType.KINDOF_FS_POWER)) {
          if (powerPlan === null && !curPlan.isKindOf(KindOfType.KINDOF_CASH_GENERATOR)) {
            if (isUnderPowered || info.isAutomaticBuild()) {
              powerPlan = curPlan
              powerInfo = info
            }
          }
        }
        if (!info.isAutomaticBuild()) {
          continue // marked to not build automatically.
        }
        const dozer = this.findDozer(info.getLocation()!)
        if (dozer === null) {
          if (isUnderPowered) {
            this.queueDozer()
          }
          continue
        }
        // A fault of the C++: it asks for bldgPlan, which is null until a building is chosen, and not for curPlan.
        if (G.TheBuildAssistant!.canMakeUnit(dozer, bldgPlan) !== CanMakeType.CANMAKE_OK) {
          if (info.isBuildable()) {
            G.TheScriptEngine!.AppendDebugMessage(`${info.getTemplateName()} - Dozer unable to build - money or technology missing.`, false)
          }
          continue
        }
        // check if this building has any "rebuilds" left
        if (info.isBuildable()) {
          if (bldgPlan === null) {
            bldgPlan = curPlan
            bldgInfo = info
          }
        }
      }
      if (powerPlan && powerInfo && !powerPlan.isEquivalentTo(bldgPlan)) {
        if (!powerUnderConstruction) {
          bldgPlan = powerPlan
          bldgInfo = powerInfo
        }
      }
      if (bldgPlan && bldgInfo) {
        // dozer-construct the building
        bldg = this.buildStructureWithDozer(bldgPlan, bldgInfo)
        // store the object with the build order
        if (bldg) {
          bldgInfo.setObjectID(bldg.getID())
          bldgInfo.decrementNumRebuilds()

          this.m_readyToBuildStructure = false
          this.m_structureTimer = REAL_TO_INT(fround(G.TheAI!.getAiData()!.m_structureSeconds * LOGICFRAMES_PER_SECOND))
          if (this.m_player!.getMoney()!.countMoney() < G.TheAI!.getAiData()!.m_resourcesPoor >>> 0) {
            this.m_structureTimer = REAL_TO_INT(fround(fround(this.m_structureTimer) / G.TheAI!.getAiData()!.m_structuresPoorMod))
          } else if (this.m_player!.getMoney()!.countMoney() > G.TheAI!.getAiData()!.m_resourcesWealthy >>> 0) {
            this.m_structureTimer = REAL_TO_INT(fround(fround(this.m_structureTimer) / G.TheAI!.getAiData()!.m_structuresWealthyMod))
          }
          this.m_frameLastBuildingBuilt = G.TheGameLogic!.getFrame()
          // only build one building per delay loop
        }
      }
    }
  }

  /** Invoked when a unit I am training comes into existence */
  override onUnitProduced(factory: Object | null, unit: Object): void {
    super.onUnitProduced(factory, unit)
  }

  /**
   * Search the computer player's buildings for one that can build the given request
   * and start training the unit.
   * If busyOK is true, it will queue a unit even if one is building.  This lets
   * script invoked teams "push" to the front of the queue.
   */
  override startTraining(order: WorkOrder, busyOK: boolean, teamName: string): boolean {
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

  /** Check if this team is buildable, doesn't exceed maximum limits, meets conditions, and isn't under construction. */
  override isAGoodIdeaToBuildTeam(proto: TeamPrototype): boolean {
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
  override selectTeamToReinforce(minPriority: number): boolean {
    return super.selectTeamToReinforce(minPriority)
  }

  /** Determine the next team to build.  Return true if one was selected. */
  override selectTeamToBuild(): boolean {
    return super.selectTeamToBuild()
  }

  /** Build a specific building. */
  override buildSpecificAIBuilding(thingName: string): void {
    //
    let found = false
    let foundUnbuilt = false
    for (let info = this.m_player!.getBuildList(); info; info = info.getNext()) {
      if (info.getTemplateName() === thingName) {
        const name = info.getTemplateName()
        if (name === '') continue
        const bldgPlan = G.TheThingFactory!.findTemplate(name)
        if (!bldgPlan) {
          continue
        }
        const bldg = G.TheGameLogic!.findObjectByID(info.getObjectID())
        found = true
        if (bldg) {
          continue // already built.
        }
        if (info.isPriorityBuild()) {
          continue // already marked for priority build.
        }
        foundUnbuilt = true
        info.markPriorityBuild()
        break
      }
    }
    if (foundUnbuilt) {
      this.m_buildDelay = 0
      G.TheScriptEngine!.AppendDebugMessage(`Queueing building '${thingName}' for construction.`, false)
    } else if (found) {
      G.TheScriptEngine!.AppendDebugMessage(`Warning - all instances of building '${thingName}' are already built or queued for build, not queueing.`, false)
    } else {
      G.TheScriptEngine!.AppendDebugMessage(`Error - could not find building '${thingName}' in the building template list.`, false)
    }
  }

  /** Gets the player index of my enemy. */
  getMyEnemyPlayerIndex(): number {
    let playerNdx: number
    if (this.m_currentEnemy) {
      return this.m_currentEnemy.getPlayerIndex()
    }
    // For now, return first human player, as there should only be one. jba
    for (playerNdx = 0; playerNdx < G.ThePlayerList!.getPlayerCount(); playerNdx++) {
      if (G.ThePlayerList!.getNthPlayer(playerNdx)!.getPlayerType() === PlayerType.PLAYER_HUMAN) {
        break
      }
    }
    return playerNdx
  }

  /** Get the AI's enemy.  Recalc if it has been a while (5 seconds.) */
  acquireEnemy(): void {
    let bestEnemy: Player | null = null
    let bestDistanceSqr = HUGE_DIST_SQR

    if (this.m_currentEnemy) {
      const inBadShape = !this.m_currentEnemy.hasAnyUnits() || !this.m_currentEnemy.hasAnyBuildFacility()
      if (!inBadShape) return
    }

    // look for the closest enemy.
    for (let i = 0; i < G.ThePlayerList!.getPlayerCount(); i++) {
      const curPlayer = G.ThePlayerList!.getNthPlayer(i)!
      if (this.m_player!.getRelationship(curPlayer.getDefaultTeam()) === Relationship.ENEMIES) {
        if (curPlayer.hasAnyObjects() === false) continue // not much of an enemy.
        // ok, we got an enemy;
        // If a player is out of units, or out of build facilities, we can lower his priority.
        const inBadShape = !curPlayer.hasAnyUnits() || !curPlayer.hasAnyBuildFacility()

        const enemyPos = acquireEnemy_enemyPos.set(this.m_baseCenter)
        const bounds = acquireEnemy_bounds
        AIPlayer.getPlayerStructureBounds(bounds, i)
        enemyPos.x = fround(bounds.lo.x + fround(bounds.width() / 2))
        enemyPos.y = fround(bounds.lo.y + fround(bounds.height() / 2))
        let curDistSqr = fround(sqr(fround(enemyPos.x - this.m_baseCenter.x)) + sqr(fround(enemyPos.y - this.m_baseCenter.y)))

        // Fudge for in bad shape.	 If an enemy is crippled, concentrate on the other ones.
        if (inBadShape) {
          curDistSqr = fround(HUGE_DIST_SQR * 0.5)
        }
        // See if other ai's are attacking this target.
        // We don't want the ai's to gang up on one enemy.
        for (let k = 0; k < G.ThePlayerList!.getPlayerCount(); k++) {
          if (k === i) continue // don't count self.
          const somePlayer = G.ThePlayerList!.getNthPlayer(k)!
          if (somePlayer.isSkirmishAIPlayer() && somePlayer.getCurrentEnemy() === curPlayer) {
            // Some ai is already targeting this guy.  Add a distance penalty.
            curDistSqr = fround(curDistSqr + 500 * 500)
          }
          if (somePlayer.isSkirmishAIPlayer() && somePlayer.getCurrentEnemy() === this.m_player) {
            // he is attacking me.  So I will (gently) prefer to attack him.
            curDistSqr = fround(curDistSqr - 25 * 25)
            if (curDistSqr < 0) curDistSqr = 0
          }
        }

        // Ai enemy - will take if we don't get a better offer.
        if (curDistSqr < bestDistanceSqr) {
          bestEnemy = curPlayer
          bestDistanceSqr = curDistSqr
        }
      }
    }
    if (bestEnemy !== null && bestEnemy !== this.m_currentEnemy) {
      this.m_currentEnemy = bestEnemy
      G.TheScriptEngine!.AppendDebugMessage(`${G.TheNameKeyGenerator!.keyToName(this.m_player!.getPlayerNameKey())} acquiring target enemy player: ${G.TheNameKeyGenerator!.keyToName(this.m_currentEnemy.getPlayerNameKey())}`, false)
    }
  }

  /** Get the AI's enemy.  Recalc if it has been a while (20 seconds.) */
  override getAiEnemy(): Player | null {
    if (G.TheGameLogic!.getFrame() >= this.m_frameToCheckEnemy) {
      this.m_frameToCheckEnemy = (G.TheGameLogic!.getFrame() + 5 * LOGICFRAMES_PER_SECOND) >>> 0
      this.acquireEnemy()
    }
    return this.m_currentEnemy
  }

  /** Build base defense structures on the front or flank of the base. */
  override buildAIBaseDefense(flank: boolean): void {
    let resInfo = G.TheAI!.getAiData()!.m_sideInfo
    while (resInfo) {
      if (resInfo.m_side === this.m_player!.getSide()) {
        break
      }
      resInfo = resInfo.m_next
    }
    if (resInfo) {
      this.buildAIBaseDefenseStructure(resInfo.m_baseDefenseStructure1, flank)
    }
  }

  /**
   * Build base defense structures on the front or flank of the base.
   * Base defenses are placed as follows:
   * m_baseCenter and m_baseRadius are calculated on map load.
   * Defenses are placed along the this circle.
   * Front defenses (!flank) are placed starting at the "Center" approach path.
   * The first front defense is placed towards th Center path.  Number 2 is placed
   * to the left of #1, #3 is placed to the right of #1, #4 is placed to the left of
   * #2 and so on.  So it looks like:
   *
   *                 #1
   *             #2      #3
   *        #6 #4          #5 #7
   *      #8                    #9
   *
   * The flank base defenses cover the "Flank" approach, and the "Backdoor" approach.
   * They alternate between these two, so the first flank defense covers flank, and the second
   * covers backdoor, and continue to alternate.  They cover the approach using the same
   * pattern as front above.
   * John A.
   */
  override buildAIBaseDefenseStructure(thingName: string, flank: boolean): void {
    const tTemplate = G.TheThingFactory!.findTemplate(thingName)
    if (tTemplate === null) {
      return
    }
    do {
      let pathLabel: string
      if (flank) {
        if (this.m_curFlankBaseDefense & 1) {
          pathLabel = `${SKIRMISH_FLANK}${this.m_player!.getMpStartIndex() + 1}`
        } else {
          pathLabel = `${SKIRMISH_BACKDOOR}${this.m_player!.getMpStartIndex() + 1}`
        }
      } else {
        pathLabel = `${SKIRMISH_CENTER}${this.m_player!.getMpStartIndex() + 1}`
      }

      const goalPos = this.m_baseCenter.clone()
      const way = G.TheTerrainLogic!.getClosestWaypointOnPath(goalPos, pathLabel)
      if (way) {
        goalPos.set(way.getLocation()!)
      } else {
        if (flank) return
        const bounds = new Region2D()
        AIPlayer.getPlayerStructureBounds(bounds, this.getMyEnemyPlayerIndex())
        goalPos.x = fround(bounds.lo.x + fround(bounds.width() / 2))
        goalPos.y = fround(bounds.lo.y + fround(bounds.height() / 2))
      }
      const offset = new Coord2D()
      offset.x = fround(goalPos.x - this.m_baseCenter.x)
      offset.y = fround(goalPos.y - this.m_baseCenter.y)
      offset.normalize()
      let defenseDistance = this.m_baseRadius
      defenseDistance = fround(defenseDistance + G.TheAI!.getAiData()!.m_skirmishBaseDefenseExtraDistance)
      offset.x = fround(offset.x * defenseDistance)
      offset.y = fround(offset.y * defenseDistance)

      const structureRadius = tTemplate.getTemplateGeometryInfo().getBoundingCircleRadius()
      const baseCircumference = fround(fround(2 * PI) * defenseDistance)
      const angleOffset = fround(fround(2 * PI) * fround(fround(structureRadius * 4) / baseCircumference))

      let selector: number
      let angle: number
      if (flank) {
        selector = this.m_curFlankBaseDefense >> 1
        if (this.m_curFlankBaseDefense & 1) {
          if (selector & 1) {
            this.m_curLeftFlankRightDefenseAngle = fround(this.m_curLeftFlankRightDefenseAngle - angleOffset)
            angle = this.m_curLeftFlankRightDefenseAngle
          } else {
            angle = this.m_curLeftFlankLeftDefenseAngle
            this.m_curLeftFlankLeftDefenseAngle = fround(this.m_curLeftFlankLeftDefenseAngle + angleOffset)
          }
        } else {
          if (selector & 1) {
            this.m_curRightFlankRightDefenseAngle = fround(this.m_curRightFlankRightDefenseAngle - angleOffset)
            angle = this.m_curRightFlankRightDefenseAngle
          } else {
            angle = this.m_curRightFlankLeftDefenseAngle
            this.m_curRightFlankLeftDefenseAngle = fround(this.m_curRightFlankLeftDefenseAngle + angleOffset)
          }
        }
      } else {
        selector = this.m_curFrontBaseDefense
        if (selector & 1) {
          this.m_curFrontRightDefenseAngle = fround(this.m_curFrontRightDefenseAngle - angleOffset)
          angle = this.m_curFrontRightDefenseAngle
        } else {
          angle = this.m_curFrontLeftDefenseAngle
          this.m_curFrontLeftDefenseAngle = fround(this.m_curFrontLeftDefenseAngle + angleOffset)
        }
      }

      if (angle > fround(PI / 3)) break
      const s = WWMath.Sin(angle)
      const c = WWMath.Cos(angle)

      const buildPos = this.m_baseCenter.clone()
      buildPos.x = fround(buildPos.x + fround(fround(offset.x * c) - fround(offset.y * s)))
      buildPos.y = fround(buildPos.y + fround(fround(offset.y * c) + fround(offset.x * s)))

      /* See if we can build there. */
      const placeAngle = tTemplate.getPlacementViewAngle()
      const canBuild = LegalBuildCode.LBC_OK === G.TheBuildAssistant!.isLocationLegalToBuild(buildPos, tTemplate, placeAngle, TERRAIN_RESTRICTIONS | NO_OBJECT_OVERLAP, null, this.m_player)
      G.TheTerrainVisual!.removeAllBibs() // isLocationLegalToBuild adds bib feedback, turn it off.  jba.
      if (flank) {
        this.m_curFlankBaseDefense++
      } else {
        this.m_curFrontBaseDefense++
      }
      if (canBuild) {
        this.m_player!.addToPriorityBuildList(thingName, buildPos, placeAngle)
        break
      }
    } while (true)
  }

  /**
   * Checks bridges along a waypoint path.  If any are destroyed, sends a dozer to fix, and returns true.
   * If there is no bridge problem, returns false.
   */
  override checkBridges(unit: Object, way: Waypoint | null): boolean {
    const unitPos = checkBridges_unitPos.set(unit.getPosition()!)
    const ai = unit.getAI()
    if (!ai) return false // no ai
    const locoSet = ai.getLocomotorSet()
    for (let curWay = way; curWay; curWay = curWay.getNext()) {
      if (G.TheAI!.pathfinder()!.clientSafeQuickDoesPathExist(locoSet, unitPos, curWay.getLocation())) {
        continue
      }
      const brokenBridge = ref<ObjectID>(INVALID_ID)
      if (G.TheAI!.pathfinder()!.findBrokenBridge(locoSet, unitPos, curWay.getLocation(), brokenBridge)) {
        this.repairStructure(brokenBridge.value)
        return true
      }
    }
    return false
  }

  /** Build a specific team.  If priorityBuild, put at front of queue with priority set. */
  override buildSpecificAITeam(teamProto: TeamPrototype | null, priorityBuild: boolean): void {
    super.buildSpecificAITeam(teamProto, priorityBuild)
  }

  /** Recruit a specific team, within the specific radius of the home position. */
  override recruitSpecificAITeam(teamProto: TeamPrototype | null, recruitRadius: number): void {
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
      if (!teamProto.getTemplateInfo()!.m_hasHomeLocation) {
        G.TheScriptEngine!.AppendDebugMessage(`Error : team '${teamProto.getName()}' has no Home Position (or Origin).`, false)
      }
      // create inactive team to place members into as they are built
      // when team is complete, the team is activated
      const theTeam: Team = G.TheTeamFactory!.createInactiveTeam(teamProto.getName())!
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
  override processTeamBuilding(): void {
    // select a new team
    if (this.selectTeamToBuild()) {
      this.queueUnits()
    }
  }

  /** See if it's time to build another base building. */
  override doBaseBuilding(): void {
    if (this.m_player!.getCanBuildBase()) {
      // See if we are ready to start trying a structure.
      if (!this.m_readyToBuildStructure) {
        this.m_structureTimer--
        if (this.m_structureTimer <= 0) {
          this.m_readyToBuildStructure = true
          this.m_buildDelay = 0
        }
        if (this.m_structureTimer > 3 * LOGICFRAMES_PER_SECOND) {
          this.m_structureTimer = 3 * LOGICFRAMES_PER_SECOND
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
  override checkReadyTeams(): void {
    super.checkReadyTeams()
  }

  /** See if any queued teams have finished building, or have run out of time. */
  override checkQueuedTeams(): void {
    super.checkQueuedTeams()
  }

  /** See if it is time to start another ai team building. */
  override doTeamBuilding(): void {
    // See if any teams are expired.
    if (this.m_player!.getCanBuildUnits()) {
      // See if we are ready to start trying a team.
      if (!this.m_readyToBuildTeam) {
        this.m_teamTimer--
        if (this.m_teamTimer <= 0) {
          this.m_readyToBuildTeam = true
          this.m_teamDelay = 0
        }
        if (this.m_teamTimer > 3 * LOGICFRAMES_PER_SECOND) {
          this.m_teamTimer = 3 * LOGICFRAMES_PER_SECOND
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
        this.m_teamDelay = 2 * LOGICFRAMES_PER_SECOND // check again in 5 seconds.
        // Note that this timer gets shortcut when a unit or building is completed.
      }
    }
  }

  /** Perform computer-controlled player AI */
  override update(): void {
    super.update()
  }

  /** Adjusts the build list to match the starting position. */
  adjustBuildList(list: BuildListInfo | null): void {
    let foundStart = false
    const startPos = new Coord3D()

    // Find our command center location.
    for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
      const owner = obj.getControllingPlayer()
      if (owner === this.m_player) {
        // See if it's a command center.
        if (obj.isKindOf(KindOfType.KINDOF_COMMANDCENTER)) {
          foundStart = true
          startPos.set(obj.getPosition()!)
          this.m_player!.onStructureUndone(obj)
          G.TheAI!.pathfinder()!.removeObjectFromPathfindMap(obj)
          G.TheGameLogic!.destroyObject(obj)
          break
        }
      }
    }
    if (!foundStart) {
      return
    }
    // Find the location of the command center in the build list. Without one it stays 0.
    const buildPos = new Coord3D()
    let cur = list
    while (cur) {
      const tTemplate = G.TheThingFactory!.findTemplate(cur.getTemplateName())
      if (tTemplate && tTemplate.isKindOf(KindOfType.KINDOF_COMMANDCENTER)) {
        buildPos.set(cur.getLocation()!)
        cur.setInitiallyBuilt(true)
      }
      cur = cur.getNext()
    }
    const bounds = new Region3D()
    G.TheTerrainLogic!.getMaximumPathfindExtent(bounds)
    /* calculate section of 3x3 grid:
      6 7 8
      3 4 5
      0 1 2 */

    let gridIndex = 0
    if (startPos.x > fround(bounds.lo.x + fround(bounds.width() / 3))) {
      gridIndex++
    }
    if (startPos.x > fround(bounds.lo.x + fround(fround(2 * bounds.width()) / 3))) {
      gridIndex++
    }

    if (startPos.y > fround(bounds.lo.y + fround(bounds.height() / 3))) {
      gridIndex += 3
    }
    if (startPos.y > fround(bounds.lo.y + fround(fround(2 * bounds.height()) / 3))) {
      gridIndex += 3
    }

    let angle = 0
    if (G.TheAI!.getAiData()!.m_rotateSkirmishBases) {
      switch (gridIndex) {
        case 0: angle = 0; break
        case 1: angle = fround(PI / 4); break // 45 degrees.
        case 2: angle = fround(PI / 2); break // 90 degrees;
        case 3: angle = fround(-PI / 4); break // -45 degrees.
        case 4: angle = 0; break
        case 5: angle = fround(fround(3 * PI) / 4); break // 135 degrees.
        case 6: angle = fround(-PI / 2); break // -90 degrees;
        case 7: angle = fround(fround(-3 * PI) / 4); break // -135 degrees.
        case 8: angle = PI; break // 180 degrees.
      }
    }

    angle = fround(angle + fround(fround(3 * PI) / 4))

    const s = WWMath.Sin(angle)
    const c = WWMath.Cos(angle)

    cur = list
    while (cur) {
      // A fault of the C++: it asks for the list's first building each time and not for cur. So all of them move when that is a command center, and none otherwise.
      const tTemplate = G.TheThingFactory!.findTemplate(list!.getTemplateName())
      if (tTemplate && tTemplate.isKindOf(KindOfType.KINDOF_COMMANDCENTER)) {
        const curPos = cur.getLocation()!.clone()
        // Transform to new coords.
        curPos.x = fround(curPos.x - buildPos.x)
        curPos.y = fround(curPos.y - buildPos.y)
        const newX = fround(fround(curPos.x * c) - fround(curPos.y * s))
        const newY = fround(fround(curPos.y * c) + fround(curPos.x * s))
        curPos.x = fround(newX + startPos.x)
        curPos.y = fround(newY + startPos.y)
        cur.setLocation(curPos)
        cur.setAngle(cur.getAngle())
      }
      cur = cur.getNext()
    }
  }

  /** Find any things that build stuff & add them to the build list.  Then build any initially built buildings. */
  override newMap(): void {
    /* Get our proper build list. */
    const mySide = this.m_player!.getSide()
    let build = G.TheAI!.getAiData()!.m_sideBuildLists
    while (build) {
      if (build.m_side === mySide) {
        const buildList = build.m_buildList!.duplicate()
        this.adjustBuildList(buildList) // adjust to  our start position.
        this.m_player!.setBuildList(buildList)
        this.computeCenterAndRadiusOfBase(this.m_baseCenter, refTo(this, 'm_baseRadius'))
        break
      }
      build = build.m_next
    }

    // Build any with the initially built flag.
    for (let info = this.m_player!.getBuildList(); info; info = info.getNext()) {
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

  /** Queues up a dozer. */
  override queueDozer(): void {
    super.queueDozer()
  }

  /** Finds a dozer that isn't building or collecting resources. */
  override findDozer(pos: Coord3D): Object | null {
    return super.findDozer(pos)
  }

  /** Find a good spot to fire a superweapon. */
  override computeSuperweaponTarget(power: SpecialPowerTemplate, retPos: Coord3D, playerNdx: number, weaponRadius: number): boolean {
    if (power.getSpecialPowerType() === SpecialPowerType.SPECIAL_CLUSTER_MINES || power.getSpecialPowerType() === SpecialPowerType.NUKE_SPECIAL_CLUSTER_MINES) {
      // hackus brutus - mine the entrances to our base.
      let pathLabel: string
      const mode = GameLogicRandomValue(0, 2)
      if (mode === 1) {
        pathLabel = `${SKIRMISH_FLANK}${this.m_player!.getMpStartIndex() + 1}`
      } else if (mode === 2) {
        pathLabel = `${SKIRMISH_BACKDOOR}${this.m_player!.getMpStartIndex() + 1}`
      } else {
        pathLabel = `${SKIRMISH_CENTER}${this.m_player!.getMpStartIndex() + 1}`
      }

      const goalPos = this.m_baseCenter.clone()
      const way = G.TheTerrainLogic!.getClosestWaypointOnPath(goalPos, pathLabel)
      if (way) {
        goalPos.set(way.getLocation()!)
      } else {
        const bounds = new Region2D()
        AIPlayer.getPlayerStructureBounds(bounds, this.getMyEnemyPlayerIndex())
        goalPos.x = fround(bounds.lo.x + fround(bounds.width() / 2))
        goalPos.y = fround(bounds.lo.y + fround(bounds.height() / 2))
      }
      const offset = new Coord2D()
      offset.x = fround(goalPos.x - this.m_baseCenter.x)
      offset.y = fround(goalPos.y - this.m_baseCenter.y)
      offset.normalize()
      offset.x = fround(offset.x * this.m_baseRadius)
      offset.y = fround(offset.y * this.m_baseRadius)
      retPos.set(this.m_baseCenter)
      retPos.x = fround(retPos.x + offset.x)
      retPos.y = fround(retPos.y + offset.y)
      retPos.z = G.TheTerrainLogic!.getGroundHeight(retPos.x, retPos.y)
      return true
    }

    return super.computeSuperweaponTarget(power, retPos, playerNdx, weaponRadius)
  }

  override isSkirmishAI(): boolean { return true }

  override crc(_xfer: Xfer): void {}

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    // xfer base class info
    super.xfer(xfer)

    xfer.xferInt(refTo(this, 'm_curFrontBaseDefense'))
    xfer.xferInt(refTo(this, 'm_curFlankBaseDefense'))
    xfer.xferReal(refTo(this, 'm_curFrontLeftDefenseAngle'))
    xfer.xferReal(refTo(this, 'm_curFrontRightDefenseAngle'))
    xfer.xferReal(refTo(this, 'm_curLeftFlankLeftDefenseAngle'))
    xfer.xferReal(refTo(this, 'm_curLeftFlankRightDefenseAngle'))
    xfer.xferReal(refTo(this, 'm_curRightFlankLeftDefenseAngle'))
    xfer.xferReal(refTo(this, 'm_curRightFlankRightDefenseAngle'))
  }

  override loadPostProcess(): void {}
}
