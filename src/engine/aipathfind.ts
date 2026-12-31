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

// Translated to TypeScript and changed: GameEngine/Include/GameLogic/AIPathfind.h and GameEngine/Source/GameLogic/AI/AIPathfind.cpp.
// The open list is the heap of the reference, which gives the cells in the same order as Electronic Arts' sorted list. The reference's repair of crashes is here too:
// where the original would read the info of a cell that has none, the pathfinder starts over with `s_useFixedPathfinding`.

import { BodyDamageType, Bridge, BridgeInfo, Coord2D, Coord3D, Cos, CrushSquishTestType, DamageInfo, DamageType, DeathType, G, GeometryType, HUGE_DAMAGE_AMOUNT, ICoord2D, IRegion2D, type Int, KindOfType, LAYER_Z_CLOSE_ENOUGH_F, Locomotor, LocomotorSet, LocomotorSurfaceType, MAX_WALL_PIECES, NO_SURFACES, Object, ObjectID, PATHFIND_CELL_SIZE, PATHFIND_CELL_SIZE_F, PATHFIND_CLOSE_ENOUGH, PATHFIND_QUEUE_LEN, Path_MAX_CPOP, PathfindCell_CellFlags, PathfindCell_CellType, PathfindLayerEnum, PathfindZoneManager_INITIAL_ZONES, PathfindZoneManager_UNINITIALIZED_ZONE, PathfindZoneManager_ZONE_BLOCK_SIZE, PlayerType, REAL_TO_INT, REAL_TO_INT_CEIL, REAL_TO_INT_FLOOR, type Ref, Region2D, Region3D, Relationship, Sin, Snapshot, Sqrt, Weapon, Xfer, XferMode, XferType, ref, refTo, sqr, toInt, untranslated } from './all.ts'

const fround = Math.fround

export const AIPathfind = {
  /** The original's path finding runs until it would crash. From then on it is the repaired one. */
  s_useFixedPathfinding: false,
  s_forceCleanCells: false,
}

function IS_IMPASSABLE(type: PathfindCell_CellType): boolean {
  // Return true if cell is impassable to ground units. jba. [8/18/2003]
  if (type === PathfindCell_CellType.CELL_IMPASSABLE) {
    return true
  }
  if (type === PathfindCell_CellType.CELL_OBSTACLE) {
    return true
  }
  if (type === PathfindCell_CellType.CELL_BRIDGE_IMPASSABLE) {
    return true
  }
  return false
}

export class TCheckMovementInfo {
  // Input
  cell: ICoord2D = new ICoord2D()
  layer: PathfindLayerEnum = 0
  radius: number = 0
  centerInCell: boolean = false
  considerTransient: boolean = false
  acceptableSurfaces: number = 0
  // Output
  allyFixedCount: number = 0
  enemyFixed: boolean = false
  allyMoving: boolean = false
  allyGoal: boolean = false
}

const IABS = (x: Int): Int => (x >= 0 ? x : -x)

const ZONE_UPDATE_FREQUENCY = 300

/** PathNode::computeDirectionVector gives this one to all its callers. */
const directionVector = new Coord3D()

export class PathNode {
  m_id: number = -1 // Used in Path::xfer() to save & recreate the path list.
  m_nextOpti: PathNode | null = null
  m_next: PathNode | null = null
  m_prev: PathNode | null = null
  m_pos: Coord3D = new Coord3D()
  m_layer: PathfindLayerEnum = PathfindLayerEnum.LAYER_INVALID
  m_canOptimize: boolean = false
  m_nextOptiDist2D: number = 0
  m_nextOptiDirNorm2D: Coord2D = new Coord2D()
  constructor() {}
  getPosition(): Coord3D { return this.m_pos }
  setPosition(pos: Coord3D | null): void { this.m_pos.set(pos!) }
  /** Compute direction vector to next node */
  computeDirectionVector(): Coord3D {
    if (this.m_next === null) {
      if (this.m_prev === null) {
        // only one node on whole path - no direction
        directionVector.x = 0
        directionVector.y = 0
        directionVector.z = 0
      } else {
        // tail node - continue prior direction
        return this.m_prev.computeDirectionVector()
      }
    } else {
      directionVector.x = fround(this.m_next.m_pos.x - this.m_pos.x)
      directionVector.y = fround(this.m_next.m_pos.y - this.m_pos.y)
      directionVector.z = fround(this.m_next.m_pos.z - this.m_pos.z)
    }

    return directionVector
  }
  getNext(): PathNode | null { return this.m_next }
  getPrevious(): PathNode | null { return this.m_prev }
  getLayer(): PathfindLayerEnum { return this.m_layer }
  setLayer(layer: PathfindLayerEnum): void { this.m_layer = layer }
  setNextOptimized(node: PathNode | null): void {
    this.m_nextOpti = node
    if (node) {
      this.m_nextOptiDirNorm2D.x = fround(node.getPosition().x - this.getPosition().x)
      this.m_nextOptiDirNorm2D.y = fround(node.getPosition().y - this.getPosition().y)
      this.m_nextOptiDist2D = this.m_nextOptiDirNorm2D.length()
      if (this.m_nextOptiDist2D === 0) {
        this.m_nextOptiDist2D = fround(0.01)
      }
      this.m_nextOptiDirNorm2D.x = fround(this.m_nextOptiDirNorm2D.x / this.m_nextOptiDist2D)
      this.m_nextOptiDirNorm2D.y = fround(this.m_nextOptiDirNorm2D.y / this.m_nextOptiDist2D)
    } else {
      this.m_nextOptiDist2D = 0
    }
  }
  getNextOptimized(dir: Coord2D | null = null, dist: Ref<number> | null = null): PathNode | null {
    if (dir) dir.set(this.m_nextOptiDirNorm2D)
    if (dist) dist.value = this.m_nextOptiDist2D
    return this.m_nextOpti
  }
  setCanOptimize(canOpt: boolean): void { this.m_canOptimize = canOpt }
  getCanOptimize(): boolean { return this.m_canOptimize }
  /** given a list, prepend this node, return new list */
  prependToList(list: PathNode | null): PathNode {
    this.m_next = list
    if (list) list.m_prev = this
    this.m_prev = null
    return this
  }
  /** given a list, append this node, return new list.  slow implementation. */
  appendToList(list: PathNode | null): PathNode {
    if (list === null) {
      this.m_next = null
      this.m_prev = null
      return this
    }

    let tail = list
    while (tail.m_next) tail = tail.m_next

    tail.m_next = this
    this.m_prev = tail
    this.m_next = null

    return list
  }
  /** given a node, append new node to this. */
  append(newNode: PathNode | null): void {
    newNode!.m_next = this.m_next
    newNode!.m_prev = this
    if (newNode!.m_next) {
      newNode!.m_next.m_prev = newNode
    }
    this.m_next = newNode
  }
  destroy(): void {}
}

export class ClosestPointOnPathInfo {
  distAlongPath: number = 0
  posOnPath: Coord3D = new Coord3D()
  layer: PathfindLayerEnum = 0
  set(a: ClosestPointOnPathInfo): this {
    this.distAlongPath = a.distAlongPath
    this.posOnPath.set(a.posOnPath)
    this.layer = a.layer
    return this
  }
}

function isReallyClose(a: Coord3D, b: Coord3D): boolean {
  const CLOSE_ENOUGH = fround(0.1)
  return (
    Math.abs(fround(a.x - b.x)) <= CLOSE_ENOUGH &&
    Math.abs(fround(a.y - b.y)) <= CLOSE_ENOUGH &&
    Math.abs(fround(a.z - b.z)) <= CLOSE_ENOUGH
  )
}

// scratch objects of Path::computePointOnPath
const toPos = new Coord2D()
const segmentDirNorm = new Coord2D()
const segmentLengthRef = ref(0)
const pointOnPath = new Coord3D()
const offset = new Coord2D()
const tryPos = new Coord3D()
const delta = new Coord3D()
// and of Path::computeFlightDistToGoal
const posToGoalVector = new Coord2D()
const pathVector = new Coord2D()

export class Path extends Snapshot {
  m_path: PathNode | null = null
  m_pathTail: PathNode | null = null
  m_isOptimized: boolean = false
  m_blockedByAlly: boolean = false
  m_cpopValid: boolean = false
  m_cpopCountdown: number = Path_MAX_CPOP
  m_cpopIn: Coord3D = new Coord3D()
  m_cpopOut: ClosestPointOnPathInfo = new ClosestPointOnPathInfo()
  m_cpopRecentStart: PathNode | null = null
  constructor() {
    super()
    this.m_cpopOut.layer = PathfindLayerEnum.LAYER_GROUND
  }
  getFirstNode(): PathNode | null { return this.m_path }
  getLastNode(): PathNode | null { return this.m_pathTail }
  updateLastNode(pos: Coord3D | null): void {
    const layer = G.TheTerrainLogic!.getLayerForDestination(pos)
    if (this.m_pathTail) {
      this.m_pathTail.setPosition(pos)
      this.m_pathTail.setLayer(layer)
    }
    if (this.m_isOptimized && this.m_pathTail) {
      let node = this.m_path
      while (node && node.getNextOptimized() !== this.m_pathTail) {
        node = node.getNextOptimized()
      }
      if (node && node.getNextOptimized() === this.m_pathTail) {
        node.setNextOptimized(this.m_pathTail)
      }
    }
  }
  /** Create a new node at the head of the path */
  prependNode(pos: Coord3D | null, layer: PathfindLayerEnum): void {
    const node = new PathNode()

    node.setPosition(pos)
    node.setLayer(layer)

    this.m_path = node.prependToList(this.m_path)

    if (this.m_pathTail === null) this.m_pathTail = node

    this.m_isOptimized = false
  }
  /** Create a new node at the tail of the path */
  appendNode(pos: Coord3D | null, layer: PathfindLayerEnum): void {
    if (this.m_isOptimized && this.m_pathTail) {
      /* Check for duplicates. */
      if (pos!.x === this.m_pathTail.getPosition().x && pos!.y === this.m_pathTail.getPosition().y) {
        return
      }
    }
    const node = new PathNode()

    node.setPosition(pos)
    node.setLayer(layer)

    this.m_path = node.appendToList(this.m_path)

    if (this.m_isOptimized && this.m_pathTail) {
      this.m_pathTail.setNextOptimized(node)
    }

    this.m_pathTail = node
  }
  setBlockedByAlly(blocked: boolean): void { this.m_blockedByAlly = blocked }
  getBlockedByAlly(): boolean { return this.m_blockedByAlly }
  /** Optimize the path by checking line of sight */
  optimize(obj: Object | null, acceptableSurfaces: number, blocked: boolean): void {
    // start with first node in the path
    let anchor = this.getFirstNode()!

    let firstNode = true
    const firstLayer = anchor.getLayer()

    // backwards.

    //
    // For each node in the path, check LOS from last node in path, working forward.
    // When a clear LOS is found, keep the resulting straight line segment.
    //
    while (anchor !== this.getLastNode()) {
      // find the farthest node in the path that has a clear line-of-sight to this anchor
      let optimizedSegment = false
      let layer = anchor.getLayer()
      let curLayer = anchor.getLayer()
      let count = 0
      const ALLOWED_STEPS = 3 // we can optimize 3 steps to or from a bridge.  Otherwise, we need to insert a point. jba.
      let node = anchor.getNext()!
      for (; node.getNext(); node = node.getNext()!) {
        count++
        if (curLayer === PathfindLayerEnum.LAYER_GROUND) {
          if (node.getLayer() !== curLayer) {
            layer = node.getLayer()
            curLayer = layer
            if (count > ALLOWED_STEPS) break
          }
        } else {
          if (node.getNext()!.getLayer() !== curLayer) {
            if (count > ALLOWED_STEPS) break
          }
        }
        curLayer = node.getLayer()
        if (node.getCanOptimize() === false) {
          break
        }
      }
      if (firstNode) {
        layer = firstLayer
        firstNode = false
      }
      for (; node !== anchor; node = node.getPrevious()!) {
        let isPassable = false
        if (G.TheAI!.pathfinder()!.isLinePassable(obj, acceptableSurfaces, layer, anchor.getPosition(), node.getPosition(), blocked, false)) {
          isPassable = true
        }
        const cell = G.TheAI!.pathfinder()!.getCell_PathfindLayerEnum_Coord3D(layer, node.getPosition())
        if (cell && cell.getType() === PathfindCell_CellType.CELL_CLIFF && !cell.getPinched()) {
          isPassable = true
        }
        // Horizontal, diagonal, and vertical steps are passable.
        if (!isPassable) {
          let dx = REAL_TO_INT(fround(node.getPosition().x - anchor.getPosition().x))
          let dy = REAL_TO_INT(fround(node.getPosition().y - anchor.getPosition().y))
          let mightBePassable = false
          if (IABS(dx) === PATHFIND_CELL_SIZE && IABS(dy) === PATHFIND_CELL_SIZE) {
            isPassable = true
          }
          let tmpNode: PathNode | null
          if (dx === 0) {
            mightBePassable = true
            for (tmpNode = node.getPrevious(); tmpNode && tmpNode !== anchor; tmpNode = tmpNode.getPrevious()) {
              dx = REAL_TO_INT(fround(tmpNode.getNext()!.getPosition().x - tmpNode.getPosition().x))
              if (dx !== 0) mightBePassable = false
            }
          }
          if (dy === 0) {
            mightBePassable = true
            for (tmpNode = node.getPrevious(); tmpNode && tmpNode !== anchor; tmpNode = tmpNode.getPrevious()) {
              dy = REAL_TO_INT(fround(tmpNode.getNext()!.getPosition().y - tmpNode.getPosition().y))
              if (dy !== 0) mightBePassable = false
            }
          }
          if (dx === dy) {
            mightBePassable = true
            for (tmpNode = node.getPrevious(); tmpNode && tmpNode !== anchor; tmpNode = tmpNode.getPrevious()) {
              dx = REAL_TO_INT(fround(tmpNode.getNext()!.getPosition().x - tmpNode.getPosition().x))
              dy = REAL_TO_INT(fround(tmpNode.getNext()!.getPosition().y - tmpNode.getPosition().y))
              if (dy !== dx) mightBePassable = false
            }
          }
          if (dx === -dy) {
            mightBePassable = true
            for (tmpNode = node.getPrevious(); tmpNode && tmpNode !== anchor; tmpNode = tmpNode.getPrevious()) {
              dx = REAL_TO_INT(fround(tmpNode.getNext()!.getPosition().x - tmpNode.getPosition().x))
              dy = REAL_TO_INT(fround(tmpNode.getNext()!.getPosition().y - tmpNode.getPosition().y))
              if (dy !== -dx) mightBePassable = false
            }
          }
          if (mightBePassable) {
            isPassable = true
          }
        }
        if (isPassable) {
          // anchor can directly see this node, make it next in the optimized path
          anchor.setNextOptimized(node)
          anchor = node
          optimizedSegment = true
          break
        }
      }

      if (optimizedSegment === false) {
        // for some reason, there is no clear LOS between the anchor node and the very next node
        anchor.setNextOptimized(anchor.getNext())
        anchor = anchor.getNext()!
      }
    }

    // the path has been optimized
    this.m_isOptimized = true
  }
  /** Optimize the path by checking line of sight */
  optimizeGroundPath(crusher: boolean, pathDiameter: number): void {
    // start with first node in the path
    let anchor = this.getFirstNode()!

    //
    // For each node in the path, check LOS from last node in path, working forward.
    // When a clear LOS is found, keep the resulting straight line segment.
    //
    while (anchor !== this.getLastNode()) {
      // find the farthest node in the path that has a clear line-of-sight to this anchor
      let optimizedSegment = false
      let layer = anchor.getLayer()
      let curLayer = anchor.getLayer()
      let count = 0
      const ALLOWED_STEPS = 3 // we can optimize 3 steps to or from a bridge.  Otherwise, we need to insert a point. jba.
      let node = anchor.getNext()!
      for (; node.getNext(); node = node.getNext()!) {
        count++
        if (curLayer === PathfindLayerEnum.LAYER_GROUND) {
          if (node.getLayer() !== curLayer) {
            layer = node.getLayer()
            curLayer = layer
            if (count > ALLOWED_STEPS) break
          }
        } else {
          if (node.getNext()!.getLayer() !== curLayer) {
            if (count > ALLOWED_STEPS) break
          }
        }
        curLayer = node.getLayer()
      }

      // find the farthest node in the path that has a clear line-of-sight to this anchor
      for (; node !== anchor; node = node.getPrevious()!) {
        let isPassable = false
        if (G.TheAI!.pathfinder()!.isGroundPathPassable(crusher, anchor.getPosition(), layer, node.getPosition(), pathDiameter)) {
          isPassable = true
        }
        // Horizontal, diagonal, and vertical steps are passable.
        if (!isPassable) {
          let dx = REAL_TO_INT(fround(node.getPosition().x - anchor.getPosition().x))
          let dy = REAL_TO_INT(fround(node.getPosition().y - anchor.getPosition().y))
          let mightBePassable = false
          let tmpNode: PathNode | null
          if (dx === 0) {
            mightBePassable = true
            for (tmpNode = node.getPrevious(); tmpNode && tmpNode !== anchor; tmpNode = tmpNode.getPrevious()) {
              dx = REAL_TO_INT(fround(tmpNode.getNext()!.getPosition().x - tmpNode.getPosition().x))
              if (dx !== 0) mightBePassable = false
            }
          }
          if (dy === 0) {
            mightBePassable = true
            for (tmpNode = node.getPrevious(); tmpNode && tmpNode !== anchor; tmpNode = tmpNode.getPrevious()) {
              dy = REAL_TO_INT(fround(tmpNode.getNext()!.getPosition().y - tmpNode.getPosition().y))
              if (dy !== 0) mightBePassable = false
            }
          }
          if (dx === dy) {
            mightBePassable = true
            for (tmpNode = node.getPrevious(); tmpNode && tmpNode !== anchor; tmpNode = tmpNode.getPrevious()) {
              dx = REAL_TO_INT(fround(tmpNode.getNext()!.getPosition().x - tmpNode.getPosition().x))
              dy = REAL_TO_INT(fround(tmpNode.getNext()!.getPosition().y - tmpNode.getPosition().y))
              if (dy !== dx) mightBePassable = false
            }
          }
          if (dx === -dy) {
            mightBePassable = true
            for (tmpNode = node.getPrevious(); tmpNode && tmpNode !== anchor; tmpNode = tmpNode.getPrevious()) {
              dx = REAL_TO_INT(fround(tmpNode.getNext()!.getPosition().x - tmpNode.getPosition().x))
              dy = REAL_TO_INT(fround(tmpNode.getNext()!.getPosition().y - tmpNode.getPosition().y))
              if (dy !== -dx) mightBePassable = false
            }
          }
          if (mightBePassable) {
            isPassable = true
          }
        }
        if (isPassable) {
          // anchor can directly see this node, make it next in the optimized path
          anchor.setNextOptimized(node)
          anchor = node
          optimizedSegment = true
          break
        }
      }

      if (optimizedSegment === false) {
        // for some reason, there is no clear LOS between the anchor node and the very next node
        anchor.setNextOptimized(anchor.getNext())
        anchor = anchor.getNext()!
      }
    }

    // Remove jig/jogs :) jba.
    for (let anchor = this.getFirstNode(); anchor !== null; anchor = anchor.getNextOptimized()) {
      const node = anchor.getNextOptimized()
      if (node && node.getNextOptimized()) {
        const dx = fround(node.getPosition().x - anchor.getPosition().x)
        const dy = fround(node.getPosition().y - anchor.getPosition().y)
        // If the x & y offsets are less than 2 pathfind cells, kill it.
        if (fround(fround(dx * dx) + fround(dy * dy)) < fround(sqr(PATHFIND_CELL_SIZE_F) * fround(3.9))) {
          anchor.setNextOptimized(node.getNextOptimized())
        }
      }
    }

    // the path has been optimized
    this.m_isOptimized = true
  }
  /**
   * Given a location, return the closest position on the path.
   * If 'allowBacktrack' is true, the entire path is considered.
   * If it is false, the point computed cannot be prior to previously returned non-backtracking points on this path.
   * Because the path "knows" the direction of travel, it will "lead" the given position a bit
   * to ensure the path is followed in the inteded direction.
   *
   * Note: The path cleanup does not take into account rolling terrain, so we can end up with
   * these situations:
   *
   *           B
   *        ######
   *      ##########
   *  A-##----------##---C
   * #######################
   *
   *
   * When an agent gets to B, he seems far off of the path, but it really not.
   * There are similar problems with valleys.
   *
   * Since agents track the closest path, if a high hill gets close to the underside of
   * a bridge, an agent may 'jump' to the higher path.  This must be avoided in maps.
   *
   * return along-path distance to the end will be returned as function result
   */
  computePointOnPath(obj: Object | null, locomotorSet: LocomotorSet, pos: Coord3D, out: ClosestPointOnPathInfo): void {
    out.layer = PathfindLayerEnum.LAYER_GROUND
    out.posOnPath.zero()
    out.distAlongPath = 0

    if (this.m_path === null) {
      this.m_cpopValid = false
      return
    }
    out.layer = this.m_path.getLayer()

    if (this.m_cpopValid && this.m_cpopCountdown > 0 && isReallyClose(pos, this.m_cpopIn)) {
      out.set(this.m_cpopOut)
      this.m_cpopCountdown--
      return
    }
    this.m_cpopCountdown = Path_MAX_CPOP

    // default pathPos to end of the path
    out.posOnPath.set(this.getLastNode()!.getPosition())

    let closeNode: PathNode | null = null
    let closeDistSqr = fround(99999999.9)
    let totalPathLength = 0
    let lengthAlongPathToPos = 0

    //
    // Find the closest segment of the path
    //
    let prevNode = this.m_path

    // note that the seg dir and len returned by this is the dist & vec from 'prevNode' to 'node'
    for (let node = prevNode.getNextOptimized(segmentDirNorm, segmentLengthRef); node !== null; node = node.getNextOptimized(segmentDirNorm, segmentLengthRef)) {
      const segmentLength = segmentLengthRef.value
      const prevNodePos = prevNode.getPosition()
      const nodePos = node.getPosition()

      // compute vector from start of segment to pos
      toPos.x = fround(pos.x - prevNodePos.x)
      toPos.y = fround(pos.y - prevNodePos.y)

      // compute distance projection of 'toPos' onto segment
      let alongPathDist = fround(fround(segmentDirNorm.x * toPos.x) + fround(segmentDirNorm.y * toPos.y))

      if (alongPathDist < 0) {
        // projected point is before start of segment, use starting point
        alongPathDist = 0
        pointOnPath.set(prevNodePos)
      } else if (alongPathDist > segmentLength) {
        // projected point is beyond end of segment, use end point
        if (node.getNextOptimized() === null) {
          alongPathDist = segmentLength
          pointOnPath.set(nodePos)
        } else {
          // beyond the end of this segment, skip this segment
          // if bend is sharp, start of next segment will grab this point
          // if bend is gradual, the point will project into the next segment
          totalPathLength = fround(totalPathLength + segmentLength)
          prevNode = node
          continue
        }
      } else {
        // projected point is on this segment, compute it
        pointOnPath.x = fround(prevNodePos.x + fround(alongPathDist * segmentDirNorm.x))
        pointOnPath.y = fround(prevNodePos.y + fround(alongPathDist * segmentDirNorm.y))
        pointOnPath.z = 0
      }

      // compute distance to point on path, and track the closest we've found so far
      offset.x = fround(pos.x - pointOnPath.x)
      offset.y = fround(pos.y - pointOnPath.y)

      const offsetDistSqr = fround(fround(offset.x * offset.x) + fround(offset.y * offset.y))
      if (offsetDistSqr < closeDistSqr) {
        closeDistSqr = offsetDistSqr
        closeNode = prevNode
        out.posOnPath.set(pointOnPath)

        lengthAlongPathToPos = fround(totalPathLength + alongPathDist)
      }

      // add this segment's length to find total path length
      totalPathLength = fround(totalPathLength + segmentLength)
      prevNode = node
    }

    //
    // Compute the goal movement position for this agent
    //
    if (closeNode && closeNode.getNextOptimized()) {
      // note that the seg dir and len returned by this is the dist & vec from 'closeNode' to 'closeNext'
      const closeNext = closeNode.getNextOptimized(segmentDirNorm, segmentLengthRef)!
      const segmentLength = segmentLengthRef.value
      const nextNodePos = closeNext.getPosition()
      const closeNodePos = closeNode.getPosition()

      const closePrev = closeNode.getPrevious()
      if (closePrev && closePrev.getLayer() > PathfindLayerEnum.LAYER_GROUND) {
        out.layer = closeNode.getLayer()
      }
      if (closeNode.getLayer() > PathfindLayerEnum.LAYER_GROUND) {
        out.layer = closeNode.getLayer()
      }

      if (closeNext.getLayer() > PathfindLayerEnum.LAYER_GROUND) {
        out.layer = closeNext.getLayer()
      }

      // compute vector from start of segment to pos
      toPos.x = fround(pos.x - closeNodePos.x)
      toPos.y = fround(pos.y - closeNodePos.y)

      // compute distance projection of 'toPos' onto segment
      let alongPathDist = fround(fround(segmentDirNorm.x * toPos.x) + fround(segmentDirNorm.y * toPos.y))

      // we know this is the closest segment, so don't allow farther back than the start node
      if (alongPathDist < 0) alongPathDist = 0

      // compute distance of point from this path segment
      const toDistSqr = fround(sqr(toPos.x) + sqr(toPos.y))
      const offsetDistSq = fround(toDistSqr - sqr(alongPathDist))
      const offsetDist = offsetDistSq <= 0 ? 0 : Sqrt(offsetDistSq)

      // If we are basically on the path, return the next path node as the movement goal.
      // However, the farther off the path we get, the movement goal becomes closer to our
      // projected position on the path.  If we are very far off the path, we will move
      // directly towards the nearest point on the path, and not the next path node.
      const maxPathError = fround(3 * PATHFIND_CELL_SIZE_F)
      const maxPathErrorInv = fround(1 / maxPathError)
      let k = fround(offsetDist * maxPathErrorInv)
      if (k > 1) k = 1

      let gotPos = false
      if (G.TheAI!.pathfinder()!.isLinePassable(obj, locomotorSet.getValidSurfaces(), out.layer, pos, nextNodePos, false, true)) {
        out.posOnPath.set(nextNodePos)
        gotPos = true

        let tryAhead = alongPathDist > segmentLength * 0.5
        if (closeNext.getCanOptimize() === false) {
          tryAhead = false // don't go past no-opt nodes.
        }
        if (closeNode.getLayer() !== closeNext.getLayer()) {
          tryAhead = false // don't go past layers.
        }
        if (obj!.getLayer() !== PathfindLayerEnum.LAYER_GROUND) {
          tryAhead = false
        }
        let veryClose = false
        if (fround(segmentLength - alongPathDist) < 1) {
          tryAhead = true
          veryClose = true
        }
        if (tryAhead) {
          // try next segment middle.
          const next = closeNext.getNextOptimized()
          if (next) {
            tryPos.x = fround(fround(nextNodePos.x + next.getPosition().x) * 0.5)
            tryPos.y = fround(fround(nextNodePos.y + next.getPosition().y) * 0.5)
            tryPos.z = nextNodePos.z
            if (veryClose || G.TheAI!.pathfinder()!.isLinePassable(obj, locomotorSet.getValidSurfaces(), closeNext.getLayer(), pos, tryPos, false, true)) {
              gotPos = true
              out.posOnPath.set(tryPos)
            }
          }
        }
      } else if (k > 0.5) {
        const tryDist = fround(alongPathDist + 0.5 * fround(segmentLength - alongPathDist))

        // projected point is on this segment, compute it
        out.posOnPath.x = fround(closeNodePos.x + fround(tryDist * segmentDirNorm.x))
        out.posOnPath.y = fround(closeNodePos.y + fround(tryDist * segmentDirNorm.y))
        out.posOnPath.z = closeNodePos.z

        if (G.TheAI!.pathfinder()!.isLinePassable(obj, locomotorSet.getValidSurfaces(), out.layer, pos, out.posOnPath, false, true)) {
          k = 0.5
          gotPos = true
        }
      }

      // if we are on the path (k == 0), then alongPathDist == segmentLength
      // if we are way off the path (k == 1), then alongPathDist is unchanged, and it projection of actual pos
      alongPathDist = fround(alongPathDist + fround(fround(1 - k) * fround(segmentLength - alongPathDist)))

      if (!gotPos) {
        if (alongPathDist > segmentLength) {
          alongPathDist = segmentLength
          out.posOnPath.set(nextNodePos)
        } else {
          // projected point is on this segment, compute it
          out.posOnPath.x = fround(closeNodePos.x + fround(alongPathDist * segmentDirNorm.x))
          out.posOnPath.y = fround(closeNodePos.y + fround(alongPathDist * segmentDirNorm.y))
          out.posOnPath.z = closeNodePos.z
          const dx = Math.abs(fround(pos.x - out.posOnPath.x))
          const dy = Math.abs(fround(pos.y - out.posOnPath.y))
          if (dx < 1 && dy < 1 && closeNode.getNextOptimized() && closeNode.getNextOptimized()!.getNextOptimized()) {
            out.posOnPath.set(closeNode.getNextOptimized()!.getNextOptimized()!.getPosition())
          }
        }
      }
    }

    G.TheAI!.pathfinder()!.setDebugPathPosition(out.posOnPath)

    out.distAlongPath = fround(totalPathLength - lengthAlongPathToPos)

    delta.x = fround(out.posOnPath.x - pos.x)
    delta.y = fround(out.posOnPath.y - pos.y)
    delta.z = 0
    const lenDelta = delta.length()
    if (lenDelta > out.distAlongPath && out.distAlongPath > PATHFIND_CLOSE_ENOUGH) {
      out.distAlongPath = lenDelta
    }

    this.m_cpopIn.set(pos)
    this.m_cpopOut.set(out)
    this.m_cpopValid = true
  }
  peekCachedPointOnPath(pos: Coord3D): void { pos.set(this.m_cpopOut.posOnPath) }
  /**
   * Given a position, computes the distance to the goal.  Returns 0 if we are past the goal.
   * Returns the goal position in goalPos.  This is intended for use with flying paths, that go
   * directly to the goal and don't consider obstacles.  jba.
   */
  computeFlightDistToGoal(pos: Coord3D | null, goalPos: Coord3D): number {
    if (this.m_path === null) {
      goalPos.x = 0
      goalPos.y = 0
      goalPos.z = 0
      return 0
    }
    let curNode = this.getFirstNode()!
    if (this.m_cpopRecentStart) {
      curNode = this.m_cpopRecentStart
    } else {
      this.m_cpopRecentStart = curNode
    }
    let nextNode = curNode.getNextOptimized()
    goalPos.set(curNode.getPosition())
    let distance = 0
    let useNext = true
    while (nextNode) {
      if (useNext) {
        goalPos.set(nextNode.getPosition())
      }

      const startPos = curNode.getPosition()
      const endPos = nextNode.getPosition()

      // posToGoalVector is pos to goalPos vector.
      posToGoalVector.x = fround(endPos.x - pos!.x)
      posToGoalVector.y = fround(endPos.y - pos!.y)

      // pathVector is the startPos to goal pos vector.
      pathVector.x = fround(endPos.x - startPos.x)
      pathVector.y = fround(endPos.y - startPos.y)

      // Normalize pathVector
      pathVector.normalize()

      // Dot product is the posToGoal vector projected onto the path vector.
      const dotProduct = fround(fround(posToGoalVector.x * pathVector.x) + fround(posToGoalVector.y * pathVector.y))
      if (dotProduct >= 0) {
        distance = fround(distance + dotProduct)
        useNext = false
      } else if (useNext) {
        this.m_cpopRecentStart = nextNode
      }
      curNode = nextNode
      nextNode = curNode.getNextOptimized()
    }
    return distance
  }
  markOptimized(): void { this.m_isOptimized = true }
  override crc(xfer: Xfer | null): void {}
  override xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)

    let node = this.m_path
    const count = ref(0)
    while (node) {
      count.value++
      node = node.getNext()
    }
    xfer!.xferInt(count)

    if (xfer!.getXferMode() === XferMode.XFER_SAVE) {
      node = this.m_pathTail // Write them out backwards.
      while (node) {
        node.m_id = count.value
        xfer!.xferInt(count)
        const pos = node.getPosition().clone()
        xfer!.xferCoord3D(pos)
        const layer = ref(node.getLayer())
        xfer!.xferUser_Ref(layer, XferType.Enum)
        const canOpt = ref(node.getCanOptimize())
        xfer!.xferBool(canOpt)
        const id = ref(-1)
        if (node.getNextOptimized()) {
          id.value = node.getNextOptimized()!.m_id
        }
        xfer!.xferInt(id)
        count.value--
        node = node.getPrevious()
      }
    } else {
      this.m_cpopValid = false
      while (count.value) {
        const nodeId = ref(0)
        xfer!.xferInt(nodeId)
        const pos = new Coord3D()
        xfer!.xferCoord3D(pos)
        const layer = ref<PathfindLayerEnum>(0)
        xfer!.xferUser_Ref(layer, XferType.Enum)
        const canOpt = ref(false)
        xfer!.xferBool(canOpt)
        const optID = ref(-1)
        xfer!.xferInt(optID)
        const node = new PathNode()
        node.m_id = nodeId.value
        node.setPosition(pos)
        node.setLayer(layer.value)
        node.setCanOptimize(canOpt.value)
        let optNode: PathNode | null = null
        if (optID.value > 0) {
          optNode = this.m_path
          while (optNode && optNode.m_id !== optID.value) {
            optNode = optNode.getNext()
          }
        }
        this.m_path = node.prependToList(this.m_path)
        if (this.m_pathTail === null) this.m_pathTail = node
        if (optNode) {
          node.setNextOptimized(optNode)
        }
        count.value--
      }
    }

    xfer!.xferBool(refTo(this, 'm_isOptimized'))
    const obsolete1 = ref(0)
    xfer!.xferInt(obsolete1)
    const obsolete2 = ref(0)
    xfer!.xferUnsignedInt(obsolete2)
    xfer!.xferBool(refTo(this, 'm_blockedByAlly'))
  }
  override loadPostProcess(): void {}
  override destroy(): void {
    // delete all of the path nodes
    let nextNode: PathNode | null
    for (let node = this.m_path; node; node = nextNode) {
      nextNode = node.getNext()
      node.destroy()
    }
    super.destroy()
  }
}

