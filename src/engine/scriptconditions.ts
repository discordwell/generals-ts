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

// Translated to TypeScript and changed: ScriptConditions.h and ScriptConditions.cpp.

import {
  AIStateType, AllowPlayerRelationship, type Condition, Condition_ConditionType, Coord3D, DisabledType, DistanceCalculationType, G, ICoord3D, IterOrderType, KINDOFMASK_NONE,
  KindOfType, LOGICFRAMES_PER_SECOND, MAKE_KINDOF_MASK, MAKE_OBJECT_STATUS_MASK, ObjectID, ObjectShroudStatus, ObjectStatusTypes, ObjectTypes, type Parameter, Parameter_EQUAL,
  Parameter_GREATER, Parameter_GREATER_EQUAL, Parameter_LESS_EQUAL, Parameter_LESS_THAN, Parameter_NOT_EQUAL, Parameter_REL_ENEMY, Parameter_REL_FRIEND, Parameter_REL_NEUTRAL,
  PartitionFilterAcceptByKindOf, PartitionFilterAlive, PartitionFilterOnMap, PartitionFilterPlayer, PartitionFilterPlayerAffiliation, PartitionFilterRejectByObjectStatus,
  PartitionFilterRelationship, PartitionFilterRelationship_RelationshipAllowTypes, PartitionFilterSameMapStatus, type Player, ScienceType, StaticNameKey, SubsystemInterface,
  type SupplyWarehouseDockUpdate, THIS_PLAYER_ENEMY, THIS_TEAM, type ThingTemplate, isNetworkGame, toInt, PartitionFilterPolygonTrigger, RTS, teamsOfAll, together, isAskedForSide,
} from './all.ts'

const fround = Math.fround

const { KINDOF_CRATE, KINDOF_INERT, KINDOF_PROJECTILE } = KindOfType
const { OBJECT_STATUS_STEALTHED, OBJECT_STATUS_DETECTED, OBJECT_STATUS_DISGUISED, OBJECT_STATUS_UNDER_CONSTRUCTION } = ObjectStatusTypes
const { OBJECTSHROUD_CLEAR, OBJECTSHROUD_PARTIAL_CLEAR } = ObjectShroudStatus
const { FROM_CENTER_2D } = DistanceCalculationType

// What the C++ makes anew in each call. One of each is enough, since no condition is evaluated while another one is.
const iCoord = new ICoord3D()
const center = new Coord3D()
const counts: number[] = []
const templates: (ThingTemplate | null)[] = []
let objectTypes: ObjectTypes | null = null
const stealthed = MAKE_OBJECT_STATUS_MASK(OBJECT_STATUS_STEALTHED)
const detectedOrDisguised = MAKE_OBJECT_STATUS_MASK(OBJECT_STATUS_DETECTED, OBJECT_STATUS_DISGUISED)
const factionBuilding = MAKE_KINDOF_MASK(KindOfType.KINDOF_MP_COUNT_FOR_VICTORY, KindOfType.KINDOF_STRUCTURE)
const structure = MAKE_KINDOF_MASK(KindOfType.KINDOF_STRUCTURE)
const techBuilding = MAKE_KINDOF_MASK(KindOfType.KINDOF_TECH_BUILDING)

/** `ObjectTypesTemp types;`: an empty list. */
function ObjectTypesTemp(): ObjectTypes {
  objectTypes ??= new ObjectTypes()
  objectTypes.m_listName = ''
  objectTypes.m_objectTypes.length = 0
  return objectTypes
}

/** How Generals asks whether something changed; Zero Hour keeps the frame of the last evaluation with the condition. */
function justChanged(frame: number): boolean { return frame + 1 >= G.TheGameLogic!.getFrame() }

/** rts::sum */
function sum(vecOfValues: number[]): number {
  let retVal = 0
  for (const it of vecOfValues) retVal = (retVal + it) | 0
  return retVal
}

/** The switch over Parameter::LESS_THAN to NOT_EQUAL that eleven conditions of the C++ have. */
function compare(a: number, comparison: number, b: number): boolean {
  switch (comparison) {
    case Parameter_LESS_THAN: return a < b
    case Parameter_LESS_EQUAL: return a <= b
    case Parameter_EQUAL: return a === b
    case Parameter_GREATER_EQUAL: return a >= b
    case Parameter_GREATER: return a > b
    case Parameter_NOT_EQUAL: return a !== b
  }
  return false
}

class TransportStatus {
  m_nextStatus: TransportStatus | null = null
  m_objID: ObjectID = ObjectID.INVALID_ID
  m_frameNumber = 0
  m_unitCount = 0

  destroy(): void {
    this.m_nextStatus?.destroy()
  }
}

/** The variables of ScriptConditions.cpp. */
export const ScriptConditionsFile = {
  s_transportStatuses: null as TransportStatus | null,
  key_warehouseUpdate: new StaticNameKey('SupplyWarehouseDockUpdate'),
}

export abstract class ScriptConditionsInterface extends SubsystemInterface {
  abstract override init(): void
  abstract override reset(): void
  abstract override update(): void
  /** evaluate a script condition. */
  abstract evaluateCondition(pCondition: Condition | null): boolean
  abstract evaluateSkirmishCommandButtonIsReady(pSkirmishPlayerParm: Parameter | null, pTeamParm: Parameter | null, pCommandButtonParm: Parameter | null, allReady: boolean): boolean
  abstract evaluateTeamIsContained(pTeamParm: Parameter | null, allContained: boolean): boolean
}

export class ScriptConditions extends ScriptConditionsInterface {
  override init(): void {
    this.reset()
  }

  override reset(): void {
    ScriptConditionsFile.s_transportStatuses?.destroy()
    ScriptConditionsFile.s_transportStatuses = null
  }

  override update(): void {}

  /**
   * Finds the player by the name in the parameter, and if found caches the player mask in the parameter so we don't have to do a name search. May return null if the
   * player doesn't exist.
   */
  playerFromParam(pSideParm: Parameter | null): Player | null {
    let pPlayer: Player | null = null
    let mask = pSideParm!.getInt()
    if (mask) {
      pPlayer = G.ThePlayerList!.getPlayerFromMask(mask & 0xffff) // a PlayerMaskType has 16 bits
    } else {
      pPlayer = G.TheScriptEngine!.getPlayerFromAsciiString(pSideParm!.getString())
      if (pPlayer) {
        // Enemy player can change dynamically, so don't cache the player mask.  jba. Nor where several play the mission: the name is now this one of them and now that one.
        if (pSideParm!.getString() !== THIS_PLAYER_ENEMY && !G.TheScriptEngine!.m_party) mask = pPlayer.getPlayerMask()
      } else {
        mask = 0xffff0000 | 0
      }
      pSideParm!.friend_setInt(mask)
    }
    return pPlayer
  }

  objectTypesFromParam(pTypeParm: Parameter | null, outObjectTypes: ObjectTypes | null): void {
    if (!(pTypeParm && outObjectTypes)) return
    const str = pTypeParm.getString()
    if (str === '') return
    const types = G.TheScriptEngine!.getObjectTypes(str)
    if (!types) {
      outObjectTypes.addObjectType(str)
    } else {
      outObjectTypes.m_listName = types.m_listName
      outObjectTypes.m_objectTypes.length = 0
      for (const it of types.m_objectTypes) outObjectTypes.m_objectTypes.push(it)
    }
  }

  evaluateAllDestroyed(pSideParm: Parameter | null): boolean {
    const pPlayer = this.playerFromParam(pSideParm)
    if (pPlayer) return !pPlayer.hasAnyObjects()
    return true // Non existent player is all destroyed. :)
  }

  evaluateAllBuildFacilitiesDestroyed(pSideParm: Parameter | null): boolean {
    const pPlayer = this.playerFromParam(pSideParm)
    if (pPlayer) return !pPlayer.hasAnyBuildFacility()
    return true // Non existent player is all destroyed. :)
  }

  evaluateIsDestroyed(pTeamParm: Parameter | null): boolean {
    // The team is the team based on the name, and the calling team (if any) and the team that is being considered for the condition.  jba. :)
    const theTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    if (theTeam) return !theTeam.hasAnyObjects()
    return false // Non existent team is not destroyed.
  }

  evaluateBridgeBroken(pBridgeParm: Parameter | null): boolean {
    // Don't bother checking if no bridges changed damage states.
    if (!G.TheTerrainLogic!.anyBridgesDamageStatesChanged()) return false
    const theBridge = G.TheScriptEngine!.getUnitNamed(pBridgeParm!.getString())
    if (theBridge) return G.TheTerrainLogic!.isBridgeBroken(theBridge)
    return false
  }

  evaluateBridgeRepaired(pBridgeParm: Parameter | null): boolean {
    // Don't bother checking if no bridges changed damage states.
    if (!G.TheTerrainLogic!.anyBridgesDamageStatesChanged()) return false
    const theBridge = G.TheScriptEngine!.getUnitNamed(pBridgeParm!.getString())
    if (theBridge) return G.TheTerrainLogic!.isBridgeRepaired(theBridge)
    return false
  }

  evaluateNamedUnitDestroyed(pUnitParm: Parameter | null): boolean {
    const theUnit = G.TheScriptEngine!.getUnitNamed(pUnitParm!.getString())
    if (theUnit) return theUnit.isEffectivelyDead()
    if (G.TheScriptEngine!.didUnitExist(pUnitParm!.getString())) return true
    return false // Non existent unit is not destroyed.
  }

  evaluateNamedUnitExists(pUnitParm: Parameter | null): boolean {
    const theUnit = G.TheScriptEngine!.getUnitNamed(pUnitParm!.getString())
    if (theUnit) return !theUnit.isEffectivelyDead()
    return false // Doesn't exist.
  }

  evaluateNamedUnitDying(pUnitParm: Parameter | null): boolean {
    const theUnit = G.TheScriptEngine!.getUnitNamed(pUnitParm!.getString())
    if (theUnit) return theUnit.isEffectivelyDead()
    return false // already totally killed, or it never existed
  }

  evaluateNamedUnitTotallyDead(pUnitParm: Parameter | null): boolean {
    const theUnit = G.TheScriptEngine!.getUnitNamed(pUnitParm!.getString())
    if (theUnit) return false // if the unit still exists, it isn't totally dead.
    // Did exist, now it doesn't.  So it is really, really dead.
    if (G.TheScriptEngine!.didUnitExist(pUnitParm!.getString())) return true
    return false // Non existent unit is not dead.
  }

