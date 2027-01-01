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

// Translated to TypeScript and changed: AIGroup.cpp, and the class AIGroup of AI.h.

import {
  AIDebugOptions, AbleToAttackType, AttitudeType, CanAttackResult, CanMakeType, CommandButton, CommandSourceType, Coord2D, Coord3D, Coord3DInsideRect2D, DisabledType, FormationID,
  G, GUICommandType, GameLogicRandomValue, GuardMode, IS_CONDITION_BETTER, type Int, IterOrderType, KindOfType, LOGICFRAMES_PER_SECOND, LocomotorPriority,
  MAX_COMMANDS_PER_SET, ModelConditionFlagType, Object, ObjectID, ObjectStatusTypes, PATHFIND_CELL_SIZE_F, PI, Path, PathNode, PathfindLayerEnum, Player, PlayerType,
  PolygonTrigger, REAL_TO_INT, RTS, type Real, Region3D, ScaleRect2D, ScienceType, SimpleObjectIterator, Snapshot, SpecialPowerType, Team, UpgradeTemplate, UpgradeType, WWMath,
  Waypoint, WeaponLockType, WeaponSetType, WeaponSlotType, Xfer, XferType, ref, refTo, sqr, MAKE_KINDOF_MASK, Large, largeGroupPlaces, placeAttackers, Pro, opensTunnel } from './all.ts'

const fround = Math.fround

/** An entry of a std::list<Object *>. */
interface Member {
  readonly obj: Object
  prev: Member | null
  next: Member | null
}

/**
 * std::list<Object *>. A command can take members out of the group while a loop goes over them. An entry that was taken out keeps its `next`, and the loop goes on with those that
 * stood behind it: so it is in the original, whose memory stays as it was when it is freed, until it is given out again. `add` lets no null in, so the C++'s tests for one are left out.
 */
class ListObjectPtr {
  first: Member | null = null
  last: Member | null = null

  push_back(obj: Object): void {
    const member: Member = { obj, prev: this.last, next: null }
    if (this.last) this.last.next = member
    else this.first = member
    this.last = member
  }

  find(obj: Object | null): Member | null {
    let i = this.first
    while (i && i.obj !== obj) i = i.next
    return i
  }

  erase(member: Member): void {
    if (member.prev) member.prev.next = member.next
    else this.first = member.next
    if (member.next) member.next.prev = member.prev
    else this.last = member.prev
  }
}

const PATH_DIAMETER_IN_CELLS = 6
const STD_WAYPOINT_CLAMP_MARGIN: Int = REAL_TO_INT(fround(PATHFIND_CELL_SIZE_F * 4))
const STD_AIRCRAFT_EXTRA_MARGIN: Int = REAL_TO_INT(fround(PATHFIND_CELL_SIZE_F * 10))
const CIRCLE: Real = fround(2 * PI)
const validNonAIKindofs = MAKE_KINDOF_MASK(KindOfType.KINDOF_STRUCTURE, KindOfType.KINDOF_ALWAYS_SELECTABLE)

const clampExtent = new Region3D()

/** Clamps to the player's current visible map area. */
function clampToMap(dest: Coord3D, pt: PlayerType): void {
  if (RTS.GENERALS) return
  const extent = clampExtent
  if (pt === PlayerType.PLAYER_COMPUTER) {
    // AI gets to operate inside the pathable shrouded area.
    G.TheTerrainLogic!.getMaximumPathfindExtent(extent)
  } else {
    // Human player has to stay within the visible map.
    G.TheTerrainLogic!.getExtent(extent)
  }

  extent.hi.x = fround(extent.hi.x - PATHFIND_CELL_SIZE_F)
  extent.hi.y = fround(extent.hi.y - PATHFIND_CELL_SIZE_F)
  extent.lo.x = fround(extent.lo.x + PATHFIND_CELL_SIZE_F)
  extent.lo.y = fround(extent.lo.y + PATHFIND_CELL_SIZE_F)
  if (!extent.isInRegionNoZ(dest)) {
    // clamp to in region.
    if (dest.x < extent.lo.x) dest.x = extent.lo.x
    if (dest.y < extent.lo.y) dest.y = extent.lo.y
    if (dest.x > extent.hi.x) dest.x = extent.hi.x
    if (dest.y > extent.hi.y) dest.y = extent.hi.y
  }
}

function clampWaypointPosition(position: Coord3D, margin: Int): void {
  const mapExtent = new Region3D()
  G.TheTerrainLogic!.getExtent(mapExtent)

  // trim some fat off of all sides,
  mapExtent.hi.x = fround(mapExtent.hi.x - margin)
  mapExtent.hi.y = fround(mapExtent.hi.y - margin)
  mapExtent.lo.x = fround(mapExtent.lo.x + margin)
  mapExtent.lo.y = fround(mapExtent.lo.y + margin)

  if (!mapExtent.isInRegionNoZ(position)) {
    if (position.x > mapExtent.hi.x) position.x = mapExtent.hi.x
    else if (position.x < mapExtent.lo.x) position.x = mapExtent.lo.x

    if (position.y > mapExtent.hi.y) position.y = mapExtent.hi.y
    else if (position.y < mapExtent.lo.y) position.y = mapExtent.lo.y

    position.z = G.TheTerrainLogic!.getGroundHeight(position.x, position.y)
  }
}

function getHelicopterOffset(posOut: Coord3D, idx: Int): void {
  if (idx === 0) return

  const assumedHeliDiameter = 70
  let radius: Real = assumedHeliDiameter
  let circumference = fround(radius * CIRCLE)
  let angle = 0
  let angleBetweenEachChopper = fround(fround(assumedHeliDiameter / circumference) * CIRCLE)
  for (let h = 1; h < idx; ++h) {
    angle = fround(angle + angleBetweenEachChopper)

    if (angle > CIRCLE) {
      radius = fround(radius + assumedHeliDiameter)
      circumference = fround(radius * CIRCLE)
      angleBetweenEachChopper = fround(fround(assumedHeliDiameter / circumference) * CIRCLE)
      angle = fround(angle - CIRCLE)
    }
  }

  const tempCtr = posOut.clone()
  posOut.x = fround(tempCtr.x + fround(WWMath.Sin(angle) * radius))
  posOut.y = fround(tempCtr.y + fround(WWMath.Cos(angle) * radius))
}

/** Callback for groupIdle -- contained buildings. */
function makeMemberStop(obj: Object | null, userData: unknown): void {
  const cmdSource = userData as CommandSourceType
  if (obj) {
    const ai = obj.getAI()
    if (ai) {
      ai.aiIdle(cmdSource)
    }
  }
}

const recomputeCenter = new Coord3D()

export class AIGroup extends Snapshot {
  /** the list of member Objects */
  readonly m_memberList = new ListObjectPtr()
  /** the size of the list of member Objects */
  m_memberListSize = 0
  /** maximum speed of group (slowest member) */
  m_speed: Real = 0
  /** if true then group speed, leader, needs recompute */
  m_dirty = false
  /** the unique ID of this group */
  declare m_id: number
  /** Group ground path. */
  m_groundPath: Path | null = null
  /** this is used so we can return by reference, saving a copy */
  readonly m_lastRequestedIDList: ObjectID[] = []

  /** AIGroups must be created through TheAI->createGroup() */
  constructor() {
    super()
    this.m_id = G.TheAI!.getNextGroupID()
  }

  override destroy(): void {
    // disassociate each member from the group
    while (this.m_memberList.first) {
      this.m_memberList.first.obj.leaveGroup() // calls remove
    }
    if (this.m_groundPath) {
      this.m_groundPath.destroy()
      this.m_groundPath = null
    }
    super.destroy()
  }


  /** Return the group IDs for every member in this group */
  getAllIDs(): ObjectID[] {
    this.m_lastRequestedIDList.length = 0
    for (let cit = this.m_memberList.first; cit; cit = cit.next) {
      this.m_lastRequestedIDList.push(cit.obj.getID())
    }

    return this.m_lastRequestedIDList
  }

  /** Return the speed of the group's slowest member */
  getSpeed(): Real {
    if (this.m_dirty) this.recompute()

    return this.m_speed
  }

  /**
   * Add object to group.
   * Only allow AI agents into the group.
   */
  add(obj: Object | null): void {
    if (obj === null) return

    const ai = obj.getAIUpdateInterface()

    //If this object doesn't have an AIUpdateInterface, then
    //don't add it to the group UNLESS it is a structure! Structures
    //with AIUpdateInterfaces also issue similar commands, but those
    //commands don't need AI updates... they are instant commands like
    //evacuate or triggering certain special powers...
    if (ai === null && !obj.isAnyKindOf(validNonAIKindofs)) {
      return
    }

    // add to group's list of objects
    this.m_memberList.push_back(obj)
    ++this.m_memberListSize

    // An object that is in this group already is in the list twice now. enterGroup takes the first of the two out.
    obj.enterGroup(this)

    // list has changed, properties need recomputation
    this.m_dirty = true
  }

  /** Remove object from group. Returns true if remove destroyed the group for us. */
  remove(obj: Object | null): boolean {
    const i = this.m_memberList.find(obj)

    // make sure object is actually in the group
    if (i === null) return false

    // remove it
    this.m_memberList.erase(i)
    --this.m_memberListSize

    // tell object to forget about group
    i.obj.leaveGroup()

    // list has changed, properties need recomputation
    this.m_dirty = true

    // if the group is empty, no-one is using it any longer, so destroy it
    if (this.isEmpty()) {
      G.TheAI!.destroyGroup(this)
      return true
    }

    return false
  }

  /** Remove any objects that aren't owned by the player, and return true if the group was destroyed due to emptiness. `isToOpen`: tunnels stay that he may open all the same. */
  removeAnyObjectsNotOwnedByPlayer(ownerPlayer: Player | null, isToOpen = false): boolean {
    for (let it = this.m_memberList.first; it; it = it.next) {
      if (it.obj.getControllingPlayer() !== ownerPlayer && !(isToOpen && opensTunnel(ownerPlayer, it.obj))) {
        if (this.remove(it.obj)) {
          return true
        }
      }
    }

    return false
  }