const PATHFIND_CELLS_PER_FRAME = 5000 // Number of cells we will search pathfinding per frame.
const CELL_INFOS_TO_ALLOCATE = 30000

/** What a cell has while a search has seen it, or while something stands on it. A released info keeps its cell and the next free one in `m_pathParent`, and a cell may still point to it. */
export class PathfindCellInfo {
  static s_infoArray: PathfindCellInfo[] | null = null
  static s_firstFree: PathfindCellInfo | null = null
  m_nextOpen: PathfindCellInfo | null = null
  m_prevOpen: PathfindCellInfo | null = null
  /** Its place in the PathfindOpenList, or -1 */
  m_openHeapIndex: number = 0
  m_pathParent: PathfindCellInfo | null = null
  m_cell: PathfindCell | null = null
  m_totalCost: number = 0
  m_costSoFar: number = 0
  m_pos: ICoord2D = new ICoord2D()
  m_goalUnitID: ObjectID = 0
  m_posUnitID: ObjectID = 0
  m_goalAircraftID: ObjectID = 0
  m_obstacleID: ObjectID = 0
  m_isFree: boolean = false
  m_blockedByAlly: boolean = false
  m_obstacleIsFence: boolean = false
  m_obstacleIsTransparent: boolean = false
  m_open: boolean = false
  m_closed: boolean = false
  /** Of the reference, for Pathfinder::forceCleanCells. */
  static forceCleanPathFindCellInfos(): void {
    for (let i = 0; i < CELL_INFOS_TO_ALLOCATE - 1; i++) {
      const info = PathfindCellInfo.s_infoArray![i]!
      info.m_nextOpen = null
      info.m_prevOpen = null
      info.m_openHeapIndex = -1
      info.m_open = false
      info.m_closed = false
    }
  }
  /** Allocates a pool of pathfind cell infos. */
  static allocateCellInfos(): void {
    PathfindCellInfo.releaseCellInfos()
    const infoArray = Array.from({ length: CELL_INFOS_TO_ALLOCATE }, () => new PathfindCellInfo())
    PathfindCellInfo.s_infoArray = infoArray
    infoArray[CELL_INFOS_TO_ALLOCATE - 1]!.m_pathParent = null
    infoArray[CELL_INFOS_TO_ALLOCATE - 1]!.m_isFree = true
    PathfindCellInfo.s_firstFree = infoArray[0]!
    for (let i = 0; i < CELL_INFOS_TO_ALLOCATE - 1; i++) {
      infoArray[i]!.m_pathParent = infoArray[i + 1]!
      infoArray[i]!.m_isFree = true
    }
  }
  /** Releases a pool of pathfind cell infos. */
  static releaseCellInfos(): void {
    PathfindCellInfo.s_infoArray = null
    PathfindCellInfo.s_firstFree = null
  }
  /** Gets a pathfindcellinfo. */
  static getACellInfo(cell: PathfindCell | null, pos: ICoord2D): PathfindCellInfo | null {
    const info = PathfindCellInfo.s_firstFree
    if (info) {
      PathfindCellInfo.s_firstFree = info.m_pathParent
      info.m_isFree = false // Just allocated it.
      info.m_cell = cell
      info.m_pos.set(pos)

      info.m_nextOpen = null
      info.m_prevOpen = null
      info.m_openHeapIndex = -1
      info.m_pathParent = null
      info.m_costSoFar = 0
      info.m_totalCost = 0
      info.m_open = false
      info.m_closed = false
      info.m_obstacleID = ObjectID.INVALID_ID
      info.m_goalUnitID = ObjectID.INVALID_ID
      info.m_posUnitID = ObjectID.INVALID_ID
      info.m_goalAircraftID = ObjectID.INVALID_ID
      info.m_obstacleIsFence = false
      info.m_obstacleIsTransparent = false
      info.m_blockedByAlly = false
    }
    return info
  }
  /** Returns a pathfindcellinfo. */
  static releaseACellInfo(theInfo: PathfindCellInfo | null): void {
    theInfo!.m_pathParent = PathfindCellInfo.s_firstFree
    PathfindCellInfo.s_firstFree = theInfo
    theInfo!.m_isFree = true
  }
}

/** The closed list: the cells hang together by `m_nextOpen` of their infos. */
export class PathfindCellList {
  m_head: PathfindCell | null = null
  reset(newHead: PathfindCell | null = null): void { this.m_head = newHead }
  getHead(): PathfindCell | null { return this.m_head }
  empty(): boolean { return this.m_head === null }
}

/**
 * The open list of the reference, a heap in which each entry has up to four children. The lowest cost comes first and among equals the one that came first, as in
 * Electronic Arts' sorted list; with the repaired path finding the higher cost so far goes before that.
 * The cells lie in the order of the reference also inside, since `releaseOpenList` gives their infos back in it.
 */
export class PathfindOpenList {
  // One entry is one number of each array. What lies behind m_count is old.
  m_cells: PathfindCell[] = []
  /** m_totalCost, and in the lower 16 bits what decides among equals before the number */
  m_keys: number[] = []
  m_seqs: number[] = []
  m_count: number = 0
  m_nextSeq: number = 0
  reset(newHead: PathfindCell | null = null): void {
    this.m_count = 0
    this.m_nextSeq = 0
    if (newHead) {
      this.push(newHead, false)
    }
  }
  getHead(): PathfindCell | null { return this.m_count === 0 ? null : this.m_cells[0]! }
  empty(): boolean { return this.m_count === 0 }
  size(): number { return this.m_count }
  at(i: number): PathfindCell { return this.m_cells[i]! }
  push(cell: PathfindCell, useFixedPriority: boolean): void {
    const info = cell.m_info!
    const idx = this.m_count++
    this.put(idx, cell, info.m_totalCost * 0x10000 + (useFixedPriority ? 0xffff - info.m_costSoFar : 0), this.m_nextSeq++)
    this.siftUp(idx)
  }
  remove(cell: PathfindCell): void {
    const info = cell.m_info!

    const idx = info.m_openHeapIndex
    if (idx < 0 || idx >= this.m_count || this.m_cells[idx] !== cell) {
      return
    }

    info.m_openHeapIndex = -1
    info.m_open = false
    info.m_nextOpen = null
    info.m_prevOpen = null

    const last = --this.m_count

    if (idx < last) {
      this.move(last, idx)
      if (idx > 0 && this.comesBefore(this.m_keys[idx]!, this.m_seqs[idx]!, (idx - 1) >> 2)) {
        this.siftUp(idx)
      } else {
        this.siftDown(idx)
      }
    }
  }
  comesBefore(key: number, seq: number, other: number): boolean {
    const otherKey = this.m_keys[other]!
    return key < otherKey || (key === otherKey && seq < this.m_seqs[other]!)
  }
  put(idx: number, cell: PathfindCell, key: number, seq: number): void {
    this.m_cells[idx] = cell
    this.m_keys[idx] = key
    this.m_seqs[idx] = seq
    cell.m_info!.m_openHeapIndex = idx
  }
  move(from: number, to: number): void { this.put(to, this.m_cells[from]!, this.m_keys[from]!, this.m_seqs[from]!) }
  siftUp(idx: number): void {
    const cell = this.m_cells[idx]!
    const key = this.m_keys[idx]!
    const seq = this.m_seqs[idx]!
    while (idx > 0) {
      const parent = (idx - 1) >> 2
      if (!this.comesBefore(key, seq, parent)) {
        break
      }
      this.move(parent, idx)
      idx = parent
    }
    this.put(idx, cell, key, seq)
  }
  siftDown(idx: number): void {
    const count = this.m_count
    const cell = this.m_cells[idx]!
    const key = this.m_keys[idx]!
    const seq = this.m_seqs[idx]!
    for (;;) {
      const firstChild = (idx << 2) + 1
      if (firstChild >= count) {
        break
      }
      const endChild = firstChild + 4 < count ? firstChild + 4 : count
      let bestChild = firstChild
      for (let c = firstChild + 1; c < endChild; ++c) {
        if (this.comesBefore(this.m_keys[c]!, this.m_seqs[c]!, bestChild)) {
          bestChild = c
        }
      }
      if (this.comesBefore(key, seq, bestChild)) {
        break
      }
      this.move(bestChild, idx)
      idx = bestChild
    }
    this.put(idx, cell, key, seq)
  }
}

const COST_ORTHOGONAL = 10
const COST_DIAGONAL = 14
const COST_TO_DISTANCE_FACTOR = fround(1 / 10)
const COST_TO_DISTANCE_FACTOR_SQR = fround(COST_TO_DISTANCE_FACTOR * COST_TO_DISTANCE_FACTOR)

/** Of the reference: the cost with the weights of the steps, for the repaired path finding. */
function octileDistance(start: PathfindCell, finish: PathfindCell): number {
  const dx = Math.abs(start.getXIndex() - finish.getXIndex())
  const dy = Math.abs(start.getYIndex() - finish.getYIndex())

  return COST_ORTHOGONAL * Math.max(dy, dx) + (COST_DIAGONAL - COST_ORTHOGONAL) * Math.min(dy, dx)
}