  evaluateHasUnits(pTeamParm: Parameter | null): boolean {
    const desiredTeamName = pTeamParm!.getString()
    // If they are calling a <this team> condition, do it.
    if (desiredTeamName === THIS_TEAM) {
      const theTeam = G.TheScriptEngine!.getTeamNamed(desiredTeamName)
      if (theTeam) return theTeam.hasAnyUnits()
      return false // Non existent team has no units.
    }
    const thisTeam = G.TheScriptEngine!.getTeamNamed(THIS_TEAM)
    if (thisTeam && thisTeam.getName() === desiredTeamName) return thisTeam.hasAnyUnits()

    // It isn't THIS_TEAM, and doesn't match the THIS_TEAM, so check if any team with this name has units.
    const pProto = G.TheTeamFactory!.findTeamPrototype(desiredTeamName)
    if (pProto) {
      for (let team = pProto.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        if (team.hasAnyUnits()) return true
      }
    }
    return false // Non existent team has no units.
  }

  evaluateTeamInsideAreaPartially(pTeamParm: Parameter | null, pTriggerAreaParm: Parameter | null, pTypeParm: Parameter | null): boolean {
    const theTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(pTriggerAreaParm!.getString())
    if (pTrig === null) return false
    if (theTeam) return theTeam.someInsideSomeOutside(pTrig, pTypeParm!.getInt() >>> 0) || theTeam.allInside(pTrig, pTypeParm!.getInt() >>> 0)
    return false // Non existent team isn't in trigger area. :)
  }

  evaluateNamedInsideArea(pUnitParm: Parameter | null, pTriggerAreaParm: Parameter | null): boolean {
    const theObj = G.TheScriptEngine!.getUnitNamed(pUnitParm!.getString())
    if (!theObj) return false
    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(pTriggerAreaParm!.getString())
    if (pTrig === null) return false
    const pCoord = theObj.getPosition()!
    iCoord.x = toInt(pCoord.x)
    iCoord.y = toInt(pCoord.y)
    iCoord.z = toInt(pCoord.z)
    return pTrig.pointInTrigger(iCoord)
  }

  evaluatePlayerHasUnitTypeInArea(pCondition: Condition | null, pPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pCountParm: Parameter | null, pTypeParm: Parameter | null, pTriggerParm: Parameter | null): boolean {
    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(pTriggerParm!.getString())
    if (pTrig === null) return false

    const pPlayer = this.playerFromParam(pPlayerParm)
    if (!pPlayer) return false
    let anyChanges = false
    if (pCondition!.getCustomData() === 0) anyChanges = true

    for (const it of teamsOfAll(pPlayer)) {
      if (anyChanges) break
      for (let team = it!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        if (anyChanges) break
        if (team.didEnterOrExit()) anyChanges = true
      }
    }

    // Objects were added/deleted last frame, so count could have changed.  jba.
    if (RTS.GENERALS ? justChanged(G.TheScriptEngine!.getFrameObjectCountChanged()) : G.TheScriptEngine!.getFrameObjectCountChanged() > pCondition!.getCustomFrame()) anyChanges = true

    if (!anyChanges) {
      if (pCondition!.getCustomData() === -1) return false
      if (pCondition!.getCustomData() === 1) return true
    }

    const types = ObjectTypesTemp()
    this.objectTypesFromParam(pTypeParm, types)

    let count = 0
    for (const it of teamsOfAll(pPlayer)) {
      for (let team = it!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        for (let pObj = team.getFirstItemIn_TeamMemberList(); pObj; pObj = pObj.dlink_next_TeamMemberList()) {
          if (types.isInSet_ThingTemplate(pObj.getTemplate())) {
            if (pObj.isInside(pTrig)) {
              // dead objects will not be considered, except crates ... they are "dead" cause they have no body and health, but are a class of object we want to
              // trigger this stuff
              if (!(pObj.isEffectivelyDead() || pObj.isKindOf(KINDOF_INERT)) || pObj.isKindOf(KINDOF_CRATE)) count++
            }
          }
        }
      }
    }

    const comparison = compare(count, pComparisonParm!.getInt(), pCountParm!.getInt())
    pCondition!.setCustomData(comparison ? 1 : -1)
    pCondition!.setCustomFrame(G.TheScriptEngine!.getFrameObjectCountChanged())
    return comparison
  }

  evaluatePlayerHasUnitKindInArea(pCondition: Condition | null, pPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pCountParm: Parameter | null, pKindParm: Parameter | null, pTriggerParm: Parameter | null): boolean {
    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(pTriggerParm!.getString())
    if (pTrig === null) return false

    const kind = pKindParm!.getInt() as KindOfType

    const pPlayer = this.playerFromParam(pPlayerParm)
    if (!pPlayer) return false

    let anyChanges = false
    if (pCondition!.getCustomData() === 0) anyChanges = true

    for (const it of teamsOfAll(pPlayer)) {
      if (anyChanges) break
      for (let team = it!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        if (anyChanges) break
        if (team.didEnterOrExit()) anyChanges = true
      }
    }
    // Objects were added/deleted since we cached, so count could have changed.  jba.
    if (RTS.GENERALS ? justChanged(G.TheScriptEngine!.getFrameObjectCountChanged()) : G.TheScriptEngine!.getFrameObjectCountChanged() > pCondition!.getCustomFrame()) anyChanges = true
    if (!anyChanges) {
      if (pCondition!.getCustomData() === -1) return false
      if (pCondition!.getCustomData() === 1) return true
    }

    let count = 0
    for (const it of teamsOfAll(pPlayer)) {
      for (let team = it!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        for (let pObj = team.getFirstItemIn_TeamMemberList(); pObj; pObj = pObj.dlink_next_TeamMemberList()) {
          if (pObj.isKindOf(kind)) {
            if (pObj.isInside(pTrig)) {
              if (!(pObj.isEffectivelyDead() || pObj.isKindOf(KINDOF_INERT))) count++
            }
          }
        }
      }
    }

    const comparison = compare(count, pComparisonParm!.getInt(), pCountParm!.getInt())
    // A fault of the C++: the frame goes where the answer belongs, and the frame of the answer stays 0.
    if (!RTS.GENERALS) pCondition!.setCustomData(G.TheScriptEngine!.getFrameObjectCountChanged())
    return comparison
  }

  evaluateTeamStateIs(pTeamParm: Parameter | null, pStateParm: Parameter | null): boolean {
    const theTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    const stateName = pStateParm!.getString()
    if (theTeam) return theTeam.getState() === stateName
    return false // Non existent team isn't in any state.
  }

  evaluateTeamStateIsNot(pTeamParm: Parameter | null, pStateParm: Parameter | null): boolean {
    const theTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    const stateName = pStateParm!.getString()
    if (theTeam) return !(theTeam.getState() === stateName)
    return false // Non existent team isn't in any state.
  }

  evaluateNamedOutsideArea(pUnitParm: Parameter | null, pTriggerParm: Parameter | null): boolean {
    return !this.evaluateNamedInsideArea(pUnitParm, pTriggerParm)
  }

  evaluateTeamInsideAreaEntirely(pTeamParm: Parameter | null, pTriggerParm: Parameter | null, pTypeParm: Parameter | null): boolean {
    const theTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(pTriggerParm!.getString())
    if (pTrig === null) return false
    if (theTeam) return theTeam.allInside(pTrig, pTypeParm!.getInt() >>> 0)
    return false // Non existent team isn't in trigger area. :)
  }

  evaluateTeamOutsideAreaEntirely(pTeamParm: Parameter | null, pTriggerParm: Parameter | null, pTypeParm: Parameter | null): boolean {
    return !(this.evaluateTeamInsideAreaEntirely(pTeamParm, pTriggerParm, pTypeParm) || this.evaluateTeamInsideAreaPartially(pTeamParm, pTriggerParm, pTypeParm))
  }

  evaluateNamedAttackedByType(pUnitParm: Parameter | null, pTypeParm: Parameter | null): boolean {
    const theObj = G.TheScriptEngine!.getUnitNamed(pUnitParm!.getString())
    if (!theObj) return false
    const theBodyModule = theObj.getBodyModule()
    if (!theBodyModule) return false
    const lastDamageInfo = theBodyModule.getLastDamageInfo()
    if (!lastDamageInfo) return false

    const attackerTemplate = RTS.GENERALS ? null : lastDamageInfo.in.m_sourceTemplate
    if (attackerTemplate) {
      // New system... we don't care if the attacker is alive or dead... we just want the type right?
      const types = ObjectTypesTemp()
      this.objectTypesFromParam(pTypeParm, types)
      if (types.isInSet_ThingTemplate(attackerTemplate)) return true
    } else {
      // Old system... just incase m_sourceTemplate doesn't get set, don't want to foobar the logic.
      const id = lastDamageInfo.in.m_sourceID
      const pAttacker = G.TheGameLogic!.findObjectByID(id)
      if (!pAttacker || !pAttacker.getTemplate()) return false
      const types = ObjectTypesTemp()
      this.objectTypesFromParam(pTypeParm, types)
      if (types.isInSet(pAttacker.getTemplate()!.getName())) return true
    }
    return false
  }

  evaluateTeamAttackedByType(pTeamParm: Parameter | null, pTypeParm: Parameter | null): boolean {
    const theTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    if (!theTeam) return false

    // The C++ makes the same list once more for each member.
    const types = ObjectTypesTemp()
    this.objectTypesFromParam(pTypeParm, types)

    for (let pCur = theTeam.getFirstItemIn_TeamMemberList(); pCur; pCur = pCur.dlink_next_TeamMemberList()) {
      const theBodyModule = pCur.getBodyModule()
      if (!theBodyModule) continue
      const lastDamageInfo = theBodyModule.getLastDamageInfo()
      if (!lastDamageInfo) continue

      const attackerTemplate = RTS.GENERALS ? null : lastDamageInfo.in.m_sourceTemplate
      if (attackerTemplate) {
        // New system... we don't care if the attacker is alive or dead... we just want the type right?
        if (types.isInSet_ThingTemplate(attackerTemplate)) return true
      } else {
        // Old system... just incase m_sourceTemplate doesn't get set, don't want to foobar the logic.
        const id = lastDamageInfo.in.m_sourceID
        const pAttacker = G.TheGameLogic!.findObjectByID(id)
        if (!pAttacker || !pAttacker.getTemplate()) continue
        if (types.isInSet(pAttacker.getTemplate()!.getName())) return true
      }
    }
    return false
  }

