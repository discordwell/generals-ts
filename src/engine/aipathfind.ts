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

import { BodyDamageType, Bridge, Coord2D, Coord3D, G, ICoord2D, IRegion2D, type Int, KindOfType, Locomotor, LocomotorSet, LocomotorSurfaceType, MAX_WALL_PIECES, Object, ObjectID, PATHFIND_CELL_SIZE, PATHFIND_CELL_SIZE_F, PATHFIND_CLOSE_ENOUGH, PATHFIND_QUEUE_LEN, Path_MAX_CPOP, PathfindCell_CellFlags, PathfindCell_CellType, PathfindLayerEnum, PathfindZoneManager_INITIAL_ZONES, PathfindZoneManager_UNINITIALIZED_ZONE, PathfindZoneManager_ZONE_BLOCK_SIZE, REAL_TO_INT, REAL_TO_INT_FLOOR, type Ref, Snapshot, Sqrt, Weapon, Xfer, XferMode, XferType, ref, refTo, sqr, untranslated } from './all.ts'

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
  constructor() {  }
  destroy(): void { return untranslated('PathfindLayer::~PathfindLayer') }
  reset(): void { return untranslated('PathfindLayer::reset') }
  init(theBridge: Bridge | null, layer: PathfindLayerEnum): boolean { return untranslated('PathfindLayer::init') }
  allocateCells(extent: IRegion2D | null): void { return untranslated('PathfindLayer::allocateCells') }
  allocateCellsForWallLayer(extent: IRegion2D | null, wallPieces: ObjectID | null, numPieces: number): void { return untranslated('PathfindLayer::allocateCellsForWallLayer') }
  classifyCells(): void { return untranslated('PathfindLayer::classifyCells') }
  classifyWallCells(wallPieces: ObjectID | null, numPieces: number): void { return untranslated('PathfindLayer::classifyWallCells') }
  setDestroyed(destroyed: boolean): boolean { return untranslated('PathfindLayer::setDestroyed') }
  isUnused(): boolean { return untranslated('PathfindLayer::isUnused') }
  isDestroyed(): boolean { return this.m_destroyed }
  getCell(x: number, y: number): PathfindCell | null { return untranslated('PathfindLayer::getCell') }
  getZone(): number { return this.m_zone }
  setZone(zone: number): void { this.m_zone = zone }
  applyZone(): void { return untranslated('PathfindLayer::applyZone') }
  getStartCellIndex(start: ICoord2D | null): void { start!.set(this.m_startCell) }
  getEndCellIndex(end: ICoord2D | null): void { end!.set(this.m_endCell) }
  getBridgeID(): ObjectID { return untranslated('PathfindLayer::getBridgeID') }
  connectsZones(zm: PathfindZoneManager | null, locomotorSet: LocomotorSet, zone1: number, zone2: number): boolean { return untranslated('PathfindLayer::connectsZones') }
  isPointOnWall(wallPieces: ObjectID | null, numPieces: number, pt: Coord3D | null): boolean { return untranslated('PathfindLayer::isPointOnWall') }
  classifyLayerMapCell(i: number, j: number, cell: PathfindCell | null, theBridge: Bridge | null): void { return untranslated('PathfindLayer::classifyLayerMapCell') }
  classifyWallMapCell(i: number, j: number, cell: PathfindCell | null, wallPieces: ObjectID | null, numPieces: number): void { return untranslated('PathfindLayer::classifyWallMapCell') }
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
  updateZonesForModify(map: PathfindCell | null, layers: PathfindLayer | null, structureBounds: IRegion2D, globalBounds: IRegion2D): void { return untranslated('PathfindZoneManager::updateZonesForModify') }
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
  getEffectiveZone(acceptableSurfaces: number, crusher: boolean, zone: number): number { return untranslated('PathfindZoneManager::getEffectiveZone') }
  getEffectiveTerrainZone(zone: number): number { return untranslated('PathfindZoneManager::getEffectiveTerrainZone') }
  getExtent(extent: ICoord2D): void { extent.set(this.m_zoneBlockExtent) }
  getBlockZone(acceptableSurfaces: number, crusher: boolean, cellX: number, cellY: number, map: PathfindCell | null): number { return untranslated('PathfindZoneManager::getBlockZone') }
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
  clearPassableFlags(): void { return untranslated('PathfindZoneManager::clearPassableFlags') }
  isPassable(cellX: number, cellY: number): boolean { return untranslated('PathfindZoneManager::isPassable') }
  clipIsPassable(cellX: number, cellY: number): boolean { return untranslated('PathfindZoneManager::clipIsPassable') }
  setPassable(cellX: number, cellY: number, passable: boolean): void { return untranslated('PathfindZoneManager::setPassable') }
  setAllPassable(): void { return untranslated('PathfindZoneManager::setAllPassable') }
  setBridge(cellX: number, cellY: number, bridge: boolean): void { return untranslated('PathfindZoneManager::setBridge') }
  interactsWithBridge(cellX: number, cellY: number): boolean { return untranslated('PathfindZoneManager::interactsWithBridge') }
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
  constructor() { super(...([] as unknown as ConstructorParameters<typeof PathfindServicesInterface>));  }
  override findPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null): Path | null { return untranslated('Pathfinder::findPath') }
  override findClosestPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null, blocked: boolean, pathCostMultiplier: number, moveAllies: boolean): Path | null { return untranslated('Pathfinder::findClosestPath') }
  override findAttackPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, victim: Object | null, victimPos: Coord3D | null, weapon: Weapon | null): Path | null { return untranslated('Pathfinder::findAttackPath') }
  override findSafePath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, repulsorPos1: Coord3D | null, repulsorPos2: Coord3D | null, repulsorRadius: number): Path | null { return untranslated('Pathfinder::findSafePath') }
  override patchPath(obj: Object | null, locomotorSet: LocomotorSet, originalPath: Path | null, blocked: boolean): Path | null { return untranslated('Pathfinder::patchPath') }
  destroy(): void { return untranslated('Pathfinder::~Pathfinder') }
  reset(): void { return untranslated('Pathfinder::reset') }
  crc(xfer: Xfer | null): void { return untranslated('Pathfinder::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('Pathfinder::xfer') }
  loadPostProcess(): void { return untranslated('Pathfinder::loadPostProcess') }
  clientSafeQuickDoesPathExist(locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null): boolean { return untranslated('Pathfinder::clientSafeQuickDoesPathExist') }
  clientSafeQuickDoesPathExistForUI(locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null): boolean { return untranslated('Pathfinder::clientSafeQuickDoesPathExistForUI') }
  slowDoesPathExist(obj: Object | null, from: Coord3D | null, to: Coord3D | null, ignoreObject?: ObjectID): boolean { return untranslated('Pathfinder::slowDoesPathExist') }
  queueForPath(id: ObjectID): boolean { return untranslated('Pathfinder::queueForPath') }
  processPathfindQueue(): void { return untranslated('Pathfinder::processPathfindQueue') }
  forceMapRecalculation(): void { return untranslated('Pathfinder::forceMapRecalculation') }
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
  newMap(): void { return untranslated('Pathfinder::newMap') }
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
  validMovementPosition(isCrusher: boolean, acceptableSurfaces: number, toCell: PathfindCell | null, fromCell?: PathfindCell | null): boolean { return untranslated('Pathfinder::validMovementPosition') }
  validMovementPosition_Bool_PathfindLayerEnum_LocomotorSet_Int_Int(isCrusher: boolean, layer: PathfindLayerEnum, locomotorSet: LocomotorSet, x: number, y: number): boolean {
    return this.validMovementPosition(isCrusher, locomotorSet.getValidSurfaces(), this.getCell(layer, x, y))
  }
  validMovementPosition_Bool_PathfindLayerEnum_LocomotorSet_Coord3D(isCrusher: boolean, layer: PathfindLayerEnum, locomotorSet: LocomotorSet, pos: Coord3D | null): boolean {
    const x = REAL_TO_INT(fround(pos!.x / PATHFIND_CELL_SIZE))
    const y = REAL_TO_INT(fround(pos!.y / PATHFIND_CELL_SIZE))

    return this.validMovementPosition_Bool_PathfindLayerEnum_LocomotorSet_Int_Int(isCrusher, layer, locomotorSet, x, y)
  }
  validMovementTerrain(layer: PathfindLayerEnum, locomotor: Locomotor | null, pos: Coord3D | null): boolean { return untranslated('Pathfinder::validMovementTerrain') }
  chooseBestLocomotorForPosition(layer: PathfindLayerEnum, locomotorSet: LocomotorSet | null, pos: Coord3D | null): Locomotor | null { return untranslated('Pathfinder::chooseBestLocomotorForPosition') }
  isViewBlockedByObstacle(obj: Object | null, objOther: Object | null): boolean { return untranslated('Pathfinder::isViewBlockedByObstacle') }
  isAttackViewBlockedByObstacle(obj: Object | null, attackerPos: Coord3D, victim: Object | null, victimPos: Coord3D): boolean { return untranslated('Pathfinder::isAttackViewBlockedByObstacle') }
  isLinePassable(obj: Object | null, acceptableSurfaces: number, layer: PathfindLayerEnum, startWorld: Coord3D, endWorld: Coord3D, blocked: boolean, allowPinched: boolean): boolean { return untranslated('Pathfinder::isLinePassable') }
  moveAlliesAwayFromDestination(obj: Object | null, destination: Coord3D): void { return untranslated('Pathfinder::moveAlliesAwayFromDestination') }
  isGroundPathPassable(isCrusher: boolean, startWorld: Coord3D, startLayer: PathfindLayerEnum, endWorld: Coord3D, pathDiameter: number): boolean { return untranslated('Pathfinder::isGroundPathPassable') }
  getDebugPathPosition(): Coord3D { return this.debugPathPos }
  setDebugPathPosition(pos: Coord3D | null): void { this.debugPathPos.set(pos!) }
  getDebugPath(): Path | null { return this.debugPath }
  setDebugPath(debugpath: Path | null): void { return untranslated('Pathfinder::setDebugPath') }
  cleanOpenAndClosedLists(): void { return untranslated('Pathfinder::cleanOpenAndClosedLists') }
  adjustDestination(obj: Object | null, locomotorSet: LocomotorSet, dest: Coord3D | null, groupDest?: Coord3D | null): boolean { return untranslated('Pathfinder::adjustDestination') }
  adjustToLandingDestination(obj: Object | null, dest: Coord3D | null): boolean { return untranslated('Pathfinder::adjustToLandingDestination') }
  adjustTargetDestination(obj: Object | null, target: Object | null, targetPos: Coord3D | null, weapon: Weapon | null, dest: Coord3D | null): boolean { return untranslated('Pathfinder::adjustTargetDestination') }
  adjustToPossibleDestination(obj: Object | null, locomotorSet: LocomotorSet, dest: Coord3D | null): boolean { return untranslated('Pathfinder::adjustToPossibleDestination') }
  snapPosition(obj: Object | null, pos: Coord3D | null): void { return untranslated('Pathfinder::snapPosition') }
  snapClosestGoalPosition(obj: Object | null, pos: Coord3D | null): void { return untranslated('Pathfinder::snapClosestGoalPosition') }
  goalPosition(obj: Object | null, pos: Coord3D | null): boolean { return untranslated('Pathfinder::goalPosition') }
  addBridge(theBridge: Bridge | null): PathfindLayerEnum { return untranslated('Pathfinder::addBridge') }
  addWallPiece(wallPiece: Object | null): void { return untranslated('Pathfinder::addWallPiece') }
  removeWallPiece(wallPiece: Object | null): void { return untranslated('Pathfinder::removeWallPiece') }
  getWallHeight(): number { return this.m_wallHeight }
  isPointOnWall(pos: Coord3D | null): boolean { return untranslated('Pathfinder::isPointOnWall') }
  updateLayer(obj: Object | null, layer: PathfindLayerEnum): void { return untranslated('Pathfinder::updateLayer') }
  static classifyMapCell(x: number, y: number, cell: PathfindCell | null): void { return untranslated('Pathfinder::classifyMapCell') }
  clearCellForDiameter(crusher: boolean, cellX: number, cellY: number, layer: PathfindLayerEnum, pathDiameter: number): number { return untranslated('Pathfinder::clearCellForDiameter') }
  internalFindPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null): Path | null { return untranslated('Pathfinder::internalFindPath') }
  findHierarchicalPath(isHuman: boolean, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null, crusher: boolean): Path | null { return untranslated('Pathfinder::findHierarchicalPath') }
  findClosestHierarchicalPath(isHuman: boolean, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null, crusher: boolean): Path | null { return untranslated('Pathfinder::findClosestHierarchicalPath') }
  internal_findHierarchicalPath(isHuman: boolean, locomotorSurface: number, from: Coord3D | null, to: Coord3D | null, crusher: boolean, closestOK: boolean): Path | null { return untranslated('Pathfinder::internal_findHierarchicalPath') }
  processHierarchicalCell(scanCell: ICoord2D, deltaPathfindCell: ICoord2D, parentCell: PathfindCell | null, goalCell: PathfindCell | null, parentZone: number, examinedZones: number | null, numExZones: Ref<number>, crusher: boolean, cellCount: Ref<number>): void { return untranslated('Pathfinder::processHierarchicalCell') }
  checkForAdjust(arg0: Object | null, locomotorSet: LocomotorSet, isHuman: boolean, cellX: number, cellY: number, layer: PathfindLayerEnum, iRadius: number, center: boolean, dest: Coord3D | null, groupDest: Coord3D | null): boolean { return untranslated('Pathfinder::checkForAdjust') }
  checkForLanding(cellX: number, cellY: number, layer: PathfindLayerEnum, iRadius: number, center: boolean, dest: Coord3D | null): boolean { return untranslated('Pathfinder::checkForLanding') }
  checkForTarget(obj: Object | null, cellX: number, cellY: number, weapon: Weapon | null, victim: Object | null, victimPos: Coord3D | null, iRadius: number, center: boolean, dest: Coord3D | null): boolean { return untranslated('Pathfinder::checkForTarget') }
  checkForPossible(isCrusher: boolean, fromZone: number, center: boolean, locomotorSet: LocomotorSet, cellX: number, cellY: number, layer: PathfindLayerEnum, dest: Coord3D | null, startingInObstacle: boolean): boolean { return untranslated('Pathfinder::checkForPossible') }
  getRadiusAndCenter(obj: Object | null, iRadius: Ref<number>, center: Ref<boolean>): void { return untranslated('Pathfinder::getRadiusAndCenter') }
  adjustCoordToCell(cellX: number, cellY: number, centerInCell: boolean, pos: Coord3D, layer: PathfindLayerEnum): void { return untranslated('Pathfinder::adjustCoordToCell') }
  checkDestination(obj: Object | null, cellX: number, cellY: number, layer: PathfindLayerEnum, iRadius: number, centerInCell: boolean): boolean { return untranslated('Pathfinder::checkDestination') }
  checkForMovement(obj: Object | null, info: Ref<unknown>): boolean { return untranslated('Pathfinder::checkForMovement') }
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
  classifyMap(): void { return untranslated('Pathfinder::classifyMap') }
  classifyObjectFootprint(obj: Object | null, insert: boolean): void { return untranslated('Pathfinder::classifyObjectFootprint') }
  internal_classifyObjectFootprint(obj: Object | null, insert: boolean): void { return untranslated('Pathfinder::internal_classifyObjectFootprint') }
  classifyFence(obj: Object | null, insert: boolean): void { return untranslated('Pathfinder::classifyFence') }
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
  debugShowSearch(pathFound: boolean): void { return untranslated('Pathfinder::debugShowSearch') }
  static validLocomotorSurfacesForCellType(t: PathfindCell_CellType): number { return untranslated('Pathfinder::validLocomotorSurfacesForCellType') }
  checkChangeLayers(parentCell: PathfindCell | null): void { return untranslated('Pathfinder::checkChangeLayers') }
}