export class PathfindCell {
  m_info: PathfindCellInfo | null = null
  // What stands here, a second time for the repaired path finding, which needs no info for it.
  m_obstacleID: ObjectID = ObjectID.INVALID_ID
  m_blockedByAlly: boolean = false
  m_obstacleIsFence: boolean = false
  m_obstacleIsTransparent: boolean = false
  m_zone: number = 0 // 14 bits
  m_aircraftGoal: boolean = false
  m_pinched: boolean = false
  m_type: PathfindCell_CellType = PathfindCell_CellType.CELL_CLEAR
  m_flags: PathfindCell_CellFlags = PathfindCell_CellFlags.NO_UNITS
  m_connectsToLayer: PathfindLayerEnum = PathfindLayerEnum.LAYER_INVALID
  m_layer: PathfindLayerEnum = PathfindLayerEnum.LAYER_GROUND
  constructor() {}
  /** Reset the cell to default values */
  reset(): void {
    this.m_type = PathfindCell_CellType.CELL_CLEAR
    this.m_flags = PathfindCell_CellFlags.NO_UNITS
    this.m_zone = 0
    this.m_aircraftGoal = false
    this.m_pinched = false
    if (this.m_info) {
      this.m_info.m_obstacleID = ObjectID.INVALID_ID
      PathfindCellInfo.releaseACellInfo(this.m_info)
      this.m_info = null
    }
    this.m_obstacleID = ObjectID.INVALID_ID
    this.m_blockedByAlly = false
    this.m_obstacleIsFence = false
    this.m_obstacleIsTransparent = false

    this.m_connectsToLayer = PathfindLayerEnum.LAYER_INVALID
    this.m_layer = PathfindLayerEnum.LAYER_GROUND
  }
  destroy(): void {
    if (this.m_info) PathfindCellInfo.releaseACellInfo(this.m_info)
    this.m_info = null
  }
  /**
   * Flag this cell as an obstacle, from the given one.
   * Return true if cell was flagged.
   */
  setTypeAsObstacle(obstacle: Object | null, isFence: boolean, pos: ICoord2D): boolean {
    if (this.m_type !== PathfindCell_CellType.CELL_CLEAR && this.m_type !== PathfindCell_CellType.CELL_IMPASSABLE) {
      return false
    }

    let isRubble = false
    if (obstacle!.getBodyModule() && obstacle!.getBodyModule()!.getDamageState() === BodyDamageType.BODY_RUBBLE) {
      isRubble = true
    }

    if (isRubble) {
      this.m_type = PathfindCell_CellType.CELL_RUBBLE
      this.m_obstacleID = ObjectID.INVALID_ID
      this.m_obstacleIsFence = false
      this.m_obstacleIsTransparent = false
      if (AIPathfind.s_useFixedPathfinding) {
        return true
      }

      if (this.m_info) {
        this.m_info.m_obstacleID = ObjectID.INVALID_ID
        this.releaseInfo()
      }
      return true
    }

    this.m_type = PathfindCell_CellType.CELL_OBSTACLE
    this.m_obstacleID = obstacle!.getID()
    this.m_obstacleIsFence = isFence
    this.m_obstacleIsTransparent = obstacle!.isKindOf(KindOfType.KINDOF_CAN_SEE_THROUGH_STRUCTURE)
    if (AIPathfind.s_useFixedPathfinding) {
      return true
    }

    if (!this.m_info) {
      this.m_info = PathfindCellInfo.getACellInfo(this, pos)
      if (!this.m_info) {
        return false
      }
    }
    this.m_info.m_obstacleID = obstacle!.getID()
    this.m_info.m_obstacleIsFence = isFence
    this.m_info.m_obstacleIsTransparent = obstacle!.isKindOf(KindOfType.KINDOF_CAN_SEE_THROUGH_STRUCTURE)
    return true
  }
  /**
   * Unflag this cell as an obstacle, from the given one.
   * Return true if this cell was previously flagged as an obstacle by this object.
   */
  removeObstacle(obstacle: Object | null): boolean {
    if (this.m_type === PathfindCell_CellType.CELL_RUBBLE) {
      this.m_type = PathfindCell_CellType.CELL_CLEAR
    }
    if (AIPathfind.s_useFixedPathfinding) {
      if (this.m_obstacleID !== obstacle!.getID()) return false
      this.m_type = PathfindCell_CellType.CELL_CLEAR
      this.m_obstacleID = ObjectID.INVALID_ID
      this.m_obstacleIsFence = false
      this.m_obstacleIsTransparent = false
      return true
    }

    if (!this.m_info) return false
    if (this.m_info.m_obstacleID !== obstacle!.getID()) return false
    this.m_type = PathfindCell_CellType.CELL_CLEAR
    this.m_info.m_obstacleID = ObjectID.INVALID_ID
    this.releaseInfo()

    this.m_obstacleID = ObjectID.INVALID_ID
    this.m_obstacleIsFence = false
    this.m_obstacleIsTransparent = false
    return true
  }
  /** Flag this cell as given type. */
  setType(type: PathfindCell_CellType): void {
    if (AIPathfind.s_useFixedPathfinding) {
      if (this.m_obstacleID !== ObjectID.INVALID_ID) {
        this.m_type = PathfindCell_CellType.CELL_OBSTACLE
        return
      }
    }

    if (this.m_info && this.m_info.m_obstacleID !== ObjectID.INVALID_ID) {
      this.m_type = PathfindCell_CellType.CELL_OBSTACLE
      return
    }
    this.m_type = type
  }
  getType(): PathfindCell_CellType { return this.m_type }
  getFlags(): PathfindCell_CellFlags { return this.m_flags }
  isAircraftGoal(): boolean { return this.m_aircraftGoal }
  /** Return true if the given object ID is registered as an obstacle in this cell */
  isObstaclePresent(objID: ObjectID): boolean {
    if (objID !== ObjectID.INVALID_ID && this.getType() === PathfindCell_CellType.CELL_OBSTACLE) {
      if (AIPathfind.s_useFixedPathfinding) {
        return this.m_obstacleID === objID
      }

      return this.m_info !== null && this.m_info.m_obstacleID === objID
    }

    return false
  }
  /** Of the reference, like the next one, for Pathfinder::forceCleanCells. */
  isObstructionInvalid(): boolean {
    return (
      this.m_obstacleID !== ObjectID.INVALID_ID &&
      this.m_info === null &&
      (this.m_type === PathfindCell_CellType.CELL_OBSTACLE || this.m_type === PathfindCell_CellType.CELL_IMPASSABLE)
    )
  }
  clearObstruction(): void {
    this.m_type = PathfindCell_CellType.CELL_CLEAR
    this.m_obstacleID = ObjectID.INVALID_ID
    this.m_obstacleIsFence = false
    this.m_obstacleIsTransparent = false
  }
  isObstacleTransparent(): boolean {
    if (AIPathfind.s_useFixedPathfinding) {
      return this.m_obstacleIsTransparent
    }

    return this.m_info ? this.m_info.m_obstacleIsTransparent : false
  }
  isObstacleFence(): boolean {
    if (AIPathfind.s_useFixedPathfinding) {
      return this.m_obstacleIsFence
    }

    return this.m_info ? this.m_info.m_obstacleIsFence : false
  }
  costToGoal(goal: PathfindCell | null): number {
    if (AIPathfind.s_useFixedPathfinding) {
      return octileDistance(this, goal!)
    }
    let dx = this.m_info!.m_pos.x - goal!.getXIndex()
    let dy = this.m_info!.m_pos.y - goal!.getYIndex()
    if (dx < 0) dx = -dx
    if (dy < 0) dy = -dy
    let cost
    if (dx > dy) {
      cost = COST_ORTHOGONAL * dx + (((COST_ORTHOGONAL * dy) / 2) | 0)
    } else {
      cost = COST_ORTHOGONAL * dy + (((COST_ORTHOGONAL * dx) / 2) | 0)
    }

    return cost
  }
  costToHierGoal(goal: PathfindCell | null): number {
    if (!this.m_info) {
      return 100000 //...patch hack 1.01
    }
    if (AIPathfind.s_useFixedPathfinding) {
      return octileDistance(this, goal!)
    }
    const dx = this.m_info.m_pos.x - goal!.getXIndex()
    const dy = this.m_info.m_pos.y - goal!.getYIndex()
    const cost = REAL_TO_INT_FLOOR(fround(fround(COST_ORTHOGONAL * Sqrt(fround(dx * dx + dy * dy))) + 0.5))
    return cost
  }
  costSoFar(parent: PathfindCell | null): number {
    // very first node in path - no turns, no cost
    if (parent === null) return 0

    // add in number of turns in path so far
    let cost

    const prevDirX = parent.getXIndex() - this.m_info!.m_pos.x
    const prevDirY = parent.getYIndex() - this.m_info!.m_pos.y

    // diagonal moves cost a bit more than orthogonal ones
    if (prevDirX === 0 || prevDirY === 0) cost = parent.getCostSoFar() + COST_ORTHOGONAL
    else cost = parent.getCostSoFar() + COST_DIAGONAL
    if (this.getPinched()) {
      cost += 1 * COST_DIAGONAL
    }

    // Increase cost of turns.
    let numTurns = 0
    const prevCell = parent.getParentCell()
    if (prevCell) {
      // The original crashes here. The reference finds the fault later and starts the search over.
      if (!prevCell.hasInfo()) {
        return cost
      }

      const dirX = prevCell.getXIndex() - parent.getXIndex()
      const dirY = prevCell.getYIndex() - parent.getYIndex()

      // count number of direction changes
      if (dirX !== prevDirX || dirY !== prevDirY) {
        const dot = Math.imul(dirX, prevDirX) + Math.imul(dirY, prevDirY)
        if (dot > 0) numTurns = 4 // 45 degree turn
        else if (dot === 0) numTurns = 8 // 90 degree turn
        else numTurns = 16 // 135 degree turn
      }
    }

    return cost + numTurns
  }
  /** put self on "open" list in ascending cost order */
  putOnSortedOpenList(list: PathfindOpenList): void {
    this.m_info!.m_open = true
    this.m_info!.m_closed = false
    this.m_info!.m_nextOpen = null
    this.m_info!.m_prevOpen = null

    list.push(this, AIPathfind.s_useFixedPathfinding)
  }
  /** remove self from "open" list */
  removeFromOpenList(list: PathfindOpenList): void { list.remove(this) }
  /** put self on "closed" list */
  putOnClosedList(list: PathfindCellList): void {
    // only put on list if not already on it
    if (this.m_info!.m_closed === false) {
      this.m_info!.m_closed = true

      this.m_info!.m_prevOpen = null
      this.m_info!.m_nextOpen = list.m_head ? list.m_head.m_info : null
      // The original crashes where the head has no info.
      if (list.m_head && list.m_head.m_info) {
        list.m_head.m_info.m_prevOpen = this.m_info
      }

      list.m_head = this
    }
  }
  /** remove self from "closed" list */
  removeFromClosedList(list: PathfindCellList): void {
    const info = this.m_info!
    if (info.m_nextOpen) info.m_nextOpen.m_prevOpen = info.m_prevOpen

    if (info.m_prevOpen) info.m_prevOpen.m_nextOpen = info.m_nextOpen
    else list.m_head = this.getNextOpen()

    info.m_closed = false
    info.m_nextOpen = null
    info.m_prevOpen = null
  }
  /** remove all cells from "closed" list */
  static releaseClosedList(list: PathfindCellList): number {
    let count = 0
    while (list.m_head) {
      count++
      const cur: PathfindCell = list.m_head
      const curInfo = list.m_head.m_info
      if (!curInfo && !AIPathfind.s_useFixedPathfinding) {
        // The original crashes here.
        AIPathfind.s_useFixedPathfinding = true
        AIPathfind.s_forceCleanCells = true
        return count
      }

      if (curInfo!.m_nextOpen) {
        list.m_head = curInfo!.m_nextOpen.m_cell
      } else {
        list.reset()
      }
      curInfo!.m_nextOpen = null
      curInfo!.m_prevOpen = null
      curInfo!.m_closed = false
      cur.releaseInfo()
    }
    return count
  }
  /** remove all cells from "open" list */
  static releaseOpenList(list: PathfindOpenList): number {
    let count = 0
    for (let i = 0; i < list.size(); ++i) {
      count++
      const cur = list.at(i)
      const curInfo = cur.m_info
      if (!curInfo && !AIPathfind.s_useFixedPathfinding) {
        // The original crashes here.
        AIPathfind.s_useFixedPathfinding = true
        AIPathfind.s_forceCleanCells = true
        list.reset()
        return count
      }

      curInfo!.m_openHeapIndex = -1
      curInfo!.m_nextOpen = null
      curInfo!.m_prevOpen = null
      curInfo!.m_open = false
      cur.releaseInfo()
    }
    list.reset()
    return count
  }
  getNextOpen(): PathfindCell | null { return this.m_info!.m_nextOpen ? this.m_info!.m_nextOpen.m_cell : null }
  getXIndex(): number { return this.m_info!.m_pos.x & 0xffff }
  getYIndex(): number { return this.m_info!.m_pos.y & 0xffff }
  isBlockedByAlly(): boolean {
    if (AIPathfind.s_useFixedPathfinding) {
      return this.m_blockedByAlly
    }

    return this.m_info!.m_blockedByAlly
  }
  setBlockedByAlly(blocked: boolean): void {
    if (AIPathfind.s_useFixedPathfinding) {
      this.m_blockedByAlly = blocked
      return
    }

    this.m_info!.m_blockedByAlly = blocked
  }
  getOpen(): boolean { return this.m_info!.m_open }
  getClosed(): boolean { return this.m_info!.m_closed }
  getCostSoFar(): number { return this.m_info!.m_costSoFar }
  getTotalCost(): number { return this.m_info!.m_totalCost }
  setCostSoFar(cost: number): void { if (this.m_info) this.m_info.m_costSoFar = cost & 0xffff }
  setTotalCost(cost: number): void { if (this.m_info) this.m_info.m_totalCost = cost & 0xffff }
  setParentCell(parent: PathfindCell | null): void { this.m_info!.m_pathParent = parent!.m_info }
  clearParentCell(): void { this.m_info!.m_pathParent = null }
  setParentCellHierarchical(parent: PathfindCell | null): void { this.m_info!.m_pathParent = parent!.m_info }
  getParentCell(): PathfindCell | null { return this.m_info ? (this.m_info.m_pathParent ? this.m_info.m_pathParent.m_cell : null) : null }
  /** Reset the pathfinding values in the cell. */
  startPathfind(goalCell: PathfindCell | null): boolean {
    this.m_info!.m_nextOpen = null
    this.m_info!.m_prevOpen = null
    this.m_info!.m_openHeapIndex = -1
    this.m_info!.m_pathParent = null
    this.m_info!.m_costSoFar = 0 // start node, no cost to get here
    this.m_info!.m_totalCost = 0
    if (goalCell) {
      this.m_info!.m_totalCost = this.costToGoal(goalCell) & 0xffff
    }
    this.m_info!.m_open = !AIPathfind.s_useFixedPathfinding
    this.m_info!.m_closed = false
    return true
  }
  getPinched(): boolean { return this.m_pinched }
  setPinched(pinch: boolean): void { this.m_pinched = pinch }
  /** Allocates an info record for a cell. */
  allocateInfo(pos: ICoord2D): boolean {
    if (!this.m_info) {
      this.m_info = PathfindCellInfo.getACellInfo(this, pos)
      return this.m_info !== null
    }
    return true
  }
  /** Releases an info record for a cell. */
  releaseInfo(): void {
    // Without the repair, a cell that keeps its info keeps its parent too, and the next search may start from there.
    if (AIPathfind.s_useFixedPathfinding) {
      if (this.m_info) {
        this.m_info.m_pathParent = null
      }
    }

    if (this.m_type === PathfindCell_CellType.CELL_OBSTACLE) {
      return
    }
    if (this.m_flags !== PathfindCell_CellFlags.NO_UNITS) {
      return
    }
    if (this.m_aircraftGoal) {
      return
    }

    if (this.m_info) {
      if (this.m_info.m_prevOpen || this.m_info.m_nextOpen || this.m_info.m_open || this.m_info.m_closed) {
        // Bad release.  Skip for now, better leak than crash.  jba.
        return
      }
      PathfindCellInfo.releaseACellInfo(this.m_info)
      this.m_info = null
    }
  }
  hasInfo(): boolean { return this.m_info !== null }
  getZone(): number { return this.m_zone }
  setZone(zone: number): void { this.m_zone = zone & 0x3fff }
  /** Sets the goal unit into the info record for a cell. */
  setGoalUnit(unitID: ObjectID, pos: ICoord2D): void {
    if (unitID === ObjectID.INVALID_ID) {
      // removing goal.
      if (this.m_info) {
        this.m_info.m_goalUnitID = ObjectID.INVALID_ID
        if (this.m_info.m_posUnitID === ObjectID.INVALID_ID) {
          // No units here.
          this.m_flags = PathfindCell_CellFlags.NO_UNITS
          this.releaseInfo()
        } else {
          this.m_flags = PathfindCell_CellFlags.UNIT_PRESENT_MOVING
        }
      }
    } else {
      // adding goal.
      if (!this.m_info) {
        this.allocateInfo(pos)
      }
      if (!this.m_info) {
        return
      }
      this.m_info.m_goalUnitID = unitID
      if (unitID === this.m_info.m_posUnitID) {
        this.m_flags = PathfindCell_CellFlags.UNIT_PRESENT_FIXED
      } else if (this.m_info.m_posUnitID === ObjectID.INVALID_ID) {
        this.m_flags = PathfindCell_CellFlags.UNIT_GOAL
      } else {
        this.m_flags = PathfindCell_CellFlags.UNIT_GOAL_OTHER_MOVING
      }
    }
  }
  /** Sets the goal aircraft into the info record for a cell. */
  setGoalAircraft(unitID: ObjectID, pos: ICoord2D): void {
    if (unitID === ObjectID.INVALID_ID) {
      // removing goal.
      if (this.m_info) {
        this.m_info.m_goalAircraftID = ObjectID.INVALID_ID
        this.m_aircraftGoal = false
        this.releaseInfo()
      }
    } else {
      // adding goal.
      if (!this.m_info) {
        this.allocateInfo(pos)
      }
      if (!this.m_info) {
        return
      }
      this.m_info.m_goalAircraftID = unitID
      this.m_aircraftGoal = true
    }
  }
  /** Sets the position unit into the info record for a cell. */
  setPosUnit(unitID: ObjectID, pos: ICoord2D): void {
    if (unitID === ObjectID.INVALID_ID) {
      // removing position.
      if (this.m_info) {
        this.m_info.m_posUnitID = ObjectID.INVALID_ID
        if (this.m_info.m_goalUnitID === ObjectID.INVALID_ID) {
          // No units here.
          this.m_flags = PathfindCell_CellFlags.NO_UNITS
          this.releaseInfo()
        } else {
          this.m_flags = PathfindCell_CellFlags.UNIT_GOAL
        }
      }
    } else {
      // adding goal.
      if (!this.m_info) {
        this.allocateInfo(pos)
      }
      if (!this.m_info) {
        return
      }
      if (this.m_info.m_goalUnitID !== ObjectID.INVALID_ID && this.m_info.m_goalUnitID === this.m_info.m_posUnitID) {
        // A unit is already occupying this cell.
        return
      }
      this.m_info.m_posUnitID = unitID
      if (unitID === this.m_info.m_goalUnitID) {
        this.m_flags = PathfindCell_CellFlags.UNIT_PRESENT_FIXED
      } else if (this.m_info.m_goalUnitID === ObjectID.INVALID_ID) {
        this.m_flags = PathfindCell_CellFlags.UNIT_PRESENT_MOVING
      } else {
        this.m_flags = PathfindCell_CellFlags.UNIT_GOAL_OTHER_MOVING
      }
    }
  }
  getGoalUnit(): ObjectID { return this.m_info ? this.m_info.m_goalUnitID : ObjectID.INVALID_ID }
  getGoalAircraft(): ObjectID { return this.m_info ? this.m_info.m_goalAircraftID : ObjectID.INVALID_ID }
  getPosUnit(): ObjectID { return this.m_info ? this.m_info.m_posUnitID : ObjectID.INVALID_ID }
  getObstacleID(): ObjectID {
    if (AIPathfind.s_useFixedPathfinding) {
      return this.m_obstacleID
    }

    return this.m_info ? this.m_info.m_obstacleID : ObjectID.INVALID_ID
  }
  setLayer(layer: PathfindLayerEnum): void { this.m_layer = layer }
  getLayer(): PathfindLayerEnum { return this.m_layer }
  setConnectLayer(layer: PathfindLayerEnum): void { this.m_connectsToLayer = layer }
  getConnectLayer(): PathfindLayerEnum { return this.m_connectsToLayer }
}

function typesMatch(targetCell: PathfindCell, sourceCell: PathfindCell): boolean {
  const targetType = targetCell.getType()
  const srcType = sourceCell.getType()
  if (targetType === srcType) return true

  return false
}

function waterGround(targetCell: PathfindCell, sourceCell: PathfindCell): boolean {
  const targetType = targetCell.getType()
  const srcType = sourceCell.getType()
  // Asks for one bit, which rubble and impassable bridges have too, as in the C++.
  if (targetType === PathfindCell_CellType.CELL_CLEAR && srcType & PathfindCell_CellType.CELL_WATER) {
    return true
  }
  if (srcType === PathfindCell_CellType.CELL_CLEAR && targetType & PathfindCell_CellType.CELL_WATER) {
    return true
  }

  return false
}

function groundRubble(targetCell: PathfindCell, sourceCell: PathfindCell): boolean {
  const targetType = targetCell.getType()
  const srcType = sourceCell.getType()
  if (targetType === PathfindCell_CellType.CELL_CLEAR && srcType === PathfindCell_CellType.CELL_RUBBLE) {
    return true
  }
  if (srcType === PathfindCell_CellType.CELL_CLEAR && targetType === PathfindCell_CellType.CELL_RUBBLE) {
    return true
  }

  return false
}

function terrain(targetCell: PathfindCell, sourceCell: PathfindCell): boolean {
  let targetType = targetCell.getType()
  let srcType = sourceCell.getType()
  if (targetType === PathfindCell_CellType.CELL_OBSTACLE) targetType = PathfindCell_CellType.CELL_CLEAR
  if (srcType === PathfindCell_CellType.CELL_OBSTACLE) srcType = PathfindCell_CellType.CELL_CLEAR
  if (targetType === srcType) {
    return true
  }
  return false
}

function crusherGround(targetCell: PathfindCell, sourceCell: PathfindCell): boolean {
  const targetType = targetCell.getType()
  const srcType = sourceCell.getType()
  if (targetType === PathfindCell_CellType.CELL_OBSTACLE) {
    if (targetCell.isObstacleFence()) {
      if (srcType === PathfindCell_CellType.CELL_CLEAR) {
        return true
      }
    }
  }
  if (srcType === PathfindCell_CellType.CELL_OBSTACLE) {
    if (sourceCell.isObstacleFence()) {
      if (targetType === PathfindCell_CellType.CELL_CLEAR) {
        return true
      }
    }
  }
  return false
}

function groundCliff(targetCell: PathfindCell, sourceCell: PathfindCell): boolean {
  const targetType = targetCell.getType()
  const srcType = sourceCell.getType()

  if (targetType === PathfindCell_CellType.CELL_CLIFF && srcType === PathfindCell_CellType.CELL_CLEAR) {
    return true
  }
  if (targetType === PathfindCell_CellType.CELL_CLEAR && srcType === PathfindCell_CellType.CELL_CLIFF) {
    return true
  }
  return false
}

function resolveBlockZones(srcZone: Int, targetZone: Int, zoneEquivalency: Uint16Array, sizeOfZE: Int): void {
  let i
  // We have two zones being combined now. Keep the lower zone.
  if (targetZone < srcZone) {
    for (i = 0; i < sizeOfZE; i++) {
      if (zoneEquivalency[i] === srcZone) {
        zoneEquivalency[i] = targetZone
      }
    }
  } else {
    for (i = 0; i < sizeOfZE; i++) {
      if (zoneEquivalency[i] === targetZone) {
        zoneEquivalency[i] = srcZone
      }
    }
  }
}

function resolveZones(srcZone: Int, targetZone: Int, zoneEquivalency: Uint16Array, sizeOfZE: Int): void {
  let i
  // We have two zones being combined now. Keep the lower zone.
  srcZone = zoneEquivalency[srcZone]!
  targetZone = zoneEquivalency[targetZone]!
  let finalZone
  if (targetZone < srcZone) {
    finalZone = zoneEquivalency[targetZone]!
  } else {
    finalZone = zoneEquivalency[srcZone]!
  }
  for (i = 0; i < sizeOfZE; i++) {
    const ze = zoneEquivalency[i]
    if (ze === targetZone || ze === srcZone) {
      zoneEquivalency[i] = finalZone
    }
  }
}

function flattenZones(zoneArray: Uint16Array, zoneHierarchical: Uint16Array, sizeOfZones: Int): void {
  let i
  for (i = 0; i < sizeOfZones; i++) {
    let zone1 = zoneArray[i]!
    let zone2 = zoneHierarchical[zone1]!
    zone1 = zoneArray[zone2]!
    zone2 = zoneHierarchical[zone1]!
    zoneArray[i] = zone2
  }

  for (i = 0; i < sizeOfZones; i++) {
    const zone1 = zoneArray[i]!
    const zone2 = zoneHierarchical[i]!
    if (zone1 !== zone2) {
      resolveZones(zone1, zone2, zoneArray, sizeOfZones)
    }
  }
}

function applyZone(targetCell: PathfindCell, sourceCell: PathfindCell, zoneEquivalency: Uint16Array, sizeOfZE: Int): void {
  const srcZone = zoneEquivalency[sourceCell.getZone()]!
  const targetZone = zoneEquivalency[targetCell.getZone()]!

  if (targetZone === 0) {
    targetCell.setZone(srcZone)
    return
  }
  if (targetZone === srcZone) {
    return // already match.
  }
  resolveZones(srcZone, targetZone, zoneEquivalency, sizeOfZE)
}

function applyBlockZone(targetCell: PathfindCell, sourceCell: PathfindCell, zoneEquivalency: Uint16Array, firstZone: Int, sizeOfZE: Int): void {
  const srcZone = zoneEquivalency[sourceCell.getZone() - firstZone]!
  const targetZone = zoneEquivalency[targetCell.getZone() - firstZone]!
  if (targetZone === srcZone) {
    return // already match.
  }
  resolveBlockZones(srcZone, targetZone, zoneEquivalency, sizeOfZE)
}

/** new PathfindCell[count] */
function newCells(count: number): PathfindCell[] {
  const cells: PathfindCell[] = []
  for (let i = 0; i < count; i++) cells.push(new PathfindCell())
  return cells
}

/** The matrix that points into a block of cells: `rows[x][y]`. */
function rowsOfCells(cells: PathfindCell[], width: number, height: number): PathfindCell[][] {
  const rows: PathfindCell[][] = []
  for (let i = 0; i < width; i++) rows.push(cells.slice(i * height, (i + 1) * height))
  return rows
}

/** delete []: the last one goes first. */
function destroyCells(cells: PathfindCell[]): void {
  for (let i = cells.length - 1; i >= 0; i--) cells[i].destroy()
}

// Used again and again, so that no garbage arises: the corners of a cell while it is classified.
const cellTopLeft = new Coord3D()
const cellBottomRight = new Coord3D()
const cellCorner = new Coord3D()
const cellRegion = new Region2D()

export class PathfindLayer {
  m_blockOfMapCells: PathfindCell[] | null = null
  m_layerCells: PathfindCell[][] | null = null
  m_width: number = 0
  m_height: number = 0
  m_xOrigin: number = 0
  m_yOrigin: number = 0
  m_startCell: ICoord2D = new ICoord2D()
  m_endCell: ICoord2D = new ICoord2D()
  m_layer: PathfindLayerEnum = 0
  m_zone: number = 0
  m_bridge: Bridge | null = null
  m_destroyed: boolean = false
  constructor() {
    this.m_startCell.x = -1
    this.m_startCell.y = -1
    this.m_endCell.x = -1
    this.m_endCell.y = -1
  }
  destroy(): void {
    this.reset()
  }
  reset(): void {
    this.m_bridge = null
    if (this.m_layerCells) {
      for (let i = 0; i < this.m_width; i++) {
        for (let j = 0; j < this.m_height; j++) {
          this.m_layerCells[i][j].reset()
        }
      }
      this.m_layerCells = null
    }
    if (this.m_blockOfMapCells) {
      destroyCells(this.m_blockOfMapCells)
      this.m_blockOfMapCells = null
    }
    this.m_width = 0
    this.m_height = 0
    this.m_xOrigin = 0
    this.m_yOrigin = 0
    this.m_startCell.x = -1
    this.m_startCell.y = -1
    this.m_endCell.x = -1
    this.m_endCell.y = -1
    this.m_layer = PathfindLayerEnum.LAYER_GROUND
  }
  /** Sets the bridge & layer number for a layer. */
  init(theBridge: Bridge | null, layer: PathfindLayerEnum): boolean {
    if (this.m_bridge !== null) return false
    this.m_bridge = theBridge
    this.m_layer = layer
    this.m_destroyed = false
    return true
  }
  /** Allocates the pathfind cells for the bridge layer. */
  allocateCells(extent: IRegion2D): void {
    if (this.m_bridge === null) return
    this.allocateCellsWithin(extent, this.m_bridge.getBounds()!)
  }
  /** Allocates the pathfind cells for the wall bridge layer. */
  allocateCellsForWallLayer(extent: IRegion2D, wallPieces: ObjectID[], numPieces: number): void {
    if (this.m_layer !== PathfindLayerEnum.LAYER_WALL) return
    const bridgeBounds = new Region2D() // stays 0 when no piece is left

    let first = true
    for (let i = 0; i < numPieces; i++) {
      const obj = G.TheGameLogic!.findObjectByID(wallPieces[i])
      const objBounds = new Region2D()
      if (obj === null) continue
      obj.getGeometryInfo().get2DBounds(obj.getPosition()!, obj.getOrientation(), objBounds)
      if (first) {
        bridgeBounds.set(objBounds)
        first = false
      } else {
        if (bridgeBounds.lo.x > objBounds.lo.x) bridgeBounds.lo.x = objBounds.lo.x
        if (bridgeBounds.lo.y > objBounds.lo.y) bridgeBounds.lo.y = objBounds.lo.y
        if (bridgeBounds.hi.x < objBounds.hi.x) bridgeBounds.hi.x = objBounds.hi.x
        if (bridgeBounds.hi.y < objBounds.hi.y) bridgeBounds.hi.y = objBounds.hi.y
      }
    }

    this.allocateCellsWithin(extent, bridgeBounds)
  }