  evaluateNamedAttackedByPlayer(pUnitParm: Parameter | null, pPlayerParm: Parameter | null): boolean {
    const theObj = G.TheScriptEngine!.getUnitNamed(pUnitParm!.getString())
    if (!theObj) return false
    const theBodyModule = theObj.getBodyModule()
    if (!theBodyModule) return false
    const lastDamageInfo = theBodyModule.getLastDamageInfo()
    if (!lastDamageInfo) return false

    const id = lastDamageInfo.in.m_sourceID
    const pAttacker = G.TheGameLogic!.findObjectByID(id)
    let pPlayer: Player | null = null
    if (lastDamageInfo.in.m_sourcePlayerMask) pPlayer = G.ThePlayerList!.getPlayerFromMask(lastDamageInfo.in.m_sourcePlayerMask)
    if (pPlayer || pAttacker) {
      const victimPlayer = this.playerFromParam(pPlayerParm)
      if (pPlayer === victimPlayer) return true
      if (!pAttacker) return false // wasn't attacked.
      return pAttacker.getControllingPlayer() === victimPlayer
    }
    return false
  }

  evaluateTeamAttackedByPlayer(pTeamParm: Parameter | null, pPlayerParm: Parameter | null): boolean {
    const theTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    if (!theTeam) return false

    for (let pCur = theTeam.getFirstItemIn_TeamMemberList(); pCur; pCur = pCur.dlink_next_TeamMemberList()) {
      const theBodyModule = pCur.getBodyModule()
      if (!theBodyModule) continue
      const lastDamageInfo = theBodyModule.getLastDamageInfo()
      if (!lastDamageInfo) continue
      const id = lastDamageInfo.in.m_sourceID
      const pAttacker = G.TheGameLogic!.findObjectByID(id)
      if (!pAttacker) continue
      if (pAttacker.getControllingPlayer() === this.playerFromParam(pPlayerParm)) return true
    }
    return false
  }

  evaluateBuiltByPlayer(pCondition: Condition | null, pTypeParm: Parameter | null, pPlayerParm: Parameter | null): boolean {
    if (pCondition!.getCustomData() !== 0) {
      // We have a cached value.
      if (RTS.GENERALS ? !justChanged(G.TheScriptEngine!.getFrameObjectCountChanged()) : G.TheScriptEngine!.getFrameObjectCountChanged() === pCondition!.getCustomFrame()) {
        // object count hasn't changed.  Use cached value.
        if (pCondition!.getCustomData() === 1) return true
        if (pCondition!.getCustomData() === -1) return false
      }
    }
    const pPlayer = this.playerFromParam(pPlayerParm)
    if (!pPlayer) return false

    const pTemplate = G.TheThingFactory!.findTemplate(pTypeParm!.getString())
    if (!pTemplate) return false

    const types = ObjectTypesTemp()
    this.objectTypesFromParam(pTypeParm, types)

    counts.length = 0
    templates.length = 0
    const numTemplates = types.prepForPlayerCounting(templates, counts)
    if (numTemplates > 0) pPlayer.countObjectsByThingTemplate(numTemplates, templates, false, counts)
    else return false

    const sumOfObjs = sum(counts)
    pCondition!.setCustomData(sumOfObjs !== 0 ? 1 : -1)
    pCondition!.setCustomFrame(G.TheScriptEngine!.getFrameObjectCountChanged())
    return sumOfObjs !== 0
  }

  evaluateNamedCreated(pUnitParm: Parameter | null): boolean {
    // This is actually evaluateNamedExists(...)
    return G.TheScriptEngine!.getUnitNamed(pUnitParm!.getString()) !== null
  }

  evaluateTeamCreated(pTeamParm: Parameter | null): boolean {
    const pTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    if (pTeam) return pTeam.isCreated()
    return false
  }

  evaluateUnitHealth(pUnitParm: Parameter | null, pComparisonParm: Parameter | null, pHealthPercent: Parameter | null): boolean {
    const theObj = G.TheScriptEngine!.getUnitNamed(pUnitParm!.getString())
    if (!theObj) return false
    if (!theObj.getBodyModule()) return false

    const curHealth = theObj.getBodyModule()!.getHealth()
    const initialHealth = theObj.getBodyModule()!.getInitialHealth()
    const curPercent = toInt(fround(fround(fround(curHealth * 100) + fround(initialHealth / 2)) / initialHealth))
    return compare(curPercent, pComparisonParm!.getInt(), pHealthPercent!.getInt())
  }

  evaluatePlayerHasCredits(pCreditsParm: Parameter | null, pComparisonParm: Parameter | null, pPlayerParm: Parameter | null): boolean {
    const pPlayer = this.playerFromParam(pPlayerParm)
    if (!pPlayer) return false
    // countMoney() is unsigned, so the C++ compares unsigned.
    if (pPlayer.getMoney()) return compare(pCreditsParm!.getInt() >>> 0, pComparisonParm!.getInt(), Math.min(sum(together(pPlayer).map(it => it.getMoney()!.countMoney())), 0xffffffff))
    return false
  }

  evaluateBuildingEntered(pPlayerParm: Parameter | null, pItemParm: Parameter | null): boolean {
    const theObj = G.TheScriptEngine!.getUnitNamed(pItemParm!.getString())
    if (!theObj) return false
    const contain = theObj.getContain()
    if (!contain) return false
    const playerMask = theObj.getContain()!.getPlayerWhoEntered()
    if (playerMask === 0) return false
    const pPlayer = this.playerFromParam(pPlayerParm)
    if (!pPlayer) return false
    return playerMask === pPlayer.getPlayerMask()
  }

  evaluateIsBuildingEmpty(pItemParm: Parameter | null): boolean {
    const theBuilding = G.TheScriptEngine!.getUnitNamed(pItemParm!.getString())
    if (!theBuilding) return false
    const contain = theBuilding.getContain()
    if (!contain) return false
    return !(contain.getContainCount() > 0)
  }

  evaluateEnemySighted(pItemParm: Parameter | null, pAllianceParm: Parameter | null, pPlayerParm: Parameter | null): boolean {
    const theObj = G.TheScriptEngine!.getUnitNamed(pItemParm!.getString())
    if (!theObj) return false
    const pPlayer = this.playerFromParam(pPlayerParm)
    if (!pPlayer) return false

    // filter out appropriately based on alliances
    let relationDescriber = 0
    switch (pAllianceParm!.getInt()) {
      case Parameter_REL_NEUTRAL:
        relationDescriber = PartitionFilterRelationship_RelationshipAllowTypes.ALLOW_NEUTRAL
        break
      case Parameter_REL_FRIEND:
        relationDescriber = PartitionFilterRelationship_RelationshipAllowTypes.ALLOW_ALLIES
        break
      case Parameter_REL_ENEMY:
        relationDescriber = PartitionFilterRelationship_RelationshipAllowTypes.ALLOW_ENEMIES
        break
    }
    const filterTeam = new PartitionFilterRelationship(theObj, relationDescriber)
    // and only stuff that is not dead
    const filterAlive = new PartitionFilterAlive()
    // and only nonstealthed items.
    const filterStealth = new PartitionFilterRejectByObjectStatus(stealthed, detectedOrDisguised)
    // and only on-map (or not)
    const filterMapStatus = new PartitionFilterSameMapStatus(theObj)
    const filters = [filterTeam, filterAlive, filterStealth, filterMapStatus]

    const visionRange = theObj.getVisionRange()

    const iter = G.ThePartitionManager!.iterateObjectsInRange(theObj, visionRange, FROM_CENTER_2D, filters)!
    let sighted = false
    for (let them = iter.first(); them; them = iter.next()) {
      if (them.getControllingPlayer() === pPlayer) {
        sighted = true
        break
      }
    }
    iter.destroy()
    return sighted
  }

  evaluateTypeSighted(pItemParm: Parameter | null, pTypeParm: Parameter | null, pPlayerParm: Parameter | null): boolean {
    const theObj = G.TheScriptEngine!.getUnitNamed(pItemParm!.getString())
    if (!theObj) return false
    const pPlayer = this.playerFromParam(pPlayerParm)
    if (!pPlayer) return false

    const types = ObjectTypesTemp()
    this.objectTypesFromParam(pTypeParm, types)

    // and only stuff that is not dead
    const filterAlive = new PartitionFilterAlive()
    // and only nonstealthed items.
    const filterStealth = new PartitionFilterRejectByObjectStatus(stealthed, detectedOrDisguised)
    // and only on-map (or not)
    const filterMapStatus = new PartitionFilterSameMapStatus(theObj)
    const filters = [filterAlive, filterStealth, filterMapStatus]

    const visionRange = theObj.getVisionRange()

    const iter = G.ThePartitionManager!.iterateObjectsInRange(theObj, visionRange, FROM_CENTER_2D, filters)!
    let sighted = false
    for (let them = iter.first(); them; them = iter.next()) {
      if (them.getControllingPlayer() === pPlayer) {
        if (types.isInSet(them.getTemplate()!.getName())) {
          sighted = true
          break
        }
      }
    }
    iter.destroy()
    return sighted
  }

  evaluateNamedDiscovered(pItemParm: Parameter | null, pPlayerParm: Parameter | null): boolean {
    const theObj = G.TheScriptEngine!.getUnitNamed(pItemParm!.getString())
    if (!theObj) return false
    const pPlayer = this.playerFromParam(pPlayerParm)
    if (!pPlayer) return false

    // We are held, so we are not visible.
    if (theObj.isDisabledByType(DisabledType.DISABLED_HELD)) return false

    // If we are stealthed we are not visible.
    if (theObj.getStatusBits().test(OBJECT_STATUS_STEALTHED) && !theObj.getStatusBits().test(OBJECT_STATUS_DETECTED) && !theObj.getStatusBits().test(OBJECT_STATUS_DISGUISED)) return false
    const shroud = theObj.getShroudedStatus(pPlayer.getPlayerIndex())
    return shroud === OBJECTSHROUD_CLEAR || shroud === OBJECTSHROUD_PARTIAL_CLEAR
  }