  /** Not in the C++. As above, true when the group is gone. */
  removeAnyObjectsUnderConstruction(): boolean {
    for (let it = this.m_memberList.first; it; it = it.next) if (it.obj.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) && this.remove(it.obj)) return true
    return false
  }

  /** Compute the centroid of the group */
  getCenter(center: Coord3D): boolean {
    let count = 0
    center.x = 0
    center.y = 0
    center.z = 0

    for (let i = this.m_memberList.first; i; i = i.next) {
      if (i.obj.isDisabledByType(DisabledType.DISABLED_HELD)) {
        continue // don't bother counting riders in the center calculation.
      }
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        const objPos = i.obj.getPosition()!
        center.x = fround(center.x + objPos.x)
        center.y = fround(center.y + objPos.y)
        center.z = fround(center.z + objPos.z)
        ++count
      }
    }

    if (count === 0 && !this.isEmpty()) {
      /*
        if there are no AIs (eg, the team consists of a faction bldg), we can get here.

        This was originally used to offset the centers of objects moving (still used for that) and non-ais can't move.
        So if you have a mix of ai's & not ai's, you want just the ais.
        But it seems reasonable that if there are no ai's, it returns the center of the other stuff.  Cause they won't be moving anyway.
      */
      for (let i = this.m_memberList.first; i; i = i.next) {
        if (i.obj.isDisabledByType(DisabledType.DISABLED_HELD)) {
          continue // don't bother counting riders in the center calculation.
        }
        const objPos = i.obj.getPosition()!
        center.x = fround(center.x + objPos.x)
        center.y = fround(center.y + objPos.y)
        center.z = fround(center.z + objPos.z)
        ++count
      }
    }

    // NaN without members
    center.x = fround(center.x / count)
    center.y = fround(center.y / count)
    center.z = fround(center.z / count)

    return count > 0
  }

  getMinMaxAndCenter(min: Coord2D, max: Coord2D, center: Coord3D): boolean {
    let count = 0
    min.x = fround(1e10)
    max.x = fround(-1e10)
    min.y = fround(1e10)
    max.y = fround(-1e10)
    center.x = 0
    center.y = 0
    center.z = 0

    let id: FormationID = FormationID.NO_FORMATION_ID
    for (let i = this.m_memberList.first; i; i = i.next) {
      if (i.obj.isDisabledByType(DisabledType.DISABLED_HELD)) {
        continue // don't bother counting riders in the center calculation.
      }
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        const objPos = i.obj.getPosition()!
        center.x = fround(center.x + objPos.x)
        center.y = fround(center.y + objPos.y)
        center.z = fround(center.z + objPos.z)

        //Calculate the bounding coordinates of all units
        min.x = min.x > objPos.x ? objPos.x : min.x
        max.x = max.x < objPos.x ? objPos.x : max.x
        min.y = min.y > objPos.y ? objPos.y : min.y
        max.y = max.y < objPos.y ? objPos.y : max.y
        // A fault of the C++: the formation of the first member decides. For the others it asks id where it means curID, and does nothing. Closed: whoever is chosen with a formation ran to a place beside it that belonged to another one.
        if (count === 0) {
          id = i.obj.getFormationID()
        } else if (Pro.repairs && i.obj.getFormationID() !== id) id = FormationID.NO_FORMATION_ID

        count++
      }
    }

    center.x = fround(center.x / count)
    center.y = fround(center.y / count)
    center.z = fround(center.z / count)
    let isFormation = id !== FormationID.NO_FORMATION_ID
    if (count < 2) isFormation = false
    return isFormation
  }

  /**
   * Compute the speed of the team (its slowest member's speed),
   * and find the leader (closest to center of group).
   */
  recompute(): void {
    let closeDist = fround(999999999.9)
    const center = recomputeCenter

    this.getCenter(center)

    if (this.m_groundPath) {
      this.m_groundPath.destroy()
      this.m_groundPath = null
    }

    this.m_speed = fround(9999999999.9)

    for (let i = this.m_memberList.first; i; i = i.next) {
      // don't consider immobile things for leadership
      if (i.obj.isKindOf(KindOfType.KINDOF_IMMOBILE)) continue

      if (i.obj.isDisabledByType(DisabledType.DISABLED_HELD)) {
        continue // don't bother counting riders in the max speed calculation.
      }
      const obj = i.obj
      const ai = obj.getAIUpdateInterface()
      if (ai) {
        //
        // speed is slowest speed ... we won't consider slow speeds from objects that
        // are being penalized by their damage state, if we did the whole group would slow
        // down to that slowest penalized speed, instead only those objects that are penalized
        // will fall out of "formation" ... bummer for them!
        //
        const maxSpeed = ai.getCurLocomotorSpeed()
        if (this.m_speed > maxSpeed && IS_CONDITION_BETTER(obj.getBodyModule()!.getDamageState(), G.TheWritableGlobalData!.m_movementPenaltyDamageState)) this.m_speed = maxSpeed

        // leader is closest to the group's center
        const objPos = obj.getPosition()!
        const dx = fround(objPos.x - center.x)
        const dy = fround(objPos.y - center.y)
        const dist = fround(fround(dx * dx) + fround(dy * dy))
        if (dist < closeDist) {
          closeDist = dist
        }
      }
    }
    // clear "dirty bit" - data is up-to-date
    this.m_dirty = false
  }

  /** Return the number of objects in the group */
  getCount(): Int {
    return this.m_memberListSize
  }

  /** Returns true if the group has no members */
  isEmpty(): boolean {
    return this.m_memberList.first === null
  }

  /**
   * Given a destination location, compute the destination position for
   * this object such that it keeps its relative position with the group.
   */
  computeIndividualDestination(dest: Coord3D, groupDest: Coord3D, obj: Object, center: Coord3D, isFormation: boolean): void {
    const v = new Coord2D()

    // compute vector from "group center" to self
    const pos = obj.getPosition()!
    if (isFormation) {
      obj.getFormationOffset(v)
    } else {
      v.x = fround(pos.x - center.x)
      v.y = fround(pos.y - center.y)
    }
    let length = v.length()
    if (length > fround(6 * obj.getGeometryInfo().getBoundingCircleRadius())) {
      length = fround(6 * obj.getGeometryInfo().getBoundingCircleRadius())
    }
    v.normalize()
    v.x = fround(v.x * length)
    v.y = fround(v.y * length)
    const layer = G.TheTerrainLogic!.getLayerForDestination(groupDest)

    // move to same offset at destination
    dest.x = fround(groupDest.x + v.x)
    dest.y = fround(groupDest.y + v.y)
    dest.z = G.TheTerrainLogic!.getLayerHeight(dest.x, dest.y, layer)
    const ai = obj.getAIUpdateInterface()
    if (ai && ai.isDoingGroundMovement()) {
      if (isFormation) {
        G.TheAI!.pathfinder()!.adjustDestination(obj, ai.getLocomotorSet(), dest, null)
      } else {
        G.TheAI!.pathfinder()!.adjustDestination(obj, ai.getLocomotorSet(), dest, groupDest)
      }
      G.TheAI!.pathfinder()!.updateGoal(obj, dest, PathfindLayerEnum.LAYER_GROUND)
    }
  }

  /** Internal function for moving a group of infantry as a column. */
  friend_computeGroundPath(pos: Coord3D, cmdSource: CommandSourceType): boolean {
    if (this.m_dirty) this.recompute()

    // compute current centroid of the team
    const center = new Coord3D()
    const min = new Coord2D()
    const max = new Coord2D()
    let dx: Real, dy: Real

    if (G.TheWritableGlobalData!.m_debugAI === AIDebugOptions.AI_DEBUG_TERRAIN) return false

    let closeEnough = false
    this.getMinMaxAndCenter(min, max, center)
    let distSqr = fround(4 * sqr(G.TheAI!.getAiData()!.m_distanceRequiresGroup))

    let numInfantry = 0
    let numVehicles = 0
    let centerVehicle: Object | null = null
    let distSqrCenterVeh = fround(distSqr * 10)
    for (let i = this.m_memberList.first; i; i = i.next) {
      const obj = i.obj
      G.TheAI!.pathfinder()!.removeGoal(obj)
      if (obj.isDisabledByType(DisabledType.DISABLED_HELD)) {
        continue // don't bother telling the occupants to move.
      }
      if (obj.getAI() === null) {
        continue
      }
      if (obj.isKindOf(KindOfType.KINDOF_INFANTRY)) {
        numInfantry++
      } else if (obj.isKindOf(KindOfType.KINDOF_VEHICLE)) {
        if (obj.isKindOf(KindOfType.KINDOF_AIRCRAFT)) {
          continue
        }
        numVehicles++
      } else {
        continue
      }
      // Note - we are getting the closest of ANY type of unit for later testing intentionally. jba.
      const unitPos = obj.getPosition()!

      dx = fround(unitPos.x - pos.x)
      dy = fround(unitPos.y - pos.y)
      if (fround(fround(dx * dx) + fround(dy * dy)) < distSqr) {
        distSqr = fround(fround(dx * dx) + fround(dy * dy))
      }

      // find object closest to the center.
      dx = fround(unitPos.x - center.x)
      dy = fround(unitPos.y - center.y)
      if (centerVehicle === null || fround(fround(dx * dx) + fround(dy * dy)) < distSqrCenterVeh) {
        centerVehicle = obj
        distSqrCenterVeh = fround(fround(dx * dx) + fround(dy * dy))
      }
    }

    if (centerVehicle === null) return false
    center.set(centerVehicle.getPosition()!)

    dx = fround(max.x - min.x)
    dy = fround(max.y - min.y)
    if (fround(fround(dx * dx) + fround(dy * dy)) > sqr(G.TheAI!.getAiData()!.m_distanceRequiresGroup)) {
      distSqr = fround(fround(dx * dx) + fround(dy * dy))
    }
    if (distSqr < sqr(G.TheAI!.getAiData()!.m_minDistanceForGroup)) {
      return false
    }
    if (distSqr > sqr(G.TheAI!.getAiData()!.m_distanceRequiresGroup)) {
      closeEnough = true
    }
    if (numInfantry > 6) {
      closeEnough = true
    }
    if (numVehicles > 4) {
      closeEnough = true
    }

    if (!closeEnough) {
      let isPassable = true
      // see if all units have an unobstructed path to the center.
      // If so, then they are close enough.
      for (let i = this.m_memberList.first; i; i = i.next) {
        const obj = i.obj
        if (!obj.isKindOf(KindOfType.KINDOF_INFANTRY)) {
          continue
        }
        const ai = obj.getAIUpdateInterface()
        if (ai) {
          if (!G.TheAI!.pathfinder()!.isLinePassable(obj, ai.getLocomotorSet().getValidSurfaces(), obj.getLayer(), obj.getPosition()!, center, false, true)) {
            isPassable = false
          }
        }
      }
      if (isPassable) closeEnough = true
    }
    if (!closeEnough) return false

    this.m_groundPath = G.TheAI!.pathfinder()!.findGroundPath(center, pos, PATH_DIAMETER_IN_CELLS, false)
    return this.m_groundPath !== null
  }

  /** Internal function for moving a group of infantry as a column. */
  friend_moveInfantryToPos(pos: Coord3D, cmdSource: CommandSourceType): boolean {
    if (this.m_groundPath === null) return false

    const numColumns = 3
    const halfNumColumns = (numColumns / 2) | 0
    let dx: Real, dy: Real
    const center = new Coord3D()
    if (!this.getCenter(center)) return false

    // Get the start & end vectors for the path.
    const startPoint = this.m_groundPath.getFirstNode()!.getPosition()!.clone()
    const farEnoughSqr = sqr(fround(PATH_DIAMETER_IN_CELLS * PATHFIND_CELL_SIZE_F))
    let startNode: PathNode | null = null
    for (let node = this.m_groundPath.getFirstNode(); node; node = node.getNextOptimized()) {
      dx = fround(node.getPosition()!.x - startPoint.x)
      dy = fround(node.getPosition()!.y - startPoint.y)
      if (fround(fround(dx * dx) + fround(dy * dy)) > farEnoughSqr) {
        startNode = node
        break
      }
    }
    const endPoint = this.m_groundPath.getLastNode()!.getPosition()!.clone()
    let endNode: PathNode | null = null
    for (let node = this.m_groundPath.getFirstNode(); node; node = node.getNextOptimized()) {
      const dx = fround(node.getPosition()!.x - endPoint.x)
      const dy = fround(node.getPosition()!.y - endPoint.y)
      if (fround(fround(dx * dx) + fround(dy * dy)) > farEnoughSqr) {
        endNode = node
      }
    }
    if (startNode === null || endNode === null) {
      this.m_groundPath.destroy()
      this.m_groundPath = null
      return false
    }

    const startVector = new Coord2D()
    startVector.x = fround(startNode.getPosition()!.x - startPoint.x)
    startVector.y = fround(startNode.getPosition()!.y - startPoint.y)
    startVector.normalize()

    const endVector = new Coord2D()
    endVector.x = fround(endPoint.x - endNode.getPosition()!.x)
    endVector.y = fround(endPoint.y - endNode.getPosition()!.y)
    endVector.normalize()

    const startVectorNormal = new Coord2D()
    startVectorNormal.x = -startVector.y
    startVectorNormal.y = startVector.x
    startVectorNormal.normalize()

    const endVectorNormal = new Coord2D()
    endVectorNormal.x = -endVector.y
    endVectorNormal.y = endVector.x
    endVectorNormal.normalize()

    let useEndVector = false
    let unitsToPath = 0
    // Move.
    const iter = new SimpleObjectIterator()
    const iter2 = new SimpleObjectIterator()
    let controllingPlayerType: PlayerType = PlayerType.PLAYER_COMPUTER
    for (let i = this.m_memberList.first; i; i = i.next) {
      if (i.obj.isDisabledByType(DisabledType.DISABLED_HELD)) {
        continue // don't bother telling the occupants to move.
      }
      if (!i.obj.isKindOf(KindOfType.KINDOF_INFANTRY)) {
        continue
      }
      if (i.obj.getAI() === null) {
        continue
      }
      if (i.obj.isKindOf(KindOfType.KINDOF_MOB_NEXUS)) {
        return false // means I did NOT do a column group pathfind,
        //so the nexus will have a far-away goal position for the mobsters to aim at
      }
      if (i.obj.getControllingPlayer()) {
        controllingPlayerType = i.obj.getControllingPlayer()!.getPlayerType()
      }
      const unitPos = i.obj.getPosition()!.clone()
      G.TheAI!.pathfinder()!.removeGoal(i.obj)
      dx = fround(unitPos.x - center.x)
      dy = fround(unitPos.y - center.y)
      // Sort by the dot product of normal.
      iter.insert(i.obj, fround(fround(dx * startVectorNormal.x) + fround(dy * startVectorNormal.y)))
      unitsToPath++

      // If units are closer to the end vector than the start vector, use the end vector.
      dx = fround(unitPos.x - endPoint.x)
      dy = fround(unitPos.y - endPoint.y)
      const distToEndSqr = fround(fround(dx * dx) + fround(dy * dy))
      dx = fround(unitPos.x - startPoint.x)
      dy = fround(unitPos.y - startPoint.y)
      const distToStartSqr = fround(fround(dx * dx) + fround(dy * dy))
      if (distToStartSqr > distToEndSqr) {
        useEndVector = true
      }
    }
    if (unitsToPath < G.TheAI!.getAiData()!.m_minInfantryForGroup) {
      return false
    }

    if (useEndVector) {
      // resort using the end vector.
      startVector.set(endVector)
      startVectorNormal.set(endVectorNormal)
      for (let theUnit = iter.first(); theUnit; theUnit = iter.next()) iter2.insert(theUnit)
      iter.makeEmpty()
      for (let theUnit = iter2.first(); theUnit; theUnit = iter2.next()) {
        const unitPos = theUnit.getPosition()!
        dx = fround(unitPos.x - center.x)
        dy = fround(unitPos.y - center.y)
        // Sort by the dot product of normal.
        iter.insert(theUnit, fround(fround(dx * startVectorNormal.x) + fround(dy * startVectorNormal.y)))
      }
      iter2.makeEmpty()
    }

    iter.sort(IterOrderType.ITER_SORTED_FAR_TO_NEAR)
    let curIndex = 0
    for (let theUnit = iter.first(); theUnit; theUnit = iter.next()) {
      const ai = theUnit.getAIUpdateInterface()!
      let divisor = ((unitsToPath + 1) / numColumns) | 0
      if (divisor < 1) divisor = 1
      let columnDelta = 1 - ((curIndex / divisor) | 0) // 1, 0, -1 from left to right across column. jba.
      if (columnDelta < -halfNumColumns) columnDelta = -halfNumColumns
      divisor = ((unitsToPath + 3) / 5) | 0
      if (divisor < 1) divisor = 1
      let fiveColumnDelta = 2 - ((curIndex / divisor) | 0) // 2, 1, 0, -1, -2 from left to right across column. jba.
      if (fiveColumnDelta < -2) fiveColumnDelta = -2
      if (unitsToPath < 16) {
        fiveColumnDelta = columnDelta
      }

      ai.setTmpValue((fiveColumnDelta << 16) | (columnDelta & 0x00ffff))
      // Sort next pass by the dot product of start vector.
      dx = fround(theUnit.getPosition()!.x - center.x)
      dy = fround(theUnit.getPosition()!.y - center.y)
      let adjust: Int = 0
      if (ai.getCurLocomotor()) {
        const movePriority = ai.getCurLocomotor()!.getMovePriority()
        if (movePriority === LocomotorPriority.LOCO_MOVES_MIDDLE) {
          adjust = REAL_TO_INT(fround(-100 * PATHFIND_CELL_SIZE_F))
        } else if (movePriority === LocomotorPriority.LOCO_MOVES_BACK) {
          adjust = REAL_TO_INT(fround(-200 * PATHFIND_CELL_SIZE_F))
        }
      }
      iter2.insert(theUnit, fround(fround(adjust + fround(dx * startVector.x)) + fround(dy * startVector.y)))
      curIndex++
    }

    iter2.sort(IterOrderType.ITER_SORTED_FAR_TO_NEAR)
    // Even out columns by priority.
    const column3 = [0, 0, 0]
    const column5 = [0, 0, 0, 0, 0]
    for (let group: Int = LocomotorPriority.LOCO_MOVES_FRONT; group >= LocomotorPriority.LOCO_MOVES_BACK; group--) {
      for (let theUnit = iter2.first(); theUnit; theUnit = iter2.next()) {
        const ai = theUnit.getAIUpdateInterface()!
        const tmp = ai.getTmpValue()
        let movePriority: LocomotorPriority = LocomotorPriority.LOCO_MOVES_MIDDLE
        if (ai.getCurLocomotor()) {
          movePriority = ai.getCurLocomotor()!.getMovePriority()
        }
        if (group !== movePriority) continue
        let fiveColumnDelta = tmp >> 16
        let columnDelta = (tmp << 16) >> 16

        let min3 = 10000
        let min5 = 10000
        for (let i = 0; i < 3; i++) if (column3[i]! < min3) min3 = column3[i]!
        for (let i = 0; i < 5; i++) if (column5[i]! < min5) min5 = column5[i]!
        let delta = 10000
        let best = -1
        for (let i = 0; i < 3; i++) {
          if (column3[i] === min3) {
            let dx = 1 + columnDelta - i
            if (dx < 0) dx = -dx
            if (dx < delta) {
              delta = dx
              best = i
            }
          }
        }
        if (best >= 0) {
          column3[best]!++
          columnDelta = best - 1
        }

        delta = 10000
        best = -1
        for (let i = 0; i < 5; i++) {
          if (column5[i] === min5) {
            let dx = 2 + fiveColumnDelta - i
            if (dx < 0) dx = -dx
            if (dx < delta) {
              delta = dx
              best = i
            }
          }
        }
        if (best >= 0) {
          column5[best]!++
          fiveColumnDelta = best - 2
        }

        if (unitsToPath < 16) {
          fiveColumnDelta = columnDelta
        }
        ai.setTmpValue((fiveColumnDelta << 16) | (columnDelta & 0x00ffff))
      }
    }

    const groundPath = this.keepGroundPath()!
    const columnFactor = [0, 0, 0, 0, 0]
    const layer = G.TheTerrainLogic!.getLayerForDestination(pos)
    for (let theUnit = iter2.first(); theUnit; theUnit = iter2.next()) {
      const ai = theUnit.getAIUpdateInterface()!
      const tmp = ai.getTmpValue()
      let fiveColumnDelta = tmp >> 16
      const columnDelta = (tmp << 16) >> 16
      const factor = columnFactor[fiveColumnDelta + 2]!
      columnFactor[fiveColumnDelta + 2] = factor + 1

      const path: Coord3D[] = []
      let node: PathNode | null = startNode
      let previousNode = groundPath.getFirstNode()!
      const prevPos = theUnit.getPosition()!.clone()
      while (node) {
        const dest = node.getPosition()!.clone()
        let nextNode: PathNode | null = null
        for (let tmpNode = node.getNextOptimized(); tmpNode; tmpNode = tmpNode.getNextOptimized()) {
          const dx = fround(tmpNode.getPosition()!.x - dest.x)
          const dy = fround(tmpNode.getPosition()!.y - dest.y)
          if (fround(fround(dx * dx) + fround(dy * dy)) > farEnoughSqr) {
            nextNode = tmpNode
            break
          }
        }
        if (nextNode === null) break
        const cornerVectorNormal = new Coord2D()
        cornerVectorNormal.y = fround(nextNode.getPosition()!.x - previousNode.getPosition()!.x)
        cornerVectorNormal.x = -fround(nextNode.getPosition()!.y - previousNode.getPosition()!.y)
        cornerVectorNormal.normalize()

        const cornerVector = new Coord2D()
        cornerVector.x = fround(nextNode.getPosition()!.x - previousNode.getPosition()!.x)
        cornerVector.y = fround(nextNode.getPosition()!.y - previousNode.getPosition()!.y)

        const offset = fround(fround(PATHFIND_CELL_SIZE_F * fround(2.1)) / halfNumColumns)
        dest.x = fround(dest.x + fround(fround(offset * columnDelta) * cornerVectorNormal.x))
        dest.y = fround(dest.y + fround(fround(offset * columnDelta) * cornerVectorNormal.y))
        if (factor & 1) {
          dest.x = fround(dest.x + fround(fround(0.5 * PATHFIND_CELL_SIZE_F) * cornerVectorNormal.x))
          dest.y = fround(dest.y + fround(fround(0.5 * PATHFIND_CELL_SIZE_F) * cornerVectorNormal.y))
        } else {
          dest.x = fround(dest.x - fround(fround(0.5 * PATHFIND_CELL_SIZE_F) * cornerVectorNormal.x))
          dest.y = fround(dest.y - fround(fround(0.5 * PATHFIND_CELL_SIZE_F) * cornerVectorNormal.y))
        }

        const curVector = new Coord2D()
        curVector.x = fround(dest.x - prevPos.x)
        curVector.y = fround(dest.y - prevPos.y)

        clampToMap(dest, controllingPlayerType)
        // Make sure that this dest is going in the same direction as the vector.
        if (fround(fround(cornerVector.x * curVector.x) + fround(cornerVector.y * curVector.y)) > 0) {
          path.push(dest)
          prevPos.set(dest)
        }
        node = node.getNextOptimized()

        for (let tmpNode = previousNode.getNextOptimized(); tmpNode && tmpNode !== node; tmpNode = tmpNode.getNextOptimized()) {
          const dx = fround(tmpNode.getPosition()!.x - node!.getPosition()!.x)
          const dy = fround(tmpNode.getPosition()!.y - node!.getPosition()!.y)
          if (fround(fround(dx * dx) + fround(dy * dy)) > farEnoughSqr) {
            previousNode = tmpNode
          }
        }
      }

      const dest = pos.clone()
      if (fiveColumnDelta < -2) fiveColumnDelta = -2
      if (fiveColumnDelta > 2) fiveColumnDelta = 2
      const offset = fround(PATHFIND_CELL_SIZE_F * fround(2.2))

      dest.x = fround(dest.x + fround(fround(offset * fiveColumnDelta) * endVectorNormal.x))
      dest.y = fround(dest.y + fround(fround(offset * fiveColumnDelta) * endVectorNormal.y))
      if (factor & 1) {
        dest.x = fround(dest.x + fround(PATHFIND_CELL_SIZE_F * endVectorNormal.x))
        dest.y = fround(dest.y + fround(PATHFIND_CELL_SIZE_F * endVectorNormal.y))
      }

      let movePriority: LocomotorPriority = LocomotorPriority.LOCO_MOVES_MIDDLE
      if (ai.getCurLocomotor()) {
        movePriority = ai.getCurLocomotor()!.getMovePriority()
      }
      const delta = movePriority - LocomotorPriority.LOCO_MOVES_FRONT
      dest.x = fround(dest.x + fround(fround(delta * PATHFIND_CELL_SIZE_F) * endVector.x))
      dest.y = fround(dest.y + fround(fround(delta * PATHFIND_CELL_SIZE_F) * endVector.y))

      dest.x = fround(dest.x - fround(fround(factor * offset) * endVector.x))
      dest.y = fround(dest.y - fround(fround(factor * offset) * endVector.y))
      dest.z = G.TheTerrainLogic!.getLayerHeight(dest.x, dest.y, layer)

      while (path.length > 0) {
        const curVector = new Coord2D()
        prevPos.set(path[path.length - 1]!)
        curVector.x = fround(dest.x - prevPos.x)
        curVector.y = fround(dest.y - prevPos.y)

        // Make sure that this dest is going in the same direction as the vector.
        if (fround(fround(endVector.x * curVector.x) + fround(endVector.y * curVector.y)) <= 0) {
          path.pop()
        } else {
          break
        }
      }
      clampToMap(dest, controllingPlayerType)
      G.TheAI!.pathfinder()!.adjustDestination(theUnit, ai.getLocomotorSet(), dest, null)
      G.TheAI!.pathfinder()!.updateGoal(theUnit, dest, PathfindLayerEnum.LAYER_GROUND)
      path.push(dest)
      ai.aiFollowPath(path, null, cmdSource)
    }
    this.m_groundPath = groundPath
    return true
  }

  /** While units are sent along the path nothing throws it away. An order can take its unit out of the group, and then recompute() does: the C++ crashes there. */
  private keepGroundPath(): Path | null {
    const { m_groundPath } = this
    this.m_groundPath = null
    return m_groundPath
  }

  /** Move to given position(s) */
  friend_moveFormationToPos(pos: Coord3D, addWaypoint: boolean, cmdSource: CommandSourceType): void {
    let dx: Real, dy: Real
    const center = new Coord3D()
    if (!this.getCenter(center)) return

    let startNode: PathNode | null = null
    let endNode: PathNode | null = null
    const endPoint = pos.clone()
    if (this.m_groundPath && !addWaypoint) {
      // Get the start & end vectors for the path.
      const startPoint = this.m_groundPath.getFirstNode()!.getPosition()!.clone()
      const farEnoughSqr = sqr(fround(PATH_DIAMETER_IN_CELLS * PATHFIND_CELL_SIZE_F))
      for (let node = this.m_groundPath.getFirstNode(); node; node = node.getNextOptimized()) {
        dx = fround(node.getPosition()!.x - startPoint.x)
        dy = fround(node.getPosition()!.y - startPoint.y)
        if (fround(fround(dx * dx) + fround(dy * dy)) > farEnoughSqr) {
          startNode = node
          break
        }
      }
      endPoint.set(this.m_groundPath.getLastNode()!.getPosition()!)
      for (let node = this.m_groundPath.getFirstNode(); node; node = node.getNextOptimized()) {
        dx = fround(node.getPosition()!.x - endPoint.x)
        dy = fround(node.getPosition()!.y - endPoint.y)
        if (fround(fround(dx * dx) + fround(dy * dy)) > farEnoughSqr) {
          endNode = node
        }
      }
      let tmpNode: PathNode | null = endNode
      while (tmpNode) {
        if (tmpNode === startNode) {
          endNode = null
        }
        tmpNode = tmpNode.getNextOptimized()
      }
      if (startNode === null || endNode === null) {
        this.m_groundPath.destroy()
        this.m_groundPath = null
        startNode = null
        endNode = null
      }
    }

    const groundPath = this.keepGroundPath()
    // Move.
    for (let i = this.m_memberList.first; i; i = i.next) {
      if (i.obj.isDisabledByType(DisabledType.DISABLED_HELD)) {
        continue // don't bother telling the occupants to move.
      }
      const theUnit = i.obj
      const ai = theUnit.getAIUpdateInterface()
      // The reference's repair of a crash: a building in the group has no AI.
      if (ai === null) {
        continue
      }

      // The C++ measures the offset anew here if isDifferentFormation, which is always false.
      const offset = new Coord2D()
      theUnit.getFormationOffset(offset)
      if (startNode && !(Pro.repairs && theUnit.isAboveTerrain())) {
        const path: Coord3D[] = []
        let node: PathNode | null = startNode
        while (node) {
          const dest = node.getPosition()!.clone()
          dest.x = fround(dest.x + offset.x)
          dest.y = fround(dest.y + offset.y)

          path.push(dest)
          if (node === endNode) break
          node = node.getNextOptimized()
        }

        const dest = endPoint.clone()
        dest.x = fround(dest.x + offset.x)
        dest.y = fround(dest.y + offset.y)

        G.TheAI!.pathfinder()!.adjustDestination(theUnit, ai.getLocomotorSet(), dest, null)
        G.TheAI!.pathfinder()!.updateGoal(theUnit, dest, PathfindLayerEnum.LAYER_GROUND)
        path.push(dest)
        ai.aiFollowPath(path, null, cmdSource)
      } else {
        const dest = endPoint.clone()
        dest.x = fround(dest.x + offset.x)
        dest.y = fround(dest.y + offset.y)
        if (addWaypoint) {
          if (ai.isDoingGroundMovement()) G.TheAI!.pathfinder()!.adjustDestination(theUnit, ai.getLocomotorSet(), dest, null)
          ai.aiFollowPathAppend(dest, cmdSource)
        } else ai.aiMoveToPosition(dest, cmdSource)
      }
    }
    this.m_groundPath = groundPath
  }

  /** Internal function for moving a group of vehicles as a column. */
  friend_moveVehicleToPos(pos: Coord3D, cmdSource: CommandSourceType): boolean {
    if (this.m_groundPath === null) return false

    let dx: Real, dy: Real
    const center = new Coord3D()
    if (!this.getCenter(center)) return false

    const numColumns = 2

    // Get the start & end vectors for the path.
    const startPoint = this.m_groundPath.getFirstNode()!.getPosition()!.clone()
    const farEnoughSqr = sqr(fround(PATH_DIAMETER_IN_CELLS * PATHFIND_CELL_SIZE_F))
    let startNode: PathNode | null = null
    for (let node = this.m_groundPath.getFirstNode(); node; node = node.getNextOptimized()) {
      const dx = fround(node.getPosition()!.x - startPoint.x)
      const dy = fround(node.getPosition()!.y - startPoint.y)
      if (fround(fround(dx * dx) + fround(dy * dy)) > farEnoughSqr) {
        startNode = node
        break
      }
    }
    const endPoint = this.m_groundPath.getLastNode()!.getPosition()!.clone()
    let endNode: PathNode | null = null
    for (let node = this.m_groundPath.getFirstNode(); node; node = node.getNextOptimized()) {
      const dx = fround(node.getPosition()!.x - endPoint.x)
      const dy = fround(node.getPosition()!.y - endPoint.y)
      if (fround(fround(dx * dx) + fround(dy * dy)) > farEnoughSqr) {
        endNode = node
      }
    }
    if (endNode === this.m_groundPath.getFirstNode()) {
      endNode = null
    }
    if (startNode === null || endNode === null) {
      this.m_groundPath.destroy()
      this.m_groundPath = null
      return false
    }

    const startVector = new Coord2D()
    startVector.x = fround(startNode.getPosition()!.x - startPoint.x)
    startVector.y = fround(startNode.getPosition()!.y - startPoint.y)
    startVector.normalize()

    const endVector = new Coord2D()
    endVector.x = fround(endPoint.x - endNode.getPosition()!.x)
    endVector.y = fround(endPoint.y - endNode.getPosition()!.y)
    endVector.normalize()

    const startVectorNormal = new Coord2D()
    startVectorNormal.x = -startVector.y
    startVectorNormal.y = startVector.x
    startVectorNormal.normalize()

    const endVectorNormal = new Coord2D()
    endVectorNormal.x = -endVector.y
    endVectorNormal.y = endVector.x
    endVectorNormal.normalize()

    let unitsToPath = 0
    let useEndVector = false
    // Move.
    const iter = new SimpleObjectIterator()
    const iter2 = new SimpleObjectIterator()
    let controllingPlayerType: PlayerType = PlayerType.PLAYER_COMPUTER
    for (let i = this.m_memberList.first; i; i = i.next) {
      if (i.obj.isDisabledByType(DisabledType.DISABLED_HELD)) {
        continue // don't bother telling the occupants to move.
      }
      if (!i.obj.isKindOf(KindOfType.KINDOF_VEHICLE)) {
        continue
      }
      if (i.obj.getAI() === null) {
        continue
      }
      if (!i.obj.getAI()!.isDoingGroundMovement()) {
        continue
      }
      if (i.obj.getControllingPlayer()) {
        controllingPlayerType = i.obj.getControllingPlayer()!.getPlayerType()
      }
      const unitPos = i.obj.getPosition()!.clone()
      G.TheAI!.pathfinder()!.removeGoal(i.obj)
      dx = fround(unitPos.x - center.x)
      dy = fround(unitPos.y - center.y)
      // Sort by the dot product of normal.
      iter.insert(i.obj, fround(fround(dx * startVectorNormal.x) + fround(dy * startVectorNormal.y)))
      unitsToPath++

      // If units are closer to the end vector than the start vector, use the end vector.
      dx = fround(unitPos.x - endPoint.x)
      dy = fround(unitPos.y - endPoint.y)
      const distToEndSqr = fround(fround(dx * dx) + fround(dy * dy))
      dx = fround(unitPos.x - startPoint.x)
      dy = fround(unitPos.y - startPoint.y)
      const distToStartSqr = fround(fround(dx * dx) + fround(dy * dy))
      if (distToStartSqr > distToEndSqr) {
        useEndVector = true
      }
    }

    if (unitsToPath < G.TheAI!.getAiData()!.m_minVehiclesForGroup) {
      return false
    }

    if (useEndVector) {
      // resort using the end vector.
      startVector.set(endVector)
      startVectorNormal.set(endVectorNormal)
      for (let theUnit = iter.first(); theUnit; theUnit = iter.next()) iter2.insert(theUnit)
      iter.makeEmpty()
      for (let theUnit = iter2.first(); theUnit; theUnit = iter2.next()) {
        const unitPos = theUnit.getPosition()!
        dx = fround(unitPos.x - center.x)
        dy = fround(unitPos.y - center.y)
        // Sort by the dot product of normal.
        iter.insert(theUnit, fround(fround(dx * startVectorNormal.x) + fround(dy * startVectorNormal.y)))
      }
      iter2.makeEmpty()
    }

    iter.sort(IterOrderType.ITER_SORTED_FAR_TO_NEAR)
    let curIndex = 0
    for (let theUnit = iter.first(); theUnit; theUnit = iter.next()) {
      const ai = theUnit.getAIUpdateInterface()!
      let divisor = ((unitsToPath + 1) / numColumns) | 0
      if (divisor < 1) divisor = 1
      let columnDelta = 1 - ((curIndex / divisor) | 0) // 0, 1 from left to right across column. jba.
      if (columnDelta === 0) columnDelta = -1
      divisor = ((unitsToPath + 1) / 3) | 0
      if (divisor < 1) divisor = 1
      let threeColumnDelta = (curIndex / divisor) | 0 // 0, 1, 2 from left to right across column. jba.
      threeColumnDelta = 1 - threeColumnDelta // 1, 0, -1
      if (threeColumnDelta < -1) threeColumnDelta = -1
      if (unitsToPath < 5) {
        threeColumnDelta = columnDelta
      }

      ai.setTmpValue((threeColumnDelta << 16) | (columnDelta & 0x00ffff))
      // Sort next pass by the dot product of start vector.
      dx = fround(theUnit.getPosition()!.x - center.x)
      dy = fround(theUnit.getPosition()!.y - center.y)
      const adjust: Int = 0
      iter2.insert(theUnit, fround(fround(adjust + fround(dx * startVector.x)) + fround(dy * startVector.y)))
      curIndex++
    }

    iter2.sort(IterOrderType.ITER_SORTED_FAR_TO_NEAR)
    // Even out columns. The C++ no longer asks for the priority here, so each round counts every unit again.
    const column2 = [0, 0, 0]
    const column3 = [0, 0, 0]
    for (let group: Int = LocomotorPriority.LOCO_MOVES_FRONT; group >= LocomotorPriority.LOCO_MOVES_BACK; group--) {
      for (let theUnit = iter2.first(); theUnit; theUnit = iter2.next()) {
        const ai = theUnit.getAIUpdateInterface()!
        const tmp = ai.getTmpValue()
        let threeColumnDelta = tmp >> 16
        let columnDelta = (tmp << 16) >> 16

        let min2 = 10000
        let min3 = 10000
        for (let i = 0; i < 3; i += 2) if (column2[i]! < min2) min2 = column2[i]!
        for (let i = 0; i < 3; i++) if (column3[i]! < min3) min3 = column3[i]!
        let delta = 10000
        let best = -1
        for (let i = 0; i < 3; i += 2) {
          if (column2[i] === min2) {
            let dx = 1 + columnDelta - i
            if (dx < 0) dx = -dx
            if (dx < delta) {
              delta = dx
              best = i
            }
          }
        }
        if (best >= 0) {
          column2[best]!++
          columnDelta = best - 1
        }

        delta = 10000
        best = -1
        for (let i = 0; i < 3; i++) {
          if (column3[i] === min3) {
            let dx = 1 + threeColumnDelta - i
            if (dx < 0) dx = -dx
            if (dx < delta) {
              delta = dx
              best = i
            }
          }
        }
        if (best >= 0) {
          column3[best]!++
          threeColumnDelta = best - 1
        }

        if (unitsToPath < 5) {
          threeColumnDelta = columnDelta
        }
        ai.setTmpValue((threeColumnDelta << 16) | (columnDelta & 0x00ffff))
      }
    }

    const groundPath = this.keepGroundPath()!
    const columnFactor = [0, 0, 0, 0, 0]
    const layer = G.TheTerrainLogic!.getLayerForDestination(pos)
    for (let theUnit = iter2.first(); theUnit; theUnit = iter2.next()) {
      const ai = theUnit.getAIUpdateInterface()!
      const tmp = ai.getTmpValue()
      let threeColumnDelta = tmp >> 16
      const columnDelta = (tmp << 16) >> 16
      const factor = columnFactor[threeColumnDelta + 2]!
      columnFactor[threeColumnDelta + 2] = factor + 1

      const path: Coord3D[] = []
      let node: PathNode | null = startNode
      let previousNode = groundPath.getFirstNode()!
      const prevPos = theUnit.getPosition()!.clone()
      while (node) {
        const dest = node.getPosition()!.clone()
        let nextNode: PathNode | null = null
        for (let tmpNode = node.getNextOptimized(); tmpNode; tmpNode = tmpNode.getNextOptimized()) {
          const dx = fround(tmpNode.getPosition()!.x - dest.x)
          const dy = fround(tmpNode.getPosition()!.y - dest.y)
          if (fround(fround(dx * dx) + fround(dy * dy)) > farEnoughSqr) {
            nextNode = tmpNode
            break
          }
        }
        if (nextNode === null) break
        const cornerVectorNormal = new Coord2D()
        cornerVectorNormal.y = fround(nextNode.getPosition()!.x - previousNode.getPosition()!.x)
        cornerVectorNormal.x = -fround(nextNode.getPosition()!.y - previousNode.getPosition()!.y)
        cornerVectorNormal.normalize()

        const cornerVector = new Coord2D()
        cornerVector.x = fround(nextNode.getPosition()!.x - previousNode.getPosition()!.x)
        cornerVector.y = fround(nextNode.getPosition()!.y - previousNode.getPosition()!.y)

        const offset = fround(PATHFIND_CELL_SIZE_F * 1.5)
        dest.x = fround(dest.x + fround(fround(offset * columnDelta) * cornerVectorNormal.x))
        dest.y = fround(dest.y + fround(fround(offset * columnDelta) * cornerVectorNormal.y))
        if (factor & 1) {
          dest.x = fround(dest.x + fround(fround(0.5 * PATHFIND_CELL_SIZE_F) * cornerVectorNormal.x))
          dest.y = fround(dest.y + fround(fround(0.5 * PATHFIND_CELL_SIZE_F) * cornerVectorNormal.y))
        } else {
          dest.x = fround(dest.x - fround(fround(0.5 * PATHFIND_CELL_SIZE_F) * cornerVectorNormal.x))
          dest.y = fround(dest.y - fround(fround(0.5 * PATHFIND_CELL_SIZE_F) * cornerVectorNormal.y))
        }

        const curVector = new Coord2D()
        curVector.x = fround(dest.x - prevPos.x)
        curVector.y = fround(dest.y - prevPos.y)
        clampToMap(dest, controllingPlayerType)
        // Make sure that this dest is going in the same direction as the vector.
        if (fround(fround(cornerVector.x * curVector.x) + fround(cornerVector.y * curVector.y)) > 0) {
          path.push(dest)
          prevPos.set(dest)
        }

        node = node.getNextOptimized()

        for (let tmpNode = previousNode.getNextOptimized(); tmpNode && tmpNode !== node; tmpNode = tmpNode.getNextOptimized()) {
          const dx = fround(tmpNode.getPosition()!.x - node!.getPosition()!.x)
          const dy = fround(tmpNode.getPosition()!.y - node!.getPosition()!.y)
          if (fround(fround(dx * dx) + fround(dy * dy)) > farEnoughSqr) {
            previousNode = tmpNode
          }
        }
      }

      const dest = pos.clone()
      if (threeColumnDelta < -3) threeColumnDelta = -3
      if (threeColumnDelta > 3) threeColumnDelta = 3
      let offset = fround(PATHFIND_CELL_SIZE_F * fround(3.2))
      if (unitsToPath < 5) {
        offset = fround(PATHFIND_CELL_SIZE_F * 1.5)
      }
      dest.x = fround(dest.x + fround(fround(offset * threeColumnDelta) * endVectorNormal.x))
      dest.y = fround(dest.y + fround(fround(offset * threeColumnDelta) * endVectorNormal.y))
      if (factor & 1) {
        dest.x = fround(dest.x + fround(PATHFIND_CELL_SIZE_F * endVectorNormal.x))
        dest.y = fround(dest.y + fround(PATHFIND_CELL_SIZE_F * endVectorNormal.y))
      }
      dest.x = fround(dest.x - fround(fround(factor * offset) * endVector.x))
      dest.y = fround(dest.y - fround(fround(factor * offset) * endVector.y))
      dest.z = G.TheTerrainLogic!.getLayerHeight(dest.x, dest.y, layer)

      while (path.length > 0) {
        const curVector = new Coord2D()
        prevPos.set(path[path.length - 1]!)
        curVector.x = fround(dest.x - prevPos.x)
        curVector.y = fround(dest.y - prevPos.y)

        // Make sure that this dest is going in the same direction as the vector.
        if (fround(fround(endVector.x * curVector.x) + fround(endVector.y * curVector.y)) <= 0) {
          path.pop()
        } else {
          break
        }
      }
      clampToMap(dest, controllingPlayerType)
      G.TheAI!.pathfinder()!.adjustDestination(theUnit, ai.getLocomotorSet(), dest, null)
      G.TheAI!.pathfinder()!.updateGoal(theUnit, dest, PathfindLayerEnum.LAYER_GROUND)
      path.push(dest)
      ai.aiFollowPath(path, null, cmdSource)
    }
    this.m_groundPath = groundPath
    return true
  }

  //-------------------------------------------------------------------------------------------------
  // AI Command Interface implementation for AIGroup
  //

  /** Out of groupMoveToPosition */
  private delayMoodCheck(theUnit: Object, cmdSource: CommandSourceType): void {
    const ai = theUnit.getAIUpdateInterface()!
    if (cmdSource === CommandSourceType.CMD_FROM_PLAYER && theUnit.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_CAN_STEALTH) && ai.canAutoAcquire()) {
      //When ordering a combat stealth unit to move, there is a single special case we want to handle.
      //When a stealth unit is currently not stealthed and doesn't autoacquire while stealthed,
      //then when the player specifically orders the unit to stop, we want to not autoacquire until
      //he is able to stealth again. Of course, if he's detected, then don't bother trying.
      if (!theUnit.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && !theUnit.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_DETECTED)) {
        //Not stealthed, not detected -- so do auto-acquire while stealthed?
        if (!ai.canAutoAcquireWhileStealthed()) {
          const stealth = theUnit.getStealth()
          if (stealth) {
            //Delay the mood check time (for autoacquire) until after the unit can stealth again.
            const stealthFrames = stealth.getStealthDelay()
            //Skew it a little due to having a large group selected.
            const randomFrames = GameLogicRandomValue(0, LOGICFRAMES_PER_SECOND)
            ai.setNextMoodCheckTime((G.TheGameLogic!.getFrame() + stealthFrames + randomFrames) >>> 0)
          }
        }
      }
    }
  }

  /** Not in the C++: the units that move on the ground */
  private getLargeGroup(): Object[] {
    const units: Object[] = []
    for (let i = this.m_memberList.first; i; i = i.next) {
      if (!i.obj.isDisabledByType(DisabledType.DISABLED_HELD) && !i.obj.isKindOf(KindOfType.KINDOF_IMMOBILE) && i.obj.getAI()?.isDoingGroundMovement()) units.push(i.obj)
    }
    return units
  }
  /** Not in the C++: in a large battle each unit on the ground gets a place of its own in a block around the goal. */
  private placeLargeGroup(pos: Coord3D): { unit: Object; pos: Coord3D }[] {
    const units = this.getLargeGroup()
    if (units.length === 0) return []
    for (const unit of units) G.TheAI!.pathfinder()!.removeGoal(unit)
    const goal = pos.clone()
    if (!RTS.GENERALS) clampWaypointPosition(goal, REAL_TO_INT(STD_WAYPOINT_CLAMP_MARGIN))
    return largeGroupPlaces(units, goal)
  }
  /** Sends them there and returns them. */
  private moveLargeGroup(pos: Coord3D, addWaypoint: boolean, cmdSource: CommandSourceType): Set<Object> {
    const placed = this.placeLargeGroup(pos)
    for (const { unit, pos: place } of placed) {
      unit.setFormationID(FormationID.NO_FORMATION_ID)
      this.delayMoodCheck(unit, cmdSource)
      if (addWaypoint) unit.getAI()!.aiFollowPathAppend(place, cmdSource)
      else unit.getAI()!.aiMoveToPosition(place, cmdSource)
    }
    return new Set(placed.map(({ unit }) => unit))
  }

  /** Move to given position(s) */
  groupMoveToPosition(p_posIn: Coord3D | null, addWaypoint: boolean, cmdSource: CommandSourceType): void {
    const position = p_posIn!.clone()
    const pos = position

    let didInfantry = false
    let didVehicles = false
    // compute current centroid of the team
    const center = new Coord3D()
    const min = new Coord2D()
    const max = new Coord2D()
    const dest = new Coord3D()
    let tightenGroup = false

    let isFormation = this.getMinMaxAndCenter(min, max, center)
    // A closed fault, here and for helicopters below: a formation that is sent along waypoints, or has a helicopter in it, moves as a heap and is none any more.
    if (addWaypoint && !Pro.repairs) {
      isFormation = false
    }

    // Those that have got their places in a large battle
    const placed = Large.on && !isFormation ? this.moveLargeGroup(pos, addWaypoint, cmdSource) : null

    if (!addWaypoint && !isFormation && !Large.on) {
      this.friend_computeGroundPath(pos, cmdSource)
      didInfantry = this.friend_moveInfantryToPos(pos, cmdSource)
      didVehicles = this.friend_moveVehicleToPos(pos, cmdSource)
    }
    if (this.m_dirty) this.recompute()

    if (!Large.on && !isFormation && cmdSource === CommandSourceType.CMD_FROM_PLAYER && G.TheWritableGlobalData!.m_groupMoveClickToGatherFactor > 0) {
      ScaleRect2D(min, max, G.TheWritableGlobalData!.m_groupMoveClickToGatherFactor)

      if (Coord3DInsideRect2D(pos, min, max)) {
        tightenGroup = true
      }
    }

    let extraMargin: Real = 0

    for (let i = this.m_memberList.first; i; i = i.next) {
      const groupMember = i.obj

      if (RTS.GENERALS) {
        if (groupMember.getAI() && !groupMember.getAI()!.isDoingGroundMovement()) {
          tightenGroup = false
          isFormation = false
        }
      } else if (groupMember.isKindOf(KindOfType.KINDOF_PRODUCED_AT_HELIPAD)) { //helicopter
        if (!Pro.repairs) isFormation = false
        extraMargin = Math.max(groupMember.getGeometryInfo().getMajorRadius(), extraMargin)
      } else if (groupMember.isKindOf(KindOfType.KINDOF_AIRCRAFT)) { // fixed wing aircraft only
        if (groupMember.getAI() && !groupMember.getAI()!.isDoingGroundMovement()) { //if unit is airborne
          tightenGroup = false // Don't tighten aircraft.  It is a bad idea. jba.
          isFormation = false //then keep spread formation after move
        }

        extraMargin = Math.max(STD_AIRCRAFT_EXTRA_MARGIN, extraMargin)
      }
    }

    const margin = REAL_TO_INT(fround(STD_WAYPOINT_CLAMP_MARGIN + extraMargin))
    if (!RTS.GENERALS) clampWaypointPosition(position, margin)

    if (tightenGroup) {
      isFormation = false
      if (!addWaypoint) {
        const dx = REAL_TO_INT(fround(fround(max.x - min.x) / PATHFIND_CELL_SIZE_F))
        const dy = REAL_TO_INT(fround(fround(max.x - min.x) / PATHFIND_CELL_SIZE_F)) // A fault of the C++: x again.
        const cells = Math.imul(dx, dy)
        if (cells < 2000) {
          this.groupTightenToPosition(pos, false, cmdSource)
          return
        }
      }
    }

    if (isFormation) {
      if (!Large.on && !addWaypoint) this.friend_computeGroundPath(pos, cmdSource)
      this.friend_moveFormationToPos(pos, addWaypoint, cmdSource)
      return
    }

    // Move.
    const iter = new SimpleObjectIterator()
    for (let i = this.m_memberList.first; i; i = i.next) {
      if (i.obj.isDisabledByType(DisabledType.DISABLED_HELD)) {
        continue // don't bother telling the occupants to move.
      }
      if (i.obj.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
        continue
      }
      if (i.obj.getAI() === null) {
        continue
      }
      if (i.obj.isKindOf(KindOfType.KINDOF_INFANTRY) && didInfantry) {
        continue
      }
      if (placed?.has(i.obj)) continue
      if (i.obj.isKindOf(KindOfType.KINDOF_VEHICLE) && didVehicles) {
        if (i.obj.getAI()!.isDoingGroundMovement()) {
          if (!i.obj.isKindOf(KindOfType.KINDOF_CLIFF_JUMPER)) {
            //Not a cliff-jumper-offer unit.
            continue
          }
        }
      }
      const unitPos = i.obj.getPosition()!.clone()
      G.TheAI!.pathfinder()!.removeGoal(i.obj)
      const dx = fround(unitPos.x - pos.x)
      const dy = fround(unitPos.y - pos.y)
      // adjust so units are sorted first by move priority.
      const adjust: Real = 0
      iter.insert(i.obj, fround(fround(adjust + fround(dx * dx)) + fround(dy * dy)))
    }

    const goalPos = pos.clone()
    iter.sort(IterOrderType.ITER_SORTED_NEAR_TO_FAR)
    // Works better if you let the near units get the first paths... jba.
    // Move the ones nearest the goal first.  Reduces collision problems later.
    let firstUnit = true
    for (let theUnit = iter.first(); theUnit; theUnit = iter.next()) {
      theUnit.setFormationID(FormationID.NO_FORMATION_ID)
      const ai = theUnit.getAIUpdateInterface()!
      if (firstUnit) {
        // The C++ also has the case of a formation here, which has returned above.
        center.set(theUnit.getPosition()!)
        firstUnit = false
      }
      this.computeIndividualDestination(dest, goalPos, theUnit, center, isFormation)

      this.delayMoodCheck(theUnit, cmdSource)

      if (!addWaypoint) {
        ai.aiMoveToPosition(dest, cmdSource)
      } else {
        ai.aiFollowPathAppend(dest, cmdSource)
      }
    }
  }

  /** Scatter */
  groupScatter(cmdSource: CommandSourceType): void {
    if (this.m_dirty) this.recompute()

    // compute current centroid of the team
    const center = new Coord3D()
    const min = new Coord2D()
    const max = new Coord2D()
    const dest = new Coord3D()

    this.getMinMaxAndCenter(min, max, center)

    // Move.
    const iter = new SimpleObjectIterator()
    for (let i = this.m_memberList.first; i; i = i.next) {
      if (i.obj.isDisabledByType(DisabledType.DISABLED_HELD)) {
        continue // don't bother telling the occupants to move.
      }
      if (i.obj.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
        continue
      }
      if (i.obj.getAI() === null) {
        continue
      }
      const unitPos = i.obj.getPosition()!.clone()
      G.TheAI!.pathfinder()!.removeGoal(i.obj)
      const dx = fround(unitPos.x - center.x)
      const dy = fround(unitPos.y - center.y)
      iter.insert(i.obj, fround(fround(dx * dx) + fround(dy * dy)))
    }

    iter.sort(IterOrderType.ITER_SORTED_FAR_TO_NEAR)
    for (let theUnit = iter.first(); theUnit; theUnit = iter.next()) {
      center.x = fround(center.x - fround(0.01))
      const ai = theUnit.getAIUpdateInterface()!
      const unitPos = theUnit.getPosition()!
      const delta = new Coord2D()
      dest.set(unitPos)
      delta.x = fround(unitPos.x - center.x)
      delta.y = fround(unitPos.y - center.y)
      delta.normalize()
      dest.x = fround(dest.x + fround(fround(delta.x * 4) * theUnit.getGeometryInfo().getBoundingCircleRadius()))
      dest.y = fround(dest.y + fround(fround(delta.y * 4) * theUnit.getGeometryInfo().getBoundingCircleRadius()))
      ai.aiMoveToPosition(dest, cmdSource)
    }
  }

  /** Move to given position(s), tightening the formation */
  groupTightenToPosition(pos: Coord3D | null, addWaypoint: boolean, cmdSource: CommandSourceType): void {
    // The C++ asks getMinMaxAndCenter first and makes no use of the answer.
    // Tighten.
    const iter = new SimpleObjectIterator()

    for (let i = this.m_memberList.first; i; i = i.next) {
      const unitPos = i.obj.getPosition()!
      if (i.obj.isDisabledByType(DisabledType.DISABLED_HELD)) {
        continue // don't bother telling the occupants to move.
      }
      if (i.obj.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
        continue
      }
      if (i.obj.getAI() === null) {
        continue
      }
      const dx = fround(unitPos.x - pos!.x)
      const dy = fround(unitPos.y - pos!.y)
      iter.insert(i.obj, fround(fround(dx * dx) + fround(dy * dy)))
    }

    iter.sort(IterOrderType.ITER_SORTED_NEAR_TO_FAR)
    // Works better if you let the near units get the first paths... jba.

    // Need a special case for helicopters, which do tighten when in groups
    // but who do not reserve ground when they pathfind
    // so we will send each new helicopter found in this list to a discrete
    // offset from 'pos' from the s_helicopterFormation table
    // a more elegant solution should have been added to AIPathfind, but given
    // the late date, this is much safer.

    let heliIdx = 0
    for (let theUnit = iter.first(); theUnit; theUnit = iter.next()) {
      const ai = theUnit.getAIUpdateInterface()!
      if (!addWaypoint) {
        if (!RTS.GENERALS && theUnit.isKindOf(KindOfType.KINDOF_PRODUCED_AT_HELIPAD)) {
          const heliOffs = pos!.clone()
          getHelicopterOffset(heliOffs, heliIdx++)
          ai.aiTightenToPosition(heliOffs, CommandSourceType.CMD_FROM_AI)
        } else {
          ai.aiTightenToPosition(pos, cmdSource)
        }
      } else {
        ai.aiFollowPathAppend(pos, cmdSource)
      }
    }

    for (let theUnit = iter.first(); theUnit; theUnit = iter.next()) {
      const unitPos = theUnit.getPosition()!.clone()
      G.TheAI!.pathfinder()!.updatePos(theUnit, unitPos)
    }
  }

  /** Start following the path from the given point */
  groupFollowWaypointPath(way: Waypoint | null, cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiFollowWaypointPath(way, cmdSource)
      }
    }
  }

  /** Start following the path from the given point */
  groupFollowWaypointPathExact(way: Waypoint | null, cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiFollowWaypointPathExact(way, cmdSource)
      }
    }
  }

  /** Start following the path from the given point */
  groupFollowWaypointPathAsTeam(way: Waypoint | null, cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiFollowWaypointPathAsTeam(way, cmdSource)
      }
    }
  }

  /** Start following the path from the given point */
  groupFollowWaypointPathAsTeamExact(way: Waypoint | null, cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiFollowWaypointPathExactAsTeam(way, cmdSource)
      }
    }
  }

  /** Enter the idle state. */
  groupIdle(cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const obj = i.obj

      const ai = obj.getAIUpdateInterface()
      if (ai) {
        ai.aiIdle(cmdSource)

        if (cmdSource === CommandSourceType.CMD_FROM_PLAYER && obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_CAN_STEALTH) && ai.canAutoAcquire()) {
          //When ordering a combat stealth unit to stop, there is a single special case we want to handle.
          //When a stealth unit is currently not stealthed and doesn't autoacquire while stealthed,
          //then when the player specifically orders the unit to stop, we want to not autoacquire until
          //he is able to stealth again. Of course, if he's detected, then don't bother trying.
          if (!obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && !obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_DETECTED)) {
            //Not stealthed, not detected -- so do auto-acquire while stealthed?
            if (!ai.canAutoAcquireWhileStealthed()) {
              const stealth = obj.getStealth()
              if (stealth) {
                //Delay the mood check time (for autoacquire) until after the unit can stealth again.
                const stealthFrames = stealth.getStealthDelay()
                //Skew it a little due to having a large group selected.
                const randomFrames = GameLogicRandomValue(0, LOGICFRAMES_PER_SECOND)
                ai.setNextMoodCheckTime((G.TheGameLogic!.getFrame() + stealthFrames + randomFrames) >>> 0)
              }
            }
          }
        }
      } else {
        //Handle garrisoned buildings.
        const contain = obj.getContain()
        if (contain) {
          contain.iterateContained(makeMemberStop, cmdSource, false)
        }
      }

      //Also handle slaves. If we have slaves, then order them to stop too!
      const spawnInterface = obj.getSpawnBehaviorInterface()
      if (spawnInterface) {
        spawnInterface.orderSlavesToGoIdle(cmdSource)
        //Do we need to delay mood check?
      }
    }
  }

  groupAttackObject(victim: Object | null, maxShotsToFire: Int, cmdSource: CommandSourceType): void {
    this.groupAttackObjectPrivate(false, victim, maxShotsToFire, cmdSource)
  }

  groupForceAttackObject(victim: Object | null, maxShotsToFire: Int, cmdSource: CommandSourceType): void {
    this.groupAttackObjectPrivate(true, victim, maxShotsToFire, cmdSource)
  }

  /** Attack given object */
  groupAttackObjectPrivate(forced: boolean, victim: Object | null, maxShotsToFire: Int, cmdSource: CommandSourceType): void {
    if (!victim) {
      // Hard to kill em if they're already dead.  jba
      return
    }
    const victimPos = victim.getPosition()!
    const iter = new SimpleObjectIterator()

    for (let i = this.m_memberList.first; i; i = i.next) {
      const unitPos = i.obj.getPosition()!
      if (i.obj.isDisabledByType(DisabledType.DISABLED_HELD) && !Pro.repairs) { // A closed fault: whoever sits in a bus on its second life does not hear of it.
        continue // don't bother telling the occupants to move.
      }
      const dx = fround(unitPos.x - victimPos.x)
      const dy = fround(unitPos.y - victimPos.y)
      iter.insert(i.obj, fround(fround(dx * dx) + fround(dy * dy)))
    }

    iter.sort(IterOrderType.ITER_SORTED_NEAR_TO_FAR)
    if (Large.on) placeAttackers(this.getLargeGroup(), victim)
    // Works better if you let the near units get the first paths... jba.
    for (let theUnit = iter.first(); theUnit; theUnit = iter.next()) {
      //Determine if this object is a garrisoned container capable of firing!
      //If so, order everyone inside to attack as well!
      const contain = theUnit.getContain()
      if (contain && contain.isPassengerAllowedToFire()) {
        //Loop through each member and order them to attack the same target (if possible)
        const items = contain.getContainedItemsList()
        if (items) {
          for (const it of items) {
            const garrisonedMember = it!
            const result = garrisonedMember.getAbleToAttackSpecificObject(forced ? AbleToAttackType.ATTACK_NEW_TARGET_FORCED : AbleToAttackType.ATTACK_NEW_TARGET, victim, cmdSource)
            if (result === CanAttackResult.ATTACKRESULT_POSSIBLE || result === CanAttackResult.ATTACKRESULT_POSSIBLE_AFTER_MOVING) {
              const memberAI = garrisonedMember.getAI()
              if (memberAI) {
                if (forced) memberAI.aiForceAttackObject(victim, maxShotsToFire, cmdSource)
                else memberAI.aiAttackObject(victim, maxShotsToFire, cmdSource)
              }
            }
          }
        }
      }

      //Do a check to see if we have a hive object that has slaved objects.
      const spawnInterface = theUnit.getSpawnBehaviorInterface()
      if (spawnInterface && !spawnInterface.doSlavesHaveFreedom()) {
        spawnInterface.orderSlavesToAttackTarget(victim, maxShotsToFire, cmdSource)
      }

      //Order the specific group object to attack!
      const ai = theUnit.getAIUpdateInterface()
      if (ai && theUnit !== victim) {
        if (forced) ai.aiForceAttackObject(victim, maxShotsToFire, cmdSource)
        else ai.aiAttackObject(victim, maxShotsToFire, cmdSource)
      }
    }
  }

  /** Attack the given team */
  groupAttackTeam(team: Team | null, maxShotsToFire: Int, cmdSource: CommandSourceType): void {
    if (!team) {
      // Hard to kill em if they're already dead.  jba
      return
    }
    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiAttackTeam(team, maxShotsToFire, cmdSource)
      }
    }
  }

  /** Attack given spot */
  groupAttackPosition(pos: Coord3D | null, maxShotsToFire: Int, cmdSource: CommandSourceType): void {
    const attackPos = new Coord3D()
    if (pos) {
      attackPos.set(pos)
    }
    for (let i = this.m_memberList.first; i; i = i.next) {
      if (!pos) {
        //If you specify a NULL position, it means you are attacking your own location.
        attackPos.set(i.obj.getPosition()!)
      }

      //This code allows garrisoned buildings to force attack a ground position
      //-----------------------------------------------------------------------
      //Determine if this object is a garrisoned container capable of firing!
      //If so, order everyone inside to attack as well!
      const contain = i.obj.getContain()
      if (contain && contain.isPassengerAllowedToFire()) {
        //Loop through each member and order them to attack the same target (if possible)
        const items = contain.getContainedItemsList()
        if (items) {
          for (const it of items) {
            const garrisonedMember = it!
            const result = garrisonedMember.getAbleToUseWeaponAgainstTarget(AbleToAttackType.ATTACK_NEW_TARGET, null, attackPos, cmdSource)
            if (result === CanAttackResult.ATTACKRESULT_POSSIBLE || result === CanAttackResult.ATTACKRESULT_POSSIBLE_AFTER_MOVING) {
              const memberAI = garrisonedMember.getAI()
              if (memberAI) {
                memberAI.aiAttackPosition(attackPos, maxShotsToFire, cmdSource)
              }
            }
          }
        }
      }

      //Also handle slaves. If we have slaves, then order them to stop too!
      const spawnInterface = i.obj.getSpawnBehaviorInterface()
      if (spawnInterface && !spawnInterface.doSlavesHaveFreedom()) {
        spawnInterface.orderSlavesToAttackPosition(attackPos, maxShotsToFire, cmdSource)
      }

      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiAttackPosition(attackPos, maxShotsToFire, cmdSource)
      }
    }
  }

  /** Attack move to a location */
  groupAttackMoveToPosition(pos: Coord3D | null, maxShotsToFire: Int, cmdSource: CommandSourceType): void {
    const placed = Large.on ? this.placeLargeGroup(pos!) : []
    for (const { unit, pos: place } of placed) {
      if (unit.isAbleToAttack()) unit.getAI()!.aiAttackMoveToPosition(place, maxShotsToFire, cmdSource)
      else unit.getAI()!.aiMoveToPosition(place, cmdSource)
    }
    const isPlaced = new Set(placed.map(({ unit }) => unit))
    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai && !isPlaced.has(i.obj)) {
        if (i.obj.isAbleToAttack()) ai.aiAttackMoveToPosition(pos, maxShotsToFire, cmdSource)
        else ai.aiMoveToPosition(pos, cmdSource)
      }
    }
  }

  /** Begin "seek and destroy" */
  groupHunt(cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiHunt(cmdSource)
      }
    }
  }

  /** Repair the given object */
  groupRepair(obj: Object | null, cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiRepair(obj, cmdSource)
      }
    }
  }

  /** Resume construction on object */
  groupResumeConstruction(obj: Object | null, cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiResumeConstruction(obj, cmdSource)
      }
    }
  }

  /** Get healed at the heal depot */
  groupGetHealed(healDepot: Object | null, cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiGetHealed(healDepot, cmdSource)
      }
    }
  }

  /** Get repaired at the repair depot */
  groupGetRepaired(repairDepot: Object | null, cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiGetRepaired(repairDepot, cmdSource)
      }
    }
  }

  /** Enter the given object */
  groupEnter(obj: Object | null, cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiEnter(obj, cmdSource)
      }
    }
  }

  /** Get near given object and wait for enter clearance */
  groupDock(obj: Object | null, cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiDock(obj, cmdSource)
      }
    }
  }

  /** Empty its contents */
  groupEvacuate(cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        if (i.obj.isKindOf(KindOfType.KINDOF_AIRCRAFT) && i.obj.isAirborneTarget()) {
          //Calculate the highest point on the ground to drop off troops (chinook or other air transports)
          const pos = i.obj.getPosition()!.clone()
          const layerAtDest = G.TheTerrainLogic!.getHighestLayerForDestination(pos)
          pos.z = G.TheTerrainLogic!.getLayerHeight(pos.x, pos.y, layerAtDest)
          ai.aiMoveToAndEvacuate(pos, cmdSource)
        } else {
          ai.aiEvacuate(false, cmdSource)
        }
      } else if (i.obj.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
        //Buildings don't normally have AIUpdateInterfaces. In this special
        //case, simple call the function directly. Special powers work in a similar
        //manner.
        const contain = i.obj.getContain()
        if (contain) {
          contain.orderAllPassengersToExit(cmdSource, false)
        }
      }
    }
  }

  /** Execute railed transport behavior */
  groupExecuteRailedTransport(cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()

      if (ai) ai.aiExecuteRailedTransport(cmdSource)
    }
  }

  /** Guard the given spot */
  groupGuardPosition(pos: Coord3D | null, guardMode: GuardMode, cmdSource: CommandSourceType): void {
    if (!pos) {
      return
    }

    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiGuardPosition(pos, guardMode, cmdSource)
      }
    }
  }

  /** Guard the given object */
  groupGuardObject(objToGuard: Object | null, guardMode: GuardMode, cmdSource: CommandSourceType): void {
    if (!objToGuard) {
      return
    }

    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiGuardObject(objToGuard, guardMode, cmdSource)
      }
    }
  }

  /** Guard the given area */
  groupGuardArea(areaToGuard: PolygonTrigger | null, guardMode: GuardMode, cmdSource: CommandSourceType): void {
    if (!areaToGuard) {
      return
    }

    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiGuardArea(areaToGuard, guardMode, cmdSource)
      }
    }
  }

  /** Attack the given area */
  groupAttackArea(areaToGuard: PolygonTrigger | null, cmdSource: CommandSourceType): void {
    if (!areaToGuard) {
      return
    }

    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiAttackArea(areaToGuard, cmdSource)
      }
    }
  }

  /** Begin hacking the internet for free cash from the heavens. */
  groupHackInternet(cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.aiHackInternet(cmdSource)
      }
    }
  }

  /** Create a formation. */
  groupCreateFormation(cmdSource: CommandSourceType): void {
    const center = new Coord3D()
    const min = new Coord2D()
    const max = new Coord2D()
    let isFormation = this.getMinMaxAndCenter(min, max, center)
    let id = G.TheAI!.getNextFormationID()

    let count = 0
    let countID: FormationID = FormationID.NO_FORMATION_ID
    for (let i = this.m_memberList.first; i; i = i.next) {
      count++
      countID = i.obj.getFormationID()
    }
    if (count === 1 && countID !== FormationID.NO_FORMATION_ID) {
      isFormation = true
    }

    if (isFormation) {
      id = FormationID.NO_FORMATION_ID
    }

    for (let i = this.m_memberList.first; i; i = i.next) {
      const obj = i.obj
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        const pos = obj.getPosition()!
        const offset = new Coord2D()
        offset.x = fround(pos.x - center.x)
        offset.y = fround(pos.y - center.y)
        obj.setFormationID(id)
        obj.setFormationOffset(offset)
      }
    }
  }

  /**
   * The unit(s)/structure will perform it's special power -- special powers triggered by buildings
   * don't use AIUpdateInterfaces!!! No special power uses an AIUpdateInterface immediately, but special
   * abilities, which are derived from special powers do... and are unit triggered. Those do have AI.
   */
  groupDoSpecialPower(specialPowerID: number, commandOptions: number): void {
    //This is the no target, no position version.
    for (let i = this.m_memberList.first; i; i = i.next) {
      //Special powers do a lot of different things, but the top level stuff doesn't use
      //ai interface code. It finds the special power module and calls it directly for each object.
      const object = i.obj
      const spTemplate = G.TheSpecialPowerStore!.findSpecialPowerTemplateByID(specialPowerID)
      if (spTemplate) {
        // Have to justify the execution in case someone changed their button
        if (spTemplate.getRequiredScience() !== ScienceType.SCIENCE_INVALID) {
          if (!object.getControllingPlayer()!.hasScience(spTemplate.getRequiredScience())) continue // Nice try, smacktard.
        }

        const mod = object.getSpecialPowerModule(spTemplate)
        if (mod) {
          if (G.TheActionManager!.canDoSpecialPower(object, spTemplate, CommandSourceType.CMD_FROM_PLAYER, commandOptions)) {
            mod.doSpecialPower(commandOptions)

            object.friend_setUndetectedDefector(false) // My secret is out
          }
        }
      }
    }
  }

  /** As groupDoSpecialPower. */
  groupDoSpecialPowerAtLocation(specialPowerID: number, location: Coord3D | null, angle: Real, objectInWay: Object | null, commandOptions: number): void {
    //This one requires a position
    for (let i = this.m_memberList.first; i;) {
      //Special powers do a lot of different things, but the top level stuff doesn't use
      //ai interface code. It finds the special power module and calls it directly for each object.

      const object: Object = i.obj

      i = i.next // just in case the act of specialpowering changes this list,
      // like when the rebelambush happens over the ocean, and all the rebels drown
      // and, of course, their slowdeath behavior calls deselect(), which naturally
      // destroys the AIGroup list, in order to keep the selection sync'ed with the group.
      // M Lorenzen... 8/23/03

      const spTemplate = G.TheSpecialPowerStore!.findSpecialPowerTemplateByID(specialPowerID)
      if (spTemplate) {
        // Have to justify the execution in case someone changed their button
        if (spTemplate.getRequiredScience() !== ScienceType.SCIENCE_INVALID) {
          if (!object.getControllingPlayer()!.hasScience(spTemplate.getRequiredScience())) continue // Nice try, smacktard.
        }

        const mod = object.getSpecialPowerModule(spTemplate)
        if (mod) {
          if (G.TheActionManager!.canDoSpecialPowerAtLocation(object, location, CommandSourceType.CMD_FROM_PLAYER, spTemplate, objectInWay, commandOptions)) {
            mod.doSpecialPowerAtLocation(location, angle, commandOptions)

            object.friend_setUndetectedDefector(false) // My secret is out
          }
        }
      }
    }
  }

  /** As groupDoSpecialPower. */
  groupDoSpecialPowerAtObject(specialPowerID: number, target: Object | null, commandOptions: number): void {
    //This one requires a target
    for (let i = this.m_memberList.first; i; i = i.next) {
      //Special powers do a lot of different things, but the top level stuff doesn't use
      //ai interface code. It finds the special power module and calls it directly for each object.

      const object = i.obj
      const spTemplate = G.TheSpecialPowerStore!.findSpecialPowerTemplateByID(specialPowerID)
      if (spTemplate) {
        // Have to justify the execution in case someone changed their button
        if (spTemplate.getRequiredScience() !== ScienceType.SCIENCE_INVALID) {
          if (!object.getControllingPlayer()!.hasScience(spTemplate.getRequiredScience())) continue // Nice try, smacktard.
        }

        const mod = object.getSpecialPowerModule(spTemplate)
        if (mod) {
          if (G.TheActionManager!.canDoSpecialPowerAtObject(object, target, CommandSourceType.CMD_FROM_PLAYER, spTemplate, commandOptions)) {
            mod.doSpecialPowerAtObject(target, commandOptions)

            object.friend_setUndetectedDefector(false) // My secret is out
          }
        }
      }
    }
  }

  groupCheer(cmdSource: CommandSourceType): void {
    //This is currently only activated via test key
    for (let i = this.m_memberList.first; i; i = i.next) {
      const object = i.obj
      //This allows all special conditions states to reset after a specified delay. Assume
      //only one works at a time (it'll clear any others).
      object.setSpecialModelConditionState(ModelConditionFlagType.MODELCONDITION_SPECIAL_CHEERING, LOGICFRAMES_PER_SECOND * 3)
    }
  }

  /** Sell all things in the group ... if possible */
  groupSell(cmdSource: CommandSourceType): void {
    // The reference's repair of a dead pointer: selling an object deselects it, which can take all members out of this group and destroy it. So it sells from a copy of the list.
    const groupObjectsCopy: Object[] = []
    for (let i = this.m_memberList.first; i; i = i.next) {
      groupObjectsCopy.push(i.obj)
    }

    for (const obj of groupObjectsCopy) {
      G.TheBuildAssistant!.sellObject(obj)
    }
  }

  /** Tell all things in the group to toggle overcharge ... if possible */
  groupToggleOvercharge(cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      for (const bmi of i.obj.getBehaviorModules()) {
        const obi = bmi.getOverchargeBehaviorInterface()
        if (obi) obi.toggle()
      }
    }
  }

  /** Combat drop */
  groupCombatDrop(target: Object | null, pos: Coord3D, cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      // do action
      const ai = i.obj.getAIUpdateInterface()
      if (ai) ai.aiCombatDrop(target, pos, cmdSource)
    }
  }

  //-------------------------------------------------------------------------------------
  // Used by scripts to issue a command button order - Note that it's possible that some
  // commands are not AI commands!
  //-------------------------------------------------------------------------------------
  groupDoCommandButton(commandButton: CommandButton | null, cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      i.obj.doCommandButton(commandButton, cmdSource)
    }
  }

  groupDoCommandButtonAtPosition(commandButton: CommandButton | null, pos: Coord3D | null, cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      i.obj.doCommandButtonAtPosition(commandButton, pos, cmdSource)
    }
  }

  groupDoCommandButtonAtObject(commandButton: CommandButton | null, obj: Object | null, cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      i.obj.doCommandButtonAtObject(commandButton, obj, cmdSource)
    }
  }

  /** Set the behavior modifier for this agent */
  setAttitude(tude: AttitudeType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const ai = i.obj.getAIUpdateInterface()
      if (ai) {
        ai.setAttitude(tude)
      }
    }
  }

  setMineClearingDetail(set: boolean): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      if (set) i.obj.setWeaponSetFlag(WeaponSetType.WEAPONSET_MINE_CLEARING_DETAIL)
      else i.obj.clearWeaponSetFlag(WeaponSetType.WEAPONSET_MINE_CLEARING_DETAIL)
    }
  }

  /** Set the groups' weapon choice. */
  setWeaponLockForGroup(weaponSlot: WeaponSlotType, lockType: WeaponLockType): boolean {
    let any = false
    for (let i = this.m_memberList.first; i; i = i.next) {
      if (i.obj.setWeaponLock(weaponSlot, lockType)) any = true
    }
    return any
  }

  /** Clear each guys weapon choice */
  releaseWeaponLockForGroup(lockType: WeaponLockType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      i.obj.releaseWeaponLock(lockType)
    }
  }

  /** queue an upgrade */
  queueUpgrade(upgrade: UpgradeTemplate | null): void {
    if (!upgrade) return

    for (let i = this.m_memberList.first; i; i = i.next) {
      const thisMember = i.obj
      // make sure that the this object can actually build the upgrade
      // There is an extra check for Object type only.  These are the same checks as in
      // ControlCommandProcessing when the message was going out.  We are just revalidating on the
      // way in to stop cheaters.
      if (!G.TheUpgradeCenter!.canAffordUpgrade(thisMember.getControllingPlayer(), upgrade, false)) {
        continue
      }
      if (upgrade.getUpgradeType() === UpgradeType.UPGRADE_TYPE_OBJECT) {
        if (thisMember.hasUpgrade(upgrade) || !thisMember.affectedByUpgrade(upgrade)) continue
      }

      // Ever think to check if this thing can actually build the upgrade to "stop cheaters"?
      if (!thisMember.canProduceUpgrade(upgrade)) continue // They have faked their button; go out of sync. (Cheater will execute it, non cheater will not execute it.)

      // producer must have a production update
      const pu = thisMember.getProductionUpdateInterface()
      if (pu === null) continue

      if (pu.canQueueUpgrade(upgrade) === CanMakeType.CANMAKE_QUEUE_FULL) continue //So we don't charge them for something that we can't build... happy happy

      // queue the upgrade "research"
      pu.queueUpgrade(upgrade)
    }
  }

  isIdle(): boolean {
    let isIdle = true
    for (let i = this.m_memberList.first; i; i = i.next) {
      const obj = i.obj

      const ai = obj.getAIUpdateInterface()
      if (!ai) {
        continue
      }

      isIdle = ai.isIdle() || obj.isEffectivelyDead()
      if (!isIdle) {
        //Don't bother continuing if even one of our members is not idle.
        return false
      }
    }

    return isIdle
  }

  /** return true iff all group members are dead */
  isGroupAiDead(): boolean {
    let isDead = true
    for (let i = this.m_memberList.first; i; i = i.next) {
      isDead = isDead && i.obj.isEffectivelyDead()
    }

    return isDead
  }

  /** Returns an object that can perform the special power. Useful for making queries on the Action Manager */
  getSpecialPowerSourceObject(specialPowerID: number): Object | null {
    const spTemplate = G.TheSpecialPowerStore!.findSpecialPowerTemplateByID(specialPowerID)
    if (spTemplate) {
      for (let i = this.m_memberList.first; i; i = i.next) {
        const object = i.obj
        const mod = object.getSpecialPowerModule(spTemplate)
        if (mod) return object
      }
    }
    return null
  }

  /** Returns an object that has a command button for the GUI command type. */
  getCommandButtonSourceObject(type: GUICommandType): Object | null {
    for (let it = this.m_memberList.first; it; it = it.next) {
      const object = it.obj

      const commandSet = G.TheControlBar!.findCommandSet(object.getCommandSetString())
      if (!commandSet) {
        continue
      }

      for (let i = 0; i < MAX_COMMANDS_PER_SET; ++i) {
        const commandButton = commandSet.getCommandButton(i)
        if (commandButton && commandButton.getCommandType() === type) {
          return object
        }
      }
    }

    return null
  }

  groupSetEmoticon(name: string, duration: Int): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const draw = i.obj.getDrawable()
      if (draw) {
        draw.setEmoticon(name, duration)
      }
    }
  }

  groupOverrideSpecialPowerDestination(spType: SpecialPowerType, loc: Coord3D | null, cmdSource: CommandSourceType): void {
    for (let i = this.m_memberList.first; i; i = i.next) {
      const spuInterface = i.obj.findSpecialPowerWithOverridableDestinationActive(spType)
      if (spuInterface) {
        spuInterface.setSpecialPowerOverridableDestination(loc)
      }
    }
  }

  recomputeGroupSpeed(): void {
    this.m_dirty = true
  }

  override crc(xfer: Xfer): void {
    const id = ref<ObjectID>(ObjectID.INVALID_ID)
    for (let it = this.m_memberList.first; it; it = it.next) {
      id.value = it.obj.getID()
      xfer.xferUser_Ref(id, XferType.Enum)
    }

    xfer.xferUnsignedInt(refTo(this, 'm_memberListSize'))

    id.value = ObjectID.INVALID_ID // Used to be leader id, unused now. jba.
    xfer.xferObjectID(id)
    xfer.xferReal(refTo(this, 'm_speed'))
    xfer.xferBool(refTo(this, 'm_dirty'))

    xfer.xferUnsignedInt(refTo(this, 'm_id'))
  }

  override xfer(xfer: Xfer): void {
    // version
    const currentVersion = 1
    const version = ref(currentVersion)
    xfer.xferVersion(version, currentVersion)
  }

  override loadPostProcess(): void {}
}