  /** The end of allocateCells and allocateCellsForWallLayer, which the C++ has twice. */
  allocateCellsWithin(extent: IRegion2D, bridgeBounds: Region2D): void {
    this.m_xOrigin = REAL_TO_INT_FLOOR(fround(fround(bridgeBounds.lo.x - toInt(PATHFIND_CELL_SIZE / 100)) / PATHFIND_CELL_SIZE))
    this.m_yOrigin = REAL_TO_INT_FLOOR(fround(fround(bridgeBounds.lo.y - toInt(PATHFIND_CELL_SIZE / 100)) / PATHFIND_CELL_SIZE))
    this.m_width = 0
    this.m_height = 0
    let maxX = REAL_TO_INT_CEIL(fround(fround(bridgeBounds.hi.x + toInt(PATHFIND_CELL_SIZE / 100)) / PATHFIND_CELL_SIZE))
    let maxY = REAL_TO_INT_CEIL(fround(fround(bridgeBounds.hi.y + toInt(PATHFIND_CELL_SIZE / 100)) / PATHFIND_CELL_SIZE))
    // Pad with 1 extra;
    this.m_xOrigin--
    this.m_yOrigin--
    maxX++
    maxY++

    if (this.m_xOrigin < extent.lo.x) this.m_xOrigin = extent.lo.x
    if (this.m_yOrigin < extent.lo.y) this.m_yOrigin = extent.lo.y
    if (maxX > extent.hi.x) maxX = extent.hi.x
    if (maxY > extent.hi.y) maxY = extent.hi.y
    if (maxX <= this.m_xOrigin) return
    if (maxY <= this.m_yOrigin) return
    this.m_width = maxX - this.m_xOrigin
    this.m_height = maxY - this.m_yOrigin

    // Allocate cells.
    this.m_blockOfMapCells = newCells(this.m_width * this.m_height)
    this.m_layerCells = rowsOfCells(this.m_blockOfMapCells, this.m_width, this.m_height)
  }
  /** Classifies the pathfind cells for the bridge layer. */
  classifyCells(): void {
    this.m_startCell.x = -1
    this.m_startCell.y = -1
    this.m_endCell.x = -1
    this.m_endCell.y = -1
    for (let i = 0; i < this.m_width; i++) {
      for (let j = 0; j < this.m_height; j++) {
        const cell = this.m_layerCells![i][j]
        cell.setConnectLayer(PathfindLayerEnum.LAYER_INVALID)
        cell.setLayer(this.m_layer)
        this.classifyLayerMapCell(i + this.m_xOrigin, j + this.m_yOrigin, cell, this.m_bridge!)
      }
      const info = new BridgeInfo()
      this.m_bridge!.getBridgeInfo(info)
      const bridgeDir = info.to.clone()
      bridgeDir.x = fround(bridgeDir.x - info.from.x)
      bridgeDir.y = fround(bridgeDir.y - info.from.y)
      bridgeDir.z = fround(bridgeDir.z - info.from.z)
      bridgeDir.normalize()
      bridgeDir.x = fround(bridgeDir.x * fround(PATHFIND_CELL_SIZE_F * fround(0.7)))
      bridgeDir.y = fround(bridgeDir.y * fround(PATHFIND_CELL_SIZE_F * fround(0.7)))

      this.m_startCell.x = REAL_TO_INT_FLOOR(fround(fround(info.from.x - bridgeDir.x) / PATHFIND_CELL_SIZE_F))
      this.m_startCell.y = REAL_TO_INT_FLOOR(fround(fround(info.from.y - bridgeDir.y) / PATHFIND_CELL_SIZE_F))
      this.m_endCell.x = REAL_TO_INT_FLOOR(fround(fround(info.to.x + bridgeDir.x) / PATHFIND_CELL_SIZE_F))
      this.m_endCell.y = REAL_TO_INT_FLOOR(fround(fround(info.to.y + bridgeDir.y) / PATHFIND_CELL_SIZE_F))
    }
    if (this.m_destroyed) {
      for (let i = 0; i < this.m_width; i++) {
        for (let j = 0; j < this.m_height; j++) {
          const cell = this.m_layerCells![i][j]
          if (cell.getConnectLayer() === PathfindLayerEnum.LAYER_GROUND) {
            const groundCell = G.TheAI!.pathfinder()!.getCell(PathfindLayerEnum.LAYER_GROUND, i + this.m_xOrigin, j + this.m_yOrigin)
            if (groundCell) {
              groundCell.setConnectLayer(PathfindLayerEnum.LAYER_INVALID) // disconnect it.
            }
          }
          cell.setType(PathfindCell_CellType.CELL_BRIDGE_IMPASSABLE)
        }
      }
    }
  }
  /** Classifies the pathfind cells for the wall bridge layer. */
  classifyWallCells(wallPieces: ObjectID[], numPieces: number): void {
    if (this.m_layer !== PathfindLayerEnum.LAYER_WALL) return
    if (this.m_layerCells === null) return

    for (let i = 0; i < this.m_width; i++) {
      for (let j = 0; j < this.m_height; j++) {
        const cell = this.m_layerCells[i][j]
        cell.setConnectLayer(PathfindLayerEnum.LAYER_INVALID)
        cell.setLayer(this.m_layer)
        this.classifyWallMapCell(i + this.m_xOrigin, j + this.m_yOrigin, cell, wallPieces, numPieces)
        cell.setPinched(false)
      }
    }
    if (this.m_destroyed) {
      for (let i = 0; i < this.m_width; i++) {
        for (let j = 0; j < this.m_height; j++) {
          const cell = this.m_layerCells[i][j]
          if (cell.getConnectLayer() === PathfindLayerEnum.LAYER_GROUND) {
            const groundCell = G.TheAI!.pathfinder()!.getCell(PathfindLayerEnum.LAYER_GROUND, i + this.m_xOrigin, j + this.m_yOrigin)
            if (groundCell) {
              groundCell.setConnectLayer(PathfindLayerEnum.LAYER_INVALID) // disconnect it.
            }
          }
          cell.setType(PathfindCell_CellType.CELL_IMPASSABLE)
        }
      }
    }

    // Tighten up 1 cell.
    for (let i = 1; i < this.m_width - 1; i++) {
      for (let j = 1; j < this.m_height - 1; j++) {
        const cell = this.m_layerCells[i][j]
        for (let k = i - 1; k < i + 2; k++) {
          for (let l = j - 1; l < j + 2; l++) {
            const adjacentCell = this.m_layerCells[k][l]
            if (adjacentCell.getType() !== PathfindCell_CellType.CELL_CLEAR) {
              cell.setPinched(true)
            }
          }
        }
      }
    }
    for (let i = 0; i < this.m_width; i++) {
      for (let j = 0; j < this.m_height; j++) {
        const cell = this.m_layerCells[i][j]
        if (cell.getPinched() && cell.getType() === PathfindCell_CellType.CELL_CLEAR) {
          cell.setType(PathfindCell_CellType.CELL_CLIFF)
        }
        cell.setPinched(false)
      }
    }
  }
  /** Relassifies the pathfind cells for the destroyed bridge layer. */
  setDestroyed(destroyed: boolean): boolean {
    if (destroyed === this.m_destroyed) return false

    this.m_destroyed = destroyed
    this.classifyCells()

    return true
  }
  isUnused(): boolean {
    // Special case - wall layer is built from not a bridge.  jba.
    if (this.m_layer === PathfindLayerEnum.LAYER_WALL && this.m_width > 0) return false

    if (this.m_bridge === null) return true
    return false
  }
  isDestroyed(): boolean { return this.m_destroyed }
  /** Return the cell at the index location. */
  getCell(x: number, y: number): PathfindCell | null {
    if (this.m_layerCells === null) {
      return null
    }
    x -= this.m_xOrigin
    y -= this.m_yOrigin
    if (x < 0 || x >= this.m_width) return null
    if (y < 0 || y >= this.m_height) return null
    const cell = this.m_layerCells[x][y]
    if (cell.getType() === PathfindCell_CellType.CELL_IMPASSABLE) {
      return null // Impassable cells are ignored.
    }
    return cell
  }
  getZone(): number { return this.m_zone }
  setZone(zone: number): void { this.m_zone = zone }
  /** Copies m_zone into the zone for all the member cells. */
  applyZone(): void {
    for (let i = 0; i < this.m_width; i++) {
      for (let j = 0; j < this.m_height; j++) {
        const cell = this.m_layerCells![i][j]
        cell.setZone(this.m_zone)
      }
    }
  }
  getStartCellIndex(start: ICoord2D | null): void { start!.set(this.m_startCell) }
  getEndCellIndex(end: ICoord2D | null): void { end!.set(this.m_endCell) }
  /** Return the bridge's object id. */
  getBridgeID(): ObjectID {
    return this.m_bridge!.peekBridgeInfo()!.bridgeObjectID
  }
  /** Checks to see if a broken bridge connects 2 zones. */
  connectsZones(zm: PathfindZoneManager, locoSet: LocomotorSet, zone1: number, zone2: number): boolean {
    if (!this.m_destroyed) {
      return false
    }
    let found1 = false
    let found2 = false
    for (let i = 0; i < this.m_width; i++) {
      for (let j = 0; j < this.m_height; j++) {
        const cell = this.m_layerCells![i][j]
        if (cell.getConnectLayer() === PathfindLayerEnum.LAYER_GROUND) {
          const groundCell = G.TheAI!.pathfinder()!.getCell(PathfindLayerEnum.LAYER_GROUND, i + this.m_xOrigin, j + this.m_yOrigin)
          if (groundCell) {
            let zone = zm.getEffectiveZone(locoSet.getValidSurfaces(), true, groundCell.getZone())
            zone = zm.getEffectiveTerrainZone(zone)
            if (zone === zone1) found1 = true
            if (zone === zone2) found2 = true
          }
        }
      }
    }
    return found1 && found2
  }
  isPointOnWall(wallPieces: ObjectID[], numPieces: number, pt: Coord3D): boolean {
    for (let i = 0; i < numPieces; i++) {
      const obj = G.TheGameLogic!.findObjectByID(wallPieces[i])
      if (obj === null) continue
      const major = obj.getGeometryInfo().getMajorRadius()
      const minor = (obj.getGeometryInfo().getGeomType() === GeometryType.GEOMETRY_SPHERE) ? obj.getGeometryInfo().getMajorRadius() : obj.getGeometryInfo().getMinorRadius()

      const c = Cos(-obj.getOrientation())
      const s = Sin(-obj.getOrientation())

      // convert to a delta relative to rect ctr
      const ptx = fround(pt.x - obj.getPosition()!.x)
      const pty = fround(pt.y - obj.getPosition()!.y)

      // inverse-rotate it to the right coord system
      const ptx_new = Math.abs(fround(fround(ptx * c) - fround(pty * s)))
      const pty_new = Math.abs(fround(fround(ptx * s) + fround(pty * c)))

      if (ptx_new <= major && pty_new <= minor) {
        return true
      }
    }
    return false
  }
  /** Classify the given map cell as clear, or not, etc. */
  classifyLayerMapCell(i: number, j: number, cell: PathfindCell, theBridge: Bridge): void {
    const topLeftCorner = cellTopLeft
    const bottomRightCorner = cellBottomRight

    topLeftCorner.y = fround(j * PATHFIND_CELL_SIZE_F)
    bottomRightCorner.y = fround(topLeftCorner.y + PATHFIND_CELL_SIZE_F)

    topLeftCorner.x = fround(i * PATHFIND_CELL_SIZE_F)
    bottomRightCorner.x = fround(topLeftCorner.x + PATHFIND_CELL_SIZE_F)

    let bridgeCount = 0
    const pt = cellCorner
    if (theBridge.isPointOnBridge(topLeftCorner)) {
      bridgeCount++
    }
    pt.set(topLeftCorner)
    pt.y = bottomRightCorner.y
    if (theBridge.isPointOnBridge(pt)) {
      bridgeCount++
    }
    if (theBridge.isPointOnBridge(bottomRightCorner)) {
      bridgeCount++
    }
    pt.set(topLeftCorner)
    pt.x = bottomRightCorner.x
    if (theBridge.isPointOnBridge(pt)) {
      bridgeCount++
    }
    cell.reset()
    cell.setLayer(this.m_layer)
    cell.setType(PathfindCell_CellType.CELL_IMPASSABLE)
    if (bridgeCount === 4) {
      cell.setType(PathfindCell_CellType.CELL_CLEAR)
    } else {
      if (bridgeCount !== 0) {
        cell.setType(PathfindCell_CellType.CELL_BRIDGE_IMPASSABLE) // it's off the bridge.
      }

      // check against the end lines.

      const cellBounds = cellRegion
      cellBounds.lo.x = topLeftCorner.x
      cellBounds.lo.y = topLeftCorner.y
      cellBounds.hi.x = bottomRightCorner.x
      cellBounds.hi.y = bottomRightCorner.y

      if (this.m_bridge!.isCellOnSide(cellBounds)) {
        cell.setType(PathfindCell_CellType.CELL_BRIDGE_IMPASSABLE)
      } else {
        if (this.m_bridge!.isCellOnEnd(cellBounds)) {
          cell.setType(PathfindCell_CellType.CELL_CLEAR)
        }
        if (this.m_bridge!.isCellEntryPoint(cellBounds)) {
          cell.setType(PathfindCell_CellType.CELL_CLEAR)
          cell.setConnectLayer(PathfindLayerEnum.LAYER_GROUND)
          const groundCell = G.TheAI!.pathfinder()!.getCell(PathfindLayerEnum.LAYER_GROUND, i, j)!
          groundCell.setConnectLayer(cell.getLayer())
        }
      }
    }
    const center = pt.set(topLeftCorner)
    center.x = fround(center.x + PATHFIND_CELL_SIZE / 2)
    center.y = fround(center.y + PATHFIND_CELL_SIZE / 2)
    if (cell.getType() !== PathfindCell_CellType.CELL_IMPASSABLE) {
      if (!(cell.getConnectLayer() === PathfindLayerEnum.LAYER_GROUND)) {
        // Check for bridge clearance.  If the ground isn't 1 pathfind cells below, mark impassable.
        const groundHeight = G.TheTerrainLogic!.getLayerHeight(center.x, center.y, PathfindLayerEnum.LAYER_GROUND)
        const bridgeHeight = theBridge.getBridgeHeight(center, null)
        if (fround(groundHeight + LAYER_Z_CLOSE_ENOUGH_F) > bridgeHeight) {
          const groundCell = G.TheAI!.pathfinder()!.getCell(PathfindLayerEnum.LAYER_GROUND, i, j)!
          if (!(groundCell.getType() === PathfindCell_CellType.CELL_OBSTACLE)) {
            groundCell.setType(PathfindCell_CellType.CELL_BRIDGE_IMPASSABLE)
          }
        }
      }
    }
  }
  /** Classify the given map cell as clear, or not, etc. */
  classifyWallMapCell(i: number, j: number, cell: PathfindCell, wallPieces: ObjectID[], numPieces: number): void {
    const topLeftCorner = cellTopLeft
    const bottomRightCorner = cellBottomRight

    topLeftCorner.y = fround(j * PATHFIND_CELL_SIZE_F)
    bottomRightCorner.y = fround(topLeftCorner.y + PATHFIND_CELL_SIZE_F)

    topLeftCorner.x = fround(i * PATHFIND_CELL_SIZE_F)
    bottomRightCorner.x = fround(topLeftCorner.x + PATHFIND_CELL_SIZE_F)

    let bridgeCount = 0
    const pt = cellCorner
    if (this.isPointOnWall(wallPieces, numPieces, topLeftCorner)) {
      bridgeCount++
    }
    pt.set(topLeftCorner)
    pt.y = bottomRightCorner.y
    if (this.isPointOnWall(wallPieces, numPieces, pt)) {
      bridgeCount++
    }
    if (this.isPointOnWall(wallPieces, numPieces, bottomRightCorner)) {
      bridgeCount++
    }
    pt.set(topLeftCorner)
    pt.x = bottomRightCorner.x
    if (this.isPointOnWall(wallPieces, numPieces, pt)) {
      bridgeCount++
    }
    cell.reset()
    cell.setLayer(this.m_layer)
    cell.setType(PathfindCell_CellType.CELL_IMPASSABLE)
    if (bridgeCount === 4) {
      cell.setType(PathfindCell_CellType.CELL_CLEAR)
    } else {
      if (bridgeCount !== 0) {
        cell.setType(PathfindCell_CellType.CELL_BRIDGE_IMPASSABLE) // it's off the bridge.
      }
    }
  }
}

export class ZoneBlock {
  m_cellOrigin: ICoord2D = new ICoord2D()
  m_firstZone: number = 0 // First zone in this block.
  m_numZones: number = 0 // Number of zones in this block.  If == 1, there is only one zone, and no zone equivalency arrays will be allocated.
  m_zonesAllocated: number = 0
  m_groundCliffZones: Uint16Array | null = null
  m_groundWaterZones: Uint16Array | null = null
  m_groundRubbleZones: Uint16Array | null = null
  m_crusherZones: Uint16Array | null = null
  m_interactsWithBridge: boolean = false
  m_markedPassable: boolean = true
  constructor() {}
  destroy(): void { this.freeZones() }
  /**
   * Allocate zone equivalency arrays large enough to hold required entries.  If the arrays are already
   * large enough, reuse.  Then calculate terrain equivalencies.
   */
  blockCalculateZones(map: PathfindCell[][], layers: PathfindLayer[], bounds: IRegion2D): void {
    let i, j
    this.m_cellOrigin.set(bounds.lo)
    let minZone = map[bounds.lo.x]![bounds.lo.y]!.getZone()
    let maxZone = minZone

    for (j = bounds.lo.y; j <= bounds.hi.y; j++) {
      for (i = bounds.lo.x; i <= bounds.hi.x; i++) {
        const cell = map[i]![j]!
        const zone = cell.getZone()
        if (minZone > zone) minZone = zone
        if (maxZone < zone) maxZone = zone
      }
    }
    this.m_firstZone = minZone
    this.m_numZones = 1 + maxZone - minZone

    this.allocateZones()

    if (this.m_numZones === 1) return // all zones are equivalent.

    // Determine water/ground equivalent zones, and ground/cliff equivalent zones.
    for (i = 0; i < this.m_zonesAllocated; i++) {
      this.m_groundCliffZones![i] = i + this.m_firstZone
      this.m_groundWaterZones![i] = i + this.m_firstZone
      this.m_groundRubbleZones![i] = i + this.m_firstZone
      this.m_crusherZones![i] = i + this.m_firstZone
    }

    for (j = bounds.lo.y; j <= bounds.hi.y; j++) {
      for (i = bounds.lo.x; i <= bounds.hi.x; i++) {
        if (i > bounds.lo.x && map[i]![j]!.getZone() !== map[i - 1]![j]!.getZone()) {
          if (waterGround(map[i]![j]!, map[i - 1]![j]!)) {
            applyBlockZone(map[i]![j]!, map[i - 1]![j]!, this.m_groundWaterZones!, this.m_firstZone, this.m_numZones)
          }
          if (groundRubble(map[i]![j]!, map[i - 1]![j]!)) {
            applyBlockZone(map[i]![j]!, map[i - 1]![j]!, this.m_groundRubbleZones!, this.m_firstZone, this.m_numZones)
          }
          if (groundCliff(map[i]![j]!, map[i - 1]![j]!)) {
            applyBlockZone(map[i]![j]!, map[i - 1]![j]!, this.m_groundCliffZones!, this.m_firstZone, this.m_numZones)
          }
          if (crusherGround(map[i]![j]!, map[i - 1]![j]!)) {
            applyBlockZone(map[i]![j]!, map[i - 1]![j]!, this.m_crusherZones!, this.m_firstZone, this.m_numZones)
          }
        }
        if (j > bounds.lo.y && map[i]![j]!.getZone() !== map[i]![j - 1]!.getZone()) {
          if (waterGround(map[i]![j]!, map[i]![j - 1]!)) {
            applyBlockZone(map[i]![j]!, map[i]![j - 1]!, this.m_groundWaterZones!, this.m_firstZone, this.m_numZones)
          }
          if (groundRubble(map[i]![j]!, map[i]![j - 1]!)) {
            applyBlockZone(map[i]![j]!, map[i]![j - 1]!, this.m_groundRubbleZones!, this.m_firstZone, this.m_numZones)
          }
          if (groundCliff(map[i]![j]!, map[i]![j - 1]!)) {
            applyBlockZone(map[i]![j]!, map[i]![j - 1]!, this.m_groundCliffZones!, this.m_firstZone, this.m_numZones)
          }
          if (crusherGround(map[i]![j]!, map[i]![j - 1]!)) {
            applyBlockZone(map[i]![j]!, map[i]![j - 1]!, this.m_crusherZones!, this.m_firstZone, this.m_numZones)
          }
        }
      }
    }
  }
  /** Return the zone at this location. */
  getEffectiveZone(acceptableSurfaces: number, crusher: boolean, zone: number): number {
    if (zone === PathfindZoneManager_UNINITIALIZED_ZONE) {
      return zone
    }

    if (acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_AIR) return 1 // air is all zone 1.

    if (
      acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND &&
      acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_WATER &&
      acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_CLIFF
    ) {
      // Locomotors can go on ground, water & cliff, so all is zone 1.
      return 1
    }
    if (this.m_numZones < 2) {
      return this.m_firstZone // if we only got 1 zone, it's all the same zone.
    }
    if (zone < this.m_firstZone || zone >= this.m_firstZone + this.m_numZones) {
      return this.m_firstZone
    }
    zone -= this.m_firstZone
    if (crusher) {
      zone = this.m_crusherZones![zone]!
      zone = (zone - this.m_firstZone) & 0xffff
    }

    if (acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND && acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_CLIFF) {
      // Locomotors can go on ground & cliff, so use the ground cliff combiner.
      zone = this.m_groundCliffZones![zone]!
      return zone
    }

    if (acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND && acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_WATER) {
      // Locomotors can go on ground & water, so use the ground water combiner.
      zone = this.m_groundWaterZones![zone]!
      return zone
    }

    if (acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND && acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_RUBBLE) {
      // Locomotors can go on ground & rubble, so use the ground rubble combiner.
      zone = this.m_groundRubbleZones![zone]!
      return zone
    }

    return (zone + this.m_firstZone) & 0xffff
  }
  clearMarkedPassable(): void { this.m_markedPassable = false }
  isPassable(): boolean { return this.m_markedPassable }
  setPassable(pass: boolean): void { this.m_markedPassable = pass }
  getInteractsWithBridge(): boolean { return this.m_interactsWithBridge }
  setInteractsWithBridge(interacts: boolean): void { this.m_interactsWithBridge = interacts }
  /**
   * Allocate zone equivalency arrays large enough to hold m_maxZone entries.  If the arrays are already
   * large enough, just return.
   */
  allocateZones(): void {
    if (this.m_zonesAllocated > this.m_numZones && this.m_groundCliffZones !== null) {
      return
    }
    this.freeZones()

    if (this.m_numZones === 1) {
      return // we don't need any zone equivalency tables.
    }

    if (this.m_zonesAllocated === 0) {
      this.m_zonesAllocated = 4
    }
    while (this.m_zonesAllocated <= this.m_numZones) {
      this.m_zonesAllocated *= 2
    }
    this.m_groundCliffZones = new Uint16Array(this.m_zonesAllocated)
    this.m_groundWaterZones = new Uint16Array(this.m_zonesAllocated)
    this.m_groundRubbleZones = new Uint16Array(this.m_zonesAllocated)
    this.m_crusherZones = new Uint16Array(this.m_zonesAllocated)
  }
  freeZones(): void {
    this.m_groundCliffZones = null
    this.m_groundWaterZones = null
    this.m_groundRubbleZones = null
    this.m_crusherZones = null
  }
}

// scratch objects of PathfindZoneManager::calculateZones
const maxZones = 24000
const scratchZoneEquivalency = new Uint16Array(maxZones)
const scratchCollapsedZones = new Int32Array(maxZones)
const scratchBounds = new IRegion2D()
const scratchNdx = new ICoord2D()

// Used again and again by updateZonesForModify.
const modifiedBounds = new IRegion2D()
const modifiedBlockBounds = new IRegion2D()