  evaluateTeamDiscovered(pTeamParm: Parameter | null, pPlayerParm: Parameter | null): boolean {
    const theTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    if (!theTeam) return false
    const pPlayer = this.playerFromParam(pPlayerParm)
    if (!pPlayer) return false

    for (let pObj = theTeam.getFirstItemIn_TeamMemberList(); pObj; pObj = pObj.dlink_next_TeamMemberList()) {
      // We are held, so we are not visible.
      if (pObj.isDisabledByType(DisabledType.DISABLED_HELD)) continue

      // If we are stealthed we are not visible.
      if (pObj.getStatusBits().test(OBJECT_STATUS_STEALTHED) && !pObj.getStatusBits().test(OBJECT_STATUS_DETECTED) && !pObj.getStatusBits().test(OBJECT_STATUS_DISGUISED)) continue
      const shroud = pObj.getShroudedStatus(pPlayer.getPlayerIndex())
      if (shroud === OBJECTSHROUD_CLEAR || shroud === OBJECTSHROUD_PARTIAL_CLEAR) return true
    }
    return false
  }

  evaluateMissionAttempts(_pPlayerParm: Parameter | null, _pComparisonParm: Parameter | null, _pAttemptsParm: Parameter | null): boolean {
    return false
  }

  evaluateNamedOwnedByPlayer(pUnitParm: Parameter | null, pPlayerParm: Parameter | null): boolean {
    const pPlayer = this.playerFromParam(pPlayerParm)
    if (!pPlayer) return false
    const pObj = G.TheScriptEngine!.getUnitNamed(pUnitParm!.getString())
    if (!pObj) return false
    return pObj.getControllingPlayer() === pPlayer
  }

  evaluateTeamOwnedByPlayer(pTeamParm: Parameter | null, pPlayerParm: Parameter | null): boolean {
    const pPlayer = this.playerFromParam(pPlayerParm)
    if (!pPlayer) return false
    const pTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    if (!pTeam) return false
    return pTeam.getControllingPlayer() === pPlayer
  }

  evaluatePlayerHasNOrFewerBuildings(pBuildingCountParm: Parameter | null, pPlayerParm: Parameter | null): boolean {
    const pPlayer = this.playerFromParam(pPlayerParm)
    if (!pPlayer) return false
    return pBuildingCountParm!.getInt() >= sum(together(pPlayer).map(it => it.countBuildings()))
  }

  evaluatePlayerHasNOrFewerFactionBuildings(pBuildingCountParm: Parameter | null, pPlayerParm: Parameter | null): boolean {
    const pPlayer = this.playerFromParam(pPlayerParm)
    if (!pPlayer) return false
    return pBuildingCountParm!.getInt() >= sum(together(pPlayer).map(it => it.countObjects(factionBuilding, KINDOFMASK_NONE)))
  }

  evaluatePlayerHasPower(pPlayerParm: Parameter | null): boolean {
    const pPlayer = this.playerFromParam(pPlayerParm)
    if (!pPlayer) return false
    const pPlayersEnergy = pPlayer.getEnergy()
    if (!pPlayersEnergy) return false
    return pPlayersEnergy.hasSufficientPower()
  }

  evaluateNamedReachedWaypointsEnd(pUnitParm: Parameter | null, pWaypointPathParm: Parameter | null): boolean {
    const theObj = G.TheScriptEngine!.getUnitNamed(pUnitParm!.getString())
    if (!theObj) return false
    const ai = theObj.getAIUpdateInterface()
    if (!ai) return false
    const targetWay = ai.getCompletedWaypoint()
    if (!targetWay) return false

    const pathName = pWaypointPathParm!.getString()
    if (targetWay.getPathLabel1() === pathName) return true
    if (targetWay.getPathLabel2() === pathName) return true
    if (targetWay.getPathLabel3() === pathName) return true
    return false
  }

  evaluateTeamReachedWaypointsEnd(pTeamParm: Parameter | null, pWaypointPathParm: Parameter | null): boolean {
    const theTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    if (!theTeam) return false

    const pathName = pWaypointPathParm!.getString()
    let anyAtEnd = false
    // Note - This returns true if any of the team completed the path.  This is as the current implementation tends to do group pathfinding by default, so we trigger
    // when the leader actually thinks that he has reached the end of the waypoint path.
    for (let pObj = theTeam.getFirstItemIn_TeamMemberList(); pObj; pObj = pObj.dlink_next_TeamMemberList()) {
      const ai = pObj.getAIUpdateInterface()
      if (!ai) continue // in case there are any rocks or trees in the team :)
      const targetWay = ai.getCompletedWaypoint()
      if (!targetWay) continue
      if (targetWay.getPathLabel1() === pathName) anyAtEnd = true
      if (targetWay.getPathLabel2() === pathName) anyAtEnd = true
      if (targetWay.getPathLabel3() === pathName) anyAtEnd = true
    }
    return anyAtEnd
  }

  evaluateNamedSelected(pCondition: Condition | null, pUnitParm: Parameter | null): boolean {
    if (G.TheGameEngine!.isMultiplayerSession()) return false
    if (G.TheCrew) {
      const unit = G.TheScriptEngine!.getUnitNamed(pUnitParm!.getString())
      return unit !== null && G.TheCrew.isChosen(unit.getID())
    }

    let anyChanges = false
    if (pCondition!.getCustomData() === 0) anyChanges = true
    // Selection changed since we cached the value.  jba.
    if (RTS.GENERALS ? justChanged(G.TheInGameUI!.getFrameSelectionChanged()) : G.TheInGameUI!.getFrameSelectionChanged() !== pCondition!.getCustomFrame()) anyChanges = true
    if (!anyChanges) {
      if (pCondition!.getCustomData() === -1) return false
      if (pCondition!.getCustomData() === 1) return true
    }

    let isSelected = false
    for (const draw of G.TheInGameUI!.getAllSelectedDrawables()!) {
      if (draw!.getObject()!.getName() === pUnitParm!.getString()) {
        isSelected = true
        break
      }
    }

    pCondition!.setCustomData(isSelected ? 1 : -1)
    pCondition!.setCustomFrame(G.TheInGameUI!.getFrameSelectionChanged())
    return isSelected
  }

  evaluateVideoHasCompleted(pVideoParm: Parameter | null): boolean {
    return G.TheScriptEngine!.isVideoComplete(pVideoParm!.getString(), true)
  }

  evaluateSpeechHasCompleted(pSpeechParm: Parameter | null): boolean {
    return G.TheScriptEngine!.isSpeechComplete(pSpeechParm!.getString(), true)
  }

  evaluateAudioHasCompleted(pAudioParm: Parameter | null): boolean {
    return G.TheScriptEngine!.isAudioComplete(pAudioParm!.getString(), true)
  }

  evaluatePlayerSpecialPowerFromUnitTriggered(pPlayerParm: Parameter | null, pSpecialPowerParm: Parameter | null, pUnitParm: Parameter | null): boolean {
    const pPlayer = this.playerFromParam(pPlayerParm)
    let sourceID: ObjectID = ObjectID.INVALID_ID
    if (pUnitParm) {
      const pUnit = G.TheScriptEngine!.getUnitNamed(pUnitParm.getString())
      // we cared about the source object, but it is dead.  No sense checking anymore, since we don't know it's objectID anymore. :P
      if (!pUnit) return false
      sourceID = pUnit.getID()
    }
    if (pPlayer) return G.TheScriptEngine!.isSpecialPowerTriggered(pPlayer.getPlayerIndex(), pSpecialPowerParm!.getString(), true, sourceID)
    return false
  }

  evaluatePlayerSpecialPowerFromUnitMidway(pPlayerParm: Parameter | null, pSpecialPowerParm: Parameter | null, pUnitParm: Parameter | null): boolean {
    const pPlayer = this.playerFromParam(pPlayerParm)
    let sourceID: ObjectID = ObjectID.INVALID_ID
    if (pUnitParm) {
      const pUnit = G.TheScriptEngine!.getUnitNamed(pUnitParm.getString())
      // we cared about the source object, but it is dead.  No sense checking anymore, since we don't know it's objectID anymore. :P
      if (!pUnit) return false
      sourceID = pUnit.getID()
    }
    if (pPlayer) return G.TheScriptEngine!.isSpecialPowerMidway(pPlayer.getPlayerIndex(), pSpecialPowerParm!.getString(), true, sourceID)
    return false
  }

  evaluatePlayerSpecialPowerFromUnitComplete(pPlayerParm: Parameter | null, pSpecialPowerParm: Parameter | null, pUnitParm: Parameter | null): boolean {
    const pPlayer = this.playerFromParam(pPlayerParm)
    let sourceID: ObjectID = ObjectID.INVALID_ID
    if (pUnitParm) {
      const pUnit = G.TheScriptEngine!.getUnitNamed(pUnitParm.getString())
      // we cared about the source object, but it is dead.  No sense checking anymore, since we don't know it's objectID anymore. :P
      if (!pUnit) return false
      sourceID = pUnit.getID()
    }
    if (pPlayer) return G.TheScriptEngine!.isSpecialPowerComplete(pPlayer.getPlayerIndex(), pSpecialPowerParm!.getString(), true, sourceID)
    return false
  }

  evaluateUpgradeFromUnitComplete(pPlayerParm: Parameter | null, pUpgradeParm: Parameter | null, pUnitParm: Parameter | null): boolean {
    const pPlayer = this.playerFromParam(pPlayerParm)
    let sourceID: ObjectID = ObjectID.INVALID_ID
    if (pUnitParm) {
      const pUnit = G.TheScriptEngine!.getUnitNamed(pUnitParm.getString())
      // we cared about the source object, but it is dead.  No sense checking anymore, since we don't know it's objectID anymore. :P
      if (!pUnit) return false
      sourceID = pUnit.getID()
    }
    if (pPlayer) return G.TheScriptEngine!.isUpgradeComplete(pPlayer.getPlayerIndex(), pUpgradeParm!.getString(), true, sourceID)
    return false
  }

  evaluateScienceAcquired(pPlayerParm: Parameter | null, pScienceParm: Parameter | null): boolean {
    const pPlayer = this.playerFromParam(pPlayerParm)
    if (pPlayer) {
      const science = G.TheScienceStore!.getScienceFromInternalName(pScienceParm!.getString())
      if (science === ScienceType.SCIENCE_INVALID) return false
      return G.TheScriptEngine!.isScienceAcquired(pPlayer.getPlayerIndex(), science, true)
    }
    return false
  }

  evaluateCanPurchaseScience(pPlayerParm: Parameter | null, pScienceParm: Parameter | null): boolean {
    const pPlayer = this.playerFromParam(pPlayerParm)
    if (pPlayer) {
      const science = G.TheScienceStore!.getScienceFromInternalName(pScienceParm!.getString())
      if (science === ScienceType.SCIENCE_INVALID) return false
      return pPlayer.isCapableOfPurchasingScience(science)
    }
    return false
  }

  evaluateSciencePurchasePoints(pPlayerParm: Parameter | null, pSciencePointParm: Parameter | null): boolean {
    const pPlayer = this.playerFromParam(pPlayerParm)
    if (pPlayer) {
      const pointsNeeded = pSciencePointParm!.getInt()
      return pPlayer.getSciencePurchasePoints() >= pointsNeeded
    }
    return false
  }

  evaluateNamedHasFreeContainerSlots(pUnitParm: Parameter | null): boolean {
    const pUnit = G.TheScriptEngine!.getUnitNamed(pUnitParm!.getString())
    if (!pUnit) return false
    const contain = pUnit.getContain()
    if (contain) {
      const max = contain.getContainMax() >>> 0 // -1, "I don't care", is more than any count
      const cur = contain.getContainCount()
      if (cur < max) return true
    }
    return false
  }

  evaluateNamedEnteredArea(pUnitParm: Parameter | null, pTriggerParm: Parameter | null): boolean {
    const pUnit = G.TheScriptEngine!.getUnitNamed(pUnitParm!.getString())
    if (!pUnit) return false
    if (pUnit.isKindOf(KINDOF_INERT)) return false
    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(pTriggerParm!.getString())
    if (!pTrig) return false
    return pUnit.didEnter(pTrig)
  }

  evaluateNamedExitedArea(pUnitParm: Parameter | null, pTriggerParm: Parameter | null): boolean {
    const pUnit = G.TheScriptEngine!.getUnitNamed(pUnitParm!.getString())
    if (!pUnit) return false
    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(pTriggerParm!.getString())
    if (!pTrig) return false
    return pUnit.didExit(pTrig)
  }

  evaluateTeamEnteredAreaEntirely(pTeamParm: Parameter | null, pTriggerParm: Parameter | null, pTypeParm: Parameter | null): boolean {
    const pTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    if (!pTeam) return false
    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(pTriggerParm!.getString())
    if (pTrig) return pTeam.didAllEnter(pTrig, pTypeParm!.getInt() >>> 0)
    return false
  }

  evaluateTeamEnteredAreaPartially(pTeamParm: Parameter | null, pTriggerParm: Parameter | null, pTypeParm: Parameter | null): boolean {
    const pTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    if (!pTeam) return false
    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(pTriggerParm!.getString())
    if (pTrig) return pTeam.didPartialEnter(pTrig, pTypeParm!.getInt() >>> 0)
    return false
  }

  evaluateTeamExitedAreaEntirely(pTeamParm: Parameter | null, pTriggerParm: Parameter | null, pTypeParm: Parameter | null): boolean {
    const pTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    if (!pTeam) return false
    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(pTriggerParm!.getString())
    if (!pTrig) return false
    return pTeam.didAllExit(pTrig, pTypeParm!.getInt() >>> 0)
  }

  evaluateTeamExitedAreaPartially(pTeamParm: Parameter | null, pTriggerParm: Parameter | null, pTypeParm: Parameter | null): boolean {
    const pTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    if (!pTeam) return false
    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(pTriggerParm!.getString())
    if (!pTrig) return false
    return pTeam.didPartialExit(pTrig, pTypeParm!.getInt() >>> 0)
  }

  evaluateMultiplayerAlliedVictory(): boolean {
    return G.TheVictoryConditions!.isLocalAlliedVictory()
  }

  evaluateMultiplayerAlliedDefeat(): boolean {
    return G.TheVictoryConditions!.isLocalAlliedDefeat()
  }

  evaluateMultiplayerPlayerDefeat(): boolean {
    return G.TheVictoryConditions!.isLocalDefeat() && !G.TheVictoryConditions!.isLocalAlliedDefeat()
  }

  evaluatePlayerUnitCondition(pCondition: Condition | null, pPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pCountParm: Parameter | null, pUnitTypeParm: Parameter | null): boolean {
    if (pCondition!.getCustomData() !== 0) {
      // We have a cached value.
      if (RTS.GENERALS ? !justChanged(G.TheScriptEngine!.getFrameObjectCountChanged()) : G.TheScriptEngine!.getFrameObjectCountChanged() === pCondition!.getCustomFrame()) {
        // object count hasn't changed since we cached.  Use cached value.
        if (pCondition!.getCustomData() === 1) return true
        if (pCondition!.getCustomData() === -1) return false
      }
    }

    const pPlayer = this.playerFromParam(pPlayerParm)
    if (!pPlayer) return false

    const types = ObjectTypesTemp()
    this.objectTypesFromParam(pUnitTypeParm, types)

    counts.length = 0
    templates.length = 0
    const numObjs = types.prepForPlayerCounting(templates, counts)
    let count = 0
    if (numObjs > 0) {
      for (const each of together(pPlayer)) {
        if (isAskedForSide(pPlayer, each, templates)) continue
        each.countObjectsByThingTemplate(numObjs, templates, false, counts)
        count += sum(counts)
      }
    }

    const comparison = compare(count, pComparisonParm!.getInt(), pCountParm!.getInt())
    pCondition!.setCustomData(comparison ? 1 : -1)
    pCondition!.setCustomFrame(G.TheScriptEngine!.getFrameObjectCountChanged())
    return comparison
  }

  evaluatePlayerHasComparisonPercentPower(pPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pPercentParm: Parameter | null): boolean {
    const pPlayer = this.playerFromParam(pPlayerParm)
    if (!pPlayer) return false
    const powerRatio = pPlayer.getEnergy()!.getEnergySupplyRatio()
    const testRatio = fround(fround(pPercentParm!.getInt()) / 100)
    return compare(powerRatio, pComparisonParm!.getInt(), testRatio)
  }

  evaluatePlayerHasComparisonValueExcessPower(pPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pKWHParm: Parameter | null): boolean {
    const pPlayer = this.playerFromParam(pPlayerParm)
    if (!pPlayer) return false
    const desiredKilowattExcess = pKWHParm!.getInt()
    const actualKilowats = (pPlayer.getEnergy()!.getProduction() - pPlayer.getEnergy()!.getConsumption()) | 0
    return compare(actualKilowats, pComparisonParm!.getInt(), desiredKilowattExcess)
  }

  /** does any unit have this special power ready to use? */
  evaluateSkirmishSpecialPowerIsReady(pSkirmishPlayerParm: Parameter | null, pPower: Parameter | null): boolean {
    if (pPower!.getInt() === -1) return false
    if (pPower!.getInt() > 0 && pPower!.getInt() > G.TheGameLogic!.getFrame()) return false
    let nextFrame = G.TheGameLogic!.getFrame() + 10 * LOGICFRAMES_PER_SECOND
    const power = G.TheSpecialPowerStore!.findSpecialPowerTemplate(pPower!.getString())
    if (power === null) {
      pPower!.friend_setInt(-1) // flag as never true.
      return false
    }
    const pPlayer = this.playerFromParam(pSkirmishPlayerParm)
    if (pPlayer === null) return false

    for (const it of pPlayer.getPlayerTeams()!) {
      for (let team = it!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        for (let pObj = team.getFirstItemIn_TeamMemberList(); pObj; pObj = pObj.dlink_next_TeamMemberList()) {
          // can't fire if under construction or disabled.
          if (pObj.getStatusBits().test(OBJECT_STATUS_UNDER_CONSTRUCTION) || pObj.isDisabled()) continue
          const mod = pObj.getSpecialPowerModule(power)
          if (mod) {
            if (!G.TheSpecialPowerStore!.canUseSpecialPower(pObj, power)) continue
            if (mod.isReady()) return true
            if (mod.getReadyFrame() < nextFrame) nextFrame = mod.getReadyFrame()
          }
        }
      }
    }
    pPower!.friend_setInt(nextFrame)
    return false
  }

  evaluatePlayerDestroyedNOrMoreBuildings(pPlayerParm: Parameter | null, _pNumParm: Parameter | null, pOpponentParm: Parameter | null): boolean {
    // Never written, but both players are looked up, and with that their masks cached.
    this.playerFromParam(pPlayerParm)
    this.playerFromParam(pOpponentParm)
    return false
  }

  evaluateUnitHasEmptied(pUnitParm: Parameter | null): boolean {
    const object = G.TheScriptEngine!.getUnitNamed(pUnitParm!.getString())
    if (!object) return false

    // have we checked this one before?
    let stats = ScriptConditionsFile.s_transportStatuses
    while (stats) {
      if (stats.m_objID === object.getID()) break
      stats = stats.m_nextStatus
    }

    const cmi = object.getContain()
    const numPeeps = cmi ? cmi.getContainCount() : 0

    const frameNum = G.TheGameLogic!.getFrame()

    if (stats === null) {
      const transportStatus = new TransportStatus()
      transportStatus.m_objID = object.getID()
      transportStatus.m_frameNumber = frameNum
      transportStatus.m_unitCount = numPeeps
      transportStatus.m_nextStatus = ScriptConditionsFile.s_transportStatuses
      ScriptConditionsFile.s_transportStatuses = transportStatus
      return false
    }

    if (stats.m_frameNumber === (frameNum - 1) >>> 0) {
      // don't actually update the info on this round, because we want to make sure that multiple calls to this in the same frame actually work.
      if (stats.m_unitCount > 0 && numPeeps === 0) return true
    }

    // perform the update.
    stats.m_frameNumber = frameNum
    stats.m_unitCount = numPeeps
    return false
  }

  override evaluateTeamIsContained(pTeamParm: Parameter | null, allContained: boolean): boolean {
    const pTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    if (!pTeam) return false

    let anyConsidered = false
    for (let obj = pTeam.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
      let isContained = obj.getContainedBy() !== null
      if (!isContained) {
        // we could still be exiting, in which case we should pretend like we are contained.
        // A fault of the C++: isContained is false here, and stays so.
        const ai = obj.getAIUpdateInterface()
        if (ai) isContained = isContained && ai.getCurrentStateID() === AIStateType.AI_EXIT
      }

      if (isContained) {
        if (!allContained) return true
      } else {
        if (allContained) return false
      }
      anyConsidered = true
    }

    if (anyConsidered) return allContained
    return false
  }

  evaluateUnitHasObjectStatus(pUnitParm: Parameter | null, pObjectStatus: Parameter | null): boolean {
    const object = G.TheScriptEngine!.getUnitNamed(pUnitParm!.getString())
    if (!object) return false
    return object.getStatusBits().testForAny(pObjectStatus!.getStatus())
  }