export class PathfindZoneManager {
  m_blockOfZoneBlocks: ZoneBlock[] | null = null
  m_zoneBlocks: ZoneBlock[][] | null = null
  m_zoneBlockExtent: ICoord2D = new ICoord2D()
  m_maxZone: number = 0
  m_nextFrameToCalculateZones: number = 0
  m_zonesAllocated: number = 0
  m_groundCliffZones: Uint16Array | null = null
  m_groundWaterZones: Uint16Array | null = null
  m_groundRubbleZones: Uint16Array | null = null
  m_terrainZones: Uint16Array | null = null
  m_crusherZones: Uint16Array | null = null
  m_hierarchicalZones: Uint16Array | null = null
  constructor() {}
  destroy(): void {
    this.freeZones()
    this.freeBlocks()
  }
  reset(): void {
    this.freeZones()
    this.freeBlocks()
  }
  needToCalculateZones(): boolean { return this.m_nextFrameToCalculateZones <= G.TheGameLogic!.getFrame() }
  /** Called when the zones need to be recalculated. */
  markZonesDirty(insert: boolean): void {
    if (G.TheGameLogic!.getFrame() < 2) {
      this.m_nextFrameToCalculateZones = 2
      return
    }
    this.m_nextFrameToCalculateZones = Math.min(this.m_nextFrameToCalculateZones, G.TheGameLogic!.getFrame() + ZONE_UPDATE_FREQUENCY)
  }
  /**
   * Update zones where a structure has been added or removed.
   * This can be done by just updating the equivalency arrays, without rezoning the map.
   */
  updateZonesForModify(map: PathfindCell[][], layers: PathfindLayer[], structureBounds: IRegion2D, globalBounds: IRegion2D): void {
    const bounds = modifiedBounds.set(structureBounds)
    bounds.hi.x++
    bounds.hi.y++
    if (bounds.hi.x > globalBounds.hi.x) {
      bounds.hi.x = globalBounds.hi.x
    }
    if (bounds.hi.y > globalBounds.hi.y) {
      bounds.hi.y = globalBounds.hi.y
    }

    for (let xBlock = 0; xBlock < this.m_zoneBlockExtent.x; xBlock++) {
      for (let yBlock = 0; yBlock < this.m_zoneBlockExtent.y; yBlock++) {
        const blockBounds = modifiedBlockBounds
        blockBounds.lo.x = globalBounds.lo.x + xBlock * PathfindZoneManager_ZONE_BLOCK_SIZE
        blockBounds.lo.y = globalBounds.lo.y + yBlock * PathfindZoneManager_ZONE_BLOCK_SIZE
        blockBounds.hi.x = blockBounds.lo.x + PathfindZoneManager_ZONE_BLOCK_SIZE - 1 // blockBounds are inclusive.
        blockBounds.hi.y = blockBounds.lo.y + PathfindZoneManager_ZONE_BLOCK_SIZE - 1 // blockBounds are inclusive.
        if (blockBounds.hi.x > bounds.hi.x) {
          blockBounds.hi.x = bounds.hi.x
        }
        if (blockBounds.hi.y > bounds.hi.y) {
          blockBounds.hi.y = bounds.hi.y
        }
        if (blockBounds.lo.x < bounds.lo.x) {
          blockBounds.lo.x = bounds.lo.x
        }
        if (blockBounds.lo.y < bounds.lo.y) {
          blockBounds.lo.y = bounds.lo.y
        }
        if (blockBounds.lo.x > blockBounds.hi.x || blockBounds.lo.y > blockBounds.hi.y) {
          continue
        }
        this.m_zoneBlocks![xBlock][yBlock].setInteractsWithBridge(false)
        for (let j = blockBounds.lo.y; j <= blockBounds.hi.y; j++) {
          for (let i = blockBounds.lo.x; i <= blockBounds.hi.x; i++) {
            const cell = map[i][j]
            if (cell.getZone() !== PathfindZoneManager_UNINITIALIZED_ZONE) continue

            if (i > blockBounds.lo.x) {
              if (map[i][j].getType() === map[i - 1][j].getType()) {
                cell.setZone(map[i - 1][j].getZone())
                if (cell.getZone() !== PathfindZoneManager_UNINITIALIZED_ZONE) continue
              }
            }
            if (j > blockBounds.lo.y) {
              if (cell.getType() === map[i][j - 1].getType()) {
                cell.setZone(map[i][j - 1].getZone())
                if (cell.getZone() !== PathfindZoneManager_UNINITIALIZED_ZONE) continue
              }
              if (i < blockBounds.hi.x) {
                if (typesMatch(cell, map[i + 1][j - 1]) &&
                    typesMatch(cell, map[i + 1][j])) {
                  cell.setZone(map[i + 1][j - 1].getZone())
                  if (cell.getZone() !== PathfindZoneManager_UNINITIALIZED_ZONE) continue
                }
              }
            }
          }
        }
        for (let j = blockBounds.hi.y; j >= blockBounds.lo.y; j--) {
          for (let i = blockBounds.hi.x; i >= blockBounds.lo.x; i--) {
            const cell = map[i][j]
            if (cell.getZone() !== PathfindZoneManager_UNINITIALIZED_ZONE) continue
            if (i < blockBounds.hi.x) {
              if (map[i][j].getType() === map[i + 1][j].getType()) {
                cell.setZone(map[i + 1][j].getZone())
                if (cell.getZone() !== PathfindZoneManager_UNINITIALIZED_ZONE) continue
              }
            }
            if (j < blockBounds.hi.y) {
              if (cell.getType() === map[i][j + 1].getType()) {
                cell.setZone(map[i][j + 1].getZone())
                if (cell.getZone() !== PathfindZoneManager_UNINITIALIZED_ZONE) continue
              }
              if (i < blockBounds.hi.x) {
                if (typesMatch(cell, map[i + 1][j + 1]) &&
                    typesMatch(cell, map[i + 1][j])) {
                  cell.setZone(map[i + 1][j + 1].getZone())
                  if (cell.getZone() !== PathfindZoneManager_UNINITIALIZED_ZONE) continue
                }
              }
            }
          }
        }
      }
    }
  }
  /**
   * Calculate zones.  A zone is an area of the same terrain - clear, water or cliff.
   * The utility of zones is that if current location and destiontion are in the same zone,
   * you can successfully pathfind.
   * If you are a multiple terrain vehicle, like amphibious transport, the lookup is a little more
   * complicated.
   */
  calculateZones(map: PathfindCell[][], layers: PathfindLayer[], globalBounds: IRegion2D): void {
    this.m_maxZone = 1 // we start using zone 0 as a flag.
    const zoneEquivalency = scratchZoneEquivalency
    let i, j
    for (i = 0; i < maxZones; i++) {
      zoneEquivalency[i] = i
    }
    for (i = 0; i <= PathfindLayerEnum.LAYER_LAST; i++) {
      layers[i]!.setZone(0)
    }

    const xCount = ((globalBounds.hi.x - globalBounds.lo.x + 1 + PathfindZoneManager_ZONE_BLOCK_SIZE - 1) / PathfindZoneManager_ZONE_BLOCK_SIZE) | 0
    const yCount = ((globalBounds.hi.y - globalBounds.lo.y + 1 + PathfindZoneManager_ZONE_BLOCK_SIZE - 1) / PathfindZoneManager_ZONE_BLOCK_SIZE) | 0

    const bounds = scratchBounds
    let xBlock, yBlock
    for (xBlock = 0; xBlock < xCount; xBlock++) {
      for (yBlock = 0; yBlock < yCount; yBlock++) {
        bounds.lo.x = globalBounds.lo.x + xBlock * PathfindZoneManager_ZONE_BLOCK_SIZE
        bounds.lo.y = globalBounds.lo.y + yBlock * PathfindZoneManager_ZONE_BLOCK_SIZE
        bounds.hi.x = bounds.lo.x + PathfindZoneManager_ZONE_BLOCK_SIZE - 1 // bounds are inclusive.
        bounds.hi.y = bounds.lo.y + PathfindZoneManager_ZONE_BLOCK_SIZE - 1 // bounds are inclusive.
        if (bounds.hi.x > globalBounds.hi.x) {
          bounds.hi.x = globalBounds.hi.x
        }
        if (bounds.hi.y > globalBounds.hi.y) {
          bounds.hi.y = globalBounds.hi.y
        }
        this.m_zoneBlocks![xBlock]![yBlock]!.setInteractsWithBridge(false)
        for (j = bounds.lo.y; j <= bounds.hi.y; j++) {
          for (i = bounds.lo.x; i <= bounds.hi.x; i++) {
            const cell = map[i]![j]!
            cell.setZone(0)

            if (i > bounds.lo.x) {
              if (map[i]![j]!.getType() === map[i - 1]![j]!.getType()) {
                applyZone(map[i]![j]!, map[i - 1]![j]!, zoneEquivalency, this.m_maxZone)
              }
            }
            if (j > bounds.lo.y) {
              if (map[i]![j]!.getType() === map[i]![j - 1]!.getType()) {
                applyZone(map[i]![j]!, map[i]![j - 1]!, zoneEquivalency, this.m_maxZone)
              }
            }
            if (cell.getZone() === 0) {
              cell.setZone(this.m_maxZone)
              this.m_maxZone++
            }
            if (cell.getConnectLayer() > PathfindLayerEnum.LAYER_GROUND) {
              this.m_zoneBlocks![xBlock]![yBlock]!.setInteractsWithBridge(true)
            }
          }
        }
      }
    }

    const totalZones = this.m_maxZone

    // Collapse the zones into a 1,2,3... sequence, removing collapsed zones.
    this.m_maxZone = 1
    const collapsedZones = scratchCollapsedZones
    collapsedZones[0] = 0

    i = 1
    while (i < totalZones) {
      const zone: number = zoneEquivalency[i]!
      if (zone === i) {
        collapsedZones[i] = this.m_maxZone
        ++this.m_maxZone
      } else collapsedZones[i] = collapsedZones[zone]!

      ++i
    }

    // Now map the zones in the map back into the collapsed zones.
    j = globalBounds.lo.y
    while (j <= globalBounds.hi.y) {
      i = globalBounds.lo.x
      while (i <= globalBounds.hi.x) {
        const cell = map[i]![j]!
        cell.setZone(collapsedZones[cell.getZone()]!)
        ++i
      }
      ++j
    }

    i = 0
    while (i <= PathfindLayerEnum.LAYER_LAST) {
      const r_thisLayer = layers[i]!

      let zone = collapsedZones[r_thisLayer.getZone()]!
      if (zone === 0) {
        zone = this.m_maxZone
        this.m_maxZone++
      }

      r_thisLayer.setZone(zone)
      r_thisLayer.applyZone()

      if (!r_thisLayer.isUnused() && !r_thisLayer.isDestroyed()) {
        const ndx = scratchNdx
        r_thisLayer.getStartCellIndex(ndx)
        this.setBridge(ndx.x, ndx.y, true)
        r_thisLayer.getEndCellIndex(ndx)
        this.setBridge(ndx.x, ndx.y, true)
      }

      ++i
    }

    this.allocateZones()

    for (xBlock = 0; xBlock < xCount; xBlock++) {
      for (yBlock = 0; yBlock < yCount; yBlock++) {
        bounds.lo.x = globalBounds.lo.x + xBlock * PathfindZoneManager_ZONE_BLOCK_SIZE
        bounds.lo.y = globalBounds.lo.y + yBlock * PathfindZoneManager_ZONE_BLOCK_SIZE
        bounds.hi.x = bounds.lo.x + PathfindZoneManager_ZONE_BLOCK_SIZE - 1 // bounds are inclusive.
        bounds.hi.y = bounds.lo.y + PathfindZoneManager_ZONE_BLOCK_SIZE - 1 // bounds are inclusive.

        if (bounds.hi.x > globalBounds.hi.x) bounds.hi.x = globalBounds.hi.x

        if (bounds.hi.y > globalBounds.hi.y) bounds.hi.y = globalBounds.hi.y

        this.m_zoneBlocks![xBlock]![yBlock]!.blockCalculateZones(map, layers, bounds)
      }
    }

    // Determine water/ground equivalent zones, and ground/cliff equivalent zones.
    const groundCliffZones = this.m_groundCliffZones!
    const groundWaterZones = this.m_groundWaterZones!
    const groundRubbleZones = this.m_groundRubbleZones!
    const terrainZones = this.m_terrainZones!
    const crusherZones = this.m_crusherZones!
    const hierarchicalZones = this.m_hierarchicalZones!
    i = 0
    while (i < this.m_zonesAllocated) {
      groundCliffZones[i] = groundWaterZones[i] = groundRubbleZones[i] = terrainZones[i] = crusherZones[i] = hierarchicalZones[i] = i
      i++
    }

    const maxZone = this.m_maxZone
    j = globalBounds.lo.y
    while (j <= globalBounds.hi.y) {
      i = globalBounds.lo.x
      while (i <= globalBounds.hi.x) {
        const r_thisCell = map[i]![j]!

        if (r_thisCell.getConnectLayer() > PathfindLayerEnum.LAYER_GROUND && r_thisCell.getType() === PathfindCell_CellType.CELL_CLEAR) {
          const layer = layers[r_thisCell.getConnectLayer()]!
          resolveZones(r_thisCell.getZone(), layer.getZone(), hierarchicalZones, maxZone)
        }

        if (i > globalBounds.lo.x && r_thisCell.getZone() !== map[i - 1]![j]!.getZone()) {
          const r_leftCell = map[i - 1]![j]!

          if (r_thisCell.getType() === r_leftCell.getType()) applyZone(r_thisCell, r_leftCell, hierarchicalZones, maxZone) //if this is true, skip all the ones below
          else {
            let notTerrainOrCrusher = true // if this is false, skip the if-else-ladder below

            if (terrain(r_thisCell, r_leftCell)) {
              applyZone(r_thisCell, r_leftCell, terrainZones, maxZone)
              notTerrainOrCrusher = false
            }

            if (crusherGround(r_thisCell, r_leftCell)) {
              applyZone(r_thisCell, r_leftCell, crusherZones, maxZone)
              notTerrainOrCrusher = false
            }

            if (notTerrainOrCrusher) {
              if (waterGround(r_thisCell, r_leftCell)) applyZone(r_thisCell, r_leftCell, groundWaterZones, maxZone)
              else if (groundRubble(r_thisCell, r_leftCell)) applyZone(r_thisCell, r_leftCell, groundRubbleZones, maxZone)
              else if (groundCliff(r_thisCell, r_leftCell)) applyZone(r_thisCell, r_leftCell, groundCliffZones, maxZone)
            }
          }
        }

        if (j > globalBounds.lo.y && r_thisCell.getZone() !== map[i]![j - 1]!.getZone()) {
          const r_topCell = map[i]![j - 1]!

          if (r_thisCell.getType() === r_topCell.getType()) applyZone(r_thisCell, r_topCell, hierarchicalZones, maxZone)
          else {
            // Here the C++ does not skip the ladder below for terrain and crushers. None of the three holds then: one cell is an obstacle and the other clear.
            if (terrain(r_thisCell, r_topCell)) {
              applyZone(r_thisCell, r_topCell, terrainZones, maxZone)
            }

            if (crusherGround(r_thisCell, r_topCell)) {
              applyZone(r_thisCell, r_topCell, crusherZones, maxZone)
            }

            if (waterGround(r_thisCell, r_topCell)) applyZone(r_thisCell, r_topCell, groundWaterZones, maxZone)
            else if (groundRubble(r_thisCell, r_topCell)) applyZone(r_thisCell, r_topCell, groundRubbleZones, maxZone)
            else if (groundCliff(r_thisCell, r_topCell)) applyZone(r_thisCell, r_topCell, groundCliffZones, maxZone)
          }
        }

        ++i
      }

      ++j
    }

    //FLATTEN HIERARCHICAL ZONES
    {
      i = 1
      let zone: number
      while (i < maxZone) {
        // Flatten hierarchical zones.
        zone = hierarchicalZones[i]!
        hierarchicalZones[i] = hierarchicalZones[zone]!
        ++i
      }
    }

    //THIS BLOCK IS 20%
    flattenZones(groundCliffZones, hierarchicalZones, this.m_maxZone)
    flattenZones(groundWaterZones, hierarchicalZones, this.m_maxZone)
    flattenZones(groundRubbleZones, hierarchicalZones, this.m_maxZone)
    flattenZones(terrainZones, hierarchicalZones, this.m_maxZone)
    flattenZones(crusherZones, hierarchicalZones, this.m_maxZone)

    this.m_nextFrameToCalculateZones = 0xffffffff
  }
  getEffectiveZone(acceptableSurfaces: number, crusher: boolean, zone: number): number {
    if (zone > this.m_maxZone) {
      return 0
    }
    if (acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_AIR) return 1 // air is all zone 1.

    if ((acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND) &&
        (acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_WATER) &&
        (acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_CLIFF)) {
      // Locomotors can go on ground, water & cliff, so all is zone 1.
      return 1
    }

    if (crusher) {
      zone = this.m_crusherZones![zone]
    }

    if ((acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND) &&
        (acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_CLIFF)) {
      // Locomotors can go on ground & cliff, so use the ground cliff combiner.
      zone = this.m_groundCliffZones![zone]
      return zone
    }

    if ((acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND) &&
        (acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_WATER)) {
      // Locomotors can go on ground & water, so use the ground water combiner.
      zone = this.m_groundWaterZones![zone]
      return zone
    }

    if ((acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND) &&
        (acceptableSurfaces & LocomotorSurfaceType.LOCOMOTORSURFACE_RUBBLE)) {
      // Locomotors can go on ground & rubble, so use the ground rubble combiner.
      zone = this.m_groundRubbleZones![zone]
      return zone
    }

    // Cliff and water without ground is not supported and falls through.
    zone = this.m_hierarchicalZones![zone]

    return zone
  }
  getEffectiveTerrainZone(zone: number): number {
    return this.m_hierarchicalZones![this.m_terrainZones![zone]]
  }
  getExtent(extent: ICoord2D): void { extent.set(this.m_zoneBlockExtent) }
  getBlockZone(acceptableSurfaces: number, crusher: boolean, cellX: number, cellY: number, map: PathfindCell[][]): number {
    const blockX = toInt(cellX / PathfindZoneManager_ZONE_BLOCK_SIZE)
    const blockY = toInt(cellY / PathfindZoneManager_ZONE_BLOCK_SIZE)

    if (blockX < 0 || blockX >= this.m_zoneBlockExtent.x) {
      return 0
    }
    if (blockY < 0 || blockY >= this.m_zoneBlockExtent.y) {
      return 0
    }
    const zone = this.m_zoneBlocks![blockX][blockY].getEffectiveZone(acceptableSurfaces, crusher, map[cellX][cellY].getZone())
    if (zone >= this.m_maxZone) {
      return PathfindZoneManager_UNINITIALIZED_ZONE
    }
    return zone
  }
  /** Allocate zone blocks for hierarchical pathfinding. */
  allocateBlocks(globalBounds: IRegion2D): void {
    this.freeBlocks()

    this.m_zoneBlockExtent.x = ((globalBounds.hi.x - globalBounds.lo.x + 1 + PathfindZoneManager_ZONE_BLOCK_SIZE - 1) / PathfindZoneManager_ZONE_BLOCK_SIZE) | 0
    this.m_zoneBlockExtent.y = ((globalBounds.hi.y - globalBounds.lo.y + 1 + PathfindZoneManager_ZONE_BLOCK_SIZE - 1) / PathfindZoneManager_ZONE_BLOCK_SIZE) | 0

    this.m_blockOfZoneBlocks = Array.from({ length: this.m_zoneBlockExtent.x * this.m_zoneBlockExtent.y }, () => new ZoneBlock())
    this.m_zoneBlocks = []
    let i
    for (i = 0; i < this.m_zoneBlockExtent.x; i++) {
      this.m_zoneBlocks[i] = this.m_blockOfZoneBlocks.slice(i * this.m_zoneBlockExtent.y, (i + 1) * this.m_zoneBlockExtent.y)
    }
  }
  clearPassableFlags(): void {
    for (let blockX = 0; blockX < this.m_zoneBlockExtent.x; blockX++) {
      for (let blockY = 0; blockY < this.m_zoneBlockExtent.y; blockY++) {
        this.m_zoneBlocks![blockX][blockY].setPassable(false)
      }
    }
  }
  isPassable(cellX: number, cellY: number): boolean {
    const blockX = toInt(cellX / PathfindZoneManager_ZONE_BLOCK_SIZE)
    const blockY = toInt(cellY / PathfindZoneManager_ZONE_BLOCK_SIZE)

    if (blockX < 0 || blockX >= this.m_zoneBlockExtent.x) {
      return false
    }
    if (blockY < 0 || blockY >= this.m_zoneBlockExtent.y) {
      return false
    }
    return this.m_zoneBlocks![blockX][blockY].isPassable()
  }
  clipIsPassable(cellX: number, cellY: number): boolean {
    const blockX = toInt(cellX / PathfindZoneManager_ZONE_BLOCK_SIZE)
    const blockY = toInt(cellY / PathfindZoneManager_ZONE_BLOCK_SIZE)

    if (blockX < 0 || blockX >= this.m_zoneBlockExtent.x) {
      return false
    }
    if (blockY < 0 || blockY >= this.m_zoneBlockExtent.y) {
      return false
    }
    return this.m_zoneBlocks![blockX][blockY].isPassable()
  }
  setPassable(cellX: number, cellY: number, passable: boolean): void {
    const blockX = toInt(cellX / PathfindZoneManager_ZONE_BLOCK_SIZE)
    const blockY = toInt(cellY / PathfindZoneManager_ZONE_BLOCK_SIZE)

    if (blockX < 0 || blockX >= this.m_zoneBlockExtent.x) {
      return
    }
    if (blockY < 0 || blockY >= this.m_zoneBlockExtent.y) {
      return
    }
    this.m_zoneBlocks![blockX][blockY].setPassable(passable)
  }
  setAllPassable(): void {
    for (let blockX = 0; blockX < this.m_zoneBlockExtent.x; blockX++) {
      for (let blockY = 0; blockY < this.m_zoneBlockExtent.y; blockY++) {
        this.m_zoneBlocks![blockX][blockY].setPassable(true)
      }
    }
  }
  setBridge(cellX: number, cellY: number, bridge: boolean): void {
    const blockX = toInt(cellX / PathfindZoneManager_ZONE_BLOCK_SIZE)
    const blockY = toInt(cellY / PathfindZoneManager_ZONE_BLOCK_SIZE)

    if (blockX < 0 || blockX >= this.m_zoneBlockExtent.x) {
      return // Bridges can be off the playable grid. jba.
    }
    if (blockY < 0 || blockY >= this.m_zoneBlockExtent.y) {
      return // Bridges can be off the playable grid. jba.
    }
    this.m_zoneBlocks![blockX][blockY].setInteractsWithBridge(bridge)
  }
  interactsWithBridge(cellX: number, cellY: number): boolean {
    const blockX = toInt(cellX / PathfindZoneManager_ZONE_BLOCK_SIZE)
    const blockY = toInt(cellY / PathfindZoneManager_ZONE_BLOCK_SIZE)

    if (blockX < 0 || blockX >= this.m_zoneBlockExtent.x) {
      return false
    }
    if (blockY < 0 || blockY >= this.m_zoneBlockExtent.y) {
      return false
    }
    return this.m_zoneBlocks![blockX][blockY].getInteractsWithBridge()
  }
  /**
   * Allocate zone equivalency arrays large enough to hold m_maxZone entries.  If the arrays are already
   * large enough, just return.
   */
  allocateZones(): void {
    if (this.m_zonesAllocated > this.m_maxZone && this.m_groundCliffZones !== null) {
      return
    }
    this.freeZones()

    if (this.m_zonesAllocated === 0) {
      this.m_zonesAllocated = PathfindZoneManager_INITIAL_ZONES
    }
    while (this.m_zonesAllocated <= this.m_maxZone) {
      this.m_zonesAllocated *= 2
    }
    this.m_groundCliffZones = new Uint16Array(this.m_zonesAllocated)
    this.m_groundWaterZones = new Uint16Array(this.m_zonesAllocated)
    this.m_groundRubbleZones = new Uint16Array(this.m_zonesAllocated)
    this.m_terrainZones = new Uint16Array(this.m_zonesAllocated)
    this.m_crusherZones = new Uint16Array(this.m_zonesAllocated)
    this.m_hierarchicalZones = new Uint16Array(this.m_zonesAllocated)
  }
  freeZones(): void {
    this.m_groundCliffZones = null
    this.m_groundWaterZones = null
    this.m_groundRubbleZones = null
    this.m_terrainZones = null
    this.m_crusherZones = null
    this.m_hierarchicalZones = null
    this.m_zonesAllocated = 0
  }
  freeBlocks(): void {
    this.m_blockOfZoneBlocks = null
    this.m_zoneBlocks = null
    this.m_zoneBlockExtent.x = 0
    this.m_zoneBlockExtent.y = 0
  }
}

export abstract class PathfindServicesInterface {
  abstract findPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null): Path | null
  abstract findClosestPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null, blocked: boolean, pathCostMultiplier: number, moveAllies: boolean): Path | null
  abstract findAttackPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, victim: Object | null, victimPos: Coord3D | null, weapon: Weapon | null): Path | null
  abstract patchPath(obj: Object | null, locomotorSet: LocomotorSet, originalPath: Path | null, blocked: boolean): Path | null
  abstract findSafePath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, repulsorPos1: Coord3D | null, repulsorPos2: Coord3D | null, repulsorRadius: number): Path | null
}