  evaluateTeamHasObjectStatus(pTeamParm: Parameter | null, pObjectStatus: Parameter | null, entireTeam: boolean): boolean {
    const theTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    if (!theTeam) return false

    for (let pObj = theTeam.getFirstItemIn_TeamMemberList(); pObj; pObj = pObj.dlink_next_TeamMemberList()) {
      const currObjHasStatus = pObj.getStatusBits().testForAny(pObjectStatus!.getStatus())
      if (entireTeam && !currObjHasStatus) return false
      else if (!entireTeam && currObjHasStatus) return true
    }
    return entireTeam
  }

  evaluateSkirmishValueInArea(pCondition: Condition | null, pSkirmishPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pMoneyParm: Parameter | null, pTriggerParm: Parameter | null): boolean {
    const player = this.playerFromParam(pSkirmishPlayerParm)
    if (!player) return false
    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(pTriggerParm!.getString())
    if (!pTrig) return false

    let anyChanges = false
    if (pCondition!.getCustomData() === 0) anyChanges = true

    for (const it of teamsOfAll(player)) {
      if (anyChanges) break
      for (let team = it!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        if (anyChanges) break
        if (team.didEnterOrExit()) anyChanges = true
      }
    }
    // Objects were added/deleted since we cached, so count could have changed.  jba.
    if (RTS.GENERALS ? justChanged(G.TheScriptEngine!.getFrameObjectCountChanged()) : G.TheScriptEngine!.getFrameObjectCountChanged() !== pCondition!.getCustomFrame()) anyChanges = true
    if (!anyChanges) {
      if (pCondition!.getCustomData() === -1) return false
      if (pCondition!.getCustomData() === 1) return true
    }
    let totalCost = 0
    for (const it of teamsOfAll(player)) {
      for (let team = it!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        for (let pObj = team.getFirstItemIn_TeamMemberList(); pObj; pObj = pObj.dlink_next_TeamMemberList()) {
          if (!pObj.isKindOf(KINDOF_INERT) && pObj.isInside(pTrig)) {
            if (!pObj.isEffectivelyDead()) {
              const tt = pObj.getTemplate()
              if (!tt) continue
              totalCost = (totalCost + tt.friend_getBuildCost()) | 0
            }
          }
        }
      }
    }

    const comparison = compare(totalCost, pComparisonParm!.getInt(), pMoneyParm!.getInt())
    pCondition!.setCustomData(comparison ? 1 : -1)
    pCondition!.setCustomFrame(G.TheScriptEngine!.getFrameObjectCountChanged())
    return comparison
  }

  evaluateSkirmishPlayerIsFaction(pSkirmishPlayerParm: Parameter | null, pFactionParm: Parameter | null): boolean {
    const player = this.playerFromParam(pSkirmishPlayerParm)
    if (!player) return false
    return player.getSide() === pFactionParm!.getString()
  }

  evaluateSkirmishSuppliesWithinDistancePerimeter(pSkirmishPlayerParm: Parameter | null, pDistanceParm: Parameter | null, pLocationParm: Parameter | null, pValueParm: Parameter | null): boolean {
    const player = this.playerFromParam(pSkirmishPlayerParm)
    if (!player) return false
    const trigger = G.TheScriptEngine!.getQualifiedTriggerAreaByName(pLocationParm!.getString())
    if (!trigger) return false

    trigger.getCenterPoint(center)
    const distance = fround(trigger.getRadius() + pDistanceParm!.getReal())

    const compareToValue = pValueParm!.getReal()

    const f1 = new PartitionFilterAcceptByKindOf(structure, KINDOFMASK_NONE)
    const f2 = new PartitionFilterPlayerAffiliation(player, AllowPlayerRelationship.ALLOW_NEUTRAL, true)
    const filterMapStatus = new PartitionFilterOnMap()
    const filters = [f1, f2, filterMapStatus]

    const iter = G.ThePartitionManager!.iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(center, distance, FROM_CENTER_2D, filters, IterOrderType.ITER_FASTEST)!

    let maxValue = 0
    for (let them = iter.first(); them; them = iter.next()) {
      const warehouseModule = them.findUpdateModule(ScriptConditionsFile.key_warehouseUpdate.key()) as SupplyWarehouseDockUpdate | null
      if (!warehouseModule) continue
      const value = fround(Math.imul(player.getSupplyBoxValue(), warehouseModule.getBoxesStored()) >>> 0)
      if (value > maxValue) maxValue = value
    }
    iter.destroy()
    return maxValue > compareToValue
  }

  evaluateSkirmishPlayerTechBuildingWithinDistancePerimeter(pCondition: Condition | null, pSkirmishPlayerParm: Parameter | null, pDistanceParm: Parameter | null, pLocationParm: Parameter | null): boolean {
    const player = this.playerFromParam(pSkirmishPlayerParm)
    if (!player) return false
    // If we have a cached value, return it. [8/8/2003]
    if (pCondition!.getCustomData() === 1) return true
    if (pCondition!.getCustomData() === -1) return false

    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(pLocationParm!.getString())
    if (!pTrig) return false

    pTrig.getCenterPoint(center)
    const radius = fround(pTrig.getRadius() + pDistanceParm!.getReal())

    const f1 = new PartitionFilterAcceptByKindOf(techBuilding, KINDOFMASK_NONE)
    const f2 = new PartitionFilterPlayerAffiliation(player, AllowPlayerRelationship.ALLOW_ALLIES, false)
    const f3 = new PartitionFilterPlayer(player, false) // Don't find your own units, as our affiliation to self is neutral.
    const filterMapStatus = new PartitionFilterOnMap()
    const filters = [f1, f2, f3, filterMapStatus]

    const comparison = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(center, radius, FROM_CENTER_2D, filters) !== null
    pCondition!.setCustomData(comparison ? 1 : -1)
    return comparison
  }

  override evaluateSkirmishCommandButtonIsReady(_pSkirmishPlayerParm: Parameter | null, pTeamParm: Parameter | null, pCommandButtonParm: Parameter | null, allReady: boolean): boolean {
    const theTeam = G.TheScriptEngine!.getTeamNamed(pTeamParm!.getString())
    if (!theTeam) return false
    const commandButton = G.TheControlBar!.findCommandButton(pCommandButtonParm!.getString())
    if (!commandButton) return false

    for (let pObj = theTeam.getFirstItemIn_TeamMemberList(); pObj; pObj = pObj.dlink_next_TeamMemberList()) {
      if (commandButton.getSpecialPowerTemplate()) {
        if (!pObj.hasSpecialPower(commandButton.getSpecialPowerTemplate()!.getSpecialPowerType())) continue
      } else if (!commandButton.getUpgradeTemplate()) continue

      if (commandButton.isReady(pObj)) {
        if (!allReady) return true
      } else {
        if (allReady) return false
      }
    }
    return allReady
  }

  evaluateSkirmishUnownedFactionUnitComparison(_pSkirmishPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pCountParm: Parameter | null): boolean {
    const player = G.ThePlayerList!.getNeutralPlayer()
    if (!player) return false

    let numFactionUnits = 0
    for (const it of player.getPlayerTeams()!) {
      for (let team = it!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        for (let obj = team.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
          if (obj.isDisabledByType(DisabledType.DISABLED_UNMANNED)) ++numFactionUnits
        }
      }
    }
    return compare(numFactionUnits, pComparisonParm!.getInt(), pCountParm!.getInt())
  }

  evaluateSkirmishPlayerHasPrereqsToBuild(pSkirmishPlayerParm: Parameter | null, pObjectTypeParm: Parameter | null): boolean {
    const player = this.playerFromParam(pSkirmishPlayerParm)
    if (!player) return false
    const types = ObjectTypesTemp()
    this.objectTypesFromParam(pObjectTypeParm, types)
    return types.canBuildAny(player)
  }

  evaluateSkirmishPlayerHasComparisonGarrisoned(pSkirmishPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pCountParm: Parameter | null): boolean {
    const player = this.playerFromParam(pSkirmishPlayerParm)
    if (!player) return false

    let numGarrisonedBuildings = 0
    for (const it of teamsOfAll(player)) {
      for (let team = it!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        for (let obj = team.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
          const cmi = obj.getContain()
          if (!cmi) continue
          if (cmi.isGarrisonable() && cmi.getContainCount() > 0) ++numGarrisonedBuildings
        }
      }
    }
    return compare(numGarrisonedBuildings, pComparisonParm!.getInt(), pCountParm!.getInt())
  }

  evaluateSkirmishPlayerHasComparisonCapturedUnits(pSkirmishPlayerParm: Parameter | null, pComparisonParm: Parameter | null, pCountParm: Parameter | null): boolean {
    const player = this.playerFromParam(pSkirmishPlayerParm)
    if (!player) return false

    let numCapturedUnits = 0
    for (const it of teamsOfAll(player)) {
      for (let team = it!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        for (let obj = team.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
          if (obj.isCaptured()) ++numCapturedUnits
        }
      }
    }
    return compare(numCapturedUnits, pComparisonParm!.getInt(), pCountParm!.getInt())
  }

  evaluateSkirmishNamedAreaExists(_pSkirmishPlayerParm: Parameter | null, pTriggerParm: Parameter | null): boolean {
    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(pTriggerParm!.getString())
    return pTrig !== null
  }

  evaluateSkirmishPlayerHasUnitsInArea(pCondition: Condition | null, pSkirmishPlayerParm: Parameter | null, pTriggerParm: Parameter | null): boolean {
    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(pTriggerParm!.getString())
    if (pTrig === null) return false

    const pPlayer = this.playerFromParam(pSkirmishPlayerParm)
    if (!pPlayer) return false
    let anyChanges = false
    if (pCondition!.getCustomData() === 0) anyChanges = true

    for (const it of pPlayer.getPlayerTeams()!) {
      if (anyChanges) break
      for (let team = it!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        if (anyChanges) break
        if (team.didEnterOrExit()) anyChanges = true
      }
    }

    // Objects were added/deleted last frame, so count could have changed.  jba.
    if (RTS.GENERALS ? justChanged(G.TheScriptEngine!.getFrameObjectCountChanged()) : G.TheScriptEngine!.getFrameObjectCountChanged() > pCondition!.getCustomFrame()) anyChanges = true

    if (!anyChanges) {
      if (pCondition!.getCustomData() === -1) return false
      if (pCondition!.getCustomData() === 1) return true
    }

    if (RTS.GENERALS) {
      const center = new Coord3D()
      pTrig.getCenterPoint(center)
      const filters = [new PartitionFilterPlayer(pPlayer, true), new PartitionFilterPolygonTrigger(pTrig), new PartitionFilterOnMap()]
      const condition = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(center, pTrig.getRadius(), DistanceCalculationType.FROM_CENTER_2D, filters) !== null
      pCondition!.setCustomData(condition ? 1 : -1)
      return condition
    }

    let count = 0
    for (const it of pPlayer.getPlayerTeams()!) {
      for (let team = it!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        for (let pObj = team.getFirstItemIn_TeamMemberList(); pObj; pObj = pObj.dlink_next_TeamMemberList()) {
          if (pObj.isInside(pTrig)) {
            // dead objects will not be considered.
            if (!(pObj.isEffectivelyDead() || pObj.isKindOf(KINDOF_INERT) || pObj.isKindOf(KINDOF_PROJECTILE))) count++
          }
        }
      }
    }

    const comparison = count > 0
    pCondition!.setCustomData(comparison ? 1 : -1)
    pCondition!.setCustomFrame(G.TheScriptEngine!.getFrameObjectCountChanged())
    return comparison
  }

  evaluateSkirmishSupplySourceSafe(pCondition: Condition | null, pSkirmishPlayerParm: Parameter | null, pMinSupplyAmount: Parameter | null): boolean {
    // Trigger every 2*LOGICFRAMES_PER_SECOND. jba.
    const anyChanges = RTS.GENERALS ? (G.TheGameLogic!.getFrame() & 0x1f) === 0x1f : G.TheGameLogic!.getFrame() > pCondition!.getCustomFrame()
    if (!anyChanges) {
      if (pCondition!.getCustomData() === -1) return false
      if (pCondition!.getCustomData() === 1) return true
    }
    pCondition!.setCustomFrame(G.TheGameLogic!.getFrame() + 2 * LOGICFRAMES_PER_SECOND)
    const player = this.playerFromParam(pSkirmishPlayerParm)
    if (!player) return false
    const isSafe = player.isSupplySourceSafe(pMinSupplyAmount!.getInt())
    pCondition!.setCustomData(isSafe ? 1 : -1)
    return isSafe
  }

  evaluateSkirmishSupplySourceAttacked(pSkirmishPlayerParm: Parameter | null): boolean {
    const player = this.playerFromParam(pSkirmishPlayerParm)
    if (!player) return false
    return player.isSupplySourceAttacked()
  }

  evaluateSkirmishStartPosition(pSkirmishPlayerParm: Parameter | null, pStartNdx: Parameter | null): boolean {
    const player = this.playerFromParam(pSkirmishPlayerParm)
    if (!player) return false
    const ndx = (pStartNdx!.getInt() - 1) | 0 // externally 1, 2, 3, internally 0, 1, 2.
    const startNdx = player.getMpStartIndex()
    return ndx === startNdx
  }

  evaluateSkirmishPlayerHasBeenAttackedByPlayer(pSkirmishPlayerParm: Parameter | null, pAttackedByParm: Parameter | null): boolean {
    const player = this.playerFromParam(pSkirmishPlayerParm)
    if (!player) return false
    const srcPlayer = this.playerFromParam(pAttackedByParm)
    if (!srcPlayer) return false
    return player.getAttackedBy(srcPlayer.getPlayerIndex())
  }

  evaluateSkirmishPlayerIsOutsideArea(pCondition: Condition | null, pSkirmishPlayerParm: Parameter | null, pTriggerParm: Parameter | null): boolean {
    // Even though these will be prechecked in the other function, we want to preflight here as well.
    const player = this.playerFromParam(pSkirmishPlayerParm)
    if (!player) return false
    const pTrig = G.TheScriptEngine!.getQualifiedTriggerAreaByName(pTriggerParm!.getString())
    if (!pTrig) return false
    return !this.evaluateSkirmishPlayerHasUnitsInArea(pCondition, pSkirmishPlayerParm, pTriggerParm)
  }

  evaluateSkirmishPlayerHasDiscoveredPlayer(pSkirmishPlayerParm: Parameter | null, pDiscoveredByParm: Parameter | null): boolean {
    const player = this.playerFromParam(pSkirmishPlayerParm)
    if (!player) return false
    const discoveredBy = this.playerFromParam(pDiscoveredByParm)
    if (!discoveredBy) return false

    const discoveredByIndex = discoveredBy.getPlayerIndex()
    for (const it of player.getPlayerTeams()!) {
      for (let team = it!.getFirstItemIn_TeamInstanceList(); team; team = team.dlink_next_TeamInstanceList()) {
        for (let obj = team.getFirstItemIn_TeamMemberList(); obj; obj = obj.dlink_next_TeamMemberList()) {
          const shroudStatus = obj.getShroudedStatus(discoveredByIndex)
          if (shroudStatus === OBJECTSHROUD_CLEAR || shroudStatus === OBJECTSHROUD_PARTIAL_CLEAR) return true
        }
      }
    }
    return false
  }

  evaluateMusicHasCompleted(pMusicParm: Parameter | null, pIntParm: Parameter | null): boolean {
    return (G.TheCrew ?? G.TheAudio!).hasMusicTrackCompleted(pMusicParm!.getString(), pIntParm!.getInt())
  }

  evaluatePlayerLostObjectType(pPlayerParm: Parameter | null, pTypeParm: Parameter | null): boolean {
    const player = this.playerFromParam(pPlayerParm)
    if (!player) return false

    const objs = ObjectTypesTemp()
    this.objectTypesFromParam(pTypeParm, objs)

    counts.length = 0
    templates.length = 0
    const numTemplates = objs.prepForPlayerCounting(templates, counts)
    if (numTemplates === 0) return false

    // Of several who play a mission each with his own army: what goes from one to another is not lost.
    const sumOfObjs = together(player).reduce((all, member) => {
      member.countObjectsByThingTemplate(numTemplates, templates, true, counts)
      return all + sum(counts)
    }, 0)
    const currentCount = G.TheScriptEngine!.getObjectCount(player.getPlayerIndex(), pTypeParm!.getString())
    if (sumOfObjs !== currentCount) G.TheScriptEngine!.setObjectCount(player.getPlayerIndex(), pTypeParm!.getString(), sumOfObjs)
    return sumOfObjs < currentCount
  }