export const Pathfinder_TightenPathInitMode_None = 0
export const Pathfinder_TightenPathInitMode_BridgeHeight = 1
export const Pathfinder_TightenPathInitMode_CalcCoordinates = 2

/** scratch object of Pathfinder::getCell and getClippedCell */
const worldCell = new ICoord2D()

// Used again and again: the cells under an object while they are classified.
const footprintBounds = new IRegion2D()
const footprintCell = new ICoord2D()
// What getRadiusAndCenter gives, and what the functions that adjust and snap a position begin with. They read it before they call each other.
const radiusOfUnit = ref(0)
const centerOfUnit = ref(false)
const snapCell = new ICoord2D()
const snapDest = new Coord3D()
const landingExtent = new Region3D()
/** Of checkForLanding and checkForTarget. */
const checkedDest = new Coord3D()
/** Of checkForMovement. */
const movementAllies = new Uint32Array(5)

export class Pathfinder extends PathfindServicesInterface implements Snapshot {
  m_blockOfMapCells: PathfindCell[] | null = null
  m_map: PathfindCell[][] | null = null
  m_extent: IRegion2D = new IRegion2D()
  m_logicalExtent: IRegion2D = new IRegion2D()
  m_openList: PathfindOpenList = new PathfindOpenList()
  m_closedList: PathfindCellList = new PathfindCellList()
  m_isMapReady: boolean = false
  m_isTunneling: boolean = false
  m_frameToShowObstacles: number = 0
  debugPathPos: Coord3D = new Coord3D()
  debugPath: Path | null = null
  m_ignoreObstacleID: ObjectID = 0
  m_zoneManager: PathfindZoneManager = new PathfindZoneManager()
  m_layers: PathfindLayer[] = Array.from({ length: PathfindLayerEnum.LAYER_LAST + 1 }, () => new PathfindLayer())
  m_wallPieces: ObjectID[] = Array.from({ length: MAX_WALL_PIECES }, () => 0)
  m_numWallPieces: number = 0
  m_wallHeight: number = 0
  m_moveAlliesDepth: number = 0
  m_queuedPathfindRequests: Int32Array = new Int32Array(PATHFIND_QUEUE_LEN)
  m_queuePRHead: number = 0
  m_queuePRTail: number = 0
  m_cumulativeCellsAllocated: number = 0
  // Of the reference: what a variable without a value holds in the original.
  m_classifyFenceZeroInit: boolean = false
  /** Specifies the way the tightenPathCallback coordinates are updated. */
  m_tightenPathInitMode: number = Pathfinder_TightenPathInitMode_None
  /** Updates in Bridge::isPointOnBridge (via TerrainLogic::getLayerForDestination). */
  m_tightenPathCoords: Coord3D = new Coord3D()
  constructor() {
    super()
    PathfindCellInfo.allocateCellInfos()
    this.reset()
  }
  override findPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null): Path | null { return untranslated('Pathfinder::findPath') }
  override findClosestPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null, blocked: boolean, pathCostMultiplier: number, moveAllies: boolean): Path | null { return untranslated('Pathfinder::findClosestPath') }
  override findAttackPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, victim: Object | null, victimPos: Coord3D | null, weapon: Weapon | null): Path | null { return untranslated('Pathfinder::findAttackPath') }
  override findSafePath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, repulsorPos1: Coord3D | null, repulsorPos2: Coord3D | null, repulsorRadius: number): Path | null { return untranslated('Pathfinder::findSafePath') }
  override patchPath(obj: Object | null, locomotorSet: LocomotorSet, originalPath: Path | null, blocked: boolean): Path | null { return untranslated('Pathfinder::patchPath') }
  destroy(): void {
    PathfindCellInfo.releaseCellInfos()
  }
  reset(): void {
    if (this.m_blockOfMapCells) {
      destroyCells(this.m_blockOfMapCells)
      this.m_blockOfMapCells = null
    }
    if (this.m_map) {
      this.m_map = null
    }

    for (let i = 0; i <= PathfindLayerEnum.LAYER_LAST; i++) {
      this.m_layers[i].reset()
    }

    // reset the pathfind grid
    this.m_extent.zero()
    this.m_logicalExtent.zero()
    this.m_openList.reset()
    this.m_closedList.reset()

    this.m_ignoreObstacleID = ObjectID.INVALID_ID
    this.m_isTunneling = false

    this.m_moveAlliesDepth = 0

    // pathfind grid cells have not been classified yet
    this.m_isMapReady = false
    this.m_cumulativeCellsAllocated = 0

    this.debugPathPos.zero()

    if (this.debugPath) this.debugPath.destroy()

    this.debugPath = null
    this.m_frameToShowObstacles = 0

    for (this.m_queuePRHead = 0; this.m_queuePRHead < PATHFIND_QUEUE_LEN; this.m_queuePRHead++) {
      this.m_queuedPathfindRequests[this.m_queuePRHead] = ObjectID.INVALID_ID
    }
    this.m_queuePRHead = 0
    this.m_queuePRTail = 0

    this.m_numWallPieces = 0
    for (let i = 0; i < MAX_WALL_PIECES; ++i) {
      this.m_wallPieces[i] = ObjectID.INVALID_ID
    }

    if (G.TheAI && G.TheAI.getAiData()) {
      this.m_wallHeight = G.TheAI.getAiData()!.m_wallHeight
    } else {
      this.m_wallHeight = 0
    }
    this.m_zoneManager.reset()

    AIPathfind.s_useFixedPathfinding = false
    AIPathfind.s_forceCleanCells = false

    this.m_classifyFenceZeroInit = false
    this.m_tightenPathInitMode = Pathfinder_TightenPathInitMode_None
    this.m_tightenPathCoords.zero()
  }
  crc(xfer: Xfer | null): void { return untranslated('Pathfinder::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('Pathfinder::xfer') }
  loadPostProcess(): void { return untranslated('Pathfinder::loadPostProcess') }
  clientSafeQuickDoesPathExist(locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null): boolean { return untranslated('Pathfinder::clientSafeQuickDoesPathExist') }
  clientSafeQuickDoesPathExistForUI(locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null): boolean { return untranslated('Pathfinder::clientSafeQuickDoesPathExistForUI') }
  slowDoesPathExist(obj: Object | null, from: Coord3D | null, to: Coord3D | null, ignoreObject?: ObjectID): boolean { return untranslated('Pathfinder::slowDoesPathExist') }
  queueForPath(id: ObjectID): boolean { return untranslated('Pathfinder::queueForPath') }
  processPathfindQueue(): void { return untranslated('Pathfinder::processPathfindQueue') }
  /** Force pathfind map recomputation. */
  forceMapRecalculation(): void {
    this.classifyMap()
  }
  getAircraftPath(obj: Object | null, to: Coord3D | null): Path | null { return untranslated('Pathfinder::getAircraftPath') }
  findGroundPath(from: Coord3D | null, to: Coord3D | null, pathRadius: number, crusher: boolean): Path | null { return untranslated('Pathfinder::findGroundPath') }
  addObjectToPathfindMap(obj: Object | null): void { this.classifyObjectFootprint(obj, true) }
  removeObjectFromPathfindMap(obj: Object | null): void { this.classifyObjectFootprint(obj, false) }
  removeUnitFromPathfindMap(obj: Object | null): void { return untranslated('Pathfinder::removeUnitFromPathfindMap') }
  updateGoal(obj: Object | null, newGoalPos: Coord3D | null, layer: PathfindLayerEnum): void { return untranslated('Pathfinder::updateGoal') }
  updateAircraftGoal(obj: Object | null, newGoalPos: Coord3D | null): void { return untranslated('Pathfinder::updateAircraftGoal') }
  removeGoal(obj: Object | null): void { return untranslated('Pathfinder::removeGoal') }
  updatePos(obj: Object | null, newPos: Coord3D | null): void { return untranslated('Pathfinder::updatePos') }
  removePos(obj: Object | null): void { return untranslated('Pathfinder::removePos') }
  moveAllies(obj: Object | null, path: Path | null): boolean { return untranslated('Pathfinder::moveAllies') }
  // NOTE - The object MUST NOT MOVE between the call to createAWall... and removeWall...
  // or BAD THINGS will happen.  jba.
  createAWallFromMyFootprint(obj: Object | null): void { this.internal_classifyObjectFootprint(obj, true) } // Temporarily treat this object as an obstacle.
  removeWallFromMyFootprint(obj: Object | null): void { this.internal_classifyObjectFootprint(obj, false) } // Undo createAWallFromMyFootprint.
  getMoveAwayFromPath(obj: Object | null, otherObj: Object | null, pathToAvoid: Path | null, otherObj2: Object | null, pathToAvoid2: Path | null): Path | null { return untranslated('Pathfinder::getMoveAwayFromPath') }
  changeBridgeState(layer: PathfindLayerEnum, repaired: boolean): void { return untranslated('Pathfinder::changeBridgeState') }
  findBrokenBridge(locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null, bridgeID: ObjectID | null): boolean { return untranslated('Pathfinder::findBrokenBridge') }
  /** Set up for a new map. */
  newMap(): void {
    this.m_wallHeight = G.TheAI!.getAiData()!.m_wallHeight // may be updated by map.ini.
    const terrainExtent = new Region3D()
    G.TheTerrainLogic!.getMaximumPathfindExtent(terrainExtent)
    const bounds = new IRegion2D()
    bounds.lo.x = REAL_TO_INT_FLOOR(fround(terrainExtent.lo.x / PATHFIND_CELL_SIZE_F))
    bounds.hi.x = REAL_TO_INT_FLOOR(fround(terrainExtent.hi.x / PATHFIND_CELL_SIZE_F))
    bounds.lo.y = REAL_TO_INT_FLOOR(fround(terrainExtent.lo.y / PATHFIND_CELL_SIZE_F))
    bounds.hi.y = REAL_TO_INT_FLOOR(fround(terrainExtent.hi.y / PATHFIND_CELL_SIZE_F))
    bounds.hi.x--
    bounds.hi.y--
    let dataAllocated = false
    if (this.m_extent.hi.x === bounds.hi.x && this.m_extent.hi.y === bounds.hi.y) {
      if (this.m_blockOfMapCells !== null && this.m_map !== null) {
        dataAllocated = true
      }
    }
    // For map load from file, we have to call newMap twice to do sequencing issues.
    // so the second time through, dataAllocated==TRUE, so we skip the allocate.
    if (!dataAllocated) {
      this.m_extent.set(bounds)
      this.m_zoneManager.allocateBlocks(this.m_extent)
      // Allocate cells.
      this.m_blockOfMapCells = newCells((bounds.hi.x + 1) * (bounds.hi.y + 1))
      this.m_map = rowsOfCells(this.m_blockOfMapCells, bounds.hi.x + 1, bounds.hi.y + 1)
      for (let i = 0; i < PathfindLayerEnum.LAYER_LAST; i++) {
        if (!this.m_layers[i].isUnused()) {
          this.m_layers[i].allocateCells(this.m_extent)
        }
      }
      if (this.m_numWallPieces > 0) {
        this.m_layers[PathfindLayerEnum.LAYER_WALL].init(null, PathfindLayerEnum.LAYER_WALL)
        this.m_layers[PathfindLayerEnum.LAYER_WALL].allocateCellsForWallLayer(this.m_extent, this.m_wallPieces, this.m_numWallPieces)
      }
    }
    this.classifyMap()
    // Add existing objects.
    for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
      this.classifyObjectFootprint(obj, true)
    }

    this.m_isMapReady = true
  }
  getCell(layer: PathfindLayerEnum, x: number, y: number): PathfindCell | null {
    if (x >= this.m_extent.lo.x && x <= this.m_extent.hi.x && y >= this.m_extent.lo.y && y <= this.m_extent.hi.y) {
      let cell: PathfindCell | null = null
      if (layer > PathfindLayerEnum.LAYER_GROUND && layer <= PathfindLayerEnum.LAYER_LAST) {
        cell = this.m_layers[layer]!.getCell(x, y)
        if (cell) return cell
      }
      return this.m_map![x]![y]!
    } else {
      return null
    }
  }
  getCell_PathfindLayerEnum_Coord3D(layer: PathfindLayerEnum, pos: Coord3D | null): PathfindCell | null {
    const overflow = this.worldToCell(pos, worldCell)
    if (overflow) return null
    return this.getCell(layer, worldCell.x, worldCell.y)
  }
  getClippedCell(layer: PathfindLayerEnum, pos: Coord3D | null): PathfindCell | null {
    this.worldToCell(pos, worldCell)
    return this.getCell(layer, worldCell.x, worldCell.y)
  }
  clip(from: Coord3D | null, to: Coord3D | null): void { return untranslated('Pathfinder::clip') }
  worldToCell(pos: Coord3D | null, cell: ICoord2D | null): boolean {
    cell!.x = REAL_TO_INT_FLOOR(fround(pos!.x / PATHFIND_CELL_SIZE))
    cell!.y = REAL_TO_INT_FLOOR(fround(pos!.y / PATHFIND_CELL_SIZE))
    let overflow = false
    if (cell!.x < this.m_extent.lo.x) { overflow = true; cell!.x = this.m_extent.lo.x }
    if (cell!.y < this.m_extent.lo.y) { overflow = true; cell!.y = this.m_extent.lo.y }
    if (cell!.x > this.m_extent.hi.x) { overflow = true; cell!.x = this.m_extent.hi.x }
    if (cell!.y > this.m_extent.hi.y) { overflow = true; cell!.y = this.m_extent.hi.y }
    return overflow
  }
  getExtent(): ICoord2D { return this.m_extent.hi }
  /** Of the reference: after a crash that it has prevented, no cell keeps what only the broken search needed. Its message to the player and its sound are left out. */
  forceCleanCells(): void {
    PathfindCellInfo.forceCleanPathFindCellInfos()
    this.m_openList.reset()
    this.m_closedList.reset()

    for (let j = 0; j <= this.m_extent.hi.y; ++j) {
      for (let i = 0; i <= this.m_extent.hi.x; ++i) {
        const cell = this.m_map![i]![j]!
        // A cell that got no info could not give its obstacle back.
        if (cell.isObstructionInvalid()) {
          cell.clearObstruction()
        }
        if (cell.hasInfo()) {
          cell.releaseInfo()
        }
      }
    }
  }
  setIgnoreObstacleID(objID: ObjectID): void { this.m_ignoreObstacleID = objID }
  /** Return true if we can move onto this position */
  validMovementPosition(isCrusher: boolean, acceptableSurfaces: number, toCell: PathfindCell | null, fromCell: PathfindCell | null = null): boolean {
    if (toCell === null) return false

    // check if the destination cell is classified as an obstacle,
    // and we happen to be ignoring it
    if (toCell.isObstaclePresent(this.m_ignoreObstacleID)) return true

    if (isCrusher && toCell.isObstacleFence()) {
      return true
    }

    // check validity of destination cell
    const cellSurfaces = Pathfinder.validLocomotorSurfacesForCellType(toCell.getType())
    if ((cellSurfaces & acceptableSurfaces) === 0) return false

    return true
  }
  validMovementPosition_Bool_PathfindLayerEnum_LocomotorSet_Int_Int(isCrusher: boolean, layer: PathfindLayerEnum, locomotorSet: LocomotorSet, x: number, y: number): boolean {
    return this.validMovementPosition(isCrusher, locomotorSet.getValidSurfaces(), this.getCell(layer, x, y))
  }
  validMovementPosition_Bool_PathfindLayerEnum_LocomotorSet_Coord3D(isCrusher: boolean, layer: PathfindLayerEnum, locomotorSet: LocomotorSet, pos: Coord3D | null): boolean {
    const x = REAL_TO_INT(fround(pos!.x / PATHFIND_CELL_SIZE))
    const y = REAL_TO_INT(fround(pos!.y / PATHFIND_CELL_SIZE))

    return this.validMovementPosition_Bool_PathfindLayerEnum_LocomotorSet_Int_Int(isCrusher, layer, locomotorSet, x, y)
  }
  /** Return true if we can move onto this position */
  validMovementTerrain(layer: PathfindLayerEnum, locomotor: Locomotor | null, pos: Coord3D | null): boolean {
    const x = REAL_TO_INT_FLOOR(fround(pos!.x / PATHFIND_CELL_SIZE))
    const y = REAL_TO_INT_FLOOR(fround(pos!.y / PATHFIND_CELL_SIZE))

    const toCell = this.getCell(layer, x, y)

    if (toCell === null) return false
    if (toCell.getType() === PathfindCell_CellType.CELL_OBSTACLE) return true
    if (toCell.getType() === PathfindCell_CellType.CELL_IMPASSABLE) return true
    // A fault of the C++: it compares the layer with a type of cell, which is 0 here.
    if (toCell.getLayer() !== PathfindLayerEnum.LAYER_GROUND && toCell.getLayer() === PathfindCell_CellType.CELL_CLEAR) {
      return true
    }
    // check validity of destination cell
    const acceptableSurfaces = Pathfinder.validLocomotorSurfacesForCellType(toCell.getType())
    if ((locomotor!.getLegalSurfaces() & acceptableSurfaces) === 0) return false
    return true
  }
  chooseBestLocomotorForPosition(layer: PathfindLayerEnum, locomotorSet: LocomotorSet | null, pos: Coord3D | null): Locomotor | null {
    const x = REAL_TO_INT_FLOOR(fround(pos!.x / PATHFIND_CELL_SIZE))
    const y = REAL_TO_INT_FLOOR(fround(pos!.y / PATHFIND_CELL_SIZE))
    const cell = this.getCell(layer, x, y)
    // off the map? call it CELL_CLEAR...
    const celltype = cell ? cell.getType() : PathfindCell_CellType.CELL_CLEAR

    const acceptableSurfaces = Pathfinder.validLocomotorSurfacesForCellType(celltype)
    return locomotorSet!.findLocomotor(acceptableSurfaces)
  }
  isViewBlockedByObstacle(obj: Object | null, objOther: Object | null): boolean { return untranslated('Pathfinder::isViewBlockedByObstacle') }
  isAttackViewBlockedByObstacle(obj: Object | null, attackerPos: Coord3D, victim: Object | null, victimPos: Coord3D): boolean { return untranslated('Pathfinder::isAttackViewBlockedByObstacle') }
  isLinePassable(obj: Object | null, acceptableSurfaces: number, layer: PathfindLayerEnum, startWorld: Coord3D, endWorld: Coord3D, blocked: boolean, allowPinched: boolean): boolean { return untranslated('Pathfinder::isLinePassable') }
  moveAlliesAwayFromDestination(obj: Object | null, destination: Coord3D): void { return untranslated('Pathfinder::moveAlliesAwayFromDestination') }
  isGroundPathPassable(isCrusher: boolean, startWorld: Coord3D, startLayer: PathfindLayerEnum, endWorld: Coord3D, pathDiameter: number): boolean { return untranslated('Pathfinder::isGroundPathPassable') }
  getDebugPathPosition(): Coord3D { return this.debugPathPos }
  setDebugPathPosition(pos: Coord3D | null): void { this.debugPathPos.set(pos!) }
  getDebugPath(): Path | null { return this.debugPath }
  setDebugPath(debugpath: Path | null): void { return untranslated('Pathfinder::setDebugPath') }
  /** Releases the cells on the open & closed lists. */
  cleanOpenAndClosedLists(): void {
    let count = 0
    if (!this.m_openList.empty()) {
      count += PathfindCell.releaseOpenList(this.m_openList)
      this.m_openList.reset()
    }

    // Where the original crashes, releaseOpenList and releaseClosedList ask for this. It is a repair of the reference.
    if (AIPathfind.s_forceCleanCells) {
      this.forceCleanCells()
      AIPathfind.s_forceCleanCells = false
    }

    if (!this.m_closedList.empty()) {
      count += PathfindCell.releaseClosedList(this.m_closedList)
      this.m_closedList.reset()
    }

    if (AIPathfind.s_forceCleanCells) {
      this.forceCleanCells()
      AIPathfind.s_forceCleanCells = false
    }

    this.m_cumulativeCellsAllocated += count
  }
  /**
   * Find an unoccupied spot for a unit to move to.
   * Returns false if there are no spots available within a reasonable radius.
   */
  adjustDestination(obj: Object | null, locomotorSet: LocomotorSet, dest: Coord3D | null, groupDest: Coord3D | null = null): boolean {
    if (obj!.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
      return true // missiles can go wherever they want to. jba.
    }

    let isHuman = true
    if (obj && obj.getControllingPlayer() && (obj.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER)) {
      isHuman = false // computer gets to cheat.
    }
    this.getRadiusAndCenter(obj, radiusOfUnit, centerOfUnit)
    const iRadius = radiusOfUnit.value
    const center = centerOfUnit.value
    const cell = snapCell
    const adjustDest = snapDest.set(dest!)
    if (!center) {
      adjustDest.x = fround(adjustDest.x + PATHFIND_CELL_SIZE_F / 2)
      adjustDest.y = fround(adjustDest.y + PATHFIND_CELL_SIZE_F / 2)
    }
    this.worldToCell(adjustDest, cell)
    let layer = G.TheTerrainLogic!.getLayerForDestination(dest)
    if (groupDest) {
      layer = G.TheTerrainLogic!.getLayerForDestination(groupDest)
    }

    this.m_tightenPathCoords.zero()

    const MAX_CELLS_TO_TRY = 400
    let limit = MAX_CELLS_TO_TRY
    let i = cell.x
    let j = cell.y
    if (this.checkForAdjust(obj, locomotorSet, isHuman, i, j, layer, iRadius, center, dest, groupDest)) {
      return true
    }

    let delta = 1
    while (limit > 0) {
      for (let count = delta; count > 0; count--) {
        i++
        limit--
        if (this.checkForAdjust(obj, locomotorSet, isHuman, i, j, layer, iRadius, center, dest, groupDest)) {
          return true
        }
      }
      for (let count = delta; count > 0; count--) {
        j++
        limit--
        if (this.checkForAdjust(obj, locomotorSet, isHuman, i, j, layer, iRadius, center, dest, groupDest)) {
          return true
        }
      }
      delta++
      for (let count = delta; count > 0; count--) {
        i--
        limit--
        if (this.checkForAdjust(obj, locomotorSet, isHuman, i, j, layer, iRadius, center, dest, groupDest)) {
          return true
        }
      }
      for (let count = delta; count > 0; count--) {
        j--
        limit--
        if (this.checkForAdjust(obj, locomotorSet, isHuman, i, j, layer, iRadius, center, dest, groupDest)) {
          return true
        }
      }
      delta++
    }
    if (groupDest) {
      // Didn't work, so just do simple adjust.
      return this.adjustDestination(obj, locomotorSet, dest, null)
    }
    return false
  }
  /**
   * Find an unoccupied spot for a unit to land at.
   * Returns false if there are no spots available within a reasonable radius.
   */
  adjustToLandingDestination(obj: Object | null, dest: Coord3D | null): boolean {
    this.getRadiusAndCenter(obj, radiusOfUnit, centerOfUnit)
    const iRadius = radiusOfUnit.value
    const center = centerOfUnit.value
    const cell = snapCell
    const adjustDest = snapDest.set(dest!)

    const extent = landingExtent
    G.TheTerrainLogic!.getMaximumPathfindExtent(extent)
    // If the object is off the map & the goal is off the map, it is a scripted setup, so just
    // go to the dest.
    if (!extent.isInRegionNoZ(dest!)) {
      if (!extent.isInRegionNoZ(obj!.getPosition()!)) {
        return true
      }
    }

    if (!center) {
      adjustDest.x = fround(adjustDest.x + PATHFIND_CELL_SIZE_F / 2)
      adjustDest.y = fround(adjustDest.y + PATHFIND_CELL_SIZE_F / 2)
    }
    this.worldToCell(adjustDest, cell)

    const MAX_CELLS_TO_TRY = 400
    let limit = MAX_CELLS_TO_TRY
    let i = cell.x
    let j = cell.y
    const layer = G.TheTerrainLogic!.getLayerForDestination(dest)
    if (this.checkForLanding(i, j, layer, iRadius, center, dest)) {
      return true
    }

    let delta = 1
    while (limit > 0) {
      for (let count = delta; count > 0; count--) {
        i++
        limit--
        if (this.checkForLanding(i, j, layer, iRadius, center, dest)) {
          return true
        }
      }
      for (let count = delta; count > 0; count--) {
        j++
        limit--
        if (this.checkForLanding(i, j, layer, iRadius, center, dest)) {
          return true
        }
      }
      delta++
      for (let count = delta; count > 0; count--) {
        i--
        limit--
        if (this.checkForLanding(i, j, layer, iRadius, center, dest)) {
          return true
        }
      }
      for (let count = delta; count > 0; count--) {
        j--
        limit--
        if (this.checkForLanding(i, j, layer, iRadius, center, dest)) {
          return true
        }
      }
      delta++
    }
    return false
  }
  /**
   * Find an unoccupied spot for a unit to move to that can fire at victim.
   * Returns false if there are no spots available within a reasonable radius.
   */
  adjustTargetDestination(obj: Object | null, target: Object | null, targetPos: Coord3D | null, weapon: Weapon | null, dest: Coord3D | null): boolean {
    this.getRadiusAndCenter(obj, radiusOfUnit, centerOfUnit)
    const iRadius = radiusOfUnit.value
    const center = centerOfUnit.value
    const cell = snapCell
    const adjustDest = snapDest.set(dest!)
    if (!center) {
      adjustDest.x = fround(adjustDest.x + PATHFIND_CELL_SIZE_F / 2)
      adjustDest.y = fround(adjustDest.y + PATHFIND_CELL_SIZE_F / 2)
    }
    if (this.worldToCell(adjustDest, cell)) {
      return false // outside of bounds.
    }
    const MAX_CELLS_TO_TRY = 400
    let limit = MAX_CELLS_TO_TRY
    let i = cell.x
    let j = cell.y
    if (this.checkForTarget(obj, i, j, weapon, target, targetPos, iRadius, center, dest)) {
      return true
    }

    let delta = 1
    while (limit > 0) {
      for (let count = delta; count > 0; count--) {
        i++
        limit--
        if (this.checkForTarget(obj, i, j, weapon, target, targetPos, iRadius, center, dest)) {
          return true
        }
      }
      for (let count = delta; count > 0; count--) {
        j++
        limit--
        if (this.checkForTarget(obj, i, j, weapon, target, targetPos, iRadius, center, dest)) {
          return true
        }
      }
      delta++
      for (let count = delta; count > 0; count--) {
        i--
        limit--
        if (this.checkForTarget(obj, i, j, weapon, target, targetPos, iRadius, center, dest)) {
          return true
        }
      }
      for (let count = delta; count > 0; count--) {
        j--
        limit--
        if (this.checkForTarget(obj, i, j, weapon, target, targetPos, iRadius, center, dest)) {
          return true
        }
      }
      delta++
    }
    return false
  }
  adjustToPossibleDestination(obj: Object | null, locomotorSet: LocomotorSet, dest: Coord3D | null): boolean { return untranslated('Pathfinder::adjustToPossibleDestination') }
  /** Snaps the current position to it's grid location. */
  snapPosition(obj: Object | null, pos: Coord3D | null): void {
    this.getRadiusAndCenter(obj, radiusOfUnit, centerOfUnit)
    const center = centerOfUnit.value
    const cell = snapCell
    const adjustDest = snapDest.set(pos!)
    if (!center) {
      adjustDest.x = fround(adjustDest.x + PATHFIND_CELL_SIZE_F / 2)
      adjustDest.y = fround(adjustDest.y + PATHFIND_CELL_SIZE_F / 2)
    }
    this.worldToCell(adjustDest, cell)
    this.adjustCoordToCell(cell.x, cell.y, center, pos!, PathfindLayerEnum.LAYER_GROUND)
  }
  /** Adjusts a goal position to the center of it's cell. */
  snapClosestGoalPosition(obj: Object | null, pos: Coord3D | null): void {
    this.getRadiusAndCenter(obj, radiusOfUnit, centerOfUnit)
    const iRadius = radiusOfUnit.value
    const center = centerOfUnit.value
    const cell = snapCell
    const adjustDest = snapDest.set(pos!)
    if (!center) {
      adjustDest.x = fround(adjustDest.x + PATHFIND_CELL_SIZE_F / 2)
      adjustDest.y = fround(adjustDest.y + PATHFIND_CELL_SIZE_F / 2)
    }
    const layer = G.TheTerrainLogic!.getLayerForDestination(pos)
    this.worldToCell(adjustDest, cell)
    this.adjustCoordToCell(cell.x, cell.y, center, pos!, PathfindLayerEnum.LAYER_GROUND)
    if (this.checkDestination(obj, cell.x, cell.y, layer, iRadius, center)) {
      return
    }

    // Try adjusting by 1.
    for (let i = cell.x - 1; i < cell.x + 2; i++) {
      for (let j = cell.y - 1; j < cell.y + 2; j++) {
        if (this.checkDestination(obj, i, j, layer, iRadius, center)) {
          this.adjustCoordToCell(i, j, center, pos!, layer)
          return
        }
      }
    }
    if (iRadius === 0) {
      // Try to find an unoccupied cell.
      for (let i = cell.x - 1; i < cell.x + 2; i++) {
        for (let j = cell.y - 1; j < cell.y + 2; j++) {
          const newCell = this.getCell(layer, i, j)
          if (newCell) {
            if (newCell.getGoalUnit() === ObjectID.INVALID_ID || newCell.getGoalUnit() === obj!.getID()) {
              this.adjustCoordToCell(i, j, center, pos!, layer)
              return
            }
          }
        }
      }
      // Try to find an unoccupied cell.
      for (let i = cell.x - 1; i < cell.x + 2; i++) {
        for (let j = cell.y - 1; j < cell.y + 2; j++) {
          const newCell = this.getCell(layer, i, j)
          if (newCell) {
            if (newCell.getFlags() !== PathfindCell_CellFlags.UNIT_PRESENT_FIXED) {
              this.adjustCoordToCell(i, j, center, pos!, layer)
              return
            }
          }
        }
      }
    }
  }
  /** Returns coordinates of goal. */
  goalPosition(obj: Object | null, pos: Coord3D | null): boolean {
    const ai = obj!.getAIUpdateInterface()
    if (!ai) return false // only consider ai objects.
    this.getRadiusAndCenter(obj, radiusOfUnit, centerOfUnit)
    const center = centerOfUnit.value
    const cell = snapCell.set(ai.getPathfindGoalCell()!)
    pos!.zero()
    if (cell.x < 0 || cell.y < 0) return false
    this.adjustCoordToCell(cell.x, cell.y, center, pos!, PathfindLayerEnum.LAYER_GROUND)
    return true
  }
  /** Adds a bridge & returns the layer. */
  addBridge(theBridge: Bridge | null): PathfindLayerEnum {
    let layer = PathfindLayerEnum.LAYER_GROUND + 1
    while (layer <= PathfindLayerEnum.LAYER_WALL) {
      if (this.m_layers[layer].isUnused()) {
        if (this.m_layers[layer].init(theBridge, layer)) {
          return layer
        }
        return PathfindLayerEnum.LAYER_GROUND // failed to init, usually cause off of the map.  jba.
      }
      layer++
    }
    return PathfindLayerEnum.LAYER_GROUND
  }
  /** Adds a piece of a wall. */
  addWallPiece(wallPiece: Object | null): void {
    if (this.m_numWallPieces < MAX_WALL_PIECES - 1) {
      this.m_wallPieces[this.m_numWallPieces] = wallPiece!.getID()
      this.m_numWallPieces++
    }
  }
  /** Removes a piece of a wall */
  removeWallPiece(wallPiece: Object | null): void {
    // sanity
    if (wallPiece === null) return

    // find entry
    for (let i = 0; i < this.m_numWallPieces; ++i) {
      // match by id
      if (this.m_wallPieces[i] === wallPiece.getID()) {
        // put the last id in the wall piece array here
        this.m_wallPieces[i] = this.m_wallPieces[this.m_numWallPieces - 1]

        // we now have one less entry
        this.m_numWallPieces--

        // all done
        return
      }
    }
  }
  getWallHeight(): number { return this.m_wallHeight }
  /** Checks if a point is on the wall. */
  isPointOnWall(pos: Coord3D | null): boolean {
    if (this.m_numWallPieces === 0) return false
    if (this.m_layers[PathfindLayerEnum.LAYER_WALL].isUnused()) return false
    const layer = PathfindLayerEnum.LAYER_WALL
    const cell = this.getCell_PathfindLayerEnum_Coord3D(layer, pos)
    // make sure the layer matches, since getCell can return ground layer cells if the pos is 'off' the bridge/wall
    if (cell && cell.getLayer() === layer) {
      if (cell.getType() === PathfindCell_CellType.CELL_CLEAR) {
        return true
      }
    }
    return false
  }
  /** Updates an object's layer, making sure the object is actually on the bridge first. */
  updateLayer(obj: Object | null, layer: PathfindLayerEnum): void {
    if (layer !== PathfindLayerEnum.LAYER_GROUND) {
      if (!G.TheTerrainLogic!.objectInteractsWithBridgeLayer(obj, layer)) {
        layer = PathfindLayerEnum.LAYER_GROUND
      }
    }
    obj!.setLayer(layer)
  }
  /**
   * Classify the given map cell as WATER, CLIFF, etc.
   * Note that this does NOT classify cells as OBSTACLES.
   * OBSTACLE cells are classified only via objects.
   */
  static classifyMapCell(i: number, j: number, cell: PathfindCell): void {
    const topLeftCorner = cellTopLeft
    const bottomRightCorner = cellBottomRight

    const hasObstacle = (cell.getType() === PathfindCell_CellType.CELL_OBSTACLE)

    topLeftCorner.y = fround(j * PATHFIND_CELL_SIZE_F)
    bottomRightCorner.y = fround(topLeftCorner.y + PATHFIND_CELL_SIZE_F)

    topLeftCorner.x = fround(i * PATHFIND_CELL_SIZE_F)
    bottomRightCorner.x = fround(topLeftCorner.x + PATHFIND_CELL_SIZE_F)

    cell.setPinched(false)

    let type: PathfindCell_CellType = PathfindCell_CellType.CELL_CLEAR
    if (G.TheTerrainLogic!.isCliffCell(topLeftCorner.x, topLeftCorner.y)) {
      type = PathfindCell_CellType.CELL_CLIFF
    }

    //
    // If any corners are underwater, this is a water cell
    //
    if (G.TheTerrainLogic!.isUnderwater(topLeftCorner.x, topLeftCorner.y)) type = PathfindCell_CellType.CELL_WATER
    if (G.TheTerrainLogic!.isUnderwater(topLeftCorner.x, bottomRightCorner.y)) type = PathfindCell_CellType.CELL_WATER
    if (G.TheTerrainLogic!.isUnderwater(bottomRightCorner.x, bottomRightCorner.y)) type = PathfindCell_CellType.CELL_WATER
    if (G.TheTerrainLogic!.isUnderwater(bottomRightCorner.x, topLeftCorner.y)) type = PathfindCell_CellType.CELL_WATER

    if (hasObstacle) {
      type = PathfindCell_CellType.CELL_OBSTACLE
    }
    cell.setType(type)
    cell.releaseInfo()
  }
  clearCellForDiameter(crusher: boolean, cellX: number, cellY: number, layer: PathfindLayerEnum, pathDiameter: number): number { return untranslated('Pathfinder::clearCellForDiameter') }
  internalFindPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null): Path | null { return untranslated('Pathfinder::internalFindPath') }
  findHierarchicalPath(isHuman: boolean, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null, crusher: boolean): Path | null { return untranslated('Pathfinder::findHierarchicalPath') }
  findClosestHierarchicalPath(isHuman: boolean, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null, crusher: boolean): Path | null { return untranslated('Pathfinder::findClosestHierarchicalPath') }
  internal_findHierarchicalPath(isHuman: boolean, locomotorSurface: number, from: Coord3D | null, to: Coord3D | null, crusher: boolean, closestOK: boolean): Path | null { return untranslated('Pathfinder::internal_findHierarchicalPath') }
  processHierarchicalCell(scanCell: ICoord2D, deltaPathfindCell: ICoord2D, parentCell: PathfindCell | null, goalCell: PathfindCell | null, parentZone: number, examinedZones: number | null, numExZones: Ref<number>, crusher: boolean, cellCount: Ref<number>): void { return untranslated('Pathfinder::processHierarchicalCell') }
  checkForAdjust(obj: Object | null, locomotorSet: LocomotorSet, isHuman: boolean, cellX: number, cellY: number, layer: PathfindLayerEnum, iRadius: number, center: boolean, dest: Coord3D | null, groupDest: Coord3D | null): boolean {
    const cellP = this.getCell(layer, cellX, cellY)
    if (cellP === null) return false
    if (cellP && cellP.getType() === PathfindCell_CellType.CELL_CLIFF) {
      return false // no final destinations on cliffs.
    }
    if (isHuman) {
      // check if new cell is in logical map.	(computer can move off logical map)
      if (cellX < this.m_logicalExtent.lo.x ||
          cellY < this.m_logicalExtent.lo.y ||
          cellX > this.m_logicalExtent.hi.x ||
          cellY > this.m_logicalExtent.hi.y) return false
    }
    if (this.checkDestination(obj, cellX, cellY, layer, iRadius, center)) {
      const adjustDest = new Coord3D() // tightenPath comes back to this function, so nothing at the level of the file
      this.adjustCoordToCell(cellX, cellY, center, adjustDest, cellP.getLayer())
      let adjustedPathExists: boolean
      if (obj!.isKindOf(KindOfType.KINDOF_AIRCRAFT)) {
        adjustedPathExists = true
      } else {
        // The last of these calls leaves m_tightenPathCoords, so they stand in the order of the reference. Electronic Arts asks for obj to adjustDest before dest to adjustDest.
        this.m_tightenPathInitMode = groupDest ? Pathfinder_TightenPathInitMode_BridgeHeight : Pathfinder_TightenPathInitMode_None

        const pathExists = this.clientSafeQuickDoesPathExist(locomotorSet, obj!.getPosition(), dest)
        if (!pathExists && this.clientSafeQuickDoesPathExist(locomotorSet, dest, adjustDest)) {
          adjustedPathExists = true
        } else {
          adjustedPathExists = this.clientSafeQuickDoesPathExist(locomotorSet, obj!.getPosition(), adjustDest)
        }

        this.m_tightenPathInitMode = Pathfinder_TightenPathInitMode_None
      }
      if (adjustedPathExists) {
        if (groupDest) {
          this.tightenPath(obj, locomotorSet, adjustDest, groupDest)
          // Check to see if it is a long way to get to the adjusted destination.
          const cost = this.checkPathCost(obj, locomotorSet, groupDest, adjustDest)
          const dx = IABS(toInt(fround(groupDest.x - adjustDest.x)))
          const dy = IABS(toInt(fround(groupDest.y - adjustDest.y)))
          if (fround(fround(1.4) * (dx + dy)) < cost) {
            return false
          }
        }
        dest!.set(adjustDest)
        return true
      }
    }
    return false
  }
  checkForLanding(cellX: number, cellY: number, layer: PathfindLayerEnum, iRadius: number, center: boolean, dest: Coord3D | null): boolean {
    const cellP = this.getCell(layer, cellX, cellY)
    if (cellP === null) return false
    switch (cellP.getType()) {
      case PathfindCell_CellType.CELL_CLIFF:
      case PathfindCell_CellType.CELL_WATER:
      case PathfindCell_CellType.CELL_IMPASSABLE:
        return false // no final destinations on cliffs, water, etc.
    }
    if (this.checkDestination(null, cellX, cellY, layer, iRadius, center)) {
      const adjustDest = checkedDest
      this.adjustCoordToCell(cellX, cellY, center, adjustDest, cellP.getLayer())
      dest!.set(adjustDest)
      return true
    }
    return false
  }
  checkForTarget(obj: Object | null, cellX: number, cellY: number, weapon: Weapon | null, victim: Object | null, victimPos: Coord3D | null, iRadius: number, center: boolean, dest: Coord3D | null): boolean {
    if (this.checkDestination(obj, cellX, cellY, PathfindLayerEnum.LAYER_GROUND, iRadius, center)) {
      const adjustDest = checkedDest
      this.adjustCoordToCell(cellX, cellY, center, adjustDest, PathfindLayerEnum.LAYER_GROUND)
      if (weapon!.isGoalPosWithinAttackRange(obj, adjustDest, victim, victimPos)) {
        dest!.set(adjustDest)
        return true
      }
    }
    return false
  }
  checkForPossible(isCrusher: boolean, fromZone: number, center: boolean, locomotorSet: LocomotorSet, cellX: number, cellY: number, layer: PathfindLayerEnum, dest: Coord3D | null, startingInObstacle: boolean): boolean {
    const goalCell = this.getCell(layer, cellX, cellY)
    if (!goalCell) return false
    if (IS_IMPASSABLE(goalCell.getType())) return false
    let zone2 = this.m_zoneManager.getEffectiveZone(locomotorSet.getValidSurfaces(), isCrusher, goalCell.getZone())
    if (startingInObstacle) {
      zone2 = this.m_zoneManager.getEffectiveTerrainZone(zone2)
    }
    if (fromZone === zone2) {
      this.adjustCoordToCell(cellX, cellY, center, dest!, layer)
      return true
    }
    return false
  }
  getRadiusAndCenter(obj: Object | null, iRadius: Ref<number>, center: Ref<boolean>): void { return untranslated('Pathfinder::getRadiusAndCenter') }
  adjustCoordToCell(cellX: number, cellY: number, centerInCell: boolean, pos: Coord3D, layer: PathfindLayerEnum): void { return untranslated('Pathfinder::adjustCoordToCell') }
  /**
   * Checks to see if obj can occupy the pathfind cell at x,y.
   * Returns false if there is another unit's goal already there.
   * Assumes your locomotor already said you can go there.
   */
  checkDestination(obj: Object | null, cellX: number, cellY: number, layer: PathfindLayerEnum, iRadius: number, centerInCell: boolean): boolean {
    // If obj==NULL, means we are checking for any ground units present.  jba.
    let numCellsAbove = iRadius
    if (centerInCell) numCellsAbove++
    let checkForAircraft = false
    let ignoreId: ObjectID = ObjectID.INVALID_ID
    let objID: ObjectID = ObjectID.INVALID_ID
    if (obj && obj.getAIUpdateInterface()) {
      ignoreId = obj.getAIUpdateInterface()!.getIgnoredObstacleID()
      checkForAircraft = obj.getAI()!.isAircraftThatAdjustsDestination()
      objID = obj.getID()
    }
    for (let i = cellX - iRadius; i < cellX + numCellsAbove; i++) {
      for (let j = cellY - iRadius; j < cellY + numCellsAbove; j++) {
        const cell = this.getCell(layer, i, j)
        if (cell) {
          if (checkForAircraft) {
            if (!cell.isAircraftGoal()) continue
            if (cell.getGoalAircraft() === objID) continue
            return false
          }
          if (cell.getType() === PathfindCell_CellType.CELL_OBSTACLE) {
            if (cell.isObstaclePresent(ignoreId)) continue
            return false
          }
          if (IS_IMPASSABLE(cell.getType())) {
            return false
          }
          if (cell.getFlags() === PathfindCell_CellFlags.NO_UNITS) {
            continue // Nobody is here, so it's ok.
          }
          const goalUnitID = cell.getGoalUnit()
          if (goalUnitID === objID) {
            continue // we got it.
          } else if (ignoreId === goalUnitID) {
            continue // we are ignoring it.
          } else if (goalUnitID !== ObjectID.INVALID_ID) {
            if (obj === null) {
              return false
            }
            const unit = G.TheGameLogic!.findObjectByID(goalUnitID)
            if (unit) {
              // order matters: we want to know if I consider it to be an ally, not vice versa
              if (obj.getRelationship(unit) === Relationship.ALLIES) {
                return false // Don't usurp your allies goals.  jba.
              }
              if (cell.getFlags() === PathfindCell_CellFlags.UNIT_PRESENT_FIXED) {
                const canCrush = obj.canCrushOrSquish(unit, CrushSquishTestType.TEST_CRUSH_OR_SQUISH)
                if (!canCrush) {
                  return false // Don't move to an occupied cell.
                }
              }
            }
          }
        } else {
          return false // off the map, so can't place here.
        }
      }
    }

    return true
  }
  /**
   * Checks to see if obj can move through the pathfind cell at x,y.
   * Returns false if there are other units already there.
   * Assumes your locomotor already said you can go there.
   */
  checkForMovement(obj: Object | null, info: TCheckMovementInfo): boolean {
    info.allyFixedCount = 0
    info.allyMoving = false
    info.allyGoal = false
    info.enemyFixed = false

    const maxAlly = 5
    const allies = movementAllies
    let numAlly = 0

    if (!obj) return true // not object can move there.
    let ignoreId: ObjectID = ObjectID.INVALID_ID
    if (obj.getAIUpdateInterface()) {
      ignoreId = obj.getAIUpdateInterface()!.getIgnoredObstacleID()
    }

    let numCellsAbove = info.radius
    if (info.centerInCell) numCellsAbove++
    for (let i = info.cell.x - info.radius; i < info.cell.x + numCellsAbove; i++) {
      for (let j = info.cell.y - info.radius; j < info.cell.y + numCellsAbove; j++) {
        const cell = this.getCell(info.layer, i, j)
        if (cell) {
          const flags = cell.getFlags()
          const posUnit = cell.getPosUnit()
          if ((flags === PathfindCell_CellFlags.UNIT_GOAL) || (flags === PathfindCell_CellFlags.UNIT_GOAL_OTHER_MOVING)) {
            info.allyGoal = true
          }
          if (flags === PathfindCell_CellFlags.NO_UNITS) {
            continue // Nobody is here, so it's ok.
          } else if (posUnit === obj.getID()) {
            continue // we got it.
          } else if (posUnit === ignoreId) {
            continue // we are ignoring this one.
          } else {
            let check = false
            let unit: Object | null = null
            if (flags === PathfindCell_CellFlags.UNIT_PRESENT_MOVING || flags === PathfindCell_CellFlags.UNIT_GOAL_OTHER_MOVING) {
              unit = G.TheGameLogic!.findObjectByID(posUnit)
              // order matters: we want to know if I consider it to be an ally, not vice versa
              if (unit && obj.getRelationship(unit) === Relationship.ALLIES) {
                info.allyMoving = true
              }
              if (info.considerTransient) {
                check = true
              }
            }
            if (flags === PathfindCell_CellFlags.UNIT_PRESENT_FIXED) {
              check = true
              unit = G.TheGameLogic!.findObjectByID(posUnit)
            }
            if (check && unit !== null) {
              if (obj.getAIUpdateInterface() && obj.getAIUpdateInterface()!.getIgnoredObstacleID() === unit.getID()) {
                // Don't check if it's the ignored obstacle.
                check = false
              }
            }
            if (check && unit) {
              if (obj.isKindOf(KindOfType.KINDOF_INFANTRY) && unit.isKindOf(KindOfType.KINDOF_INFANTRY)) {
                // Infantry can run through infantry.
                continue
              }
              // See if it is an ally.
              // order matters: we want to know if I consider it to be an ally, not vice versa
              if (obj.getRelationship(unit) === Relationship.ALLIES) {
                if (!unit.getAIUpdateInterface()) {
                  return false // can't path through not-idle units.
                }
                let found = false
                for (let k = 0; k < numAlly; k++) {
                  if (allies[k] === unit.getID()) {
                    found = true
                  }
                }
                if (!found) {
                  info.allyFixedCount++
                  if (numAlly < maxAlly) {
                    allies[numAlly] = unit.getID()
                    numAlly++
                  }
                }
              } else {
                const canCrush = obj.canCrushOrSquish(unit, CrushSquishTestType.TEST_CRUSH_OR_SQUISH)
                if (!canCrush) {
                  info.enemyFixed = true
                }
              }
            }
          }
        } else {
          return false // off the map, so can't place here.
        }
      }
    }
    return true
  }
  segmentIntersectsTallBuilding(curNode: PathNode | null, nextNode: PathNode | null, ignoreBuilding: ObjectID, insertPos1: Coord3D | null, insertPos2: Coord3D | null, insertPos3: Coord3D | null): boolean { return untranslated('Pathfinder::segmentIntersectsTallBuilding') }
  circleClipsTallBuilding(from: Coord3D | null, to: Coord3D | null, radius: number, ignoreBuilding: ObjectID, adjustTo: Coord3D | null): boolean { return untranslated('Pathfinder::circleClipsTallBuilding') }
  examineNeighboringCells(parentCell: PathfindCell | null, goalCell: PathfindCell | null, locomotorSet: LocomotorSet, isHumanPlayer: boolean, centerInCell: boolean, radius: number, startCellNdx: ICoord2D, obj: Object | null, attackDistance: number): number { return untranslated('Pathfinder::examineNeighboringCells') }
  pathDestination(obj: Object | null, locomotorSet: LocomotorSet, dest: Coord3D | null, layer: PathfindLayerEnum, groupDest: Coord3D | null): boolean { return untranslated('Pathfinder::pathDestination') }
  checkPathCost(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null): number { return untranslated('Pathfinder::checkPathCost') }
  tightenPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null): void { return untranslated('Pathfinder::tightenPath') }
  iterateCellsAlongLine(startWorld: Coord3D, endWorld: Coord3D, layer: PathfindLayerEnum, proc: ((...args: any[]) => any) | null, userData: void | null): number { return untranslated('Pathfinder::iterateCellsAlongLine') }
  iterateCellsAlongLine_ICoord2D_ICoord2D_PathfindLayerEnum_CellAlongLineProc_void(start: ICoord2D, end: ICoord2D, layer: PathfindLayerEnum, proc: ((...args: any[]) => any) | null, userData: void | null): number { return untranslated('Pathfinder::iterateCellsAlongLine(const ICoord2D &, const ICoord2D &, PathfindLayerEnum, CellAlongLineProc, void *)') }
  static linePassableCallback(pathfinder: Pathfinder | null, from: PathfindCell | null, to: PathfindCell | null, to_x: number, to_y: number, userData: void | null): number { return untranslated('Pathfinder::linePassableCallback') }
  static groundPathPassableCallback(pathfinder: Pathfinder | null, from: PathfindCell | null, to: PathfindCell | null, to_x: number, to_y: number, userData: void | null): number { return untranslated('Pathfinder::groundPathPassableCallback') }
  static lineBlockedByObstacleCallback(pathfinder: Pathfinder | null, from: PathfindCell | null, to: PathfindCell | null, to_x: number, to_y: number, userData: void | null): number { return untranslated('Pathfinder::lineBlockedByObstacleCallback') }
  static tightenPathCallback(pathfinder: Pathfinder | null, from: PathfindCell | null, to: PathfindCell | null, to_x: number, to_y: number, userData: void | null): number { return untranslated('Pathfinder::tightenPathCallback') }
  static attackBlockedByObstacleCallback(pathfinder: Pathfinder | null, from: PathfindCell | null, to: PathfindCell | null, to_x: number, to_y: number, userData: void | null): number { return untranslated('Pathfinder::attackBlockedByObstacleCallback') }
  static examineCellsCallback(pathfinder: Pathfinder | null, from: PathfindCell | null, to: PathfindCell | null, to_x: number, to_y: number, userData: void | null): number { return untranslated('Pathfinder::examineCellsCallback') }
  static groundCellsCallback(pathfinder: Pathfinder | null, from: PathfindCell | null, to: PathfindCell | null, to_x: number, to_y: number, userData: void | null): number { return untranslated('Pathfinder::groundCellsCallback') }
  static moveAlliesDestinationCallback(pathfinder: Pathfinder | null, from: PathfindCell | null, to: PathfindCell | null, to_x: number, to_y: number, userData: void | null): number { return untranslated('Pathfinder::moveAlliesDestinationCallback') }
  static segmentIntersectsBuildingCallback(pathfinder: Pathfinder | null, from: PathfindCell | null, to: PathfindCell | null, to_x: number, to_y: number, userData: void | null): number { return untranslated('Pathfinder::segmentIntersectsBuildingCallback') }
  /** Classify all cells in grid as obstacles, etc. */
  classifyMap(): void {
    const map = this.m_map!
    const extent = this.m_extent

    // for now, sample cell corners and classify cell accordingly
    for (let j = extent.lo.y; j <= extent.hi.y; j++) {
      for (let i = extent.lo.x; i <= extent.hi.x; i++) {
        Pathfinder.classifyMapCell(i, j, map[i][j])
      }
    }
    // Expand all cliff cells one step (mark pinched)
    for (let j = extent.lo.y; j <= extent.hi.y; j++) {
      for (let i = extent.lo.x; i <= extent.hi.x; i++) {
        if (map[i][j].getType() & PathfindCell_CellType.CELL_CLIFF) {
          for (let k = i - 1; k < i + 2; k++) {
            if (k < extent.lo.x || k > extent.hi.x) continue
            for (let l = j - 1; l < j + 2; l++) {
              if (l < extent.lo.y || l > extent.hi.y) continue
              if (map[k][l].getType() === PathfindCell_CellType.CELL_CLEAR) {
                map[k][l].setPinched(true)
              }
            }
          }
        }
      }
    }
    // Convert pinched to cliff.
    for (let j = extent.lo.y; j <= extent.hi.y; j++) {
      for (let i = extent.lo.x; i <= extent.hi.x; i++) {
        if (map[i][j].getPinched()) {
          if (map[i][j].getType() === PathfindCell_CellType.CELL_CLEAR) {
            map[i][j].setType(PathfindCell_CellType.CELL_CLIFF)
          }
        }
      }
    }
    // Add a border of pinched cells to cliffs.
    for (let j = extent.lo.y; j <= extent.hi.y; j++) {
      for (let i = extent.lo.x; i <= extent.hi.x; i++) {
        if (map[i][j].getType() & PathfindCell_CellType.CELL_CLIFF) {
          for (let k = i - 1; k < i + 2; k++) {
            if (k < extent.lo.x || k > extent.hi.x) continue
            for (let l = j - 1; l < j + 2; l++) {
              if (l < extent.lo.y || l > extent.hi.y) continue
              if (map[k][l].getType() === PathfindCell_CellType.CELL_CLEAR) {
                map[k][l].setPinched(true)
              }
            }
          }
        }
      }
    }
    for (let i = 0; i < PathfindLayerEnum.LAYER_LAST; i++) {
      if (!this.m_layers[i].isUnused()) {
        this.m_layers[i].classifyCells()
      }
    }
    if (!this.m_layers[PathfindLayerEnum.LAYER_WALL].isUnused()) {
      this.m_layers[PathfindLayerEnum.LAYER_WALL].classifyWallCells(this.m_wallPieces, this.m_numWallPieces)
    }
    this.m_zoneManager.calculateZones(map, this.m_layers, extent)
  }
  /**
   * Classify the cells under the given object
   * If 'insert' is true, object is being added
   * If 'insert' is false, object is being removed
   */
  classifyObjectFootprint(obj: Object | null, insert: boolean): void {
    obj = obj!
    if (obj.isKindOf(KindOfType.KINDOF_MINE)) {
      return // don't pathfind around mines.
    }

    if (obj.isKindOf(KindOfType.KINDOF_PROJECTILE)) {
      return // don't care about projectiles.
    }

    if (obj.isKindOf(KindOfType.KINDOF_BRIDGE_TOWER)) {
      return // It is important to not abuse bridge towers.
    }

    if (obj.getTemplate()!.getFenceWidth() > 0) {
      if (!obj.isKindOf(KindOfType.KINDOF_DEFENSIVE_WALL)) {
        this.classifyFence(obj, insert)
        return
      }
    }

    if (!insert) {
      // Just in case, remove the object.  Remove checks that the object has been added before
      // removing, so it's safer to just remove it, as by the time some units "die", they've become
      // lifeless immobile husks of debris, but we still need to remove them.  jba.

      if (obj.isKindOf(KindOfType.KINDOF_BLAST_CRATER)) return // since these footprints are permanent, never remove them

      this.removeUnitFromPathfindMap(obj)
      if (obj.isKindOf(KindOfType.KINDOF_WALK_ON_TOP_OF_WALL)) {
        const wall = this.m_layers[PathfindLayerEnum.LAYER_WALL]
        if (!wall.isUnused()) {
          const curID = obj.getID()
          for (let i = 0; i < this.m_numWallPieces; i++) {
            if (curID === this.m_wallPieces[i]) {
              this.m_wallPieces[i] = ObjectID.INVALID_ID
            }
          }
          // Kill anybody on the wall.
          const curPiece = [curID]
          for (let obj = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
            if (obj.getLayer() === PathfindLayerEnum.LAYER_WALL) {
              if (wall.isPointOnWall(curPiece, 1, obj.getPosition()!)) {
                // The object fell off the wall.
                // Destroy it.
                const extraDamageInfo = new DamageInfo()
                extraDamageInfo.in.m_damageType = DamageType.DAMAGE_FALLING
                extraDamageInfo.in.m_deathType = DeathType.DEATH_SPLATTED
                extraDamageInfo.in.m_sourceID = obj.getID()
                extraDamageInfo.in.m_amount = HUGE_DAMAGE_AMOUNT
                obj.attemptDamage(extraDamageInfo)
              }
            }
          }
          // recalc the wall.
          wall.classifyWallCells(this.m_wallPieces, this.m_numWallPieces)
        }
      }
    }
    if (!obj.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
      return // Only path around structures.
    }
    if (obj.isMobile()) {
      return // mobile aren't obstacles.
    }
    /// For now, all small objects will not be obstacles
    if (obj.getGeometryInfo().getIsSmall()) {
      return
    }

    if (obj.getHeightAboveTerrain() > PATHFIND_CELL_SIZE_F && (!obj.isKindOf(KindOfType.KINDOF_BLAST_CRATER))) {
      return // Don't add bounds that are up in the air.... unless a blast crater wants to do just that
    }
    this.internal_classifyObjectFootprint(obj, insert)
  }
  internal_classifyObjectFootprint(obj: Object | null, insert: boolean): void {
    obj = obj!
    const map = this.m_map!
    const extent = this.m_extent
    const cellBounds = footprintBounds
    const pos = obj.getPosition()!
    cellBounds.lo.x = REAL_TO_INT_FLOOR(fround(fround(pos.x + 0.5) / PATHFIND_CELL_SIZE_F))
    cellBounds.lo.y = REAL_TO_INT_FLOOR(fround(fround(pos.y + 0.5) / PATHFIND_CELL_SIZE_F))
    cellBounds.hi.set(cellBounds.lo)

    switch (obj.getGeometryInfo().getGeomType()) {
      case GeometryType.GEOMETRY_BOX: {
        this.m_zoneManager.markZonesDirty(insert)

        const angle = obj.getOrientation()

        const halfsizeX = obj.getGeometryInfo().getMajorRadius()
        const halfsizeY = obj.getGeometryInfo().getMinorRadius()

        const c = Cos(angle)
        const s = Sin(angle)

        const STEP_SIZE = fround(PATHFIND_CELL_SIZE_F * 0.5) // in theory, should be PATHFIND_CELL_SIZE_F exactly, but needs to be smaller to avoid aliasing problems
        const ydx = fround(s * STEP_SIZE)
        const ydy = fround(-c * STEP_SIZE)
        const xdx = fround(c * STEP_SIZE)
        const xdy = fround(s * STEP_SIZE)

        const numStepsX = REAL_TO_INT_CEIL(fround(fround(2 * halfsizeX) / STEP_SIZE))
        const numStepsY = REAL_TO_INT_CEIL(fround(fround(2 * halfsizeY) / STEP_SIZE))

        let tl_x = fround(fround(pos.x - fround(halfsizeX * c)) - fround(halfsizeY * s))
        let tl_y = fround(fround(pos.y + fround(halfsizeY * c)) - fround(halfsizeX * s))

        for (let iy = 0; iy < numStepsY; ++iy, tl_x = fround(tl_x + ydx), tl_y = fround(tl_y + ydy)) {
          let x = tl_x
          let y = tl_y
          for (let ix = 0; ix < numStepsX; ++ix, x = fround(x + xdx), y = fround(y + xdy)) {
            const cx = REAL_TO_INT_FLOOR(fround(fround(x + 0.5) / PATHFIND_CELL_SIZE_F))
            const cy = REAL_TO_INT_FLOOR(fround(fround(y + 0.5) / PATHFIND_CELL_SIZE_F))

            if (cx >= 0 && cy >= 0 && cx < extent.hi.x && cy < extent.hi.y) {
              if (insert) {
                const pos = footprintCell
                pos.x = cx
                pos.y = cy
                if (map[cx][cy].setTypeAsObstacle(obj, false, pos)) {
                  map[cx][cy].setZone(PathfindZoneManager_UNINITIALIZED_ZONE)
                }
              } else {
                if (map[cx][cy].removeObstacle(obj)) {
                  map[cx][cy].setZone(PathfindZoneManager_UNINITIALIZED_ZONE)
                }
              }
              if (cellBounds.lo.x > cx) cellBounds.lo.x = cx
              if (cellBounds.lo.y > cy) cellBounds.lo.y = cy
              if (cellBounds.hi.x < cx) cellBounds.hi.x = cx
              if (cellBounds.hi.y < cy) cellBounds.hi.y = cy
            }
          }
        }
      }
      break

      case GeometryType.GEOMETRY_SPHERE: // not quite right, but close enough
      case GeometryType.GEOMETRY_CYLINDER: {
        this.m_zoneManager.markZonesDirty(insert)
        // fill in all cells that overlap as obstacle cells
        /// @todo This is a very inefficient circle-rasterizer
        const radius = obj.getGeometryInfo().getMajorRadius()

        const topLeftX = REAL_TO_INT_FLOOR(fround(0.5 + fround(fround(pos.x - radius) / PATHFIND_CELL_SIZE_F))) - 1
        const topLeftY = REAL_TO_INT_FLOOR(fround(0.5 + fround(fround(pos.y - radius) / PATHFIND_CELL_SIZE_F))) - 1
        let size = fround(radius / PATHFIND_CELL_SIZE_F)
        const centerX = fround(pos.x / PATHFIND_CELL_SIZE_F)
        const centerY = fround(pos.y / PATHFIND_CELL_SIZE_F)

        size = fround(size + fround(0.4))
        const r2 = fround(size * size)

        const bottomRightX = toInt(fround(fround(topLeftX + fround(2 * size)) + 2))
        const bottomRightY = toInt(fround(fround(topLeftY + fround(2 * size)) + 2))

        for (let j = topLeftY; j < bottomRightY; j++) {
          for (let i = topLeftX; i < bottomRightX; i++) {
            const deltaX = fround(fround(i + 0.5) - centerX)
            const deltaY = fround(fround(j + 0.5) - centerY)

            if (fround(fround(deltaX * deltaX) + fround(deltaY * deltaY)) <= r2) {
              if (i >= 0 && j >= 0 && i < extent.hi.x && j < extent.hi.y) {
                if (insert) {
                  const pos = footprintCell
                  pos.x = i
                  pos.y = j
                  if (map[i][j].setTypeAsObstacle(obj, false, pos)) {
                    map[i][j].setZone(PathfindZoneManager_UNINITIALIZED_ZONE)
                  }
                } else {
                  if (map[i][j].removeObstacle(obj)) {
                    map[i][j].setZone(PathfindZoneManager_UNINITIALIZED_ZONE)
                  }
                }
                if (cellBounds.lo.x > i) cellBounds.lo.x = i
                if (cellBounds.lo.y > j) cellBounds.lo.y = j
                if (cellBounds.hi.x < i) cellBounds.hi.x = i
                if (cellBounds.hi.y < j) cellBounds.hi.y = j
              }
            }
          }
        }
      }
      break
    }
    this.m_zoneManager.updateZonesForModify(map, this.m_layers, cellBounds, extent)

    cellBounds.lo.x -= 2
    cellBounds.lo.y -= 2
    cellBounds.hi.x += 2
    cellBounds.hi.y += 2
    if (cellBounds.lo.x < extent.lo.x) {
      cellBounds.lo.x = extent.lo.x
    }
    if (cellBounds.lo.y < extent.lo.y) {
      cellBounds.lo.y = extent.lo.y
    }
    if (cellBounds.hi.x > extent.hi.x) {
      cellBounds.hi.x = extent.hi.x
    }
    if (cellBounds.hi.y > extent.hi.y) {
      cellBounds.hi.y = extent.hi.y
    }

    if (!insert) {
      for (let j = cellBounds.lo.y; j <= cellBounds.hi.y; j++) {
        for (let i = cellBounds.lo.x; i <= cellBounds.hi.x; i++) {
          if (map[i][j].getType() === PathfindCell_CellType.CELL_IMPASSABLE) {
            map[i][j].setType(PathfindCell_CellType.CELL_CLEAR)
          }
        }
      }
    }
    // Check for pinched cells, and close them off.

    for (let j = cellBounds.lo.y; j <= cellBounds.hi.y; j++) {
      for (let i = cellBounds.lo.x; i <= cellBounds.hi.x; i++) {
        map[i][j].setPinched(false)
        if (map[i][j].getType() === PathfindCell_CellType.CELL_CLEAR) {
          let totalCount = 0
          let orthogonalCount = 0
          for (let k = i - 1; k < i + 2; k++) {
            if (k < extent.lo.x || k > extent.hi.x) continue
            for (let l = j - 1; l < j + 2; l++) {
              if (l < extent.lo.y || l > extent.hi.y) continue
              if ((k === i) && (j === l)) continue
              if (map[k][l].getType() === PathfindCell_CellType.CELL_CLEAR) {
                totalCount++
                if ((k === i) || (l === j)) {
                  orthogonalCount++
                }
              }
            }
          }
          // If the total open cells are < 2 or total cells < 4, we are pinched.
          if (orthogonalCount < 2 || totalCount < 4) {
            map[i][j].setPinched(true)
          }
        }
      }
    }

    for (let j = cellBounds.lo.y; j <= cellBounds.hi.y; j++) {
      for (let i = cellBounds.lo.x; i <= cellBounds.hi.x; i++) {
        if (map[i][j].getPinched() && (map[i][j].getType() === PathfindCell_CellType.CELL_CLEAR)) {
          map[i][j].setType(PathfindCell_CellType.CELL_IMPASSABLE)
          map[i][j].setPinched(false)
        }
      }
    }

    // Expand building bounds 1 cell.
    for (let j = cellBounds.lo.y; j <= cellBounds.hi.y; j++) {
      for (let i = cellBounds.lo.x; i <= cellBounds.hi.x; i++) {
        if (map[i][j].getType() === PathfindCell_CellType.CELL_CLEAR) {
          let objectAdjacent = false
          for (let k = i - 1; k < i + 2; k++) {
            if (k < extent.lo.x || k > extent.hi.x) continue
            for (let l = j - 1; l < j + 2; l++) {
              if (l < extent.lo.y || l > extent.hi.y) continue
              if ((k === i) && (l === j)) continue
              if ((k !== i) && (l !== j)) continue
              if (map[k][l].getType() === PathfindCell_CellType.CELL_OBSTACLE) {
                objectAdjacent = true
                break
              }
            }
          }
          if (objectAdjacent) {
            map[i][j].setPinched(true)
          }
        }
      }
    }
  }
  /**
   * Classify the cells under the given object
   * If 'insert' is true, object is being added
   * If 'insert' is false, object is being removed
   */
  classifyFence(obj: Object | null, insert: boolean): void {
    obj = obj!
    const map = this.m_map!
    const pos = obj.getPosition()!
    const angle = obj.getOrientation()

    const halfsizeX = fround(obj.getTemplate()!.getFenceWidth() / 2)
    const halfsizeY = fround(PATHFIND_CELL_SIZE_F / 10)
    const fenceOffset = obj.getTemplate()!.getFenceXOffset()

    const c = Cos(angle)
    const s = Sin(angle)

    const STEP_SIZE = fround(PATHFIND_CELL_SIZE_F * 0.5) // in theory, should be PATHFIND_CELL_SIZE_F exactly, but needs to be smaller to avoid aliasing problems
    const ydx = fround(s * STEP_SIZE)
    const ydy = fround(-c * STEP_SIZE)
    const xdx = fround(c * STEP_SIZE)
    const xdy = fround(s * STEP_SIZE)

    const numStepsX = REAL_TO_INT_CEIL(fround(fround(2 * halfsizeX) / STEP_SIZE))
    const numStepsY = REAL_TO_INT_CEIL(fround(fround(2 * halfsizeY) / STEP_SIZE))

    let tl_x = fround(fround(pos.x - fround(fenceOffset * c)) - fround(halfsizeY * s))
    let tl_y = fround(fround(pos.y + fround(halfsizeY * c)) - fround(fenceOffset * s))

    const cellBounds = footprintBounds
    cellBounds.lo.x = REAL_TO_INT_FLOOR(fround(fround(pos.x + 0.5) / PATHFIND_CELL_SIZE_F))
    cellBounds.lo.y = REAL_TO_INT_FLOOR(fround(fround(pos.y + 0.5) / PATHFIND_CELL_SIZE_F))
    // Electronic Arts sets no hi. These are the reference's values for what lay on the stack.
    if (this.m_classifyFenceZeroInit) {
      cellBounds.hi.x = 0
      cellBounds.hi.y = 0
    } else {
      cellBounds.hi.x = 1000000
      cellBounds.hi.y = 1000000
    }
    let didAnything = false

    for (let iy = 0; iy < numStepsY; ++iy, tl_x = fround(tl_x + ydx), tl_y = fround(tl_y + ydy)) {
      let x = tl_x
      let y = tl_y
      for (let ix = 0; ix < numStepsX; ++ix, x = fround(x + xdx), y = fround(y + xdy)) {
        const cx = REAL_TO_INT_FLOOR(fround(fround(x + 0.5) / PATHFIND_CELL_SIZE_F))
        const cy = REAL_TO_INT_FLOOR(fround(fround(y + 0.5) / PATHFIND_CELL_SIZE_F))
        if (cx >= 0 && cy >= 0 && cx < this.m_extent.hi.x && cy < this.m_extent.hi.y) {
          if (insert) {
            const pos = footprintCell
            pos.x = cx
            pos.y = cy
            if (map[cx][cy].setTypeAsObstacle(obj, true, pos)) {
              didAnything = true
              map[cx][cy].setZone(PathfindZoneManager_UNINITIALIZED_ZONE)
            }
          } else {
            if (map[cx][cy].removeObstacle(obj)) {
              didAnything = true
              map[cx][cy].setZone(PathfindZoneManager_UNINITIALIZED_ZONE)
            }
          }
          if (cellBounds.lo.x > cx) cellBounds.lo.x = cx
          if (cellBounds.lo.y > cy) cellBounds.lo.y = cy
          if (cellBounds.hi.x < cx) cellBounds.hi.x = cx
          if (cellBounds.hi.y < cy) cellBounds.hi.y = cy
        }
      }
    }
    if (didAnything) {
      this.m_zoneManager.markZonesDirty(insert)
      this.m_zoneManager.updateZonesForModify(map, this.m_layers, cellBounds, this.m_extent)
    }
  }
  classifyUnitFootprint(obj: Object | null, insert: boolean, remove: boolean, update: boolean): void { return untranslated('Pathfinder::classifyUnitFootprint') }
  /** Convert world coordinate to array index */
  worldToGrid(pos: Coord3D | null, cellIndex: ICoord2D | null): void {
    cellIndex!.x = REAL_TO_INT(fround(pos!.x / PATHFIND_CELL_SIZE))
    cellIndex!.y = REAL_TO_INT(fround(pos!.y / PATHFIND_CELL_SIZE))
  }
  evaluateCell(newCell: PathfindCell | null, parentCell: PathfindCell | null, locomotorSet: LocomotorSet, centerInCell: boolean, radius: number, obj: Object | null, attackDistance: number): boolean { return untranslated('Pathfinder::evaluateCell') }
  buildActualPath(obj: Object | null, acceptableSurfaces: number, fromPos: Coord3D | null, goalCell: PathfindCell | null, center: boolean, blocked: boolean): Path | null { return untranslated('Pathfinder::buildActualPath') }
  buildGroundPath(isCrusher: boolean, fromPos: Coord3D | null, goalCell: PathfindCell | null, center: boolean, pathDiameter: number): Path | null { return untranslated('Pathfinder::buildGroundPath') }
  buildHierachicalPath(fromPos: Coord3D | null, goalCell: PathfindCell | null): Path | null { return untranslated('Pathfinder::buildHierachicalPath') }
  prependCells(path: Path | null, fromPos: Coord3D | null, goalCell: PathfindCell | null, center: boolean): void { return untranslated('Pathfinder::prependCells') }
  /** Show all cells touched in the last search: only in a debug build. */
  debugShowSearch(pathFound: boolean): void { }
  static validLocomotorSurfacesForCellType(t: PathfindCell_CellType): number {
    if (t === PathfindCell_CellType.CELL_OBSTACLE) {
      return LocomotorSurfaceType.LOCOMOTORSURFACE_AIR
    }
    if (t === PathfindCell_CellType.CELL_IMPASSABLE) {
      return LocomotorSurfaceType.LOCOMOTORSURFACE_AIR
    }
    if (t === PathfindCell_CellType.CELL_BRIDGE_IMPASSABLE) {
      return LocomotorSurfaceType.LOCOMOTORSURFACE_AIR
    }
    if (t === PathfindCell_CellType.CELL_CLEAR) {
      return LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND | LocomotorSurfaceType.LOCOMOTORSURFACE_AIR
    }
    if (t === PathfindCell_CellType.CELL_WATER) {
      return LocomotorSurfaceType.LOCOMOTORSURFACE_WATER | LocomotorSurfaceType.LOCOMOTORSURFACE_AIR
    }
    if (t === PathfindCell_CellType.CELL_RUBBLE) {
      return LocomotorSurfaceType.LOCOMOTORSURFACE_RUBBLE | LocomotorSurfaceType.LOCOMOTORSURFACE_AIR
    }
    if (t === PathfindCell_CellType.CELL_CLIFF) {
      return LocomotorSurfaceType.LOCOMOTORSURFACE_CLIFF | LocomotorSurfaceType.LOCOMOTORSURFACE_AIR
    }
    return NO_SURFACES
  }
  checkChangeLayers(parentCell: PathfindCell | null): void { return untranslated('Pathfinder::checkChangeLayers') }
}