  override evaluateCondition(pCondition: Condition | null): boolean {
    const c = pCondition!
    switch (c.getConditionType()) {
      default:
        return false
      case Condition_ConditionType.PLAYER_ALL_DESTROYED:
        return this.evaluateAllDestroyed(c.getParameter(0))
      case Condition_ConditionType.PLAYER_ALL_BUILDFACILITIES_DESTROYED:
        return this.evaluateAllBuildFacilitiesDestroyed(c.getParameter(0))
      case Condition_ConditionType.TEAM_INSIDE_AREA_PARTIALLY:
        return this.evaluateTeamInsideAreaPartially(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.NAMED_INSIDE_AREA:
        return this.evaluateNamedInsideArea(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.TEAM_DESTROYED:
        return this.evaluateIsDestroyed(c.getParameter(0))
      case Condition_ConditionType.NAMED_DESTROYED:
        return this.evaluateNamedUnitDestroyed(c.getParameter(0))
      case Condition_ConditionType.NAMED_DYING:
        return this.evaluateNamedUnitDying(c.getParameter(0))
      case Condition_ConditionType.NAMED_TOTALLY_DEAD:
        return this.evaluateNamedUnitTotallyDead(c.getParameter(0))
      case Condition_ConditionType.NAMED_NOT_DESTROYED:
        return this.evaluateNamedUnitExists(c.getParameter(0))
      case Condition_ConditionType.TEAM_HAS_UNITS:
        return this.evaluateHasUnits(c.getParameter(0))
      case Condition_ConditionType.CAMERA_MOVEMENT_FINISHED:
        return G.TheCrew ? G.TheCrew.isCameraMovementFinished() : isNetworkGame() || G.TheTacticalView!.isCameraMovementFinished()
      case Condition_ConditionType.TEAM_STATE_IS:
        return this.evaluateTeamStateIs(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.TEAM_STATE_IS_NOT:
        return this.evaluateTeamStateIsNot(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.NAMED_OUTSIDE_AREA:
        return this.evaluateNamedOutsideArea(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.TEAM_INSIDE_AREA_ENTIRELY:
        return this.evaluateTeamInsideAreaEntirely(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.TEAM_OUTSIDE_AREA_ENTIRELY:
        return this.evaluateTeamOutsideAreaEntirely(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.NAMED_ATTACKED_BY_OBJECTTYPE:
        return this.evaluateNamedAttackedByType(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.TEAM_ATTACKED_BY_OBJECTTYPE:
        return this.evaluateTeamAttackedByType(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.NAMED_ATTACKED_BY_PLAYER:
        return this.evaluateNamedAttackedByPlayer(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.TEAM_ATTACKED_BY_PLAYER:
        return this.evaluateTeamAttackedByPlayer(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.BUILT_BY_PLAYER:
        return this.evaluateBuiltByPlayer(c, c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.NAMED_CREATED:
        return this.evaluateNamedCreated(c.getParameter(0))
      case Condition_ConditionType.TEAM_CREATED:
        return this.evaluateTeamCreated(c.getParameter(0))
      case Condition_ConditionType.PLAYER_HAS_CREDITS:
        return this.evaluatePlayerHasCredits(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.BRIDGE_REPAIRED:
        return this.evaluateBridgeRepaired(c.getParameter(0))
      case Condition_ConditionType.BRIDGE_BROKEN:
        return this.evaluateBridgeBroken(c.getParameter(0))
      case Condition_ConditionType.NAMED_DISCOVERED:
        return this.evaluateNamedDiscovered(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.TEAM_DISCOVERED:
        return this.evaluateTeamDiscovered(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.BUILDING_ENTERED_BY_PLAYER:
        return this.evaluateBuildingEntered(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.ENEMY_SIGHTED:
        if (c.getNumParameters() < 3) return false
        return this.evaluateEnemySighted(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.TYPE_SIGHTED:
        return this.evaluateTypeSighted(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.NAMED_BUILDING_IS_EMPTY:
        return this.evaluateIsBuildingEmpty(c.getParameter(0))
      case Condition_ConditionType.MISSION_ATTEMPTS:
        return this.evaluateMissionAttempts(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.NAMED_OWNED_BY_PLAYER:
        return this.evaluateNamedOwnedByPlayer(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.TEAM_OWNED_BY_PLAYER:
        return this.evaluateTeamOwnedByPlayer(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.PLAYER_HAS_N_OR_FEWER_BUILDINGS:
        return this.evaluatePlayerHasNOrFewerBuildings(c.getParameter(1), c.getParameter(0))
      case Condition_ConditionType.PLAYER_HAS_N_OR_FEWER_FACTION_BUILDINGS:
        return this.evaluatePlayerHasNOrFewerFactionBuildings(c.getParameter(1), c.getParameter(0))
      case Condition_ConditionType.PLAYER_HAS_POWER:
        return this.evaluatePlayerHasPower(c.getParameter(0))
      case Condition_ConditionType.PLAYER_HAS_NO_POWER:
        return !this.evaluatePlayerHasPower(c.getParameter(0))
      case Condition_ConditionType.NAMED_REACHED_WAYPOINTS_END:
        return this.evaluateNamedReachedWaypointsEnd(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.TEAM_REACHED_WAYPOINTS_END:
        return this.evaluateTeamReachedWaypointsEnd(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.NAMED_SELECTED:
        return this.evaluateNamedSelected(c, c.getParameter(0))
      case Condition_ConditionType.NAMED_ENTERED_AREA:
        return this.evaluateNamedEnteredArea(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.NAMED_EXITED_AREA:
        return this.evaluateNamedExitedArea(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.TEAM_ENTERED_AREA_ENTIRELY:
        return this.evaluateTeamEnteredAreaEntirely(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.TEAM_ENTERED_AREA_PARTIALLY:
        return this.evaluateTeamEnteredAreaPartially(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.TEAM_EXITED_AREA_ENTIRELY:
        return this.evaluateTeamExitedAreaEntirely(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.TEAM_EXITED_AREA_PARTIALLY:
        return this.evaluateTeamExitedAreaPartially(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.MULTIPLAYER_ALLIED_VICTORY:
        return this.evaluateMultiplayerAlliedVictory()
      case Condition_ConditionType.MULTIPLAYER_ALLIED_DEFEAT:
        return this.evaluateMultiplayerAlliedDefeat()
      case Condition_ConditionType.MULTIPLAYER_PLAYER_DEFEAT:
        return this.evaluateMultiplayerPlayerDefeat()
      case Condition_ConditionType.HAS_FINISHED_VIDEO:
        return this.evaluateVideoHasCompleted(c.getParameter(0))
      case Condition_ConditionType.HAS_FINISHED_SPEECH:
        return this.evaluateSpeechHasCompleted(c.getParameter(0))
      case Condition_ConditionType.HAS_FINISHED_AUDIO:
        return this.evaluateAudioHasCompleted(c.getParameter(0))
      case Condition_ConditionType.UNIT_HEALTH:
        return this.evaluateUnitHealth(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.PLAYER_TRIGGERED_SPECIAL_POWER:
        return this.evaluatePlayerSpecialPowerFromUnitTriggered(c.getParameter(0), c.getParameter(1), null)
      case Condition_ConditionType.PLAYER_TRIGGERED_SPECIAL_POWER_FROM_NAMED:
        return this.evaluatePlayerSpecialPowerFromUnitTriggered(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.PLAYER_MIDWAY_SPECIAL_POWER:
        return this.evaluatePlayerSpecialPowerFromUnitMidway(c.getParameter(0), c.getParameter(1), null)
      case Condition_ConditionType.PLAYER_MIDWAY_SPECIAL_POWER_FROM_NAMED:
        return this.evaluatePlayerSpecialPowerFromUnitMidway(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.PLAYER_COMPLETED_SPECIAL_POWER:
        return this.evaluatePlayerSpecialPowerFromUnitComplete(c.getParameter(0), c.getParameter(1), null)
      case Condition_ConditionType.PLAYER_COMPLETED_SPECIAL_POWER_FROM_NAMED:
        return this.evaluatePlayerSpecialPowerFromUnitComplete(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.PLAYER_ACQUIRED_SCIENCE:
        return this.evaluateScienceAcquired(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.PLAYER_CAN_PURCHASE_SCIENCE:
        return this.evaluateCanPurchaseScience(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.PLAYER_HAS_SCIENCEPURCHASEPOINTS:
        return this.evaluateSciencePurchasePoints(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.NAMED_HAS_FREE_CONTAINER_SLOTS:
        return this.evaluateNamedHasFreeContainerSlots(c.getParameter(0))
      case Condition_ConditionType.DEFUNCT_PLAYER_SELECTED_GENERAL:
      case Condition_ConditionType.DEFUNCT_PLAYER_SELECTED_GENERAL_FROM_NAMED:
        return false
      case Condition_ConditionType.PLAYER_BUILT_UPGRADE:
        return this.evaluateUpgradeFromUnitComplete(c.getParameter(0), c.getParameter(1), null)
      case Condition_ConditionType.PLAYER_BUILT_UPGRADE_FROM_NAMED:
        return this.evaluateUpgradeFromUnitComplete(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.PLAYER_HAS_OBJECT_COMPARISON:
        return this.evaluatePlayerUnitCondition(c, c.getParameter(0), c.getParameter(1), c.getParameter(2), c.getParameter(3))
      case Condition_ConditionType.PLAYER_DESTROYED_N_BUILDINGS_PLAYER:
        return this.evaluatePlayerDestroyedNOrMoreBuildings(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.PLAYER_HAS_COMPARISON_UNIT_TYPE_IN_TRIGGER_AREA:
        if (c.getNumParameters() < 5) return false
        return this.evaluatePlayerHasUnitTypeInArea(c, c.getParameter(0), c.getParameter(1), c.getParameter(2), c.getParameter(3), c.getParameter(4))
      case Condition_ConditionType.PLAYER_HAS_COMPARISON_UNIT_KIND_IN_TRIGGER_AREA:
        if (c.getNumParameters() < 5) return false
        return this.evaluatePlayerHasUnitKindInArea(c, c.getParameter(0), c.getParameter(1), c.getParameter(2), c.getParameter(3), c.getParameter(4))
      case Condition_ConditionType.UNIT_EMPTIED:
        return this.evaluateUnitHasEmptied(c.getParameter(0))
      case Condition_ConditionType.PLAYER_POWER_COMPARE_PERCENT:
        return this.evaluatePlayerHasComparisonPercentPower(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.PLAYER_EXCESS_POWER_COMPARE_VALUE:
        return this.evaluatePlayerHasComparisonValueExcessPower(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.SKIRMISH_SPECIAL_POWER_READY:
        return this.evaluateSkirmishSpecialPowerIsReady(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.UNIT_HAS_OBJECT_STATUS:
        return this.evaluateUnitHasObjectStatus(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.TEAM_ALL_HAS_OBJECT_STATUS:
        return this.evaluateTeamHasObjectStatus(c.getParameter(0), c.getParameter(1), true)
      case Condition_ConditionType.TEAM_SOME_HAVE_OBJECT_STATUS:
        return this.evaluateTeamHasObjectStatus(c.getParameter(0), c.getParameter(1), false)
      case Condition_ConditionType.SKIRMISH_VALUE_IN_AREA:
        return this.evaluateSkirmishValueInArea(c, c.getParameter(0), c.getParameter(1), c.getParameter(2), c.getParameter(3))
      case Condition_ConditionType.SKIRMISH_PLAYER_FACTION:
        return this.evaluateSkirmishPlayerIsFaction(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.SKIRMISH_SUPPLIES_VALUE_WITHIN_DISTANCE:
        return this.evaluateSkirmishSuppliesWithinDistancePerimeter(c.getParameter(0), c.getParameter(1), c.getParameter(2), c.getParameter(3))
      case Condition_ConditionType.SKIRMISH_TECH_BUILDING_WITHIN_DISTANCE:
        return this.evaluateSkirmishPlayerTechBuildingWithinDistancePerimeter(c, c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.SKIRMISH_COMMAND_BUTTON_READY_ALL:
        return this.evaluateSkirmishCommandButtonIsReady(c.getParameter(0), c.getParameter(1), c.getParameter(2), true)
      case Condition_ConditionType.SKIRMISH_COMMAND_BUTTON_READY_PARTIAL:
        return this.evaluateSkirmishCommandButtonIsReady(c.getParameter(0), c.getParameter(1), c.getParameter(2), false)
      case Condition_ConditionType.SKIRMISH_UNOWNED_FACTION_UNIT_EXISTS:
        return this.evaluateSkirmishUnownedFactionUnitComparison(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.SKIRMISH_PLAYER_HAS_PREREQUISITE_TO_BUILD:
        return this.evaluateSkirmishPlayerHasPrereqsToBuild(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.SKIRMISH_PLAYER_HAS_COMPARISON_GARRISONED:
        return this.evaluateSkirmishPlayerHasComparisonGarrisoned(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.SKIRMISH_PLAYER_HAS_COMPARISON_CAPTURED_UNITS:
        return this.evaluateSkirmishPlayerHasComparisonCapturedUnits(c.getParameter(0), c.getParameter(1), c.getParameter(2))
      case Condition_ConditionType.SKIRMISH_NAMED_AREA_EXIST:
        return this.evaluateSkirmishNamedAreaExists(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.SKIRMISH_PLAYER_HAS_UNITS_IN_AREA:
        return this.evaluateSkirmishPlayerHasUnitsInArea(c, c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.SKIRMISH_PLAYER_HAS_BEEN_ATTACKED_BY_PLAYER:
        return this.evaluateSkirmishPlayerHasBeenAttackedByPlayer(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.SKIRMISH_PLAYER_IS_OUTSIDE_AREA:
        return this.evaluateSkirmishPlayerIsOutsideArea(c, c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.SKIRMISH_PLAYER_HAS_DISCOVERED_PLAYER:
        return this.evaluateSkirmishPlayerHasDiscoveredPlayer(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.MUSIC_TRACK_HAS_COMPLETED:
        return this.evaluateMusicHasCompleted(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.SUPPLY_SOURCE_SAFE:
        return this.evaluateSkirmishSupplySourceSafe(c, c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.SUPPLY_SOURCE_ATTACKED:
        return this.evaluateSkirmishSupplySourceAttacked(c.getParameter(0))
      case Condition_ConditionType.START_POSITION_IS:
        return this.evaluateSkirmishStartPosition(c.getParameter(0), c.getParameter(1))
      case Condition_ConditionType.PLAYER_LOST_OBJECT_TYPE:
        return this.evaluatePlayerLostObjectType(c.getParameter(0), c.getParameter(1))
    }
  }
}
