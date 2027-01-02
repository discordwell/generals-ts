// The fallback: people play these rules in rust/paths and rust/large. Change them there. AGENTS.md beside this file says what may change here.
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
// The open list gives the cells in the order of Electronic Arts' sorted list. The reference's repair of crashes is here too:
// where the original would read the info of a cell that has none, the pathfinder starts over with `s_useFixedPathfinding`.

import {
  AIDebugOptions, BodyDamageType, Bridge, BridgeInfo, ClipLine2D, CommandSourceType, Coord2D, Coord3D, Cos, CrushSquishTestType, DamageInfo, DamageType, DeathType, DisabledType,
  DistanceCalculationType, G, GeometryType, HUGE_DAMAGE_AMOUNT, HUGE_DIST, ICoord2D, type Int, intRef, IRegion2D, KINDOFMASK_NONE, KindOfType, LAYER_Z_CLOSE_ENOUGH_F, LineInRegion,
  Locomotor, LocomotorAppearance, LocomotorSet, LocomotorSurfaceType, MAKE_KINDOF_MASK, MAX_WALL_PIECES, MemoryPool, type MemoryPoolObject, NO_SURFACES, Object, ObjectID,
  ObjectStatusTypes, PartitionFilterAcceptByKindOf, Path_MAX_CPOP, PATHFIND_CELL_SIZE, PATHFIND_CELL_SIZE_F, PATHFIND_CLOSE_ENOUGH, PATHFIND_QUEUE_LEN, PathfindCell_CellFlags,
  PathfindCell_CellType, Pathfinder_NO_ATTACK, PathfindLayerEnum, PathfindZoneManager_INITIAL_ZONES, PathfindZoneManager_UNINITIALIZED_ZONE, PathfindZoneManager_ZONE_BLOCK_SIZE,
  PlayerType, REAL_TO_INT, REAL_TO_INT_CEIL, REAL_TO_INT_FLOOR, ref, type Ref, refTo, Region2D, Region3D, Relationship, Sin, Snapshot, sqr, Sqrt, toInt, Weapon, WWMath, Xfer,
  XferMode, XferType, RTS, realRef, Large, type LargeMap, LargeQueue, type LargeSheet, isLargeWay, largeFindPath, largeMap, largePointOnPath, Work, Pro, lookForOtherWays, isUnfinished } from './all.ts'

const fround = Math.fround

export const AIPathfind = {
  /** The original's path finding runs until it would crash. From then on it is the repaired one. */
  s_useFixedPathfinding: false,
  s_forceCleanCells: false,
}

/** The cells beside a bridge. */
const OFF_BRIDGE = (): PathfindCell_CellType => RTS.GENERALS ? PathfindCell_CellType.CELL_CLIFF : PathfindCell_CellType.CELL_BRIDGE_IMPASSABLE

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

export class PathNode implements MemoryPoolObject {
  m_owningBlob: MemoryPoolObject['m_owningBlob'] = null
  m_id: number = -1 // Used in Path::xfer() to save & recreate the path list.
  m_nextOpti: PathNode | null = null
  m_next: PathNode | null = null
  m_prev: PathNode | null = null
  m_pos: Coord3D = new Coord3D()
  m_layer: PathfindLayerEnum = PathfindLayerEnum.LAYER_INVALID
  m_canOptimize: boolean = false
  m_nextOptiDist2D: number = 0
  m_nextOptiDirNorm2D: Coord2D = new Coord2D()
  static newInstance(): PathNode {
    const node = PathNodePool.allocateBlock()
    node.m_id = -1
    node.m_nextOpti = null
    node.m_next = null
    node.m_prev = null
    node.m_pos.zero()
    node.m_layer = PathfindLayerEnum.LAYER_INVALID
    node.m_canOptimize = false
    node.m_nextOptiDist2D = 0
    node.m_nextOptiDirNorm2D.x = 0
    node.m_nextOptiDirNorm2D.y = 0
    return node
  }
  getPosition(): Coord3D { return this.m_pos }
  setPosition(pos: Coord3D | null): void { this.m_pos.set(pos!) }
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
  destroy(): void { PathNodePool.freeBlock(this) }
}
const PathNodePool = new MemoryPool(() => new PathNode(), 8192, 1024)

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
const segmentLengthRef = realRef()
const pointOnPath = new Coord3D()
const offset = new Coord2D()
const tryPos = new Coord3D()
const delta = new Coord3D()
// and of Path::computeFlightDistToGoal
const posToGoalVector = new Coord2D()
const pathVector = new Coord2D()

export class Path extends Snapshot implements MemoryPoolObject {
  m_owningBlob: MemoryPoolObject['m_owningBlob'] = null
  m_path: PathNode | null = null
  m_pathTail: PathNode | null = null
  m_isOptimized: boolean = false
  m_blockedByAlly: boolean = false
  m_cpopValid: boolean = false
  m_cpopCountdown: number = Path_MAX_CPOP
  m_cpopIn: Coord3D = new Coord3D()
  m_cpopOut: ClosestPointOnPathInfo = new ClosestPointOnPathInfo()
  m_cpopRecentStart: PathNode | null = null
  /** In a large battle: the frame in which it was made anew last, since it was closed */
  m_renewedIn: number = 0
  /** and whether updateLastNode has put its end exactly there, perhaps into a building, */
  m_hasExactEnd: boolean = false
  /** and the ground for which it was found to be open: LargeGround.version. Not saved, since it can be looked at again. */
  m_groundVersion: number = 0
  static newInstance(): Path {
    const path = PathPool.allocateBlock()
    path.m_path = null
    path.m_pathTail = null
    path.m_isOptimized = false
    path.m_blockedByAlly = false
    path.m_cpopValid = false
    path.m_cpopCountdown = Path_MAX_CPOP
    path.m_cpopIn.zero()
    path.m_cpopOut.distAlongPath = 0
    path.m_cpopOut.posOnPath.zero()
    path.m_cpopOut.layer = PathfindLayerEnum.LAYER_GROUND
    path.m_cpopRecentStart = null
    path.m_renewedIn = 0
    path.m_groundVersion = 0
    path.m_hasExactEnd = false
    return path
  }
  getFirstNode(): PathNode | null { return this.m_path }
  getLastNode(): PathNode | null { return this.m_pathTail }
  updateLastNode(pos: Coord3D | null): void {
    this.m_hasExactEnd = true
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
    const node = PathNode.newInstance()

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
    const node = PathNode.newInstance()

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
    const pathfinder = G.TheAI!.pathfinder()!
    pathfinder.forgetLastSearch()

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
        if (pathfinder.isLinePassable(obj, acceptableSurfaces, layer, anchor.getPosition(), node.getPosition(), blocked, false, pathfinder.m_search)) {
          isPassable = true
        }
        const cell = pathfinder.getCell_PathfindLayerEnum_Coord3D(layer, node.getPosition())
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
    if (Large.on) {
      largePointOnPath(this, obj!, locomotorSet, pos, out)
      this.m_cpopIn.set(pos)
      this.m_cpopOut.set(out)
      this.m_cpopValid = true
      return
    }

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
  /** Not in the C++: the unit has passed its first corner. */
  dropFirstNode(): void {
    const first = this.m_path!
    const next = first.getNextOptimized()!
    while (this.m_path !== next) {
      const node = this.m_path!
      this.m_path = node.getNext()
      node.destroy()
    }
    next.m_prev = null
    this.m_cpopRecentStart = null
  }
  /** Not in the C++: goes on as another path, which ends with that. */
  takeNodes(other: Path): void {
    for (let node = this.m_path, next: PathNode | null; node; node = next) {
      next = node.getNext()
      node.destroy()
    }
    this.m_path = other.m_path
    this.m_pathTail = other.m_pathTail
    this.m_cpopRecentStart = null
    this.m_groundVersion = other.m_groundVersion
    this.m_hasExactEnd = other.m_hasExactEnd
    other.m_path = null
    other.m_pathTail = null
    other.destroy()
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
        const node = PathNode.newInstance()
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
    if (Large.on) {
      xfer!.xferUnsignedInt(refTo(this, 'm_renewedIn'))
      xfer!.xferBool(refTo(this, 'm_hasExactEnd'))
    }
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
    PathPool.freeBlock(this)
  }
}
const PathPool = new MemoryPool(() => new Path(), 256, 16)

const PATHFIND_CELLS_PER_FRAME = 5000 // Number of cells we will search pathfinding per frame.
const CELL_INFOS_TO_ALLOCATE = 30000

// An info is a number here, from 1 on, and 0 is the null pointer of the C++. `info->m_totalCost` is `infos[info << 3 | m_totalCost]`: see PathfindCellInfo.
const infos = new Uint16Array((CELL_INFOS_TO_ALLOCATE + 1) << 3)
const m_nextOpen = 0
const m_prevOpen = 1
const m_pathParent = 2
const m_totalCost = 3
const m_costSoFar = 4
const m_posX = 5
const m_posY = 6
/** The flags of the C++ */
const m_infoFlags = 7
const INFO_OPEN = 1
const INFO_CLOSED = 2
const INFO_ON_LIST = INFO_OPEN | INFO_CLOSED
const INFO_BLOCKED_BY_ALLY = 4
const INFO_OBSTACLE_IS_FENCE = 8
const INFO_OBSTACLE_IS_TRANSPARENT = 16
/** It stands in the PathfindOpenList. The original's flag for that, INFO_OPEN, stays when a search breaks off. */
const INFO_LISTED = 32
/** Who is there, or 0: only the infos of cells where something stands have more than 0 here. */
const infoIDs = new Int32Array((CELL_INFOS_TO_ALLOCATE + 1) << 2)
const m_goalUnitID = 0
const m_posUnitID = 1
const m_goalAircraftID = 2
const m_infoObstacleID = 3

/**
 * What a cell has while a search has seen it, or while something stands on it. A released info keeps its cell and the next free one in `m_pathParent`.
 * A search goes over thousands of them that lie in no order. So what it asks of an info are eight numbers of 16 bits, side by side, and four infos come out of the memory at once.
 */
export class PathfindCellInfo {
  static readonly s_infoArray = infos
  static readonly s_infoIDs = infoIDs
  static s_firstFree: number = 0
  static readonly s_cells: (PathfindCell | null)[] = []
  /** Of the reference, for Pathfinder::forceCleanCells. */
  static forceCleanPathFindCellInfos(): void {
    for (let info = 1; info < CELL_INFOS_TO_ALLOCATE; info++) {
      infos[info << 3 | m_nextOpen] = 0
      infos[info << 3 | m_prevOpen] = 0
      infos[info << 3 | m_infoFlags]! &= ~(INFO_ON_LIST | INFO_LISTED)
    }
  }
  /** Allocates a pool of pathfind cell infos. */
  static allocateCellInfos(): void {
    PathfindCellInfo.releaseCellInfos()
    infos.fill(0)
    infoIDs.fill(ObjectID.INVALID_ID)
    for (let info = 0; info <= CELL_INFOS_TO_ALLOCATE; info++) {
      PathfindCellInfo.s_cells[info] = null
      infos[info << 3 | m_pathParent] = info < CELL_INFOS_TO_ALLOCATE ? info + 1 : 0
    }
    PathfindCellInfo.s_firstFree = 1
  }
  /** Releases a pool of pathfind cell infos. */
  static releaseCellInfos(): void {
    PathfindCellInfo.s_cells.length = 0
    PathfindCellInfo.s_firstFree = 0
  }
  /** Gets a pathfindcellinfo. */
  static getACellInfo(cell: PathfindCell, x: number, y: number): number {
    const info = PathfindCellInfo.s_firstFree
    if (info) {
      PathfindCellInfo.s_firstFree = infos[info << 3 | m_pathParent]!
      PathfindCellInfo.s_cells[info] = cell
      infos[info << 3 | m_posX] = x
      infos[info << 3 | m_posY] = y

      infos[info << 3 | m_nextOpen] = 0
      infos[info << 3 | m_prevOpen] = 0
      infos[info << 3 | m_pathParent] = 0
      infos[info << 3 | m_costSoFar] = 0
      infos[info << 3 | m_totalCost] = 0
      infos[info << 3 | m_infoFlags] = 0
      // Nobody is there: only cells where nothing stands give their infos back, and PathfindCell::reset sees to the others.
    }
    return info
  }
  /** Returns a pathfindcellinfo. */
  static releaseACellInfo(theInfo: number): void {
    infos[theInfo << 3 | m_pathParent] = PathfindCellInfo.s_firstFree
    PathfindCellInfo.s_firstFree = theInfo
  }
  static getCell(info: number): PathfindCell { return PathfindCellInfo.s_cells[info]! }
}

/** The closed list: the cells hang together by `m_nextOpen` of their infos. */
export class PathfindCellList {
  m_head: PathfindCell | null = null
  reset(newHead: PathfindCell | null = null): void { this.m_head = newHead }
  empty(): boolean { return this.m_head === null }
}

/**
 * The open list. The lowest total cost comes first and among equals the one that came first, as in Electronic Arts' sorted list; with the repaired path finding the higher cost so far goes
 * before that. The original walks along the list to the place of a new cell, and the reference has a heap. Here each total cost, 16 bits, has a list of its own by `m_nextOpen` and `m_prevOpen`: a cell goes to its end.
 */
export class PathfindOpenList {
  // For each total cost the first and the last info
  m_first: Uint16Array = new Uint16Array(0x10000)
  m_last: Uint16Array = new Uint16Array(0x10000)
  m_count: number = 0
  /** One bit for each total cost that has a list, and the lowest one */
  m_used: Int32Array = new Int32Array(0x10000 / 32)
  m_lowest: number = 0
  reset(newHead: PathfindCell | null = null): void {
    if (this.m_count > 0) {
      // A search that broke off has left its cells in the list. They go on saying that they are open, and one of them may have begun a search since, so the list cannot be followed any more.
      this.m_first.fill(0)
      this.m_last.fill(0)
      this.m_used.fill(0)
      this.m_count = 0
      for (let info = 1; info <= CELL_INFOS_TO_ALLOCATE; info++) {
        if (!(infos[info << 3 | m_infoFlags]! & INFO_LISTED)) continue
        infos[info << 3 | m_infoFlags]! &= ~INFO_LISTED
        infos[info << 3 | m_nextOpen] = 0
        infos[info << 3 | m_prevOpen] = 0
      }
    }
    if (newHead) {
      this.push(newHead.m_info, false)
    }
  }
  empty(): boolean { return this.m_count === 0 }
  getHead(): PathfindCell | null { return this.m_count === 0 ? null : PathfindCellInfo.getCell(this.m_first[this.m_lowest]!) }
  push(info: number, useFixedPriority: boolean): void {
    const cost = infos[info << 3 | m_totalCost]!
    let prev = this.m_last[cost]!
    let next = 0
    if (useFixedPriority) {
      while (prev && infos[prev << 3 | m_costSoFar]! < infos[info << 3 | m_costSoFar]!) {
        next = prev
        prev = infos[prev << 3 | m_prevOpen]!
      }
    }
    infos[info << 3 | m_prevOpen] = prev
    infos[info << 3 | m_nextOpen] = next
    if (prev) infos[prev << 3 | m_nextOpen] = info
    else this.m_first[cost] = info
    if (next) infos[next << 3 | m_prevOpen] = info
    else this.m_last[cost] = info
    infos[info << 3 | m_infoFlags]! |= INFO_LISTED
    this.m_used[cost >> 5]! |= 1 << cost
    if (this.m_count++ === 0 || cost < this.m_lowest) this.m_lowest = cost
  }
  /** Before its total cost changes. */
  remove(info: number): void {
    if (!(infos[info << 3 | m_infoFlags]! & INFO_LISTED)) {
      return
    }
    const cost = infos[info << 3 | m_totalCost]!
    const prev = infos[info << 3 | m_prevOpen]!
    const next = infos[info << 3 | m_nextOpen]!
    if (prev) infos[prev << 3 | m_nextOpen] = next
    else this.m_first[cost] = next
    if (next) infos[next << 3 | m_prevOpen] = prev
    else this.m_last[cost] = prev
    infos[info << 3 | m_prevOpen] = 0
    infos[info << 3 | m_nextOpen] = 0
    infos[info << 3 | m_infoFlags]! &= ~(INFO_OPEN | INFO_LISTED)
    --this.m_count
    if (prev || next) return
    this.m_used[cost >> 5]! &= ~(1 << cost)
    if (cost !== this.m_lowest || this.m_count === 0) return
    let word = cost >> 5
    while (this.m_used[word] === 0) ++word
    const bits = this.m_used[word]!
    this.m_lowest = word * 32 + 31 - Math.clz32(bits & -bits)
  }
}

const COST_ORTHOGONAL = 10
const COST_DIAGONAL = 14
const COST_TO_DISTANCE_FACTOR = fround(1 / 10)
const COST_TO_DISTANCE_FACTOR_SQR = fround(COST_TO_DISTANCE_FACTOR * COST_TO_DISTANCE_FACTOR)

/** Of PathfindCell::costSoFar: count number of direction changes */
function costOfTurn(dirX: number, dirY: number, prevDirX: number, prevDirY: number): number {
  if (dirX === prevDirX && dirY === prevDirY) return 0
  const dot = Math.imul(dirX, prevDirX) + Math.imul(dirY, prevDirY)
  if (dot > 0) return 4 // 45 degree turn
  if (dot === 0) return 8 // 90 degree turn
  return 16 // 135 degree turn
}

/** Of the reference: the cost with the weights of the steps, for the repaired path finding. */
function octileDistance(start: PathfindCell, finish: PathfindCell): number {
  const dx = Math.abs(start.getXIndex() - finish.getXIndex())
  const dy = Math.abs(start.getYIndex() - finish.getYIndex())

  return COST_ORTHOGONAL * Math.max(dy, dx) + (COST_DIAGONAL - COST_ORTHOGONAL) * Math.min(dy, dx)
}

// Not in the C++: what examineNeighboringCells and its line toward the goal ask of a cell, which they come by again and again. The answers are remembered until the search ends, since nothing in a
// search changes what they are made from: no unit or goal moves, nothing is built, no relationship and no zone changes, and it is always the same unit that asks.
/** How many allies stand still there: info.allyFixedCount of checkForMovement, at most the 25 cells of the largest unit */
const KNOWN_ALLIES_FIXED = 31
/** info.allyMoving and info.allyGoal of checkForMovement */
const KNOWN_ALLY_MOVING = 1 << 5
const KNOWN_ALLY_GOAL = 1 << 6
/** checkForMovement says no, or an enemy stands there */
const KNOWN_OCCUPIED = 1 << 7
/** validMovementPosition says no */
const KNOWN_INVALID = 1 << 8
/** but a dozer goes through the buildings of everybody who is no enemy */
const KNOWN_DOZER_PASSES = 1 << 9
const KNOWN_ZONE_CLOSED = 1 << 10
/** outside of the logical map, and the unit is a human's */
const KNOWN_OUTSIDE = 1 << 11
/** examineCellsCallback ends the line here */
const KNOWN_ENDS_LINE = 1 << 12

// The same for findGroundPath.
const GROUND_CLEAR_DIAMETER = 0xff
const GROUND_BLOCKED = 1 << 8
const GROUND_ZONE_CLOSED = 1 << 9

/** The costs of a cell have 16 bits, and each search has twice as many numbers in m_onLine. The next search has those below: what an older one has left there is too high for every cost. */
const LINE_SPAN = 0x20000
const LINE_BLOCKED = LINE_SPAN - 1
/** No search knows this cell. */
const NOT_ON_LINE = 0x7fffffff
/** Then the numbers of the searches begin again. */
const LAST_SEARCH = 0x3ffe

function setBit(bits: Int32Array, i: number, value: boolean): void {
  if (value) bits[i >> 5]! |= 1 << i
  else bits[i >> 5]! &= ~(1 << i)
}
/** The bits from i on, up to 32 of them */
const bitsFrom = (bits: Int32Array, i: number): number => bits[i >> 5]! >>> i | bits[(i >> 5) + 1]! << 1 << ~i

/** Not in the C++: the fields of all cells that are made at once, side by side in memory. Whoever goes over many cells asks here and touches no cell. */
export class PathfindCellBlock {
  /** How many lie behind each other along y. So the cell at x, y is number x * m_height + y. */
  declare readonly m_height: number
  /** Made when somebody asks for the cell. Most have nobody who does, and a large map has two million. */
  private declare m_cells: (PathfindCell | undefined)[]
  declare readonly m_info: Uint16Array
  declare readonly m_type: Uint8Array
  declare readonly m_flags: Uint8Array
  /** One bit for each cell: is somebody there, is it impassable, and is it anything but clear? Written with m_flags and m_type. */
  declare readonly m_occupied: Int32Array
  declare readonly m_impassable: Int32Array
  declare readonly m_notClear: Int32Array
  declare readonly m_connectsToLayer: Uint8Array
  declare readonly m_layer: Uint8Array
  /** 14 bits in the C++, which are enough for 16,383 blocks of zones: maps up to about 1,150 by 1,150 cells. A larger one had wrong zones there. */
  declare readonly m_zone: Uint32Array
  declare readonly m_aircraftGoal: Uint8Array
  declare readonly m_pinched: Uint8Array
  /** What stands here, a second time for the repaired path finding, which needs no info for it: the object and INFO_... */
  declare readonly m_obstacleID: Int32Array
  declare readonly m_obstacleFlags: Uint8Array
  /** Each of the next four is made when somebody asks for it: where the engine in Rust has the units nobody does, and the largest map has three million cells. See letUnitsGo. */
  private declare m_knownNow: Int32Array | null
  private declare m_onLineNow: Int32Array | null
  private declare m_posUnitNow: Int32Array | null
  private declare m_goalUnitNow: Int32Array | null
  /** What the running search knows of a cell: the number of the search in the upper half, KNOWN_... in the lower one. */
  get m_known(): Int32Array { return this.m_knownNow ??= new Int32Array(this.count) }
  /** What a straight line of the running search finds in a cell: ExamineCellsStruct::lineBase and the cost so far of the cell, which is on a list and may be passed, or LINE_BLOCKED. */
  get m_onLine(): Int32Array { return this.m_onLineNow ??= new Int32Array(this.count).fill(NOT_ON_LINE) }
  /** In a large battle: who has to know when m_type, m_pinched or m_connectsToLayer change */
  declare m_sheet: LargeSheet | null
  /** Of the map itself: whose zones these are */
  declare m_zones: PathfindZoneManager | null
  /** In a large battle: which unit stands in a cell and which one has its place there. The original keeps that in the infos, of which there are not enough for thousands. */
  get m_posUnit(): Int32Array | null { return this.m_hasUnits ? this.m_posUnitNow ??= new Int32Array(this.count) : null }
  get m_goalUnit(): Int32Array | null { return this.m_hasUnits ? this.m_goalUnitNow ??= new Int32Array(this.count) : null }
  declare readonly m_hasUnits: boolean
  constructor(width: number, height: number) {
    const count = width * height
    this.m_height = height
    this.m_sheet = null
    this.m_zones = null
    this.m_hasUnits = Large.on
    this.m_info = new Uint16Array(count)
    this.m_type = new Uint8Array(count).fill(PathfindCell_CellType.CELL_CLEAR)
    this.m_flags = new Uint8Array(count).fill(PathfindCell_CellFlags.NO_UNITS)
    this.m_occupied = new Int32Array((count >> 5) + 2)
    this.m_impassable = new Int32Array((count >> 5) + 2)
    this.m_notClear = new Int32Array((count >> 5) + 2)
    this.m_connectsToLayer = new Uint8Array(count).fill(PathfindLayerEnum.LAYER_INVALID)
    this.m_layer = new Uint8Array(count).fill(PathfindLayerEnum.LAYER_GROUND)
    this.m_zone = new Uint32Array(count)
    this.m_aircraftGoal = new Uint8Array(count)
    this.m_pinched = new Uint8Array(count)
    this.m_obstacleID = new Int32Array(count)
    this.m_obstacleFlags = new Uint8Array(count)
    this.m_knownNow = this.m_onLineNow = this.m_posUnitNow = this.m_goalUnitNow = null
    this.m_cells = new Array<PathfindCell | undefined>(count).fill(undefined)
  }
  get count(): number { return this.m_type.length }
  /** The cell with this number */
  cell(i: number): PathfindCell { return this.m_cells[i] ??= new PathfindCell(this, i) }
  at(x: number, y: number): PathfindCell { return this.cell(x * this.m_height + y) }
  /** delete []: the last one goes first. */
  destroy(): void { for (let i = this.count - 1; i >= 0; i--) if (this.m_info[i]) this.cell(i).destroy() }
  /** Nobody holds a cell, and no unit has its turn here any more. What is asked of the ground stays. */
  letUnitsGo(): void {
    this.m_knownNow = this.m_onLineNow = this.m_posUnitNow = this.m_goalUnitNow = this.m_sheet = null
    this.m_cells = []
  }
  /** They are numbers of a search that is long over. */
  forgetSearches(): void {
    this.m_knownNow?.fill(0)
    this.m_onLineNow?.fill(NOT_ON_LINE)
  }
  /** Nobody is here, and nobody has his place here. */
  forgetUnitsOf(i: number): void { for (const units of [this.m_posUnitNow, this.m_goalUnitNow]) if (units) units[i] = ObjectID.INVALID_ID }
  typeChanges(i: number): void {
    this.m_sheet?.touch(i)
    this.m_zones?.typeChanged((i / this.m_height) | 0, i % this.m_height)
  }
  /** For whoever has written into m_type and m_pinched itself: what the cells would have told each time. */
  typesChanged(): void {
    const { m_type: types, m_impassable: impassable, m_notClear: notClear } = this
    impassable.fill(0)
    notClear.fill(0)
    for (let i = 0; i < types.length; i++) {
      if (types[i] === PathfindCell_CellType.CELL_CLEAR) continue
      notClear[i >> 5]! |= 1 << i
      if (IS_IMPASSABLE(types[i] as PathfindCell_CellType)) impassable[i >> 5]! |= 1 << i
    }
    this.m_sheet?.touchAll()
  }
}

export class PathfindCell {
  declare readonly m_block: PathfindCellBlock
  /** its place in the block */
  declare readonly m_index: number
  get m_info(): number { return this.m_block.m_info[this.m_index]! }
  set m_info(info: number) { this.m_block.m_info[this.m_index] = info }
  get m_type(): PathfindCell_CellType { return this.m_block.m_type[this.m_index] as PathfindCell_CellType }
  set m_type(type: PathfindCell_CellType) {
    if (this.m_type !== type) this.m_block.typeChanges(this.m_index)
    this.m_block.m_type[this.m_index] = type
    setBit(this.m_block.m_impassable, this.m_index, IS_IMPASSABLE(type))
    setBit(this.m_block.m_notClear, this.m_index, type !== PathfindCell_CellType.CELL_CLEAR)
  }
  get m_flags(): PathfindCell_CellFlags { return this.m_block.m_flags[this.m_index] as PathfindCell_CellFlags }
  set m_flags(flags: PathfindCell_CellFlags) {
    this.m_block.m_flags[this.m_index] = flags
    setBit(this.m_block.m_occupied, this.m_index, flags !== PathfindCell_CellFlags.NO_UNITS)
  }
  get m_connectsToLayer(): PathfindLayerEnum { return this.m_block.m_connectsToLayer[this.m_index]! }
  set m_connectsToLayer(layer: PathfindLayerEnum) {
    if (this.m_block.m_sheet && this.m_connectsToLayer !== layer) this.m_block.m_sheet.touch(this.m_index)
    this.m_block.m_connectsToLayer[this.m_index] = layer
  }
  get m_layer(): PathfindLayerEnum { return this.m_block.m_layer[this.m_index]! }
  set m_layer(layer: PathfindLayerEnum) { this.m_block.m_layer[this.m_index] = layer }
  get m_zone(): number { return this.m_block.m_zone[this.m_index]! }
  set m_zone(zone: number) { this.m_block.m_zone[this.m_index] = zone }
  get m_aircraftGoal(): boolean { return this.m_block.m_aircraftGoal[this.m_index] !== 0 }
  set m_aircraftGoal(goal: boolean) { this.m_block.m_aircraftGoal[this.m_index] = goal ? 1 : 0 }
  get m_pinched(): boolean { return this.m_block.m_pinched[this.m_index] !== 0 }
  set m_pinched(pinched: boolean) {
    if (this.m_block.m_sheet && this.m_pinched !== pinched) this.m_block.m_sheet.touch(this.m_index)
    this.m_block.m_pinched[this.m_index] = pinched ? 1 : 0
  }
  get m_obstacleID(): ObjectID { return this.m_block.m_obstacleID[this.m_index]! }
  set m_obstacleID(id: ObjectID) { this.m_block.m_obstacleID[this.m_index] = id }
  get m_obstacleFlags(): number { return this.m_block.m_obstacleFlags[this.m_index]! }
  set m_obstacleFlags(flags: number) { this.m_block.m_obstacleFlags[this.m_index] = flags }
  constructor(block: PathfindCellBlock, index: number) {
    this.m_block = block
    this.m_index = index
  }
  /** Reset the cell to default values */
  reset(): void {
    this.m_type = PathfindCell_CellType.CELL_CLEAR
    this.m_flags = PathfindCell_CellFlags.NO_UNITS
    this.m_zone = 0
    this.m_aircraftGoal = false
    this.m_pinched = false
    if (this.m_info) {
      infoIDs.fill(ObjectID.INVALID_ID, this.m_info << 2, this.m_info + 1 << 2)
      PathfindCellInfo.releaseACellInfo(this.m_info)
      this.m_info = 0
    }
    this.m_obstacleID = ObjectID.INVALID_ID
    this.m_obstacleFlags = 0

    this.m_connectsToLayer = PathfindLayerEnum.LAYER_INVALID
    this.m_layer = PathfindLayerEnum.LAYER_GROUND
    this.m_block.forgetUnitsOf(this.m_index)
  }
  destroy(): void {
    if (this.m_info) {
      infoIDs.fill(ObjectID.INVALID_ID, this.m_info << 2, this.m_info + 1 << 2)
      PathfindCellInfo.releaseACellInfo(this.m_info)
    }
    this.m_info = 0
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
      this.m_obstacleFlags &= INFO_BLOCKED_BY_ALLY
      if (AIPathfind.s_useFixedPathfinding) {
        return true
      }

      if (this.m_info) {
        infoIDs[this.m_info << 2 | m_infoObstacleID] = ObjectID.INVALID_ID
        this.releaseInfo()
      }
      return true
    }

    this.m_type = PathfindCell_CellType.CELL_OBSTACLE
    this.m_obstacleID = obstacle!.getID()
    const obstacleFlags = (isFence ? INFO_OBSTACLE_IS_FENCE : 0) | (obstacle!.isKindOf(KindOfType.KINDOF_CAN_SEE_THROUGH_STRUCTURE) ? INFO_OBSTACLE_IS_TRANSPARENT : 0)
    this.m_obstacleFlags = this.m_obstacleFlags & INFO_BLOCKED_BY_ALLY | obstacleFlags
    if (AIPathfind.s_useFixedPathfinding) {
      return true
    }

    if (!this.allocateInfo(pos)) {
      return false
    }
    infoIDs[this.m_info << 2 | m_infoObstacleID] = obstacle!.getID()
    infos[this.m_info << 3 | m_infoFlags] = infos[this.m_info << 3 | m_infoFlags]! & ~(INFO_OBSTACLE_IS_FENCE | INFO_OBSTACLE_IS_TRANSPARENT) | obstacleFlags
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
      this.clearObstruction()
      return true
    }

    if (!this.m_info) return false
    if (infoIDs[this.m_info << 2 | m_infoObstacleID] !== obstacle!.getID()) return false
    this.m_type = PathfindCell_CellType.CELL_CLEAR
    infoIDs[this.m_info << 2 | m_infoObstacleID] = ObjectID.INVALID_ID
    this.releaseInfo()

    this.m_obstacleID = ObjectID.INVALID_ID
    this.m_obstacleFlags &= INFO_BLOCKED_BY_ALLY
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

    if (this.m_info && infoIDs[this.m_info << 2 | m_infoObstacleID] !== ObjectID.INVALID_ID) {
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

      return this.m_info !== 0 && infoIDs[this.m_info << 2 | m_infoObstacleID] === objID
    }

    return false
  }
  /** Of the reference, like the next one, for Pathfinder::forceCleanCells. */
  isObstructionInvalid(): boolean {
    return (
      this.m_obstacleID !== ObjectID.INVALID_ID &&
      this.m_info === 0 &&
      (this.m_type === PathfindCell_CellType.CELL_OBSTACLE || this.m_type === PathfindCell_CellType.CELL_IMPASSABLE)
    )
  }
  clearObstruction(): void {
    this.m_type = PathfindCell_CellType.CELL_CLEAR
    this.m_obstacleID = ObjectID.INVALID_ID
    this.m_obstacleFlags &= INFO_BLOCKED_BY_ALLY
  }
  isObstacleTransparent(): boolean {
    if (AIPathfind.s_useFixedPathfinding) {
      return (this.m_obstacleFlags & INFO_OBSTACLE_IS_TRANSPARENT) !== 0
    }

    return this.m_info !== 0 && (infos[this.m_info << 3 | m_infoFlags]! & INFO_OBSTACLE_IS_TRANSPARENT) !== 0
  }
  isObstacleFence(): boolean {
    if (AIPathfind.s_useFixedPathfinding) {
      return (this.m_obstacleFlags & INFO_OBSTACLE_IS_FENCE) !== 0
    }

    return this.m_info !== 0 && (infos[this.m_info << 3 | m_infoFlags]! & INFO_OBSTACLE_IS_FENCE) !== 0
  }
  costToGoal(goal: PathfindCell | null): number {
    if (AIPathfind.s_useFixedPathfinding) {
      return octileDistance(this, goal!)
    }
    let dx = infos[this.m_info << 3 | m_posX]! - goal!.getXIndex()
    let dy = infos[this.m_info << 3 | m_posY]! - goal!.getYIndex()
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
    const dx = infos[this.m_info << 3 | m_posX]! - goal!.getXIndex()
    const dy = infos[this.m_info << 3 | m_posY]! - goal!.getYIndex()
    const cost = REAL_TO_INT_FLOOR(fround(fround(COST_ORTHOGONAL * Sqrt(fround(dx * dx + dy * dy))) + 0.5))
    return cost
  }
  costSoFar(parent: PathfindCell | null): number {
    // very first node in path - no turns, no cost
    if (parent === null) return 0

    // add in number of turns in path so far
    let cost

    const prevDirX = parent.getXIndex() - infos[this.m_info << 3 | m_posX]!
    const prevDirY = parent.getYIndex() - infos[this.m_info << 3 | m_posY]!

    // diagonal moves cost a bit more than orthogonal ones
    if (prevDirX === 0 || prevDirY === 0) cost = parent.getCostSoFar() + COST_ORTHOGONAL
    else cost = parent.getCostSoFar() + COST_DIAGONAL
    if (this.getPinched()) {
      cost += 1 * COST_DIAGONAL
    }

    // Increase cost of turns.
    let numTurns = 0
    let prev = infos[parent.m_info << 3 | m_pathParent]!
    if (prev) {
      // The info of a cell on a list belongs to it, and any other may have been given back.
      if (!(infos[prev << 3 | m_infoFlags]! & INFO_ON_LIST)) prev = PathfindCellInfo.getCell(prev).m_info
      // The original crashes here. The reference finds the fault later and starts the search over.
      if (!prev) {
        return cost
      }

      numTurns = costOfTurn(infos[prev << 3 | m_posX]! - parent.getXIndex(), infos[prev << 3 | m_posY]! - parent.getYIndex(), prevDirX, prevDirY)
    }

    return cost + numTurns
  }
  /** put self on "open" list in ascending cost order */
  putOnSortedOpenList(list: PathfindOpenList): void {
    const info = this.m_info
    infos[info << 3 | m_infoFlags] = infos[info << 3 | m_infoFlags]! & ~INFO_CLOSED | INFO_OPEN
    list.push(info, AIPathfind.s_useFixedPathfinding)
  }
  /** remove self from "open" list */
  removeFromOpenList(list: PathfindOpenList): void { list.remove(this.m_info) }
  /** put self on "closed" list */
  putOnClosedList(list: PathfindCellList): void {
    const info = this.m_info
    // only put on list if not already on it
    if (!(infos[info << 3 | m_infoFlags]! & INFO_CLOSED)) {
      infos[info << 3 | m_infoFlags]! |= INFO_CLOSED

      // The original crashes where the head has no info.
      const next = list.m_head ? list.m_head.m_info : 0
      infos[info << 3 | m_prevOpen] = 0
      infos[info << 3 | m_nextOpen] = next
      if (next) {
        infos[next << 3 | m_prevOpen] = info
      }

      list.m_head = this
    }
  }
  /** remove self from "closed" list */
  removeFromClosedList(list: PathfindCellList): void {
    const info = this.m_info
    const next = infos[info << 3 | m_nextOpen]!
    const prev = infos[info << 3 | m_prevOpen]!
    if (next) infos[next << 3 | m_prevOpen] = prev

    if (prev) infos[prev << 3 | m_nextOpen] = next
    else list.m_head = this.getNextOpen()

    infos[info << 3 | m_infoFlags]! &= ~INFO_CLOSED
    infos[info << 3 | m_nextOpen] = 0
    infos[info << 3 | m_prevOpen] = 0
  }
  /** remove all cells from "closed" list */
  static releaseClosedList(list: PathfindCellList): number {
    let count = 0
    while (list.m_head) {
      count++
      const cur: PathfindCell = list.m_head
      const curInfo = cur.m_info
      if (!curInfo && !AIPathfind.s_useFixedPathfinding) {
        // The original crashes here.
        AIPathfind.s_useFixedPathfinding = true
        AIPathfind.s_forceCleanCells = true
        return count
      }

      list.m_head = cur.getNextOpen()
      infos[curInfo << 3 | m_nextOpen] = 0
      infos[curInfo << 3 | m_prevOpen] = 0
      infos[curInfo << 3 | m_infoFlags]! &= ~INFO_CLOSED
      cur.releaseInfo()
    }
    return count
  }
  /** remove all cells from "open" list */
  static releaseOpenList(list: PathfindOpenList): number {
    let count = 0
    while (!list.empty()) {
      count++
      const cur = list.getHead()!
      const curInfo = cur.m_info
      if (!curInfo && !AIPathfind.s_useFixedPathfinding) {
        // The original crashes here.
        AIPathfind.s_useFixedPathfinding = true
        AIPathfind.s_forceCleanCells = true
        list.reset()
        return count
      }

      list.remove(curInfo)
      cur.releaseInfo()
    }
    return count
  }
  getNextOpen(): PathfindCell | null {
    const next = infos[this.m_info << 3 | m_nextOpen]!
    return next ? PathfindCellInfo.getCell(next) : null
  }
  getXIndex(): number { return infos[this.m_info << 3 | m_posX]! }
  getYIndex(): number { return infos[this.m_info << 3 | m_posY]! }
  isBlockedByAlly(): boolean {
    if (AIPathfind.s_useFixedPathfinding) {
      return (this.m_obstacleFlags & INFO_BLOCKED_BY_ALLY) !== 0
    }

    return (infos[this.m_info << 3 | m_infoFlags]! & INFO_BLOCKED_BY_ALLY) !== 0
  }
  setBlockedByAlly(blocked: boolean): void {
    const flag = blocked ? INFO_BLOCKED_BY_ALLY : 0
    if (AIPathfind.s_useFixedPathfinding) {
      this.m_obstacleFlags = this.m_obstacleFlags & ~INFO_BLOCKED_BY_ALLY | flag
      return
    }

    infos[this.m_info << 3 | m_infoFlags] = infos[this.m_info << 3 | m_infoFlags]! & ~INFO_BLOCKED_BY_ALLY | flag
  }
  getOpen(): boolean { return (infos[this.m_info << 3 | m_infoFlags]! & INFO_OPEN) !== 0 }
  getClosed(): boolean { return (infos[this.m_info << 3 | m_infoFlags]! & INFO_CLOSED) !== 0 }
  getCostSoFar(): number { return infos[this.m_info << 3 | m_costSoFar]! }
  getTotalCost(): number { return infos[this.m_info << 3 | m_totalCost]! }
  setCostSoFar(cost: number): void { if (this.m_info) infos[this.m_info << 3 | m_costSoFar] = cost }
  setTotalCost(cost: number): void { if (this.m_info) infos[this.m_info << 3 | m_totalCost] = cost }
  setParentCell(parent: PathfindCell | null): void { infos[this.m_info << 3 | m_pathParent] = parent!.m_info }
  clearParentCell(): void { infos[this.m_info << 3 | m_pathParent] = 0 }
  setParentCellHierarchical(parent: PathfindCell | null): void { infos[this.m_info << 3 | m_pathParent] = parent!.m_info }
  getParentCell(): PathfindCell | null {
    if (!this.m_info) return null
    const parent = infos[this.m_info << 3 | m_pathParent]!
    return parent ? PathfindCellInfo.getCell(parent) : null
  }
  /** Reset the pathfinding values in the cell. */
  startPathfind(goalCell: PathfindCell | null): boolean {
    const info = this.m_info
    infos[info << 3 | m_nextOpen] = 0
    infos[info << 3 | m_prevOpen] = 0
    infos[info << 3 | m_pathParent] = 0
    infos[info << 3 | m_costSoFar] = 0 // start node, no cost to get here
    infos[info << 3 | m_totalCost] = goalCell ? this.costToGoal(goalCell) : 0
    infos[info << 3 | m_infoFlags] = infos[info << 3 | m_infoFlags]! & ~INFO_ON_LIST | (AIPathfind.s_useFixedPathfinding ? 0 : INFO_OPEN)
    return true
  }
  getPinched(): boolean { return this.m_pinched }
  setPinched(pinch: boolean): void { this.m_pinched = pinch }
  /** Allocates an info record for a cell. */
  allocateInfo(pos: ICoord2D): boolean {
    if (!this.m_info) {
      this.m_info = PathfindCellInfo.getACellInfo(this, pos.x, pos.y)
      return this.m_info !== 0
    }
    return true
  }
  /** Releases an info record for a cell. */
  releaseInfo(): void {
    const info = this.m_info
    // Without the repair, a cell that keeps its info keeps its parent too, and the next search may start from there.
    if (AIPathfind.s_useFixedPathfinding) {
      if (info) {
        infos[info << 3 | m_pathParent] = 0
      }
    }

    if (this.m_type === PathfindCell_CellType.CELL_OBSTACLE) {
      return
    }
    if (this.m_flags !== PathfindCell_CellFlags.NO_UNITS && !this.m_block.m_hasUnits) {
      return
    }
    if (this.m_aircraftGoal) {
      return
    }

    if (info) {
      if (infos[info << 3 | m_prevOpen] || infos[info << 3 | m_nextOpen] || infos[info << 3 | m_infoFlags]! & INFO_ON_LIST) {
        // Bad release.  Skip for now, better leak than crash.  jba.
        return
      }
      PathfindCellInfo.releaseACellInfo(info)
      this.m_info = 0
    }
  }
  hasInfo(): boolean { return this.m_info !== 0 }
  getZone(): number { return this.m_zone }
  setZone(zone: number): void { this.m_zone = zone }
  /** Sets the goal unit into the info record for a cell. */
  setGoalUnit(unitID: ObjectID, pos: ICoord2D): void {
    if (this.m_block.m_goalUnit) {
      this.m_block.m_goalUnit[this.m_index] = unitID
      this.setFlagsOfUnits()
    } else if (unitID === ObjectID.INVALID_ID) {
      // removing goal.
      if (this.m_info) {
        infoIDs[this.m_info << 2 | m_goalUnitID] = ObjectID.INVALID_ID
        if (infoIDs[this.m_info << 2 | m_posUnitID] === ObjectID.INVALID_ID) {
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
      infoIDs[this.m_info << 2 | m_goalUnitID] = unitID
      if (unitID === infoIDs[this.m_info << 2 | m_posUnitID]) {
        this.m_flags = PathfindCell_CellFlags.UNIT_PRESENT_FIXED
      } else if (infoIDs[this.m_info << 2 | m_posUnitID] === ObjectID.INVALID_ID) {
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
        infoIDs[this.m_info << 2 | m_goalAircraftID] = ObjectID.INVALID_ID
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
      infoIDs[this.m_info << 2 | m_goalAircraftID] = unitID
      this.m_aircraftGoal = true
    }
  }
  /** Sets the position unit into the info record for a cell. */
  setPosUnit(unitID: ObjectID, pos: ICoord2D): void {
    const { m_posUnit, m_goalUnit } = this.m_block
    if (m_posUnit) {
      const here = m_posUnit[this.m_index]!
      if (unitID !== ObjectID.INVALID_ID && here !== ObjectID.INVALID_ID && here === m_goalUnit![this.m_index]) return // as below
      m_posUnit[this.m_index] = unitID
      this.setFlagsOfUnits()
    } else if (unitID === ObjectID.INVALID_ID) {
      // removing position.
      if (this.m_info) {
        infoIDs[this.m_info << 2 | m_posUnitID] = ObjectID.INVALID_ID
        if (infoIDs[this.m_info << 2 | m_goalUnitID] === ObjectID.INVALID_ID) {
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
      if (infoIDs[this.m_info << 2 | m_goalUnitID] !== ObjectID.INVALID_ID && infoIDs[this.m_info << 2 | m_goalUnitID] === infoIDs[this.m_info << 2 | m_posUnitID]) {
        // A unit is already occupying this cell.
        return
      }
      infoIDs[this.m_info << 2 | m_posUnitID] = unitID
      if (unitID === infoIDs[this.m_info << 2 | m_goalUnitID]) {
        this.m_flags = PathfindCell_CellFlags.UNIT_PRESENT_FIXED
      } else if (infoIDs[this.m_info << 2 | m_goalUnitID] === ObjectID.INVALID_ID) {
        this.m_flags = PathfindCell_CellFlags.UNIT_PRESENT_MOVING
      } else {
        this.m_flags = PathfindCell_CellFlags.UNIT_GOAL_OTHER_MOVING
      }
    }
  }
  /** In a large battle: as setGoalUnit and setPosUnit set them, from the two arrays. */
  private setFlagsOfUnits(): void {
    const here = this.m_block.m_posUnit![this.m_index]!, goal = this.m_block.m_goalUnit![this.m_index]!
    const { NO_UNITS, UNIT_GOAL, UNIT_PRESENT_MOVING, UNIT_PRESENT_FIXED, UNIT_GOAL_OTHER_MOVING } = PathfindCell_CellFlags
    this.m_flags = here === goal ? here === ObjectID.INVALID_ID ? NO_UNITS : UNIT_PRESENT_FIXED : here === ObjectID.INVALID_ID ? UNIT_GOAL : goal === ObjectID.INVALID_ID ? UNIT_PRESENT_MOVING : UNIT_GOAL_OTHER_MOVING
  }
  getGoalUnit(): ObjectID {
    if (this.m_block.m_goalUnit) return this.m_block.m_goalUnit[this.m_index]!
    return this.m_info ? infoIDs[this.m_info << 2 | m_goalUnitID]! : ObjectID.INVALID_ID
  }
  getGoalAircraft(): ObjectID { return this.m_info ? infoIDs[this.m_info << 2 | m_goalAircraftID]! : ObjectID.INVALID_ID }
  getPosUnit(): ObjectID {
    if (this.m_block.m_posUnit) return this.m_block.m_posUnit[this.m_index]!
    return this.m_info ? infoIDs[this.m_info << 2 | m_posUnitID]! : ObjectID.INVALID_ID
  }
  getObstacleID(): ObjectID {
    if (AIPathfind.s_useFixedPathfinding) {
      return this.m_obstacleID
    }

    return this.m_info ? infoIDs[this.m_info << 2 | m_infoObstacleID]! : ObjectID.INVALID_ID
  }
  setLayer(layer: PathfindLayerEnum): void { this.m_layer = layer }
  getLayer(): PathfindLayerEnum { return this.m_layer }
  setConnectLayer(layer: PathfindLayerEnum): void { this.m_connectsToLayer = layer }
  getConnectLayer(): PathfindLayerEnum { return this.m_connectsToLayer }
}

/** The cells of this and the next functions are places in the arrays of their block. */
function waterGround(types: Uint8Array, targetCell: Int, sourceCell: Int): boolean {
  const targetType = types[targetCell]!
  const srcType = types[sourceCell]!
  // Asks for one bit, which rubble and impassable bridges have too, as in the C++.
  if (targetType === PathfindCell_CellType.CELL_CLEAR && srcType & PathfindCell_CellType.CELL_WATER) {
    return true
  }
  if (srcType === PathfindCell_CellType.CELL_CLEAR && targetType & PathfindCell_CellType.CELL_WATER) {
    return true
  }

  return false
}

function groundRubble(types: Uint8Array, targetCell: Int, sourceCell: Int): boolean {
  const targetType = types[targetCell]!
  const srcType = types[sourceCell]!
  if (targetType === PathfindCell_CellType.CELL_CLEAR && srcType === PathfindCell_CellType.CELL_RUBBLE) {
    return true
  }
  if (srcType === PathfindCell_CellType.CELL_CLEAR && targetType === PathfindCell_CellType.CELL_RUBBLE) {
    return true
  }

  return false
}

function terrain(types: Uint8Array, targetCell: Int, sourceCell: Int): boolean {
  let targetType = types[targetCell]!
  let srcType = types[sourceCell]!
  if (targetType === PathfindCell_CellType.CELL_OBSTACLE) targetType = PathfindCell_CellType.CELL_CLEAR
  if (srcType === PathfindCell_CellType.CELL_OBSTACLE) srcType = PathfindCell_CellType.CELL_CLEAR
  if (targetType === srcType) {
    return true
  }
  return false
}

function crusherGround(cells: PathfindCellBlock, targetCell: Int, sourceCell: Int): boolean {
  const targetType = cells.m_type[targetCell]!
  const srcType = cells.m_type[sourceCell]!
  if (targetType === PathfindCell_CellType.CELL_OBSTACLE && srcType === PathfindCell_CellType.CELL_CLEAR) return cells.cell(targetCell).isObstacleFence()
  if (srcType === PathfindCell_CellType.CELL_OBSTACLE && targetType === PathfindCell_CellType.CELL_CLEAR) return cells.cell(sourceCell).isObstacleFence()
  return false
}

function groundCliff(types: Uint8Array, targetCell: Int, sourceCell: Int): boolean {
  const targetType = types[targetCell]!
  const srcType = types[sourceCell]!

  if (targetType === PathfindCell_CellType.CELL_CLIFF && srcType === PathfindCell_CellType.CELL_CLEAR) {
    return true
  }
  if (targetType === PathfindCell_CellType.CELL_CLEAR && srcType === PathfindCell_CellType.CELL_CLIFF) {
    return true
  }
  return false
}

function resolveBlockZones(srcZone: Int, targetZone: Int, zoneEquivalency: Uint32Array, sizeOfZE: Int): void {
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

function resolveZones(srcZone: Int, targetZone: Int, zoneEquivalency: Uint32Array, sizeOfZE: Int): void {
  let i
  // We have two zones being combined now. Keep the lower zone.
  srcZone = zoneEquivalency[srcZone]!
  targetZone = zoneEquivalency[targetZone]!
  if (srcZone === targetZone && zoneEquivalency[srcZone] === srcZone) return // the loop would write what is there
  let finalZone
  let lowest
  if (targetZone < srcZone) {
    finalZone = zoneEquivalency[targetZone]!
    lowest = targetZone
  } else {
    finalZone = zoneEquivalency[srcZone]!
    lowest = srcZone
  }
  // The C++ begins at 0. No zone stands for a higher one, so that neither of the two occurs before its own place.
  for (i = lowest; i < sizeOfZE; i++) {
    const ze = zoneEquivalency[i]
    if (ze === targetZone || ze === srcZone) {
      zoneEquivalency[i] = finalZone
    }
  }
}

function flattenZones(zoneArray: Uint32Array, zoneHierarchical: Uint32Array, sizeOfZones: Int): void {
  settleZones(zoneArray, sizeOfZones)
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

/**
 * The zone that this one has become part of. While calculateZones goes over the map, two zones that meet are combined by one entry: the higher zone stands for the lower one, which may stand for a
 * still lower one. The C++ writes the lowest one into all entries at once each time, and settleZones does so once, at the end.
 */
function zoneOf(zoneEquivalency: Uint32Array, zone: Int): Int {
  for (let next = zoneEquivalency[zone]!; next !== zone; next = zoneEquivalency[zone]!) zone = zoneEquivalency[zone] = zoneEquivalency[next]!
  return zone
}
function combineTwoZones(zoneEquivalency: Uint32Array, srcZone: Int, targetZone: Int): void {
  // We have two zones being combined now. Keep the lower zone.
  if (targetZone < srcZone) zoneEquivalency[srcZone] = targetZone
  else zoneEquivalency[targetZone] = srcZone
}
function settleZones(zoneEquivalency: Uint32Array, sizeOfZE: Int): void {
  for (let i = 1; i < sizeOfZE; i++) zoneEquivalency[i] = zoneEquivalency[zoneEquivalency[i]!]!
}

/** The cells are places in `zones`, the m_zone of their block. */
function applyZone(zones: Uint32Array, targetCell: Int, sourceCell: Int, zoneEquivalency: Uint32Array): void {
  const srcZone = zoneOf(zoneEquivalency, zones[sourceCell]!)
  const targetZone = zoneOf(zoneEquivalency, zones[targetCell]!)

  if (targetZone === 0) {
    zones[targetCell] = srcZone
    return
  }
  if (targetZone === srcZone) {
    return // already match.
  }
  combineTwoZones(zoneEquivalency, srcZone, targetZone)
}

function applyBlockZone(zones: Uint32Array, targetCell: Int, sourceCell: Int, zoneEquivalency: Uint32Array, firstZone: Int, sizeOfZE: Int): void {
  const srcZone = zoneEquivalency[zones[sourceCell]! - firstZone]!
  const targetZone = zoneEquivalency[zones[targetCell]! - firstZone]!
  if (targetZone === srcZone) {
    return // already match.
  }
  resolveBlockZones(srcZone, targetZone, zoneEquivalency, sizeOfZE)
}

// Used again and again, so that no garbage arises: the corners of a cell while it is classified.
const cellTopLeft = new Coord3D()
const cellBottomRight = new Coord3D()
const cellCorner = new Coord3D()
const cellRegion = new Region2D()

export class PathfindLayer {
  /** The C++ has a matrix beside it that points into it: here PathfindCellBlock.at. */
  m_blockOfMapCells: PathfindCellBlock | null = null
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
    if (this.m_blockOfMapCells) {
      for (let i = 0; i < this.m_width; i++) {
        for (let j = 0; j < this.m_height; j++) {
          this.m_blockOfMapCells.at(i, j).reset()
        }
      }
      this.m_blockOfMapCells.destroy()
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
    this.m_blockOfMapCells = new PathfindCellBlock(this.m_width, this.m_height)
  }
  /** Classifies the pathfind cells for the bridge layer. */
  classifyCells(): void {
    this.m_startCell.x = -1
    this.m_startCell.y = -1
    this.m_endCell.x = -1
    this.m_endCell.y = -1
    for (let i = 0; i < this.m_width; i++) {
      for (let j = 0; j < this.m_height; j++) {
        const cell = this.m_blockOfMapCells!.at(i, j)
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
          const cell = this.m_blockOfMapCells!.at(i, j)
          if (cell.getConnectLayer() === PathfindLayerEnum.LAYER_GROUND) {
            const groundCell = G.TheAI!.pathfinder()!.getCell(PathfindLayerEnum.LAYER_GROUND, i + this.m_xOrigin, j + this.m_yOrigin)
            if (groundCell) {
              groundCell.setConnectLayer(PathfindLayerEnum.LAYER_INVALID) // disconnect it.
            }
          }
          cell.setType(RTS.GENERALS ? PathfindCell_CellType.CELL_IMPASSABLE : PathfindCell_CellType.CELL_BRIDGE_IMPASSABLE)
        }
      }
    }
  }
  /** Classifies the pathfind cells for the wall bridge layer. */
  classifyWallCells(wallPieces: ObjectID[], numPieces: number): void {
    if (this.m_layer !== PathfindLayerEnum.LAYER_WALL) return
    if (this.m_blockOfMapCells === null) return

    for (let i = 0; i < this.m_width; i++) {
      for (let j = 0; j < this.m_height; j++) {
        const cell = this.m_blockOfMapCells!.at(i, j)
        cell.setConnectLayer(PathfindLayerEnum.LAYER_INVALID)
        cell.setLayer(this.m_layer)
        this.classifyWallMapCell(i + this.m_xOrigin, j + this.m_yOrigin, cell, wallPieces, numPieces)
        cell.setPinched(false)
      }
    }
    // Not taken over: what follows if the wall is destroyed. Only bridges are.

    // Tighten up 1 cell.
    for (let i = 1; i < this.m_width - 1; i++) {
      for (let j = 1; j < this.m_height - 1; j++) {
        const cell = this.m_blockOfMapCells!.at(i, j)
        for (let k = i - 1; k < i + 2; k++) {
          for (let l = j - 1; l < j + 2; l++) {
            const adjacentCell = this.m_blockOfMapCells!.at(k, l)
            if (adjacentCell.getType() !== PathfindCell_CellType.CELL_CLEAR) {
              cell.setPinched(true)
            }
          }
        }
      }
    }
    for (let i = 0; i < this.m_width; i++) {
      for (let j = 0; j < this.m_height; j++) {
        const cell = this.m_blockOfMapCells!.at(i, j)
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
    if (this.m_blockOfMapCells === null) {
      return null
    }
    x -= this.m_xOrigin
    y -= this.m_yOrigin
    if (x < 0 || x >= this.m_width) return null
    if (y < 0 || y >= this.m_height) return null
    const cell = this.m_blockOfMapCells!.at(x, y)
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
        const cell = this.m_blockOfMapCells!.at(i, j)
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
        const cell = this.m_blockOfMapCells!.at(i, j)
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
        cell.setType(OFF_BRIDGE()) // it's off the bridge.
      }

      // check against the end lines.

      const cellBounds = cellRegion
      cellBounds.lo.x = topLeftCorner.x
      cellBounds.lo.y = topLeftCorner.y
      cellBounds.hi.x = bottomRightCorner.x
      cellBounds.hi.y = bottomRightCorner.y

      if (this.m_bridge!.isCellOnSide(cellBounds)) {
        cell.setType(OFF_BRIDGE())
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
            groundCell.setType(RTS.GENERALS ? PathfindCell_CellType.CELL_IMPASSABLE : PathfindCell_CellType.CELL_BRIDGE_IMPASSABLE)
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
        cell.setType(OFF_BRIDGE()) // it's off the bridge.
      }
    }
  }
}

export class ZoneBlock {
  m_cellOrigin: ICoord2D = new ICoord2D()
  m_firstZone: number = 0 // First zone in this block.
  m_numZones: number = 0 // Number of zones in this block.  If == 1, there is only one zone, and no zone equivalency arrays will be allocated.
  m_zonesAllocated: number = 0
  m_groundCliffZones: Uint32Array | null = null
  m_groundWaterZones: Uint32Array | null = null
  m_groundRubbleZones: Uint32Array | null = null
  m_crusherZones: Uint32Array | null = null
  m_interactsWithBridge: boolean = false
  constructor() {}
  destroy(): void { this.freeZones() }
  /** What blockCalculateZones comes to for a block of one zone. */
  setOnlyZone(bounds: IRegion2D, zone: number): void {
    this.m_cellOrigin.set(bounds.lo)
    this.m_firstZone = zone
    this.m_numZones = 1
    this.allocateZones()
  }
  /**
   * Allocate zone equivalency arrays large enough to hold required entries.  If the arrays are already
   * large enough, reuse.  Then calculate terrain equivalencies.
   */
  blockCalculateZones(map: PathfindCellBlock, layers: PathfindLayer[], bounds: IRegion2D): void {
    let i, j
    this.m_cellOrigin.set(bounds.lo)
    const { m_type: types, m_zone: zones, m_height: column } = map
    let minZone = map.at(bounds.lo.x, bounds.lo.y).getZone()
    let maxZone = minZone

    for (j = bounds.lo.y; j <= bounds.hi.y; j++) {
      for (i = bounds.lo.x; i <= bounds.hi.x; i++) {
        const zone = zones[i * column + j]!
        if (minZone > zone) minZone = zone
        if (maxZone < zone) maxZone = zone
      }
    }
    this.m_firstZone = minZone
    this.m_numZones = (1 + maxZone - minZone) & 0xffff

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
        const cell = i * column + j
        if (i > bounds.lo.x && zones[cell] !== zones[cell - column]) {
          if (waterGround(types, cell, cell - column)) {
            applyBlockZone(zones, cell, cell - column, this.m_groundWaterZones!, this.m_firstZone, this.m_numZones)
          }
          if (groundRubble(types, cell, cell - column)) {
            applyBlockZone(zones, cell, cell - column, this.m_groundRubbleZones!, this.m_firstZone, this.m_numZones)
          }
          if (groundCliff(types, cell, cell - column)) {
            applyBlockZone(zones, cell, cell - column, this.m_groundCliffZones!, this.m_firstZone, this.m_numZones)
          }
          if (crusherGround(map, cell, cell - column)) {
            applyBlockZone(zones, cell, cell - column, this.m_crusherZones!, this.m_firstZone, this.m_numZones)
          }
        }
        if (j > bounds.lo.y && zones[cell] !== zones[cell - 1]) {
          if (waterGround(types, cell, cell - 1)) {
            applyBlockZone(zones, cell, cell - 1, this.m_groundWaterZones!, this.m_firstZone, this.m_numZones)
          }
          if (groundRubble(types, cell, cell - 1)) {
            applyBlockZone(zones, cell, cell - 1, this.m_groundRubbleZones!, this.m_firstZone, this.m_numZones)
          }
          if (groundCliff(types, cell, cell - 1)) {
            applyBlockZone(zones, cell, cell - 1, this.m_groundCliffZones!, this.m_firstZone, this.m_numZones)
          }
          if (crusherGround(map, cell, cell - 1)) {
            applyBlockZone(zones, cell, cell - 1, this.m_crusherZones!, this.m_firstZone, this.m_numZones)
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
    zone = (zone - this.m_firstZone) >>> 0
    if (crusher) {
      zone = this.m_crusherZones![zone]!
      zone = (zone - this.m_firstZone) >>> 0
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

    return (zone + this.m_firstZone) >>> 0
  }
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
    this.m_groundCliffZones = new Uint32Array(this.m_zonesAllocated)
    this.m_groundWaterZones = new Uint32Array(this.m_zonesAllocated)
    this.m_groundRubbleZones = new Uint32Array(this.m_zonesAllocated)
    this.m_crusherZones = new Uint32Array(this.m_zonesAllocated)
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
/** They grow with the map. In the C++ both have maxZones places, and it writes behind them on a map of more than some 1,300 by 1,300 cells. */
let scratchZoneEquivalency = new Uint32Array(maxZones)
let scratchCollapsedZones = new Int32Array(maxZones)
let scratchZoneOfBlock = new Uint32Array(0)
const scratchBounds = new IRegion2D()
const scratchNdx = new ICoord2D()

/** Is all ground of a block of one kind, and does no bridge begin there? */
function isOneKind({ m_type: types, m_connectsToLayer: connects, m_height: column }: PathfindCellBlock, { lo, hi }: IRegion2D): boolean {
  const type = types[lo.x * column + lo.y]!
  for (let i = lo.x; i <= hi.x; i++) for (let cell = i * column + lo.y, last = i * column + hi.y; cell <= last; cell++) if (types[cell] !== type || connects[cell]! > PathfindLayerEnum.LAYER_GROUND) return false
  return true
}

// Used again and again by updateZonesForModify.
const modifiedBounds = new IRegion2D()
const modifiedBlockBounds = new IRegion2D()

const HAS_ZONES = 0
const MAY_GET_ZONES = 1
const GETS_NO_ZONES = 2

export class PathfindZoneManager {
  m_blockOfZoneBlocks: ZoneBlock[] | null = null
  m_zoneBlocks: ZoneBlock[][] | null = null
  m_zoneBlockExtent: ICoord2D = new ICoord2D()
  /** ZoneBlock::m_markedPassable of all blocks */
  m_markedPassable: Uint8Array = new Uint8Array(0)
  /** Not in the C++: for each block whether all of its cells have a zone, as behind calculateZones, and if not, whether updateZonesForModify can find one for them: HAS_ZONES, MAY_GET_ZONES, GETS_NO_ZONES */
  m_unzoned: Uint8Array = new Uint8Array(0)
  m_maxZone: number = 0
  m_nextFrameToCalculateZones: number = 0
  m_zonesAllocated: number = 0
  m_groundCliffZones: Uint32Array | null = null
  m_groundWaterZones: Uint32Array | null = null
  m_groundRubbleZones: Uint32Array | null = null
  m_terrainZones: Uint32Array | null = null
  m_crusherZones: Uint32Array | null = null
  m_hierarchicalZones: Uint32Array | null = null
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
    if (RTS.GENERALS) {
      this.m_nextFrameToCalculateZones = 0
      return
    }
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
  updateZonesForModify(map: PathfindCellBlock, layers: PathfindLayer[], structureBounds: IRegion2D, globalBounds: IRegion2D): void {
    if (RTS.GENERALS) return // It counts all zones anew in the same frame.
    const { m_zone: zones, m_type: types, m_height: column } = map
    const bounds = modifiedBounds.set(structureBounds)
    bounds.hi.x++
    bounds.hi.y++
    if (bounds.hi.x > globalBounds.hi.x) {
      bounds.hi.x = globalBounds.hi.x
    }
    if (bounds.hi.y > globalBounds.hi.y) {
      bounds.hi.y = globalBounds.hi.y
    }

    if (bounds.lo.x > bounds.hi.x || bounds.lo.y > bounds.hi.y) return

    // The C++ looks at all blocks and passes over those that do not touch the bounds.
    const blockOf = (cell: number): number => Math.max(0, Math.floor(cell / PathfindZoneManager_ZONE_BLOCK_SIZE))
    const lastX = Math.min(this.m_zoneBlockExtent.x - 1, blockOf(bounds.hi.x - globalBounds.lo.x)), lastY = Math.min(this.m_zoneBlockExtent.y - 1, blockOf(bounds.hi.y - globalBounds.lo.y))
    for (let xBlock = blockOf(bounds.lo.x - globalBounds.lo.x); xBlock <= lastX; xBlock++) {
      for (let yBlock = blockOf(bounds.lo.y - globalBounds.lo.y); yBlock <= lastY; yBlock++) {
        // All below is for cells without a zone. The bounds of a fence reach to the end of the map, and the C++ looks at each cell up to there.
        const at = xBlock * this.m_zoneBlockExtent.y + yBlock
        if (this.m_unzoned[at] !== MAY_GET_ZONES) {
          this.m_zoneBlocks![xBlock][yBlock].setInteractsWithBridge(false)
          continue
        }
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
        this.m_zoneBlocks![xBlock][yBlock].setInteractsWithBridge(false)
        const { lo, hi } = blockBounds
        let isFilled = false
        for (let j = lo.y; j <= hi.y; j++) {
          for (let i = lo.x, cell = i * column + j; i <= hi.x; i++, cell += column) {
            if (zones[cell] !== PathfindZoneManager_UNINITIALIZED_ZONE) continue
            const type = types[cell]
            if (i > lo.x && type === types[cell - column]) zones[cell] = zones[cell - column]!
            if (j > lo.y) {
              if (zones[cell] === PathfindZoneManager_UNINITIALIZED_ZONE && type === types[cell - 1]) zones[cell] = zones[cell - 1]!
              if (zones[cell] === PathfindZoneManager_UNINITIALIZED_ZONE && i < hi.x && type === types[cell + column - 1] && type === types[cell + column]) zones[cell] = zones[cell + column - 1]!
            }
            if (zones[cell] !== PathfindZoneManager_UNINITIALIZED_ZONE) isFilled = true
          }
        }
        for (let j = hi.y; j >= lo.y; j--) {
          for (let i = hi.x, cell = i * column + j; i >= lo.x; i--, cell -= column) {
            if (zones[cell] !== PathfindZoneManager_UNINITIALIZED_ZONE) continue
            const type = types[cell]
            if (i < hi.x && type === types[cell + column]) zones[cell] = zones[cell + column]!
            if (j < hi.y) {
              if (zones[cell] === PathfindZoneManager_UNINITIALIZED_ZONE && type === types[cell + 1]) zones[cell] = zones[cell + 1]!
              if (zones[cell] === PathfindZoneManager_UNINITIALIZED_ZONE && i < hi.x && type === types[cell + column + 1] && type === types[cell + column]) zones[cell] = zones[cell + column + 1]!
            }
            if (zones[cell] !== PathfindZoneManager_UNINITIALIZED_ZONE) isFilled = true
          }
        }
        if (this.hasAllZones(map, xBlock, yBlock)) this.m_unzoned[at] = HAS_ZONES
        // Whoever looks at the whole block once more finds no more for it, until something in it changes.
        else if (!isFilled && lo.x % PathfindZoneManager_ZONE_BLOCK_SIZE === 0 && lo.y % PathfindZoneManager_ZONE_BLOCK_SIZE === 0 && hi.x === Math.min(lo.x + PathfindZoneManager_ZONE_BLOCK_SIZE - 1, globalBounds.hi.x) && hi.y === Math.min(lo.y + PathfindZoneManager_ZONE_BLOCK_SIZE - 1, globalBounds.hi.y)) this.m_unzoned[at] = GETS_NO_ZONES
      }
    }
  }
  /** For the cells that stand for another thing now. */
  forgetZone(map: PathfindCellBlock, x: number, y: number): void {
    map.at(x, y).setZone(PathfindZoneManager_UNINITIALIZED_ZONE)
    this.m_unzoned[Math.floor(x / PathfindZoneManager_ZONE_BLOCK_SIZE) * this.m_zoneBlockExtent.y + Math.floor(y / PathfindZoneManager_ZONE_BLOCK_SIZE)] = MAY_GET_ZONES
  }
  /** A cell of the map has another type now, and may have the zone of its neighbour with that. */
  typeChanged(x: number, y: number): void {
    const at = Math.floor(x / PathfindZoneManager_ZONE_BLOCK_SIZE) * this.m_zoneBlockExtent.y + Math.floor(y / PathfindZoneManager_ZONE_BLOCK_SIZE)
    if (this.m_unzoned[at] === GETS_NO_ZONES) this.m_unzoned[at] = MAY_GET_ZONES
  }
  private hasAllZones(map: PathfindCellBlock, xBlock: number, yBlock: number): boolean {
    const { m_zone: zones, m_height: column } = map
    const x = xBlock * PathfindZoneManager_ZONE_BLOCK_SIZE, y = yBlock * PathfindZoneManager_ZONE_BLOCK_SIZE
    const lastX = Math.min(x + PathfindZoneManager_ZONE_BLOCK_SIZE, map.count / column), lastY = Math.min(y + PathfindZoneManager_ZONE_BLOCK_SIZE, column)
    for (let i = x; i < lastX; i++) for (let j = y; j < lastY; j++) if (zones[i * column + j] === PathfindZoneManager_UNINITIALIZED_ZONE) return false
    return true
  }
  /**
   * Calculate zones.  A zone is an area of the same terrain - clear, water or cliff.
   * The utility of zones is that if current location and destiontion are in the same zone,
   * you can successfully pathfind.
   * If you are a multiple terrain vehicle, like amphibious transport, the lookup is a little more
   * complicated.
   */
  calculateZones(map: PathfindCellBlock, layers: PathfindLayer[], globalBounds: IRegion2D): void {
    this.m_maxZone = 1 // we start using zone 0 as a flag.
    let zoneEquivalency = scratchZoneEquivalency
    let i, j
    zoneEquivalency[0] = 0 // the others when they are given out
    for (i = 0; i < layers.length; i++) {
      layers[i]!.setZone(0)
    }

    const xCount = ((globalBounds.hi.x - globalBounds.lo.x + 1 + PathfindZoneManager_ZONE_BLOCK_SIZE - 1) / PathfindZoneManager_ZONE_BLOCK_SIZE) | 0
    const yCount = ((globalBounds.hi.y - globalBounds.lo.y + 1 + PathfindZoneManager_ZONE_BLOCK_SIZE - 1) / PathfindZoneManager_ZONE_BLOCK_SIZE) | 0

    // Of the cells of the map, and the distance of a cell from its neighbour to the left.
    const cells = map ?? new PathfindCellBlock(0, 0) // a map that is not there has no cells
    const { m_type: types, m_zone: zones, m_connectsToLayer: connects } = cells
    const column = cells.m_height

    const giveZone = (): number => {
      if (this.m_maxZone === zoneEquivalency.length) {
        scratchZoneEquivalency = new Uint32Array(this.m_maxZone * 2)
        scratchCollapsedZones = new Int32Array(this.m_maxZone * 2)
        scratchZoneEquivalency.set(zoneEquivalency)
        zoneEquivalency = scratchZoneEquivalency
      }
      return zoneEquivalency[this.m_maxZone] = this.m_maxZone++
    }
    // Not in the C++: most blocks are ground of one kind. Such a one has one zone, which stands here until it is written into the cells, and only its edges can meet another zone. The others have 0.
    if (scratchZoneOfBlock.length < xCount * yCount) scratchZoneOfBlock = new Uint32Array(xCount * yCount)
    const zoneOfBlock = scratchZoneOfBlock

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
        const block = xBlock * yCount + yBlock
        this.m_zoneBlocks![xBlock]![yBlock]!.setInteractsWithBridge(false)
        if (!RTS.GENERALS && isOneKind(cells, bounds)) {
          zoneOfBlock[block] = giveZone()
          continue
        }
        zoneOfBlock[block] = 0
        for (j = bounds.lo.y; j <= bounds.hi.y; j++) {
          for (i = bounds.lo.x; i <= bounds.hi.x; i++) {
            const cell = i * column + j, type = types[cell]!

            // The C++ calls applyZone for the cell to the left and for the one above it. Nearly always both have the same zone, or one of them is of another type.
            let zone = i > bounds.lo.x && type === types[cell - column] ? zones[cell - column]! : 0
            if (j > bounds.lo.y && type === types[cell - 1]) {
              const above = zones[cell - 1]!
              if (zone === 0) zone = above
              else if (zone !== above) {
                const one = zoneOf(zoneEquivalency, zone), other = zoneOf(zoneEquivalency, above)
                if (one !== other) combineTwoZones(zoneEquivalency, other, one)
              }
            }
            if (zone === 0) {
              zone = zones[cell] = giveZone()
              if (RTS.GENERALS && this.m_maxZone >= maxZones) break
            }
            zones[cell] = zone
            if (connects[cell]! > PathfindLayerEnum.LAYER_GROUND) {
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
    // Here and in the last walk over the map the C++ goes along the rows. That comes to the same, since of two zones that meet the lower one stays, and along
    // the columns the cells lie one behind the other in memory.
    for (i = globalBounds.lo.x; i <= globalBounds.hi.x; i++) {
      xBlock = ((i - globalBounds.lo.x) / PathfindZoneManager_ZONE_BLOCK_SIZE) | 0
      for (yBlock = 0; yBlock < yCount; yBlock++) {
        const low = i * column + globalBounds.lo.y + yBlock * PathfindZoneManager_ZONE_BLOCK_SIZE, high = Math.min(low + PathfindZoneManager_ZONE_BLOCK_SIZE - 1, i * column + globalBounds.hi.y), only = zoneOfBlock[xBlock * yCount + yBlock]!
        if (only) for (let cell = low, zone = collapsedZones[only]!; cell <= high; cell++) zones[cell] = zone
        else for (let cell = low; cell <= high; cell++) zones[cell] = collapsedZones[zones[cell]!]!
      }
    }

    i = 0
    while (i < layers.length) {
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

        if (zoneOfBlock[xBlock * yCount + yBlock]) this.m_zoneBlocks![xBlock]![yBlock]!.setOnlyZone(bounds, zones[bounds.lo.x * column + bounds.lo.y]!)
        else this.m_zoneBlocks![xBlock]![yBlock]!.blockCalculateZones(map, layers, bounds)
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

    const meetAbove = (cell: number): void => {
      const top = cell - 1

      if (RTS.GENERALS) this.combineZones(cells, cell, top)
      else if (types[cell] === types[top]) applyZone(zones, cell, top, hierarchicalZones)
      else {
        // Here the C++ does not skip the ladder below for terrain and crushers. None of the three holds then: one cell is an obstacle and the other clear.
        if (terrain(types, cell, top)) {
          applyZone(zones, cell, top, terrainZones)
        }

        if (crusherGround(cells, cell, top)) {
          applyZone(zones, cell, top, crusherZones)
        }

        if (waterGround(types, cell, top)) applyZone(zones, cell, top, groundWaterZones)
        else if (groundRubble(types, cell, top)) applyZone(zones, cell, top, groundRubbleZones)
        else if (groundCliff(types, cell, top)) applyZone(zones, cell, top, groundCliffZones)
      }
    }

    const maxZone = this.m_maxZone
    i = globalBounds.lo.x
    while (i <= globalBounds.hi.x) {
      xBlock = ((i - globalBounds.lo.x) / PathfindZoneManager_ZONE_BLOCK_SIZE) | 0
      const firstInBlock = globalBounds.lo.x + xBlock * PathfindZoneManager_ZONE_BLOCK_SIZE, blockColumn = xBlock * yCount
      j = globalBounds.lo.y
      while (j <= globalBounds.hi.y) {
        const cell = i * column + j
        // Inside a block of one kind no two zones meet.
        if (i > firstInBlock && (j - globalBounds.lo.y) % PathfindZoneManager_ZONE_BLOCK_SIZE === 0 && zoneOfBlock[blockColumn + (((j - globalBounds.lo.y) / PathfindZoneManager_ZONE_BLOCK_SIZE) | 0)]) {
          if (j > globalBounds.lo.y && zones[cell] !== zones[cell - 1]) meetAbove(cell)
          j += PathfindZoneManager_ZONE_BLOCK_SIZE
          continue
        }

        if (connects[cell]! > PathfindLayerEnum.LAYER_GROUND && types[cell] === PathfindCell_CellType.CELL_CLEAR) {
          const layer = layers[connects[cell]!]!
          combineTwoZones(hierarchicalZones, zoneOf(hierarchicalZones, zones[cell]!), zoneOf(hierarchicalZones, layer.getZone()))
        }

        if (i > globalBounds.lo.x && zones[cell] !== zones[cell - column]) {
          const left = cell - column

          if (RTS.GENERALS) this.combineZones(cells, cell, left)
          else if (types[cell] === types[left]) applyZone(zones, cell, left, hierarchicalZones) //if this is true, skip all the ones below
          else {
            let notTerrainOrCrusher = true // if this is false, skip the if-else-ladder below

            if (terrain(types, cell, left)) {
              applyZone(zones, cell, left, terrainZones)
              notTerrainOrCrusher = false
            }

            if (crusherGround(cells, cell, left)) {
              applyZone(zones, cell, left, crusherZones)
              notTerrainOrCrusher = false
            }

            if (notTerrainOrCrusher) {
              if (waterGround(types, cell, left)) applyZone(zones, cell, left, groundWaterZones)
              else if (groundRubble(types, cell, left)) applyZone(zones, cell, left, groundRubbleZones)
              else if (groundCliff(types, cell, left)) applyZone(zones, cell, left, groundCliffZones)
            }
          }
        }

        if (j > globalBounds.lo.y && zones[cell] !== zones[cell - 1]) meetAbove(cell)

        ++j
      }

      ++i
    }

    //FLATTEN HIERARCHICAL ZONES
    settleZones(hierarchicalZones, maxZone)

    //THIS BLOCK IS 20%
    flattenZones(groundCliffZones, hierarchicalZones, this.m_maxZone)
    flattenZones(groundWaterZones, hierarchicalZones, this.m_maxZone)
    flattenZones(groundRubbleZones, hierarchicalZones, this.m_maxZone)
    flattenZones(terrainZones, hierarchicalZones, this.m_maxZone)
    flattenZones(crusherZones, hierarchicalZones, this.m_maxZone)

    this.m_unzoned.fill(HAS_ZONES)
    this.m_nextFrameToCalculateZones = 0xffffffff
  }
  /** What calculateZones of Generals does with two neighbours: it asks for all six kinds, where Zero Hour stops at the first. */
  private combineZones(cells: PathfindCellBlock, cell: number, other: number): void {
    const { m_type: types, m_zone: zones } = cells
    if (types[cell] === types[other]) applyZone(zones, cell, other, this.m_hierarchicalZones!)
    if (waterGround(types, cell, other)) applyZone(zones, cell, other, this.m_groundWaterZones!)
    if (groundRubble(types, cell, other)) applyZone(zones, cell, other, this.m_groundRubbleZones!)
    if (groundCliff(types, cell, other)) applyZone(zones, cell, other, this.m_groundCliffZones!)
    if (terrain(types, cell, other)) applyZone(zones, cell, other, this.m_terrainZones!)
    if (crusherGround(cells, cell, other)) applyZone(zones, cell, other, this.m_crusherZones!)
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
  getBlockZone(acceptableSurfaces: number, crusher: boolean, cellX: number, cellY: number, map: PathfindCellBlock): number {
    const blockX = toInt(cellX / PathfindZoneManager_ZONE_BLOCK_SIZE)
    const blockY = toInt(cellY / PathfindZoneManager_ZONE_BLOCK_SIZE)

    if (blockX < 0 || blockX >= this.m_zoneBlockExtent.x) {
      return 0
    }
    if (blockY < 0 || blockY >= this.m_zoneBlockExtent.y) {
      return 0
    }
    const zone = this.m_zoneBlocks![blockX][blockY].getEffectiveZone(acceptableSurfaces, crusher, map.at(cellX, cellY).getZone())
    if (RTS.GENERALS ? zone > this.m_maxZone : zone >= this.m_maxZone) {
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
    this.m_markedPassable = new Uint8Array(this.m_zoneBlockExtent.x * this.m_zoneBlockExtent.y).fill(1)
    this.m_unzoned = new Uint8Array(this.m_markedPassable.length).fill(MAY_GET_ZONES)
    this.m_zoneBlocks = []
    let i
    for (i = 0; i < this.m_zoneBlockExtent.x; i++) {
      this.m_zoneBlocks[i] = this.m_blockOfZoneBlocks.slice(i * this.m_zoneBlockExtent.y, (i + 1) * this.m_zoneBlockExtent.y)
    }
  }
  clearPassableFlags(): void { this.m_markedPassable.fill(0) }
  isPassable(cellX: number, cellY: number): boolean {
    const blockX = toInt(cellX / PathfindZoneManager_ZONE_BLOCK_SIZE)
    const blockY = toInt(cellY / PathfindZoneManager_ZONE_BLOCK_SIZE)

    if (blockX < 0 || blockX >= this.m_zoneBlockExtent.x) {
      return false
    }
    if (blockY < 0 || blockY >= this.m_zoneBlockExtent.y) {
      return false
    }
    return this.m_markedPassable[blockX * this.m_zoneBlockExtent.y + blockY] !== 0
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
    return this.m_markedPassable[blockX * this.m_zoneBlockExtent.y + blockY] !== 0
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
    this.m_markedPassable[blockX * this.m_zoneBlockExtent.y + blockY] = passable ? 1 : 0
  }
  setAllPassable(): void { this.m_markedPassable.fill(1) }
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
    this.m_groundCliffZones = new Uint32Array(this.m_zonesAllocated)
    this.m_groundWaterZones = new Uint32Array(this.m_zonesAllocated)
    this.m_groundRubbleZones = new Uint32Array(this.m_zonesAllocated)
    this.m_terrainZones = new Uint32Array(this.m_zonesAllocated)
    this.m_crusherZones = new Uint32Array(this.m_zonesAllocated)
    this.m_hierarchicalZones = new Uint32Array(this.m_zonesAllocated)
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

// What the searches for a path share. None of them can begin before the one before it is done, so these objects serve all of them.

/** the neighboring cells: first the orthogonal ones, then the diagonal ones */
const neighborDelta = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, y]) => new ICoord2D(x, y))
const numNeighbors = 8
const firstDiagonal = 4
const neighborAdjacent = [0, 1, 2, 3, 0]
const neighborFlags = [false, false, false, false, false, false, false, false]

const newCellCoord = new ICoord2D()
const changedCellCoord = new ICoord2D()
const adjacentCell = new ICoord2D()
const lineStart = new ICoord2D()
const lineEnd = new ICoord2D()
const lineCellCoord = new ICoord2D()
const neighborInfo = new TCheckMovementInfo()

const queueTerrainExtent = new Region3D()
const queueBounds = new IRegion2D()

const clipFromCell = new ICoord2D()
const clipToCell = new ICoord2D()
const clippedFromCell = new ICoord2D()
const clippedToCell = new ICoord2D()

const zoneBlockExtent = new ICoord2D()
const examinedZones = new Uint32Array(PathfindZoneManager_ZONE_BLOCK_SIZE)
const scanCell = new ICoord2D()
const scanDelta = new ICoord2D()
const bridgeNdx = new ICoord2D()
const bridgeToNdx = new ICoord2D()

const tightenPos = new Coord3D()

class ExamineCellsStruct {
  /** Not in the C++: the search that this belongs to, and what it asks its unit only once */
  search: number = 0
  lineBase: number = 0
  acceptableSurfaces: number = 0
  downhillOnly: boolean = false
  canPathThroughUnits: boolean = false
  centerInCell: boolean = false
  isHuman: boolean = false
  isCrusher: boolean = false
  radius: number = 0
  obj: Object | null = null
  goalCell: PathfindCell | null = null
}

class MADStruct {
  declare obj: Object
  declare ignoreID: ObjectID
  constructor(obj: Object, ignoreID: ObjectID) {
    this.obj = obj
    this.ignoreID = ignoreID
  }
}

class GroundCellsStruct {
  centerInCell: boolean = false
  pathDiameter: number = 0
  goalCell: PathfindCell | null = null
  crusher: boolean = false
}
const groundCells = new GroundCellsStruct()

class TightenPathStruct {
  obj: Object | null = null
  declare locomotorSet: LocomotorSet
  layer: PathfindLayerEnum = 0
  radius: number = 0
  center: boolean = false
  foundNewDest: boolean = false
  orgDestPos: Coord3D = new Coord3D()
  newDestPos: Coord3D = new Coord3D()
}

const groundHeightOfCell = (x: number, y: number): number => G.TheTerrainLogic!.getGroundHeight(fround(x * PATHFIND_CELL_SIZE_F), fround(y * PATHFIND_CELL_SIZE_F))

/** Initializes the "open" list to contain the start cell. */
function startOpenList(pathfinder: Pathfinder, parentCell: PathfindCell): void {
  const openList = pathfinder.m_openList
  pathfinder.forgetLastSearch()
  if (!AIPathfind.s_useFixedPathfinding) {
    openList.reset(parentCell)
  } else {
    openList.reset()
    parentCell.putOnSortedOpenList(openList)
  }
}

/** Not in the C++: which neighbors of a cell on the ground may not be on a list yet, one bit for each. The map goes on all around the cell. */
function neighborsToExamine(onLine: Int32Array, index: number, height: number, lineBase: number): number {
  const limit = lineBase + LINE_BLOCKED | 0
  const left = index - height | 0
  const right = index + height | 0
  return (onLine[right]! >= limit ? 1 : 0) | (onLine[index + 1]! >= limit ? 2 : 0) | (onLine[left]! >= limit ? 4 : 0) | (onLine[index - 1]! >= limit ? 8 : 0) |
    (onLine[right + 1]! >= limit ? 16 : 0) | (onLine[left + 1]! >= limit ? 32 : 0) | (onLine[left - 1]! >= limit ? 64 : 0) | (onLine[right - 1]! >= limit ? 128 : 0)
}

/** Not in the C++: where followLine stands on a line toward the goal: the cell, its cost so far, Bresenham's numerator, and how many steps of the longer side are left. */
class LinePosition {
  cell: number = 0
  cost: number = 0
  num: number = 0
  steps: number = 0
}
/**
 * Not in the C++: goes along a line as long as each cell is on a list and costs no more than the way along the line, and says whether that is so up to the goal. Nine of ten cells are like that,
 * and examineCellsCallback only goes on there. A function of its own, since V8 makes a small loop without calls twice as fast.
 */
function followLine(onLine: Int32Array, base: number, at: LinePosition, den: number, numadd: number, long: number, short: number): boolean {
  let { cell, num } = at
  let limit = base + at.cost + COST_ORTHOGONAL / 2 | 0
  let steps = at.steps
  while (steps > 0) {
    const sum = num + numadd | 0
    const full = den - 1 - sum >> 31 // -1 when the numerator is full, and else 0: no processor can guess which one comes, so there is no branch for it
    const corner = cell + (short & full) | 0
    const to = corner + long | 0
    const cornerCost = onLine[corner]!
    const cost = onLine[to]!
    if (cornerCost > limit || cost > cornerCost + COST_ORTHOGONAL / 2) break
    num = sum - (den & full) | 0
    limit = cost + COST_ORTHOGONAL / 2 | 0
    cell = to
    steps = steps - 1 | 0
  }
  at.cell = cell
  at.cost = limit - COST_ORTHOGONAL / 2 - base | 0
  at.num = num
  at.steps = steps
  return steps === 0
}
const linePosition = new LinePosition()

/** The end of a search that has not found its goal. */
function endFailedSearch(pathfinder: Pathfinder, parentCell: PathfindCell, goalCell: PathfindCell): void {
  if (!AIPathfind.s_useFixedPathfinding) {
    goalCell.releaseInfo()
    pathfinder.cleanOpenAndClosedLists()
  } else {
    pathfinder.cleanOpenAndClosedLists()
    parentCell.releaseInfo()
    goalCell.releaseInfo()
  }
}

/** The original crashes when it runs out of infos in the middle of a hierarchical search. The reference cleans up and searches from then on in the repaired way. */
function endSearchWithoutInfos(pathfinder: Pathfinder, goalCell: PathfindCell): void {
  if (!AIPathfind.s_useFixedPathfinding) {
    AIPathfind.s_useFixedPathfinding = true
    pathfinder.forceCleanCells()
  } else {
    pathfinder.cleanOpenAndClosedLists()
    goalCell.releaseInfo()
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
const radiusOfUnit = intRef()
const centerOfUnit = ref(false)
const snapCell = new ICoord2D()
const snapDest = new Coord3D()
const landingExtent = new Region3D()
/** Of checkForLanding and checkForTarget. */
const checkedDest = new Coord3D()
/** Of checkForMovement. */
const movementAllies = new Uint32Array(5)

export class Pathfinder extends PathfindServicesInterface implements Snapshot {
  /** The C++ has a matrix m_map beside it that points into it: here PathfindCellBlock.at. */
  m_blockOfMapCells: PathfindCellBlock | null = null
  m_extent: IRegion2D = new IRegion2D()
  m_logicalExtent: IRegion2D = new IRegion2D()
  m_openList: PathfindOpenList = new PathfindOpenList()
  m_closedList: PathfindCellList = new PathfindCellList()
  m_isMapReady: boolean = false
  m_isTunneling: boolean = false
  debugPathPos: Coord3D = new Coord3D()
  debugPath: Path | null = null
  m_ignoreObstacleID: ObjectID = 0
  m_zoneManager: PathfindZoneManager = new PathfindZoneManager()
  /** Not in the C++: see letUnitsGo. */
  m_hasNoUnits: boolean = false
  /** In a large battle a map with many bridges has more of them: see addBridge. */
  m_layers: PathfindLayer[] = Array.from({ length: PathfindLayerEnum.LAYER_LAST + 1 }, () => new PathfindLayer())
  m_wallPieces: ObjectID[] = Array.from({ length: MAX_WALL_PIECES }, () => 0)
  m_numWallPieces: number = 0
  m_wallHeight: number = 0
  m_moveAlliesDepth: number = 0
  m_queuedPathfindRequests: Int32Array = new Int32Array(PATHFIND_QUEUE_LEN)
  m_queuePRHead: number = 0
  m_queuePRTail: number = 0
  m_cumulativeCellsAllocated: number = 0
  // Of a large battle
  m_large: LargeMap | null = null
  m_largeQueue: LargeQueue = new LargeQueue()
  /** Not in the C++: the number of the running search, for what it knows of the cells */
  m_search: number = 0
  m_examineCells: ExamineCellsStruct = new ExamineCellsStruct()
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
  /** Find a short, valid path between given locations. Uses A* algorithm. */
  override findPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, rawTo: Coord3D | null): Path | null {
    if (Large.on && isLargeWay(this, obj!, rawTo!)) return largeFindPath(this, obj!, locomotorSet, from!, rawTo!)
    if (!this.clientSafeQuickDoesPathExist(locomotorSet, from, rawTo)) {
      return null
    }
    let isHuman = true
    if (obj && obj.getControllingPlayer() && obj.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER) {
      isHuman = false // computer gets to cheat.
    }

    this.m_zoneManager.clearPassableFlags()
    const hPat = this.findHierarchicalPath(isHuman, locomotorSet, from, rawTo, false)
    if (hPat) {
      hPat.destroy()
    } else {
      this.m_zoneManager.setAllPassable()
    }

    const path = this.internalFindPath(obj, locomotorSet, from, rawTo)
    // It gives up after 30,000 cells, and into a building it looks around in all directions: nobody would capture what lies behind a river. So in a large battle he goes up to it first.
    return path === null && Large.on ? largeFindPath(this, obj!, locomotorSet, from!, rawTo!) : path
  }
  override findClosestPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, rawTo: Coord3D | null, blocked: boolean, pathCostMultiplier: number, _moveAllies: boolean): Path | null {
    if (Large.on && isLargeWay(this, obj!, rawTo!)) {
      const path = largeFindPath(this, obj!, locomotorSet, from!, rawTo!, pathCostMultiplier)
      if (path) rawTo!.set(path.getLastNode()!.getPosition())
      return path
    }
    let isHuman = true
    if (obj && obj.getControllingPlayer() && obj.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER) {
      isHuman = false // computer gets to cheat.
    }

    if (locomotorSet.getValidSurfaces() === 0) return null

    if (this.m_isMapReady === false) return null

    this.m_isTunneling = false

    if (!obj) return null

    let canPathThroughUnits = false
    if (obj.getAIUpdateInterface()) canPathThroughUnits = obj.getAIUpdateInterface()!.canPathThroughUnits()
    this.getRadiusAndCenter(obj, outRadius, outCenter)
    const radius = outRadius.value
    const centerInCell = outCenter.value

    const to = searchTo.set(rawTo!)
    if (!centerInCell) {
      to.x = fround(to.x + PATHFIND_CELL_SIZE_F / 2)
      to.y = fround(to.y + PATHFIND_CELL_SIZE_F / 2)
    }

    const isCrusher = obj.getCrusherLevel() > 0

    const clipFrom = searchFrom.set(from!)
    this.clip(clipFrom, to)

    const destinationLayer = G.TheTerrainLogic!.getLayerForDestination(to)
    // determine goal cell
    const goalCell = this.getClippedCell(destinationLayer, to)
    if (goalCell === null) return null

    if (goalCell.getZone() === 0 && destinationLayer === PathfindLayerEnum.LAYER_WALL) return null

    let goalOnObstacle = false
    if (this.m_ignoreObstacleID !== ObjectID.INVALID_ID) {
      // Check for object on structure.
      // srj sez: check for obstacle on AIRFIELD... only want to do this for things
      // that are "parked" on the airfield, but not for things hovering over an obstacle
      // (eg, a chinook over a supply dock).
      const goalObj = G.TheGameLogic!.findObjectByID(this.m_ignoreObstacleID)
      if (goalObj) {
        const ignoreCell = this.getClippedCell(goalObj.getLayer(), goalObj.getPosition())!
        if (goalCell.getObstacleID() === ignoreCell.getObstacleID() && goalCell.getObstacleID() !== ObjectID.INVALID_ID) {
          const newObstacle = G.TheGameLogic!.findObjectByID(goalCell.getObstacleID())
          if (newObstacle !== null && newObstacle.isKindOf(KindOfType.KINDOF_FS_AIRFIELD)) {
            this.m_ignoreObstacleID = goalCell.getObstacleID()
            goalOnObstacle = true
          } else {
            if (this.m_ignoreObstacleID === goalCell.getObstacleID()) goalOnObstacle = true
          }
        }
      }
    }

    // determine start cell
    const startCellNdx = searchStartCell
    this.worldToCell(from, startCellNdx)
    let parentCell = this.getClippedCell(obj.getLayer(), clipFrom)
    if (parentCell === null) return null

    if (this.validMovementPosition(isCrusher, locomotorSet.getValidSurfaces(), parentCell) === false) {
      this.m_isTunneling = true // We can't move from our current location.  So relax the constraints.
    }
    const info = searchInfo
    info.cell.set(startCellNdx)
    info.layer = obj.getLayer()
    info.centerInCell = centerInCell
    info.radius = radius
    info.considerTransient = blocked
    info.acceptableSurfaces = locomotorSet.getValidSurfaces()
    if (!this.checkForMovement(obj, info) || info.enemyFixed) {
      this.m_isTunneling = true // We can't move from our current location.  So relax the constraints.
    }

    let gotHierarchicalPath = false
    if (this.m_isTunneling) {
      this.m_zoneManager.setAllPassable() // can't optimize.
    } else {
      this.m_zoneManager.clearPassableFlags()
      const hPat = this.findClosestHierarchicalPath(isHuman, locomotorSet, from, rawTo, false)
      if (hPat) {
        hPat.destroy()
        gotHierarchicalPath = true
      } else {
        this.m_zoneManager.setAllPassable()
      }
    }
    const startedStuck = this.m_isTunneling

    const pos2d = searchCell
    this.worldToCell(to, pos2d)
    if (!goalCell.allocateInfo(pos2d)) return null
    if (parentCell !== goalCell) {
      this.worldToCell(clipFrom, pos2d)
      if (!parentCell.allocateInfo(pos2d)) {
        if (AIPathfind.s_useFixedPathfinding) goalCell.releaseInfo()
        return null
      }
    }
    parentCell.startPathfind(goalCell)

    let closesetCell: PathfindCell | null = null
    let closestDistanceSqr = FLT_MAX
    let closestDistScreenSqr = FLT_MAX

    // initialize "open" list to contain start cell
    startOpenList(this, parentCell)

    // "closed" list is initially empty
    this.m_closedList.reset()
    let count = 0
    //
    // Continue search until "open" list is empty, or
    // until goal is found.
    //
    let foundGoal = false
    while (!this.m_openList.empty()) {
      // take head cell off of open list - it has lowest estimated total path cost
      parentCell = this.m_openList.getHead()!
      parentCell.removeFromOpenList(this.m_openList)

      if (parentCell === goalCell) {
        // success - found a path to the goal
        if (!goalOnObstacle) {
          // See if the goal is a valid destination.  If not, accept closest cell.
          if (closesetCell !== null && !canPathThroughUnits &&
            !this.checkDestination(obj, parentCell.getXIndex(), parentCell.getYIndex(), parentCell.getLayer(), radius, centerInCell)) {
            if (RTS.GENERALS) break
            foundGoal = true
            // Continue processing the open list to find a possibly closer cell. jba. [8/25/2003]
            continue
          }
        }

        if (G.TheWritableGlobalData!.m_debugAI) this.debugShowSearch(true)
        this.m_isTunneling = false
        // construct and return path
        const path = this.buildActualPath(obj, locomotorSet.getValidSurfaces(), from, goalCell, centerInCell, blocked)
        if (!AIPathfind.s_useFixedPathfinding) {
          parentCell.releaseInfo()
          goalCell.releaseInfo()
          this.cleanOpenAndClosedLists()
        } else {
          this.cleanOpenAndClosedLists()
          parentCell.releaseInfo()
          goalCell.releaseInfo()
        }
        return path
      }
      // put parent cell onto closed list - its evaluation is finished
      parentCell.putOnClosedList(this.m_closedList)
      if (!this.m_isTunneling &&
        this.checkDestination(obj, parentCell.getXIndex(), parentCell.getYIndex(), parentCell.getLayer(), radius, centerInCell)) {
        if (!startedStuck || this.validMovementPosition(isCrusher, locomotorSet.getValidSurfaces(), parentCell)) {
          const dx = IABS(goalCell.getXIndex() - parentCell.getXIndex())
          const dy = IABS(goalCell.getYIndex() - parentCell.getYIndex())
          let distSqr = fround(fround(dx * dx) + fround(dy * dy))
          if (distSqr < closestDistScreenSqr) closestDistScreenSqr = distSqr
          const cost = parentCell.getCostSoFar()
          distSqr = fround(distSqr + fround(fround(cost * fround(cost * COST_TO_DISTANCE_FACTOR_SQR)) * pathCostMultiplier))
          if (distSqr < closestDistanceSqr) {
            closesetCell = parentCell
            closestDistanceSqr = distSqr
          }
        }
      }

      const dx = IABS(goalCell.getXIndex() - parentCell.getXIndex())
      const dy = IABS(goalCell.getYIndex() - parentCell.getYIndex())
      const distSqr = fround(fround(dx * dx) + fround(dy * dy))
      // If we are 2x farther than the closest location already found, don't continue.
      if (distSqr > fround(closestDistScreenSqr * 4)) {
        let skip = false
        if (!gotHierarchicalPath) skip = true
        if (count > 2000) skip = true
        if (closestDistScreenSqr < 10 * 10 * PATHFIND_CELL_SIZE_F) skip = true
        if (skip) continue
      }
      // If we haven't already found the goal cell, continue examining. [8/25/2003]
      if (!foundGoal) {
        // Check to see if we can change layers in this cell.
        this.checkChangeLayers(parentCell)
        count = (count + this.examineNeighboringCells(parentCell, goalCell, locomotorSet, isHuman, centerInCell, radius, startCellNdx, obj, Pathfinder_NO_ATTACK)) | 0
      }
    }

    if (closesetCell) {
      // success - found a path to near the goal
      if (G.TheWritableGlobalData!.m_debugAI) this.debugShowSearch(true)

      this.m_isTunneling = false
      rawTo!.x = fround(fround(closesetCell.getXIndex() * PATHFIND_CELL_SIZE_F) + PATHFIND_CELL_SIZE_F / 2)
      rawTo!.y = fround(fround(closesetCell.getYIndex() * PATHFIND_CELL_SIZE_F) + PATHFIND_CELL_SIZE_F / 2)
      // construct and return path
      const path = this.buildActualPath(obj, locomotorSet.getValidSurfaces(), from, closesetCell, centerInCell, blocked)
      endFailedSearch(this, parentCell, goalCell)
      return path
    }

    // failure - goal cannot be reached
    this.m_isTunneling = false
    endFailedSearch(this, parentCell, goalCell)
    return null
  }
  override findAttackPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, victim: Object | null, victimPos: Coord3D | null, weapon: Weapon | null): Path | null {
    if (this.m_isMapReady === false) return null // Should always be ok.

    const isCrusher = obj ? obj.getCrusherLevel() > 0 : false
    this.getRadiusAndCenter(obj, outRadius, outCenter)
    const radius = outRadius.value
    const centerInCell = outCenter.value

    // Quick check:  See if moving couple of cells towards the victim will work.
    {
      const curPos = obj!.getPosition()!
      const goalPos = victim ? victim.getPosition()! : victimPos!
      const delta = searchDelta
      delta.set_Real_Real_Real(fround(goalPos.x - curPos.x), fround(goalPos.y - curPos.y), 0)
      delta.normalize()
      delta.x = fround(delta.x * PATHFIND_CELL_SIZE_F)
      delta.y = fround(delta.y * PATHFIND_CELL_SIZE_F)
      for (let i = 1; i < 10; i++) {
        const testPos = searchTo.set(curPos)
        testPos.x = fround(testPos.x + fround(fround(delta.x * i) * 0.5))
        testPos.y = fround(testPos.y + fround(fround(delta.y * i) * 0.5))

        const cellNdx = searchCell
        this.worldToCell(testPos, cellNdx)
        const aCell = this.getCell(obj!.getLayer(), cellNdx.x, cellNdx.y)
        if (aCell === null) break
        if (!this.validMovementPosition(isCrusher, locomotorSet.getValidSurfaces(), aCell)) break
        if (!this.checkDestination(obj, cellNdx.x, cellNdx.y, obj!.getLayer(), radius, centerInCell)) break
        if (weapon!.isGoalPosWithinAttackRange(obj, testPos, victim, victimPos)) {
          if (!this.isAttackViewBlockedByObstacle(obj, testPos, victim, victimPos!)) {
            // return path.
            const path = Path.newInstance()
            path.prependNode(testPos, obj!.getLayer())
            path.prependNode(curPos, obj!.getLayer())
            path.getFirstNode()!.setNextOptimized(path.getFirstNode()!.getNext())
            if (G.TheWritableGlobalData!.m_debugAI === AIDebugOptions.AI_DEBUG_PATHS) this.setDebugPath(path)
            return path
          }
        }
      }
    }

    const ATTACK_CELL_LIMIT = 2500 // this is a rather expensive operation, so limit the search.

    let isHuman = true
    if (obj && obj.getControllingPlayer() && obj.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER) {
      isHuman = false // computer gets to cheat.
    }
    this.m_zoneManager.clearPassableFlags()
    const hPat = this.findClosestHierarchicalPath(isHuman, locomotorSet, from, victimPos, isCrusher)
    if (hPat) {
      hPat.destroy()
    } else {
      this.m_zoneManager.setAllPassable()
    }

    let cellCount = 0

    let attackDistance = REAL_TO_INT(weapon!.getAttackDistance(obj, victim, victimPos))
    attackDistance = (attackDistance + 3 * PATHFIND_CELL_SIZE) | 0

    // determine start cell
    const startCellNdx = searchStartCell
    const objPos = searchFrom.set(obj!.getPosition()!)
    // since worldtocell truncates, add.
    if (centerInCell) {
      objPos.x = fround(objPos.x + PATHFIND_CELL_SIZE_F / 2)
      objPos.y = fround(objPos.y + PATHFIND_CELL_SIZE_F / 2)
    }
    this.worldToCell(objPos, startCellNdx)
    let parentCell = this.getClippedCell(obj!.getLayer(), objPos)
    if (parentCell === null) return null
    if (!obj!.getAIUpdateInterface()) return null // shouldn't happen, but can't move it without an ai.
    const startCell = parentCell

    if (!parentCell.allocateInfo(startCellNdx)) return null
    parentCell.startPathfind(null)

    // determine start cell
    const victimCellNdx = searchCell
    this.worldToCell(victim ? victim.getPosition() : victimPos, victimCellNdx)

    // determine goal cell
    const goalCell = this.getCell(PathfindLayerEnum.LAYER_GROUND, victimCellNdx.x, victimCellNdx.y)
    if (goalCell === null || !goalCell.allocateInfo(victimCellNdx)) {
      if (AIPathfind.s_useFixedPathfinding) parentCell.releaseInfo()
      return null
    }

    // initialize "open" list to contain start cell
    startOpenList(this, parentCell)

    // "closed" list is initially empty
    this.m_closedList.reset()

    //
    // Continue search until "open" list is empty, or
    // until goal is found.
    //

    let checkLOS = false
    if (!victim) checkLOS = true
    if (victim && !victim.isSignificantlyAboveTerrain()) checkLOS = true

    while (!this.m_openList.empty()) {
      // take head cell off of open list - it has lowest estimated total path cost
      parentCell = this.m_openList.getHead()!
      parentCell.removeFromOpenList(this.m_openList)

      const cellCenter = searchCellCenter
      this.adjustCoordToCell(parentCell.getXIndex(), parentCell.getYIndex(), centerInCell, cellCenter, parentCell.getLayer())

      ///@todo - Adjust cost intersecting path - closer to front is more expensive. jba.
      if (weapon!.isGoalPosWithinAttackRange(obj, cellCenter, victim, victimPos) &&
        this.checkDestination(obj, parentCell.getXIndex(), parentCell.getYIndex(), parentCell.getLayer(), radius, centerInCell)) {
        // check line of sight.
        let viewBlocked = false
        if (checkLOS) viewBlocked = this.isAttackViewBlockedByObstacle(obj, cellCenter, victim, victimPos!)
        if (startCell === parentCell) {
          // We never want to accept our starting cell.
          // If we could attack from there, we wouldn't be calling
          // FindAttackPath.  Usually happens cause the cell is valid for attack, but
          // a point near the cell center isn't, and that happens to be where the
          // attacker is standing, and it's too close to move to.
          viewBlocked = true
        } else {
          // If through some unfortunate rounding, we end up moving near ourselves,
          // don't want it.
          const cellPos = cellCenter // the C++ computes it once more
          const dx = fround(cellPos.x - objPos.x)
          const dy = fround(cellPos.y - objPos.y)
          if (fround(sqr(dx) + sqr(dy)) < sqr(PATHFIND_CELL_SIZE_F * 0.5)) viewBlocked = true
        }
        if (!viewBlocked) {
          // success - found a path to the goal
          if (G.TheWritableGlobalData!.m_debugAI) this.debugShowSearch(true)
          // put parent cell onto closed list - its evaluation is finished
          if (!RTS.GENERALS) parentCell.putOnClosedList(this.m_closedList)
          // construct and return path
          if (!RTS.GENERALS && obj!.isKindOf(KindOfType.KINDOF_VEHICLE)) {
            // Strip backwards.
            let lastBlocked: PathfindCell | null = null
            let cur: PathfindCell | null = parentCell
            let useLargeRadius = false
            let cellLimit = 12 // Magic number, yes I know - jba.   It is about 4 * size of an average vehicle width (3 cells) [8/15/2003]
            while (cur) {
              cellLimit--
              if (cellLimit < 0) break
              const info = searchInfo
              info.cell.x = cur.getXIndex()
              info.cell.y = cur.getYIndex()
              info.layer = cur.getLayer()
              if (useLargeRadius) {
                info.centerInCell = centerInCell
                info.radius = radius
              } else {
                info.centerInCell = true
                info.radius = 0
              }
              info.considerTransient = false
              info.acceptableSurfaces = locomotorSet.getValidSurfaces()
              const cell = this.getCell(info.layer, info.cell.x, info.cell.y)
              let unitIdle = false
              if (cell) {
                const posUnit = cell.getPosUnit()
                const unit = G.TheGameLogic!.findObjectByID(posUnit)
                if (unit && unit.getAI() && unit.getAI()!.isIdle()) unitIdle = true
              }
              const checkMovement = this.checkForMovement(obj, info)
              const blockedByEnemy = info.enemyFixed
              let blockedByAllies = info.allyFixedCount !== 0 || info.allyGoal
              if (unitIdle) {
                // If the unit present is idle, it doesn't block allies. [8/18/2003]
                blockedByAllies = false
              }

              if (!checkMovement || blockedByEnemy || blockedByAllies) {
                lastBlocked = cur
                useLargeRadius = true
              } else {
                useLargeRadius = false
              }
              cur = cur.getParentCell()
            }
            if (lastBlocked) {
              parentCell = lastBlocked
              if (lastBlocked.getParentCell()) parentCell = lastBlocked.getParentCell()!
            }
          }
          const path = this.buildActualPath(obj, locomotorSet.getValidSurfaces(), obj!.getPosition(), parentCell, centerInCell, false)
          if (!AIPathfind.s_useFixedPathfinding) {
            if (RTS.GENERALS) parentCell.releaseInfo()
            if (goalCell.hasInfo() && !goalCell.getClosed() && !goalCell.getOpen()) goalCell.releaseInfo()
            this.cleanOpenAndClosedLists()
          } else {
            this.cleanOpenAndClosedLists()
            parentCell.releaseInfo()
            goalCell.releaseInfo()
          }
          return path
        }
      }
      // The C++ looks for the cell closest to the victim here and uses it nowhere.

      // put parent cell onto closed list - its evaluation is finished
      parentCell.putOnClosedList(this.m_closedList)

      if (cellCount < ATTACK_CELL_LIMIT) {
        // Check to see if we can change layers in this cell.
        this.checkChangeLayers(parentCell)
        cellCount = (cellCount + this.examineNeighboringCells(parentCell, goalCell, locomotorSet, isHuman, centerInCell, radius, startCellNdx, obj, attackDistance)) | 0
      }
    }

    this.m_isTunneling = false
    if (!AIPathfind.s_useFixedPathfinding) {
      if (goalCell.hasInfo() && !goalCell.getClosed() && !goalCell.getOpen()) goalCell.releaseInfo()
      this.cleanOpenAndClosedLists()
    } else {
      this.cleanOpenAndClosedLists()
      parentCell.releaseInfo()
      goalCell.releaseInfo()
    }
    return null
  }
  override findSafePath(obj: Object | null, locomotorSet: LocomotorSet, _from: Coord3D | null, repulsorPos1: Coord3D | null, repulsorPos2: Coord3D | null, repulsorRadius: number): Path | null {
    if (this.m_isMapReady === false) return null // Should always be ok.

    const MAX_CELLS = 2000 // this is a rather expensive operation, so limit the search.

    this.getRadiusAndCenter(obj, outRadius, outCenter)
    const radius = outRadius.value
    const centerInCell = outCenter.value
    const repulsorDistSqr = fround(repulsorRadius * repulsorRadius)
    let cellCount = 0
    let isHuman = true
    if (obj && obj.getControllingPlayer() && obj.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER) {
      isHuman = false // computer gets to cheat.
    }

    this.m_zoneManager.setAllPassable()
    // determine start cell
    const startCellNdx = searchStartCell
    this.worldToCell(obj!.getPosition(), startCellNdx)
    let parentCell = this.getClippedCell(obj!.getLayer(), obj!.getPosition())
    if (parentCell === null) return null
    if (!obj!.getAIUpdateInterface()) return null // shouldn't happen, but can't move it without an ai.
    if (!parentCell.allocateInfo(startCellNdx)) return null
    parentCell.startPathfind(null)

    // initialize "open" list to contain start cell
    startOpenList(this, parentCell)

    // "closed" list is initially empty
    this.m_closedList.reset()

    //
    // Continue search until "open" list is empty, or
    // until goal is found.
    //

    let farthestDistanceSqr = 0

    while (!this.m_openList.empty()) {
      // take head cell off of open list - it has lowest estimated total path cost
      parentCell = this.m_openList.getHead()!
      parentCell.removeFromOpenList(this.m_openList)

      const cellCenter = searchCellCenter
      this.adjustCoordToCell(parentCell.getXIndex(), parentCell.getYIndex(), centerInCell, cellCenter, parentCell.getLayer())

      ///@todo - Adjust cost intersecting path - closer to front is more expensive. jba.
      let dx = fround(cellCenter.x - repulsorPos1!.x)
      let dy = fround(cellCenter.y - repulsorPos1!.y)
      let ok = false
      let distSqr = fround(fround(dx * dx) + fround(dy * dy))
      dx = fround(cellCenter.x - repulsorPos2!.x)
      dy = fround(cellCenter.y - repulsorPos2!.y)
      const distSqr2 = fround(fround(dx * dx) + fround(dy * dy))
      if (distSqr2 < distSqr) distSqr = distSqr2
      if (distSqr > repulsorDistSqr) ok = true
      if (this.m_openList.empty() && cellCount > 0) {
        ok = true // exhausted the search space, just take the last cell.
      }
      if (distSqr > farthestDistanceSqr) {
        farthestDistanceSqr = distSqr
        if (cellCount > MAX_CELLS) {
          ok = true // Already a big search, just take this one.
        }
      }
      if (ok && this.checkDestination(obj, parentCell.getXIndex(), parentCell.getYIndex(), parentCell.getLayer(), radius, centerInCell)) {
        // success - found a path to the goal
        if (G.TheWritableGlobalData!.m_debugAI) this.debugShowSearch(true)
        // construct and return path
        const path = this.buildActualPath(obj, locomotorSet.getValidSurfaces(), obj!.getPosition(), parentCell, centerInCell, false)
        if (!AIPathfind.s_useFixedPathfinding) {
          parentCell.releaseInfo()
          this.cleanOpenAndClosedLists()
        } else {
          this.cleanOpenAndClosedLists()
          parentCell.releaseInfo()
        }
        return path
      }

      // put parent cell onto closed list - its evaluation is finished
      parentCell.putOnClosedList(this.m_closedList)

      // Check to see if we can change layers in this cell.
      this.checkChangeLayers(parentCell)

      cellCount = (cellCount + this.examineNeighboringCells(parentCell, null, locomotorSet, isHuman, centerInCell, radius, startCellNdx, obj, Pathfinder_NO_ATTACK)) | 0
    }

    this.m_isTunneling = false
    if (!AIPathfind.s_useFixedPathfinding) {
      this.cleanOpenAndClosedLists()
    } else {
      this.cleanOpenAndClosedLists()
      parentCell.releaseInfo()
    }
    return null
  }
  override patchPath(obj: Object | null, locomotorSet: LocomotorSet, originalPath: Path | null, blocked: boolean): Path | null {
    if (originalPath === null) return null
    if (Large.on) return largeFindPath(this, obj!, locomotorSet, obj!.getPosition()!, originalPath.getLastNode()!.getPosition())
    this.getRadiusAndCenter(obj, outRadius, outCenter)
    const radius = outRadius.value
    const centerInCell = outCenter.value
    let isHuman = true
    if (obj && obj.getControllingPlayer() && obj.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER) {
      isHuman = false // computer gets to cheat.
    }

    this.m_zoneManager.setAllPassable()

    const CELL_LIMIT = 2000 // max cells to examine.
    let cellCount = 0

    const currentPosition = obj!.getPosition()!

    // determine start cell
    const startCellNdx = searchStartCell
    const startPos = searchFrom.set(obj!.getPosition()!)
    if (!centerInCell) {
      // Twice x and never y, in the C++ too.
      startPos.x = fround(startPos.x + PATHFIND_CELL_SIZE_F * 0.5)
      startPos.x = fround(startPos.x + PATHFIND_CELL_SIZE_F * 0.5)
    }
    this.worldToCell(startPos, startCellNdx)
    let parentCell = this.getClippedCell(obj!.getLayer(), currentPosition)
    if (parentCell === null) return null
    if (!obj!.getAIUpdateInterface()) return null // shouldn't happen, but can't move it without an ai.

    this.m_isTunneling = false

    if (!parentCell.allocateInfo(startCellNdx)) return null
    parentCell.startPathfind(null)

    // initialize "open" list to contain start cell
    startOpenList(this, parentCell)

    // "closed" list is initially empty
    this.m_closedList.reset()

    //
    // Continue search until "open" list is empty, or
    // until goal is found.
    //

    let startNode: PathNode
    const goalPos = searchTo.set(originalPath.getLastNode()!.getPosition()!)
    let goalDeltaSqr = fround(sqr(fround(goalPos.x - currentPosition.x)) + sqr(fround(goalPos.y - currentPosition.y)))
    for (startNode = originalPath.getLastNode()!; startNode !== originalPath.getFirstNode(); startNode = startNode.getPrevious()!) {
      const cellCoord = searchCell
      this.worldToCell(startNode.getPosition(), cellCoord)
      const info = searchInfo
      info.cell.set(cellCoord)
      info.layer = startNode.getLayer()
      info.centerInCell = centerInCell
      info.radius = radius
      info.considerTransient = blocked
      info.acceptableSurfaces = locomotorSet.getValidSurfaces()
      const dx = cellCoord.x - startCellNdx.x
      const dy = cellCoord.y - startCellNdx.y
      if (dx < -2 || dx > 2) info.considerTransient = false
      if (dy < -2 || dy > 2) info.considerTransient = false
      if (!this.checkForMovement(obj, info)) break
      if (info.allyFixedCount || info.enemyFixed) {
        break // Don't patch through cells that are occupied.
      }
      const curSqr = fround(sqr(fround(startNode.getPosition()!.x - currentPosition.x)) + sqr(fround(startNode.getPosition()!.y - currentPosition.y)))
      if (curSqr < goalDeltaSqr) {
        goalPos.set(startNode.getPosition()!)
        goalDeltaSqr = curSqr
      }
    }
    if (startNode === originalPath.getLastNode()) {
      this.cleanOpenAndClosedLists()
      return null // no open nodes.
    }
    const candidateGoal = this.getCell_PathfindLayerEnum_Coord3D(PathfindLayerEnum.LAYER_GROUND, goalPos)! // just using for cost estimates.
    const goalCellNdx = searchCell
    this.worldToCell(goalPos, goalCellNdx)
    if (!candidateGoal.allocateInfo(goalCellNdx)) {
      if (AIPathfind.s_useFixedPathfinding) this.cleanOpenAndClosedLists()
      return null
    }

    while (!this.m_openList.empty()) {
      // take head cell off of open list - it has lowest estimated total path cost
      parentCell = this.m_openList.getHead()!
      parentCell.removeFromOpenList(this.m_openList)

      const cellCenter = searchCellCenter
      this.adjustCoordToCell(parentCell.getXIndex(), parentCell.getYIndex(), centerInCell, cellCenter, parentCell.getLayer())
      let matchNode: PathNode
      let found = false
      for (matchNode = originalPath.getLastNode()!; matchNode !== startNode; matchNode = matchNode.getPrevious()!) {
        if (cellCenter.x === matchNode.getPosition()!.x && cellCenter.y === matchNode.getPosition()!.y) {
          found = true
          break
        }
      }
      if (found) {
        // success - found a path to the goal
        if (G.TheWritableGlobalData!.m_debugAI) this.debugShowSearch(true)
        this.m_isTunneling = false
        // construct and return path
        const path = Path.newInstance()
        for (let node = originalPath.getLastNode()!; node !== matchNode; node = node.getPrevious()!) {
          path.prependNode(node.getPosition(), node.getLayer())
        }
        this.prependCells(path, obj!.getPosition(), parentCell, centerInCell)

        // cleanup the path by checking line of sight
        path.optimize(obj, locomotorSet.getValidSurfaces(), blocked)
        if (!AIPathfind.s_useFixedPathfinding) {
          parentCell.releaseInfo()
          this.cleanOpenAndClosedLists()
          candidateGoal.releaseInfo()
        } else {
          this.cleanOpenAndClosedLists()
          parentCell.releaseInfo()
          candidateGoal.releaseInfo()
        }

        return path
      }
      // put parent cell onto closed list - its evaluation is finished
      parentCell.putOnClosedList(this.m_closedList)

      if (cellCount < CELL_LIMIT) {
        // Check to see if we can change layers in this cell.
        this.checkChangeLayers(parentCell)
        cellCount = (cellCount + this.examineNeighboringCells(parentCell, null, locomotorSet, isHuman, centerInCell, radius, startCellNdx, obj, Pathfinder_NO_ATTACK)) | 0
      }
    }

    this.m_isTunneling = false
    if (!AIPathfind.s_useFixedPathfinding) {
      if (!candidateGoal.getOpen() && !candidateGoal.getClosed()) {
        // Not on one of the lists
        candidateGoal.releaseInfo()
      }
      this.cleanOpenAndClosedLists()
    } else {
      this.cleanOpenAndClosedLists()
      parentCell.releaseInfo()
      candidateGoal.releaseInfo()
    }
    return null
  }
  destroy(): void {
    PathfindCellInfo.releaseCellInfos()
  }
  reset(): void {
    this.m_hasNoUnits = false
    this.m_large = null
    this.m_largeQueue = new LargeQueue()
    if (this.m_blockOfMapCells) {
      this.m_blockOfMapCells.destroy()
      this.m_blockOfMapCells = null
    }

    for (const layer of this.m_layers) layer.reset()
    this.m_layers.length = PathfindLayerEnum.LAYER_LAST + 1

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
  crc(xfer: Xfer | null): void {
    m_extentBytes[0] = this.m_extent.lo.x
    m_extentBytes[1] = this.m_extent.lo.y
    m_extentBytes[2] = this.m_extent.hi.x
    m_extentBytes[3] = this.m_extent.hi.y
    xfer!.xferUser(m_extentBytes, 16)
    xfer!.xferBool(refTo(this, 'm_isMapReady'))
    xfer!.xferBool(refTo(this, 'm_isTunneling'))

    const obsolete1 = ref(0)
    xfer!.xferInt(obsolete1)

    xfer!.xferUser_Ref(refTo(this, 'm_ignoreObstacleID'), XferType.Enum)

    xfer!.xferUser(this.m_queuedPathfindRequests, 4 * PATHFIND_QUEUE_LEN)
    xfer!.xferInt(refTo(this, 'm_queuePRHead'))
    xfer!.xferInt(refTo(this, 'm_queuePRTail'))

    xfer!.xferInt(refTo(this, 'm_numWallPieces'))
    // A fault of the C++: it takes &m_wallPieces[MAX_WALL_PIECES] each time, behind the end of the array, where m_numWallPieces lies.
    for (let i = 0; i < MAX_WALL_PIECES; ++i) xfer!.xferInt(refTo(this, 'm_numWallPieces'))

    xfer!.xferReal(refTo(this, 'm_wallHeight'))
    xfer!.xferInt(refTo(this, 'm_cumulativeCellsAllocated'))
  }
  xfer(xfer: Xfer | null): void {
    // version
    const currentVersion = 1
    const version = ref<number>(currentVersion)
    xfer!.xferVersion(version, currentVersion)
  }
  loadPostProcess(): void {}
  /**
   * Does any path exist from 'from' to 'to' given the locomotor set
   * This is the quick check, only looks at whether the terrain is possible or
   * impossible to path over.  Doesn't take other units into account.
   * False means it is impossible to path.
   * True means it is possible given the terrain, but there may be units in the way.
   */
  clientSafeQuickDoesPathExist(locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null): boolean {
    // See if terrain or building is blocking the destination.
    const destinationLayer = G.TheTerrainLogic!.getLayerForDestination(to)
    if (!this.validMovementPosition_Bool_PathfindLayerEnum_LocomotorSet_Coord3D(false, destinationLayer, locomotorSet, to)) {
      return false
    }
    const fromLayer = G.TheTerrainLogic!.getLayerForDestination(from)

    const parentCell = this.getClippedCell(fromLayer, from)!
    const goalCell = this.getClippedCell(destinationLayer, to)!
    if (goalCell.getType() === PathfindCell_CellType.CELL_CLIFF) {
      return false // No goals on cliffs.
    }
    let doingTerrainZone = false
    let zone1 = this.m_zoneManager.getEffectiveZone(locomotorSet.getValidSurfaces(), false, parentCell.getZone())

    if (parentCell.getType() === PathfindCell_CellType.CELL_OBSTACLE) {
      doingTerrainZone = true
      if (!RTS.GENERALS && zone1 === PathfindZoneManager_UNINITIALIZED_ZONE) {
        // We are in a building that just got placed, and zones haven't been updated yet. [8/8/2003]
        // It is better to return a false positive than a false negative. jba.
        return true
      }
    }
    let zone2 = this.m_zoneManager.getEffectiveZone(locomotorSet.getValidSurfaces(), false, goalCell.getZone())
    if (goalCell.getType() === PathfindCell_CellType.CELL_OBSTACLE) {
      doingTerrainZone = true
    }
    if (doingTerrainZone) {
      zone1 = parentCell.getZone()
      zone1 = this.m_zoneManager.getEffectiveTerrainZone(zone1)
      zone1 = this.m_zoneManager.getEffectiveZone(locomotorSet.getValidSurfaces(), false, zone1)
      zone1 = this.m_zoneManager.getEffectiveTerrainZone(zone1)
      zone2 = goalCell.getZone()
      zone2 = this.m_zoneManager.getEffectiveTerrainZone(zone2)
      zone2 = this.m_zoneManager.getEffectiveZone(locomotorSet.getValidSurfaces(), false, zone2)
      zone2 = this.m_zoneManager.getEffectiveTerrainZone(zone2)
    }
    // If the terrain is connected using this locomotor set, we can path somehow.
    if (zone1 === zone2) {
      // There is not terrain blocking the from & to.
      return true
    }
    return false // no path exists
  }
  /** The same for the user interface, which does not take structures into account. */
  clientSafeQuickDoesPathExistForUI(locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null): boolean {
    // See if terrain or building is blocking the destination.
    const destinationLayer = G.TheTerrainLogic!.getLayerForDestination(to)
    const fromLayer = G.TheTerrainLogic!.getLayerForDestination(from)

    const parentCell = this.getClippedCell(fromLayer, from)!
    const goalCell = this.getClippedCell(destinationLayer, to)!
    if (goalCell.getType() === PathfindCell_CellType.CELL_CLIFF) {
      return false // No goals on cliffs.
    }

    let zone1 = this.m_zoneManager.getEffectiveZone(locomotorSet.getValidSurfaces(), false, parentCell.getZone())
    let zone2 = this.m_zoneManager.getEffectiveZone(locomotorSet.getValidSurfaces(), false, goalCell.getZone())

    if (zone1 === PathfindZoneManager_UNINITIALIZED_ZONE || zone2 === PathfindZoneManager_UNINITIALIZED_ZONE) {
      // We are in a building that just got placed, and zones haven't been updated yet. [8/8/2003]
      // It is better to return a false positive than a false negative. jba.
      return true
    }
    /* Do the effective terrain zone.  This feedback is for the ui, so we won't take structures into account,
      beacuse if they are visible it will be obvious, and if they are stealthed they should be invisible to the
      pathing as well. jba. */
    zone1 = parentCell.getZone()
    zone1 = this.m_zoneManager.getEffectiveTerrainZone(zone1)
    zone1 = this.m_zoneManager.getEffectiveZone(locomotorSet.getValidSurfaces(), false, zone1)
    zone1 = this.m_zoneManager.getEffectiveTerrainZone(zone1)
    zone2 = goalCell.getZone()
    zone2 = this.m_zoneManager.getEffectiveTerrainZone(zone2)
    zone2 = this.m_zoneManager.getEffectiveZone(locomotorSet.getValidSurfaces(), false, zone2)
    zone2 = this.m_zoneManager.getEffectiveTerrainZone(zone2)

    if (zone1 === PathfindZoneManager_UNINITIALIZED_ZONE) {
      // We are in a building that just got placed, and zones haven't been updated yet. [8/8/2003]
      // It is better to return a false positive than a false negative. jba.
      return true
    }
    // If the terrain is connected using this locomotor set, we can path somehow.
    if (zone1 === zone2) {
      // There is not terrain blocking the from & to.
      return true
    }
    return false // no path exists
  }
  /** Queues an object to do a pathfind. It will call the object's ai update.doPathfind() during processPathfindQueue(). */
  queueForPath(id: ObjectID): boolean {
    if (Large.on) {
      this.m_largeQueue.add(id)
      return true
    }
    /* Check & see if we are already queued. */
    let slot = this.m_queuePRHead
    while (slot !== this.m_queuePRTail) {
      if (this.m_queuedPathfindRequests[slot] === id) {
        return true
      }
      slot++
      if (slot >= PATHFIND_QUEUE_LEN) {
        slot = 0
      }
    }

    // Tail is the first available slot.
    let nextSlot = this.m_queuePRTail + 1
    if (nextSlot >= PATHFIND_QUEUE_LEN) {
      nextSlot = 0
    }
    if (nextSlot === this.m_queuePRHead) {
      return false
    }
    this.m_queuedPathfindRequests[this.m_queuePRTail] = id
    this.m_queuePRTail = nextSlot
    return true
  }
  /** Process some path requests in the pathfind queue. */
  processPathfindQueue(): void {
    if (!this.m_isMapReady) {
      return
    }

    if (this.m_zoneManager.needToCalculateZones()) {
      this.m_zoneManager.calculateZones(this.m_blockOfMapCells!, this.m_layers, this.m_extent)
      if (!Large.on) return
    }

    this.readLogicalExtent()

    this.m_cumulativeCellsAllocated = 0 // Number of pathfind cells examined.
    if (Large.on) {
      Work.cells = 0
      for (let left = this.m_largeQueue.share; left > 0 && this.m_largeQueue.size > 0 && this.m_cumulativeCellsAllocated < PATHFIND_CELLS_PER_FRAME && Work.cells < LargeQueue.CELLS; left--) {
        G.TheGameLogic!.findObjectByID(this.m_largeQueue.take())?.getAIUpdateInterface()?.doPathfind(this)
      }
      return
    }
    while (this.m_cumulativeCellsAllocated < PATHFIND_CELLS_PER_FRAME && this.m_queuePRTail !== this.m_queuePRHead) {
      const obj = G.TheGameLogic!.findObjectByID(this.m_queuedPathfindRequests[this.m_queuePRHead]!)
      this.m_queuedPathfindRequests[this.m_queuePRHead] = ObjectID.INVALID_ID
      if (obj) {
        const ai = obj.getAIUpdateInterface()
        if (ai) {
          ai.doPathfind(this)
        }
      }
      this.m_queuePRHead = this.m_queuePRHead + 1
      if (this.m_queuePRHead >= PATHFIND_QUEUE_LEN) {
        this.m_queuePRHead = 0
      }
    }
  }
  /** Out of processPathfindQueue */
  private readLogicalExtent(): void {
    // Get the current logical extent.
    G.TheTerrainLogic!.getExtent(queueTerrainExtent)
    queueBounds.lo.x = REAL_TO_INT_FLOOR(fround(queueTerrainExtent.lo.x / PATHFIND_CELL_SIZE_F))
    queueBounds.hi.x = REAL_TO_INT_FLOOR(fround(queueTerrainExtent.hi.x / PATHFIND_CELL_SIZE_F))
    queueBounds.lo.y = REAL_TO_INT_FLOOR(fround(queueTerrainExtent.lo.y / PATHFIND_CELL_SIZE_F))
    queueBounds.hi.y = REAL_TO_INT_FLOOR(fround(queueTerrainExtent.hi.y / PATHFIND_CELL_SIZE_F))
    queueBounds.hi.x--
    queueBounds.hi.y--
    this.m_logicalExtent.set(queueBounds)
  }
  /** Force pathfind map recomputation. */
  forceMapRecalculation(): void {
    this.classifyMap()
  }
  /** Create an aircraft path. Just jogs around tall buildings marked with KINDOF_AIRCRAFT_PATH_AROUND. */
  getAircraftPath(obj: Object | null, to: Coord3D | null): Path | null {
    // for now, quick path objects don't pathfind, generally airborne units
    // build a trivial one-node path containing destination, then avoid buildings.
    const thePath = Path.newInstance()
    const ai = obj!.getAI()
    let avoidObject: ObjectID = ObjectID.INVALID_ID
    if (ai) {
      avoidObject = ai.getBuildingToNotPathAround()
    }

    // If it is an aircraft that circles (like raptors & migs) we need to adjust the destination
    // to one that doesn't clip buildings.
    let checkClips = false
    if (ai && ai.getCurLocomotor()) {
      if (ai.getCurLocomotor()!.getAppearance() === LocomotorAppearance.LOCO_WINGS) {
        checkClips = true
      }
    }

    const radius = 100
    const adjDest = to!.clone()
    if (checkClips) {
      this.circleClipsTallBuilding(obj!.getPosition(), to, radius, avoidObject, adjDest)
    }
    thePath.prependNode(adjDest, PathfindLayerEnum.LAYER_GROUND)
    const pos = obj!.getPosition()!.clone()
    pos.z = to!.z
    thePath.prependNode(pos, PathfindLayerEnum.LAYER_GROUND)
    let limit = 20
    let curNode = thePath.getFirstNode()
    while (curNode && curNode.getNext()) {
      const newPos1 = new Coord3D()
      const newPos2 = new Coord3D()
      const newPos3 = new Coord3D()
      if (this.segmentIntersectsTallBuilding(curNode, curNode.getNext(), avoidObject, newPos1, newPos2, newPos3)) {
        const newNode3 = PathNode.newInstance()
        newNode3.setPosition(newPos3)
        newNode3.setLayer(PathfindLayerEnum.LAYER_GROUND)
        curNode.append(newNode3)
        const newNode2 = PathNode.newInstance()
        newNode2.setPosition(newPos2)
        newNode2.setLayer(PathfindLayerEnum.LAYER_GROUND)
        curNode.append(newNode2)
        const newNode1 = PathNode.newInstance()
        newNode1.setPosition(newPos1)
        newNode1.setLayer(PathfindLayerEnum.LAYER_GROUND)
        curNode.append(newNode1)
        curNode = newNode2
      }
      curNode = curNode.getNext()
      limit--
      if (limit < 0) break
    }

    curNode = thePath.getFirstNode()
    while (curNode && curNode.getNext()) {
      curNode.setNextOptimized(curNode.getNext())
      curNode = curNode.getNext()
    }
    thePath.markOptimized()
    if (G.TheWritableGlobalData!.m_debugAI === AIDebugOptions.AI_DEBUG_PATHS) {
      this.setDebugPath(thePath)
    }

    return thePath
  }
  /** Find a short, valid path between given locations. Uses A* algorithm. */
  findGroundPath(from: Coord3D | null, rawTo: Coord3D | null, pathDiameter: number, crusher: boolean): Path | null {
    const centerInCell = false

    this.m_zoneManager.clearPassableFlags()
    const isHuman = true

    const hPat = this.internal_findHierarchicalPath(isHuman, LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND, from, rawTo, false, false)
    if (hPat) {
      hPat.destroy()
    } else {
      this.m_zoneManager.setAllPassable()
    }

    if (rawTo!.x === 0 && rawTo!.y === 0) {
      return null
    }
    if (this.m_isMapReady === false) {
      return null
    }

    const to = rawTo!.clone()
    const clipFrom = from!.clone()
    this.clip(clipFrom, to)

    this.m_isTunneling = false

    const destinationLayer = G.TheTerrainLogic!.getLayerForDestination(to)

    const cell = new ICoord2D()
    this.worldToCell(to, cell)

    if (pathDiameter !== this.clearCellForDiameter(crusher, cell.x, cell.y, destinationLayer, pathDiameter)) {
      let offset = 1
      const newCell = new ICoord2D()
      const MAX_OFFSET = 8
      while (offset < MAX_OFFSET) {
        newCell.set(cell)
        cell.x += offset
        if (this.clearCellForDiameter(crusher, cell.x, cell.y, destinationLayer, pathDiameter) === pathDiameter) break
        cell.y += offset
        if (this.clearCellForDiameter(crusher, cell.x, cell.y, destinationLayer, pathDiameter) === pathDiameter) break
        cell.x -= offset
        if (this.clearCellForDiameter(crusher, cell.x, cell.y, destinationLayer, pathDiameter) === pathDiameter) break
        cell.x -= offset
        if (this.clearCellForDiameter(crusher, cell.x, cell.y, destinationLayer, pathDiameter) === pathDiameter) break
        cell.y -= offset
        if (this.clearCellForDiameter(crusher, cell.x, cell.y, destinationLayer, pathDiameter) === pathDiameter) break
        cell.y -= offset
        if (this.clearCellForDiameter(crusher, cell.x, cell.y, destinationLayer, pathDiameter) === pathDiameter) break
        cell.x += offset
        if (this.clearCellForDiameter(crusher, cell.x, cell.y, destinationLayer, pathDiameter) === pathDiameter) break
        cell.x += offset
        if (this.clearCellForDiameter(crusher, cell.x, cell.y, destinationLayer, pathDiameter) === pathDiameter) break
        offset++
        cell.set(newCell)
      }
      if (offset >= MAX_OFFSET) {
        return null
      }
    }

    // determine goal cell
    const goalCell = this.getCell(destinationLayer, cell.x, cell.y)
    if (goalCell === null) {
      return null
    }
    if (!goalCell.allocateInfo(cell)) {
      return null
    }

    // determine start cell
    const startCellNdx = new ICoord2D()
    const layer = G.TheTerrainLogic!.getLayerForDestination(from)
    let parentCell = this.getClippedCell(layer, clipFrom)
    if (parentCell === null) {
      if (AIPathfind.s_useFixedPathfinding) goalCell.releaseInfo()
      return null
    }
    if (parentCell !== goalCell) {
      this.worldToCell(clipFrom, startCellNdx)
      if (!parentCell.allocateInfo(startCellNdx)) {
        goalCell.releaseInfo()
        return null
      }
    }

    const zone1 = this.m_zoneManager.getEffectiveZone(LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND, false, parentCell.getZone())
    const zone2 = this.m_zoneManager.getEffectiveZone(LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND, false, goalCell.getZone())

    if (zone1 !== zone2) {
      goalCell.releaseInfo()
      parentCell.releaseInfo()
      return null
    }
    parentCell.startPathfind(goalCell)

    // initialize "open" list to contain start cell
    startOpenList(this, parentCell)

    // "closed" list is initially empty
    this.m_closedList.reset()

    // The original sets it for each neighbor except the goal, so that the goal gets what the last cell has left. The reference begins with 0.
    let newCostSoFar = 0
    // Not in the C++: the last neighbor, if its cost was not needed. It is still to be worked out for newCostSoFar.
    let withoutCost: PathfindCell | null = null

    //
    // Continue search until "open" list is empty, or
    // until goal is found.
    //
    while (!this.m_openList.empty()) {
      // take head cell off of open list - it has lowest estimated total path cost
      parentCell = this.m_openList.getHead()!
      parentCell.removeFromOpenList(this.m_openList)

      if (parentCell === goalCell) {
        // success - found a path to the goal
        this.m_isTunneling = false
        // construct and return path
        const path = this.buildGroundPath(crusher, from, goalCell, centerInCell, pathDiameter)
        if (!AIPathfind.s_useFixedPathfinding) {
          parentCell.releaseInfo()
          this.cleanOpenAndClosedLists()
        } else {
          this.cleanOpenAndClosedLists()
          parentCell.releaseInfo()
        }
        return path
      }

      // put parent cell onto closed list - its evaluation is finished
      parentCell.putOnClosedList(this.m_closedList)

      // Check to see if we can change layers in this cell.
      this.checkChangeLayers(parentCell)

      const info = groundCells
      info.centerInCell = centerInCell
      info.pathDiameter = pathDiameter
      info.goalCell = goalCell
      info.crusher = crusher
      lineStart.x = parentCell.getXIndex()
      lineStart.y = parentCell.getYIndex()
      lineEnd.x = goalCell.getXIndex()
      lineEnd.y = goalCell.getYIndex()
      this.iterateCellsAlongLine_ICoord2D_ICoord2D_PathfindLayerEnum_CellAlongLineProc_void(lineStart, lineEnd, parentCell.getLayer(), Pathfinder.groundCellsCallback, info)

      // expand search to neighboring orthogonal cells
      const parentCost = parentCell.getCostSoFar()
      for (let i = 0; i < numNeighbors; i++) {
        neighborFlags[i] = false
        // determine neighbor cell to try
        newCellCoord.x = parentCell.getXIndex() + neighborDelta[i]!.x
        newCellCoord.y = parentCell.getYIndex() + neighborDelta[i]!.y

        // get the neighboring cell
        const newCell = this.getCell(parentCell.getLayer(), newCellCoord.x, newCellCoord.y)

        // check if cell is on the map
        if (newCell === null) continue

        const known = this.lookAtGroundCell(newCell, newCellCoord.x, newCellCoord.y, crusher, pathDiameter)
        if (known & GROUND_ZONE_CLOSED) continue

        // check if this neighbor cell is already on the open (waiting to be tried)
        // or closed (already tried) lists
        let onList = false
        if (newCell.hasInfo()) {
          if (newCell.getOpen() || newCell.getClosed()) {
            // already on one of the lists
            onList = true
          }
        }
        if (newCell !== goalCell) {
          if (i >= firstDiagonal) {
            // make sure one of the adjacent sides is open.
            if (!neighborFlags[neighborAdjacent[i - 4]!] && !neighborFlags[neighborAdjacent[i - 3]!]) {
              continue
            }
          }

          if (known & GROUND_BLOCKED) {
            continue
          }
          neighborFlags[i] = true

          if (!newCell.allocateInfo(newCellCoord)) {
            // Out of cells for pathing...
            continue
          }
          newCell.setBlockedByAlly(false)
          // Most cells are on a list already and cost no more than the step alone.
          if (onList && newCell.getCostSoFar() <= parentCost + COST_ORTHOGONAL) {
            withoutCost = newCell
            continue
          }
          withoutCost = null
          newCostSoFar = this.costOnGround(newCell, parentCell, crusher, pathDiameter)
        } else if (withoutCost) {
          newCostSoFar = this.costOnGround(withoutCost, parentCell, crusher, pathDiameter)
          withoutCost = null
        }

        // check if this neighbor cell is already on the open (waiting to be tried)
        // or closed (already tried) lists
        if (onList) {
          // already on one of the lists - if existing costSoFar is less,
          // the new cell is on a longer path, so skip it
          if (newCell.getCostSoFar() <= newCostSoFar) continue
        }
        this.openCell(newCell, parentCell, newCostSoFar, newCell.costToGoal(goalCell))
      }
      if (withoutCost) {
        newCostSoFar = this.costOnGround(withoutCost, parentCell, crusher, pathDiameter)
        withoutCost = null
      }
    }

    // failure - goal cannot be reached
    this.m_isTunneling = false
    endFailedSearch(this, parentCell, goalCell)
    return null
  }
  /** Of findGroundPath: what it costs to come to a cell from this one. */
  private costOnGround(cell: PathfindCell, parentCell: PathfindCell, crusher: boolean, pathDiameter: number): number {
    const cost = cell.costSoFar(parentCell)
    // See how wide the cell is.
    const clearDiameter = this.lookAtGroundCell(cell, cell.getXIndex(), cell.getYIndex(), crusher, pathDiameter) & GROUND_CLEAR_DIAMETER
    if (clearDiameter >= pathDiameter) return cost
    const delta = pathDiameter - clearDiameter
    return fround(cost + fround(fround(0.6) * (delta * COST_ORTHOGONAL))) >>> 0
  }
  addObjectToPathfindMap(obj: Object | null): void { this.classifyObjectFootprint(obj, true) }
  removeObjectFromPathfindMap(obj: Object | null): void { this.classifyObjectFootprint(obj, false) }
  removeUnitFromPathfindMap(obj: Object | null): void {
    this.removePos(obj)
    this.removeGoal(obj)
  }
  updateGoal(obj: Object | null, newGoalPos: Coord3D | null, layer: PathfindLayerEnum): void {
    if (this.m_hasNoUnits) return
    if (obj!.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
      // Only consider mobile.
      return
    }

    const ai = obj!.getAIUpdateInterface()
    if (!ai) return // only consider ai objects.

    if (!ai.isDoingGroundMovement()) { // exception:sniped choppers are on ground
      const isUnmannedHelicopter = obj!.isKindOf(KindOfType.KINDOF_PRODUCED_AT_HELIPAD) && obj!.isDisabledByType(DisabledType.DISABLED_UNMANNED)
      if (RTS.GENERALS || !isUnmannedHelicopter) {
        this.updateAircraftGoal(obj, newGoalPos)
        return
      }
    }

    const originalLayer = obj!.getDestinationLayer()

    const layerChanged = originalLayer !== layer

    let doGround = false
    let doLayer = false
    if (layer === PathfindLayerEnum.LAYER_GROUND) {
      doGround = true
    } else {
      doLayer = true
      if (G.TheTerrainLogic!.objectInteractsWithBridgeEnd(obj, layer)) doGround = true
    }

    const goalCell = ai.getPathfindGoalCell()!

    const newCell = updateNewCell
    this.getRadiusAndCenter(obj, outRadius, outCenter)
    const radius = outRadius.value
    const centerInCell = outCenter.value
    let numCellsAbove = radius
    if (centerInCell) numCellsAbove++
    if (centerInCell) {
      newCell.x = REAL_TO_INT_FLOOR(fround(newGoalPos!.x / PATHFIND_CELL_SIZE_F))
      newCell.y = REAL_TO_INT_FLOOR(fround(newGoalPos!.y / PATHFIND_CELL_SIZE_F))
    } else {
      newCell.x = REAL_TO_INT_FLOOR(fround(0.5 + fround(newGoalPos!.x / PATHFIND_CELL_SIZE_F)))
      newCell.y = REAL_TO_INT_FLOOR(fround(0.5 + fround(newGoalPos!.y / PATHFIND_CELL_SIZE_F)))
    }
    if (!layerChanged && newCell.x === goalCell.x && newCell.y === goalCell.y) return
    this.removeGoal(obj)

    obj!.setDestinationLayer(layer)
    ai.setPathfindGoalCell(newCell)

    for (let i = newCell.x - radius; i < newCell.x + numCellsAbove; i++) {
      for (let j = newCell.y - radius; j < newCell.y + numCellsAbove; j++) {
        cellNdx.x = i
        cellNdx.y = j
        if (doLayer) {
          const cell = this.getCell(layer, i, j)
          if (cell) cell.setGoalUnit(obj!.getID(), cellNdx)
        }
        if (doGround) {
          const cell = this.getCell(PathfindLayerEnum.LAYER_GROUND, i, j)
          if (cell) cell.setGoalUnit(obj!.getID(), cellNdx)
        }
      }
    }
  }
  updateAircraftGoal(obj: Object | null, newGoalPos: Coord3D | null): void {
    if (obj!.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
      // Only consider mobile.
      return
    }
    this.removeGoal(obj)
    const ai = obj!.getAIUpdateInterface()
    if (!ai) return // only consider ai objects.
    if (ai.isDoingGroundMovement()) return // shouldn't really happen, but just in case.

    // For now, we are only doing HOVER, and WINGS.
    if (!ai.isAircraftThatAdjustsDestination()) return

    const goalCell = ai.getPathfindGoalCell()!

    const newCell = updateNewCell
    this.getRadiusAndCenter(obj, outRadius, outCenter)
    const radius = outRadius.value
    const centerInCell = outCenter.value
    let numCellsAbove = radius
    if (centerInCell) numCellsAbove++
    if (centerInCell) {
      newCell.x = REAL_TO_INT_FLOOR(fround(newGoalPos!.x / PATHFIND_CELL_SIZE_F))
      newCell.y = REAL_TO_INT_FLOOR(fround(newGoalPos!.y / PATHFIND_CELL_SIZE_F))
    } else {
      newCell.x = REAL_TO_INT_FLOOR(fround(0.5 + fround(newGoalPos!.x / PATHFIND_CELL_SIZE_F)))
      newCell.y = REAL_TO_INT_FLOOR(fround(0.5 + fround(newGoalPos!.y / PATHFIND_CELL_SIZE_F)))
    }
    if (newCell.x === goalCell.x && newCell.y === goalCell.y) return

    ai.setPathfindGoalCell(newCell)

    for (let i = newCell.x - radius; i < newCell.x + numCellsAbove; i++) {
      for (let j = newCell.y - radius; j < newCell.y + numCellsAbove; j++) {
        const cell = this.getCell(PathfindLayerEnum.LAYER_GROUND, i, j)
        if (cell) {
          cellNdx.x = i
          cellNdx.y = j
          cell.setGoalAircraft(obj!.getID(), cellNdx)
        }
      }
    }
  }
  removeGoal(obj: Object | null): void {
    if (this.m_hasNoUnits) return
    if (obj!.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
      // Only consider mobile.
      return
    }
    const ai = obj!.getAIUpdateInterface()
    if (!ai) return // only consider ai objects.
    const goalCell = oldCell.set(ai.getPathfindGoalCell()!)

    this.getRadiusAndCenter(obj, outRadius, outCenter)
    let radius = outRadius.value
    const centerInCell = outCenter.value
    if (radius === 0) radius++
    let numCellsAbove = radius
    if (centerInCell) numCellsAbove++
    if (NO_CELL.x === goalCell.x && NO_CELL.y === goalCell.y) return
    ai.setPathfindGoalCell(NO_CELL)
    if (goalCell.x >= 0 && goalCell.y >= 0) {
      for (let i = goalCell.x - radius; i < goalCell.x + numCellsAbove; i++) {
        for (let j = goalCell.y - radius; j < goalCell.y + numCellsAbove; j++) {
          cellNdx.x = i
          cellNdx.y = j
          let cell = this.getCell(PathfindLayerEnum.LAYER_GROUND, i, j)
          if (cell) {
            if (cell.getGoalUnit() === obj!.getID()) cell.setGoalUnit(ObjectID.INVALID_ID, cellNdx)
            if (cell.getGoalAircraft() === obj!.getID()) cell.setGoalAircraft(ObjectID.INVALID_ID, cellNdx)
          }
          if (obj!.getDestinationLayer() !== PathfindLayerEnum.LAYER_GROUND) {
            cell = this.getCell(obj!.getDestinationLayer(), i, j)
            if (cell) {
              if (cell.getGoalUnit() === obj!.getID()) cell.setGoalUnit(ObjectID.INVALID_ID, cellNdx)
            }
          }
        }
      }
    }
  }
  updatePos(obj: Object | null, newPos: Coord3D | null): void {
    if (this.m_hasNoUnits) return
    if (obj!.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
      // Only consider mobile.
      return
    }
    if (!this.m_isMapReady) return

    const ai = obj!.getAIUpdateInterface()
    if (!ai) return // only consider ai objects.

    const curCell = updateCurCell.set(ai.getCurPathfindCell()!)
    if (!ai.isDoingGroundMovement()) {
      if (curCell.x >= 0 && curCell.y >= 0) this.removePos(obj)
      return
    }

    const newCell = updateNewCell
    this.getRadiusAndCenter(obj, outRadius, outCenter)
    const radius = outRadius.value
    const centerInCell = outCenter.value
    let numCellsAbove = radius
    if (centerInCell) numCellsAbove++
    if (centerInCell) {
      newCell.x = REAL_TO_INT_FLOOR(fround(newPos!.x / PATHFIND_CELL_SIZE_F))
      newCell.y = REAL_TO_INT_FLOOR(fround(newPos!.y / PATHFIND_CELL_SIZE_F))
    } else {
      newCell.x = REAL_TO_INT_FLOOR(fround(0.5 + fround(newPos!.x / PATHFIND_CELL_SIZE_F)))
      newCell.y = REAL_TO_INT_FLOOR(fround(0.5 + fround(newPos!.y / PATHFIND_CELL_SIZE_F)))
    }
    if (newCell.x === curCell.x && newCell.y === curCell.y) return

    const layer = obj!.getLayer()
    let doGround = false
    let doLayer = false
    if (layer === PathfindLayerEnum.LAYER_GROUND) {
      doGround = true // just have to do ground
    } else {
      doLayer = true // have to do the layer
      if (G.TheTerrainLogic!.objectInteractsWithBridgeEnd(obj, layer)) {
        doGround = true // In this case, have to both layer & ground, as they overlap here.
      }
    }

    ai.setCurPathfindCell(newCell)
    clearPosUnit(this, obj!, layer, curCell, radius, numCellsAbove)
    for (let i = newCell.x - radius; i < newCell.x + numCellsAbove; i++) {
      for (let j = newCell.y - radius; j < newCell.y + numCellsAbove; j++) {
        cellNdx.x = i
        cellNdx.y = j
        if (doLayer) {
          const cell = this.getCell(layer, i, j)
          if (cell) cell.setPosUnit(obj!.getID(), cellNdx)
        }
        if (doGround) {
          const cell = this.getCell(PathfindLayerEnum.LAYER_GROUND, i, j)
          if (cell) cell.setPosUnit(obj!.getID(), cellNdx)
        }
      }
    }
  }
  removePos(obj: Object | null): void {
    if (this.m_hasNoUnits) return
    if (obj!.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
      // Only consider mobile.
      return
    }
    if (!this.m_isMapReady) return
    const ai = obj!.getAIUpdateInterface()
    if (!ai) return // only consider ai objects.
    const curCell = oldCell.set(ai.getCurPathfindCell()!)
    this.getRadiusAndCenter(obj, outRadius, outCenter)
    const radius = outRadius.value
    const centerInCell = outCenter.value
    let numCellsAbove = radius
    if (centerInCell) numCellsAbove++
    const layer = obj!.getLayer()

    ai.setCurPathfindCell(NO_CELL)

    clearPosUnit(this, obj!, layer, curCell, radius, numCellsAbove)
  }
  moveAllies(obj: Object | null, path: Path | null): boolean {
    if (Large.on) return false // LargeCrowd asks those who stand in the way.
    if (!obj!.isKindOf(KindOfType.KINDOF_DOZER) && !obj!.isKindOf(KindOfType.KINDOF_HARVESTER)) {
      // Harvesters & dozers want a clear path.
      if (!path!.getBlockedByAlly()) return false // Only move units if it is required.
    }
    const recursiveDepth = this.m_moveAlliesDepth
    this.m_moveAlliesDepth = recursiveDepth + 1
    try {
      if (this.m_moveAlliesDepth > 2) return false

      this.getRadiusAndCenter(obj, outRadius, outCenter)
      const radius = outRadius.value
      const centerInCell = outCenter.value
      let numCellsAbove = radius
      if (centerInCell) numCellsAbove++
      let ignoreId: ObjectID = ObjectID.INVALID_ID
      if (obj!.getAIUpdateInterface()) ignoreId = obj!.getAIUpdateInterface()!.getIgnoredObstacleID()
      const curCell = new ICoord2D() // aiMoveAwayFromUnit comes back here
      for (let node = path!.getLastNode(); node && node !== path!.getFirstNode(); node = node.getPrevious()) {
        this.worldToCell(node.getPosition(), curCell)
        for (let i = curCell.x - radius; i < curCell.x + numCellsAbove; i++) {
          for (let j = curCell.y - radius; j < curCell.y + numCellsAbove; j++) {
            const cell = this.getCell(node.getLayer(), i, j)
            if (cell) {
              if (cell.getPosUnit() === ObjectID.INVALID_ID) continue
              if (cell.getPosUnit() === obj!.getID()) continue // It's us.
              if (cell.getPosUnit() === ignoreId) continue // It's the one we are ignoring.
              const otherObj = G.TheGameLogic!.findObjectByID(cell.getPosUnit())
              if (otherObj === null) continue
              if (obj!.getRelationship(otherObj) !== Relationship.ALLIES) continue // Only move allies.
              if (obj!.isKindOf(KindOfType.KINDOF_INFANTRY) && otherObj.isKindOf(KindOfType.KINDOF_INFANTRY)) {
                continue // infantry can walk through other infantry, so just let them.
              }
              if (obj!.isKindOf(KindOfType.KINDOF_INFANTRY) && !otherObj.isKindOf(KindOfType.KINDOF_INFANTRY)) {
                // If this is a general clear operation, don't let infantry push vehicles.
                if (!path!.getBlockedByAlly()) continue
              }
              if (otherObj.getAI() && !otherObj.getAI()!.isMoving()) {
                if (!RTS.GENERALS && otherObj.getAI()!.isAttacking()) continue // Don't move units that are attacking. [8/14/2003]

                //Kris: Patch 1.01 November 3, 2003
                //Black Lotus exploit fix -- moving while hacking.
                if (!RTS.GENERALS && (otherObj.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_USING_ABILITY) || otherObj.getAI()!.isBusy())) {
                  continue // Packing or unpacking objects for example
                }

                otherObj.getAI()!.aiMoveAwayFromUnit(obj, CommandSourceType.CMD_FROM_AI)
              }
            }
          }
        }
      }
      return true
    } finally {
      this.m_moveAlliesDepth = recursiveDepth
    }
  }
  // NOTE - The object MUST NOT MOVE between the call to createAWall... and removeWall...
  // or BAD THINGS will happen.  jba.
  createAWallFromMyFootprint(obj: Object | null): void { this.internal_classifyObjectFootprint(obj, true) } // Temporarily treat this object as an obstacle.
  removeWallFromMyFootprint(obj: Object | null): void { this.internal_classifyObjectFootprint(obj, false) } // Undo createAWallFromMyFootprint.
  getMoveAwayFromPath(obj: Object | null, otherObj: Object | null, pathToAvoid: Path | null, _otherObj2: Object | null, pathToAvoid2: Path | null): Path | null {
    if (this.m_isMapReady === false) return null // Should always be ok.
    let isHuman = true
    if (obj && obj.getControllingPlayer() && obj.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER) {
      isHuman = false // computer gets to cheat.
    }
    this.getRadiusAndCenter(otherObj, outRadius, outCenter)
    const otherRadius = outRadius.value
    const otherCenter = outCenter.value

    const isCrusher = obj ? obj.getCrusherLevel() > 0 : false

    this.m_zoneManager.setAllPassable()

    this.getRadiusAndCenter(obj, outRadius, outCenter)
    const radius = outRadius.value
    const centerInCell = outCenter.value

    // determine start cell
    const startCellNdx = searchStartCell
    const startPos = searchFrom.set(obj!.getPosition()!)
    if (!centerInCell) {
      // Twice x and never y, in the C++ too.
      startPos.x = fround(startPos.x + PATHFIND_CELL_SIZE_F * 0.5)
      startPos.x = fround(startPos.x + PATHFIND_CELL_SIZE_F * 0.5)
    }
    this.worldToCell(startPos, startCellNdx)
    let parentCell = this.getClippedCell(obj!.getLayer(), obj!.getPosition())
    if (parentCell === null) return null
    if (!obj!.getAIUpdateInterface()) return null // shouldn't happen, but can't move it without an ai.
    const locomotorSet = obj!.getAIUpdateInterface()!.getLocomotorSet()

    this.m_isTunneling = false
    if (this.validMovementPosition(isCrusher, locomotorSet.getValidSurfaces(), parentCell) === false) {
      this.m_isTunneling = true // We can't move from our current location.  So relax the constraints.
    }

    const info = searchInfo
    info.cell.set(startCellNdx)
    info.layer = obj!.getLayer()
    info.centerInCell = centerInCell
    info.radius = radius
    info.considerTransient = false
    info.acceptableSurfaces = locomotorSet.getValidSurfaces()
    if (!this.checkForMovement(obj, info) || info.enemyFixed) {
      this.m_isTunneling = true // We can't move from our current location.  So relax the constraints.
    }

    if (!parentCell.allocateInfo(startCellNdx)) return null
    parentCell.startPathfind(null)

    // initialize "open" list to contain start cell
    startOpenList(this, parentCell)

    // "closed" list is initially empty
    this.m_closedList.reset()

    //
    // Continue search until "open" list is empty, or
    // until goal is found.
    //

    let boxHalfWidth = fround(fround(radius * PATHFIND_CELL_SIZE_F) - PATHFIND_CELL_SIZE_F / 4)
    if (centerInCell) boxHalfWidth = fround(boxHalfWidth + PATHFIND_CELL_SIZE_F / 2)
    boxHalfWidth = fround(boxHalfWidth + fround(otherRadius * PATHFIND_CELL_SIZE_F))
    if (otherCenter) boxHalfWidth = fround(boxHalfWidth + PATHFIND_CELL_SIZE_F / 2)

    while (!this.m_openList.empty()) {
      // take head cell off of open list - it has lowest estimated total path cost
      parentCell = this.m_openList.getHead()!
      parentCell.removeFromOpenList(this.m_openList)

      const bounds = searchBounds
      const cellCenter = searchCellCenter
      this.adjustCoordToCell(parentCell.getXIndex(), parentCell.getYIndex(), centerInCell, cellCenter, parentCell.getLayer())
      bounds.lo.x = fround(cellCenter.x - boxHalfWidth)
      bounds.lo.y = fround(cellCenter.y - boxHalfWidth)
      bounds.hi.x = fround(cellCenter.x + boxHalfWidth)
      bounds.hi.y = fround(cellCenter.y + boxHalfWidth)
      let overlap = pathInRegion(pathToAvoid!, bounds)
      if (!overlap && pathToAvoid2) overlap = pathInRegion(pathToAvoid2, bounds)
      if (!overlap) {
        if (startCellNdx.x === parentCell.getXIndex() && startCellNdx.y === parentCell.getYIndex()) {
          // we didn't move. Always move at least 1 cell. jba.
          overlap = true
        }
      }
      ///@todo - Adjust cost intersecting path - closer to front is more expensive. jba.
      if (!overlap && this.checkDestination(obj, parentCell.getXIndex(), parentCell.getYIndex(), parentCell.getLayer(), radius, centerInCell)) {
        // success - found a path to the goal
        this.m_isTunneling = false
        // construct and return path
        const newPath = this.buildActualPath(obj, locomotorSet.getValidSurfaces(), obj!.getPosition(), parentCell, centerInCell, false)
        if (!AIPathfind.s_useFixedPathfinding) {
          parentCell.releaseInfo()
          this.cleanOpenAndClosedLists()
        } else {
          this.cleanOpenAndClosedLists()
          parentCell.releaseInfo()
        }
        return newPath
      }
      // put parent cell onto closed list - its evaluation is finished
      parentCell.putOnClosedList(this.m_closedList)

      // Check to see if we can change layers in this cell.
      this.checkChangeLayers(parentCell)

      this.examineNeighboringCells(parentCell, null, locomotorSet, isHuman, centerInCell, radius, startCellNdx, obj, Pathfinder_NO_ATTACK)
    }

    this.m_isTunneling = false
    if (!AIPathfind.s_useFixedPathfinding) {
      this.cleanOpenAndClosedLists()
    } else {
      this.cleanOpenAndClosedLists()
      parentCell.releaseInfo()
    }
    return null
  }
  changeBridgeState(layer: PathfindLayerEnum, repaired: boolean): void {
    if (this.m_layers[layer]!.isUnused()) return
    if (this.m_layers[layer]!.setDestroyed(!repaired)) this.m_zoneManager.markZonesDirty(repaired)
  }
  /** Does any broken bridge join from and to? True means that if bridge BridgeID is repaired, there is a land path from to to.. */
  findBrokenBridge(locoSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null, bridgeID: Ref<ObjectID>): boolean {
    // See if terrain or building is blocking the destination.
    const destinationLayer = G.TheTerrainLogic!.getLayerForDestination(to)
    const fromLayer = G.TheTerrainLogic!.getLayerForDestination(from)

    bridgeID.value = ObjectID.INVALID_ID

    const parentCell = this.getClippedCell(fromLayer, from)!
    const goalCell = this.getClippedCell(destinationLayer, to)!
    let zone1 = this.m_zoneManager.getEffectiveZone(locoSet.getValidSurfaces(), false, parentCell.getZone())
    let zone2 = this.m_zoneManager.getEffectiveZone(locoSet.getValidSurfaces(), false, goalCell.getZone())
    zone1 = this.m_zoneManager.getEffectiveTerrainZone(zone1)
    zone2 = this.m_zoneManager.getEffectiveTerrainZone(zone2)
    zone1 = this.m_zoneManager.getEffectiveZone(locoSet.getValidSurfaces(), false, zone1)
    zone2 = this.m_zoneManager.getEffectiveZone(locoSet.getValidSurfaces(), false, zone2)

    // If the terrain is connected using this locomotor set, we can path somehow.
    if (zone1 === zone2) {
      // There is not terrain blocking the from & to.
      return false
    }

    // Check broken bridges.
    for (let i = 0; i < this.m_layers.length; i++) {
      if (this.m_layers[i]!.isDestroyed()) {
        if (this.m_layers[i]!.connectsZones(this.m_zoneManager, locoSet, zone1, zone2)) {
          bridgeID.value = this.m_layers[i]!.getBridgeID()
          return true
        }
      }
    }
    return false
  }
  /** Set up for a new map. */
  newMap(): void {
    // Each cell of a building takes one of the 30,000 infos until a search of the original fails for want of one and the repair of the reference begins. On a map with some thousand houses all are gone from the first
    // frame on: nobody finds into a building, and where a house without infos falls the ground stays closed.
    if (Large.on) AIPathfind.s_useFixedPathfinding = true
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
      if (this.m_blockOfMapCells !== null) {
        dataAllocated = true
      }
    }
    // For map load from file, we have to call newMap twice to do sequencing issues.
    // so the second time through, dataAllocated==TRUE, so we skip the allocate.
    if (!dataAllocated) {
      this.m_large = null
      this.m_extent.set(bounds)
      this.m_zoneManager.allocateBlocks(this.m_extent)
      // Allocate cells.
      this.m_blockOfMapCells = new PathfindCellBlock(bounds.hi.x + 1, bounds.hi.y + 1)
      this.m_blockOfMapCells.m_zones = this.m_zoneManager
      for (let i = 0; i < this.m_layers.length; i++) {
        if (i !== PathfindLayerEnum.LAYER_WALL && !this.m_layers[i].isUnused()) {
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
    if (Large.on) this.readLogicalExtent() // The first units are put on the map before the queue asks for it.
  }
  getCell(layer: PathfindLayerEnum, x: number, y: number): PathfindCell | null {
    if (x >= this.m_extent.lo.x && x <= this.m_extent.hi.x && y >= this.m_extent.lo.y && y <= this.m_extent.hi.y) {
      let cell: PathfindCell | null = null
      if (layer > PathfindLayerEnum.LAYER_GROUND && layer < this.m_layers.length) {
        cell = this.m_layers[layer]!.getCell(x, y)
        if (cell) return cell
      }
      return this.m_blockOfMapCells!.at(x, y)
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
  clip(from: Coord3D | null, to: Coord3D | null): void {
    clipFromCell.x = REAL_TO_INT_FLOOR(fround(from!.x / PATHFIND_CELL_SIZE))
    clipFromCell.y = REAL_TO_INT_FLOOR(fround(from!.y / PATHFIND_CELL_SIZE))
    clipToCell.x = REAL_TO_INT_FLOOR(fround(to!.x / PATHFIND_CELL_SIZE))
    clipToCell.y = REAL_TO_INT_FLOOR(fround(to!.y / PATHFIND_CELL_SIZE))
    if (ClipLine2D(clipFromCell, clipToCell, clippedFromCell, clippedToCell, this.m_extent)) {
      if (clipFromCell.x !== clippedFromCell.x || clipFromCell.y !== clippedFromCell.y) {
        from!.x = fround(fround(clippedFromCell.x * PATHFIND_CELL_SIZE_F) + fround(0.05))
        from!.y = fround(fround(clippedFromCell.y * PATHFIND_CELL_SIZE_F) + fround(0.05))
      }
      if (clipToCell.x !== clippedToCell.x || clipToCell.y !== clippedToCell.y) {
        to!.x = fround(fround(clippedToCell.x * PATHFIND_CELL_SIZE_F) + fround(0.05))
        to!.y = fround(fround(clippedToCell.y * PATHFIND_CELL_SIZE_F) + fround(0.05))
      }
    }
  }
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
  /** Of the reference: after a crash that it has prevented, no cell keeps what only the broken search needed. Its message to the player and its sound are left out. */
  forceCleanCells(): void {
    this.m_openList.reset()
    this.m_closedList.reset()
    PathfindCellInfo.forceCleanPathFindCellInfos()

    for (let j = 0; j <= this.m_extent.hi.y; ++j) {
      for (let i = 0; i <= this.m_extent.hi.x; ++i) {
        const cell = this.m_blockOfMapCells!.at(i, j)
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
  /** Not in the C++: a new search knows nothing of the cells. */
  forgetLastSearch(): void {
    if (this.m_search === LAST_SEARCH) {
      this.m_search = 0
      for (const cells of this.allCells()) cells.forgetSearches()
    }
    ++this.m_search
  }
  private allCells(): PathfindCellBlock[] { return [this.m_blockOfMapCells, ...this.m_layers.map(layer => layer.m_blockOfMapCells)].filter(cells => cells !== null) }
  /** Not in the C++: another engine has the units from now on (src/rust/logic.ts), and here only the ground is asked where somebody may build and what he gets to. What only ways and units need goes, two thirds of all on the largest map. It is made anew for whoever asks all the same. */
  letUnitsGo(): void {
    this.m_hasNoUnits = true
    this.m_large = null
    // Who has asked for a way in the first frame gets it there. A search for him here would go by cells that nobody keeps, and might have no end.
    this.m_queuedPathfindRequests.fill(ObjectID.INVALID_ID)
    this.m_queuePRHead = this.m_queuePRTail = 0
    this.m_largeQueue = new LargeQueue()
    for (const cells of this.allCells()) cells.letUnitsGo()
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
  isViewBlockedByObstacle(obj: Object | null, objOther: Object | null): boolean {
    if (objOther && objOther.isSignificantlyAboveTerrain()) {
      return false // We don't check los to flying objects.  jba.
    }
    return this.isAttackViewBlockedByObstacle(obj, obj!.getPosition()!, objOther, objOther!.getPosition()!)
  }
  isAttackViewBlockedByObstacle(attacker: Object | null, attackerPos: Coord3D, victim: Object | null, victimPos: Coord3D): boolean {
    // Global switch to turn this off in case it doesn't work.
    if (!G.TheAI!.getAiData()!.m_attackUsesLineOfSight) return false

    // If the attacker doesn't need line of sight, isn't blocked.
    if (!attacker!.isKindOf(KindOfType.KINDOF_ATTACK_NEEDS_LINE_OF_SIGHT)) return false

    // srj sez: this is a good start at taking terrain into account for attacks, but findAttackPath needs to be smartened also
    let w = attacker!.getCurrentWeapon()
    if (attacker!.isKindOf(KindOfType.KINDOF_IMMOBILE)) {
      // Don't take terrain blockage into account, since we can't move around it. jba.
      w = null
    }
    if (Pro.repairs && w?.isContactWeapon()) return false // as in AIUpdateInterface.privateAttackPosition
    if (w) {
      let viewBlocked: boolean
      if (victim) viewBlocked = !w.isClearGoalFiringLineOfSightTerrain(attacker, attackerPos, victim)
      else viewBlocked = !w.isClearGoalFiringLineOfSightTerrain_Object_Coord3D_Coord3D(attacker, attackerPos, victimPos)

      if (viewBlocked) return true
    }

    const info = viewAttackBlockedInfo
    info.obj = attacker
    info.victim = victim
    let layer: PathfindLayerEnum = PathfindLayerEnum.LAYER_GROUND
    if (victim) layer = victim.getLayer()
    info.victimCell = this.getCell_PathfindLayerEnum_Coord3D(layer, victimPos)

    info.skipCount = 0
    if (attacker!.getLayer() !== PathfindLayerEnum.LAYER_GROUND) {
      info.skipCount = 3 /// srj -- someone wanna tell me what this magic number means?
      /// jba - Yes, it means that if someone is on a bridge, or rooftop, they can see
      ///      3 pathfind cells out of whatever they are standing on.
      /// srj -- awesome! thank you very much :-)
      if (layer === PathfindLayerEnum.LAYER_GROUND) layer = attacker!.getLayer()
    }

    const ret = this.iterateCellsAlongLine(attackerPos, victimPos, layer, Pathfinder.attackBlockedByObstacleCallback, info)
    return ret !== 0
  }
  isLinePassable(obj: Object | null, acceptableSurfaces: number, layer: PathfindLayerEnum, startWorld: Coord3D, endWorld: Coord3D, blocked: boolean, allowPinched: boolean, search: number = 0): boolean {
    const info = linePassableInfo
    info.obj = obj
    info.acceptableSurfaces = acceptableSurfaces
    this.getRadiusAndCenter(obj, outRadius, outCenter)
    info.radius = outRadius.value
    info.centerInCell = outCenter.value
    info.blocked = blocked
    info.allowPinched = allowPinched
    info.isCrusher = obj ? obj.getCrusherLevel() > 0 : false
    info.search = search

    const ret = this.iterateCellsAlongLine(startWorld, endWorld, layer, Pathfinder.linePassableCallback, info)
    return ret === 0
  }
  moveAlliesAwayFromDestination(obj: Object | null, destination: Coord3D): void {
    // A new one each time: the allies that move away can come back here.
    const info = new MADStruct(obj!, obj!.getAI()!.getIgnoredObstacleID())
    let layer = obj!.getLayer()
    if (layer === PathfindLayerEnum.LAYER_GROUND) {
      layer = G.TheTerrainLogic!.getLayerForDestination(destination)
    }
    this.iterateCellsAlongLine(obj!.getPosition()!, destination, layer, Pathfinder.moveAlliesDestinationCallback, info)
  }
  isGroundPathPassable(isCrusher: boolean, startWorld: Coord3D, startLayer: PathfindLayerEnum, endWorld: Coord3D, pathDiameter: number): boolean {
    const info = groundPathPassableInfo
    info.diameter = pathDiameter
    info.crusher = isCrusher

    const ret = this.iterateCellsAlongLine(startWorld, endWorld, startLayer, Pathfinder.groundPathPassableCallback, info)
    return ret === 0
  }
  setDebugPathPosition(pos: Coord3D | null): void { this.debugPathPos.set(pos!) }
  setDebugPath(newDebugpath: Path | null): void {
    if (G.TheWritableGlobalData!.m_debugAI) {
      // copy the path for debugging
      if (this.debugPath) this.debugPath.destroy()

      this.debugPath = Path.newInstance()

      for (let copyNode = newDebugpath!.getFirstNode(); copyNode; copyNode = copyNode.getNextOptimized()) {
        this.debugPath.appendNode(copyNode.getPosition(), copyNode.getLayer())
      }
    }
  }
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

    const MAX_CELLS_TO_TRY = Large.on ? 40000 : 400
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
  /** Find a pathable spot near the destination. Returns false if there are no spots available within a reasonable radius. */
  adjustToPossibleDestination(obj: Object | null, locomotorSet: LocomotorSet, dest: Coord3D | null): boolean {
    const iRadius = intRef()
    const bCenter = ref(false)
    this.getRadiusAndCenter(obj, iRadius, bCenter)
    const radius = iRadius.value
    const center = bCenter.value
    const goalCellNdx = new ICoord2D()
    const adjustDest = dest!.clone()
    if (!center) {
      adjustDest.x = fround(adjustDest.x + PATHFIND_CELL_SIZE_F / 2)
      adjustDest.y = fround(adjustDest.y + PATHFIND_CELL_SIZE_F / 2)
    }
    if (this.worldToCell(adjustDest, goalCellNdx)) {
      return false // outside of bounds.
    }

    // determine goal cell
    const destinationLayer = G.TheTerrainLogic!.getLayerForDestination(dest)
    const goalCell = this.getCell(destinationLayer, goalCellNdx.x, goalCellNdx.y)

    // determine start cell
    const from = obj!.getPosition()
    const layer = obj!.getLayer()
    const parentCell = this.getClippedCell(layer, from)
    if (parentCell === null) {
      return false
    }

    const isCrusher = obj!.getCrusherLevel() > 0
    let zone1 = this.m_zoneManager.getEffectiveZone(locomotorSet.getValidSurfaces(), isCrusher, parentCell.getZone())
    let isObstacle = false
    if (parentCell.getType() === PathfindCell_CellType.CELL_OBSTACLE) {
      isObstacle = true
    }
    if (isObstacle) {
      zone1 = this.m_zoneManager.getEffectiveTerrainZone(zone1)
      zone1 = this.m_zoneManager.getEffectiveZone(locomotorSet.getValidSurfaces(), isCrusher, zone1)
    }

    const zone2 = this.m_zoneManager.getEffectiveZone(locomotorSet.getValidSurfaces(), isCrusher, goalCell!.getZone())

    if (zone1 === zone2) {
      if (this.checkDestination(obj, goalCellNdx.x, goalCellNdx.y, destinationLayer, radius, center)) {
        return true
      }
    }

    const MAX_CELLS_TO_TRY = 400
    let limit = MAX_CELLS_TO_TRY
    let i = goalCellNdx.x
    let j = goalCellNdx.y

    let delta = 1
    while (limit > 0) {
      for (let count = delta; count > 0; count--) {
        i++
        limit--
        if (this.checkForPossible(isCrusher, zone1, center, locomotorSet, i, j, destinationLayer, dest, isObstacle)) {
          if (this.checkDestination(obj, i, j, destinationLayer, radius, center)) {
            return true
          }
        }
      }
      for (let count = delta; count > 0; count--) {
        j++
        limit--
        if (this.checkForPossible(isCrusher, zone1, center, locomotorSet, i, j, destinationLayer, dest, isObstacle)) {
          if (this.checkDestination(obj, i, j, destinationLayer, radius, center)) {
            return true
          }
        }
      }
      delta++
      for (let count = delta; count > 0; count--) {
        i--
        limit--
        if (this.checkForPossible(isCrusher, zone1, center, locomotorSet, i, j, destinationLayer, dest, isObstacle)) {
          if (this.checkDestination(obj, i, j, destinationLayer, radius, center)) {
            return true
          }
        }
      }
      for (let count = delta; count > 0; count--) {
        j--
        limit--
        if (this.checkForPossible(isCrusher, zone1, center, locomotorSet, i, j, destinationLayer, dest, isObstacle)) {
          if (this.checkDestination(obj, i, j, destinationLayer, radius, center)) {
            return true
          }
        }
      }
      delta++
    }
    return false
  }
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
  /**
   * Adds a bridge & returns the layer. The C++ has layers for 13 bridges, and for one more in place of the wall. All others are only seen: nobody finds a way over them. In a large battle each bridge has a layer, and
   * those after the 13th have numbers behind the wall's.
   */
  addBridge(theBridge: Bridge | null): PathfindLayerEnum {
    if (Large.on) {
      let number: number = PathfindLayerEnum.LAYER_GROUND + 1
      while (number === PathfindLayerEnum.LAYER_WALL || this.m_layers[number]?.isUnused() === false) number++
      ;(this.m_layers[number] ??= new PathfindLayer()).init(theBridge, number as PathfindLayerEnum)
      return number as PathfindLayerEnum
    }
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
  /** Checks to see if there is enough path width at this cell for ground movement. Returns the width available. */
  /**
   * Not in the C++: what a cell means for findGroundPath, as GROUND_..., with clearCellForDiameter in the lower bits. The search and the straightening of its path come by each cell many times, and
   * nothing that this looks at changes before they end. So the answer is remembered as in lookAtCell.
   */
  private lookAtGroundCell(cell: PathfindCell, x: number, y: number, crusher: boolean, pathDiameter: number): number {
    const cells = cell.m_block
    let known = cells.m_known[cell.m_index]!
    if (known >> 16 === this.m_search) return known
    known = this.m_search << 16 | this.clearCellForDiameter(crusher, x, y, cell.getLayer(), pathDiameter)
    if (cell.getType() !== PathfindCell_CellType.CELL_CLEAR || cell.getPinched()) known |= GROUND_BLOCKED
    if (cell.getLayer() === PathfindLayerEnum.LAYER_GROUND && !this.m_zoneManager.isPassable(x, y)) {
      // check if we are within 3.
      let passable = false
      if (this.m_zoneManager.clipIsPassable(x + 3, y + 3)) passable = true
      if (this.m_zoneManager.clipIsPassable(x - 3, y + 3)) passable = true
      if (this.m_zoneManager.clipIsPassable(x + 3, y - 3)) passable = true
      if (this.m_zoneManager.clipIsPassable(x - 3, y - 3)) passable = true
      if (!passable) known |= GROUND_ZONE_CLOSED
    }
    cells.m_known[cell.m_index] = known
    return known
  }
  clearCellForDiameter(crusher: boolean, cellX: number, cellY: number, layer: PathfindLayerEnum, pathDiameter: number): number {
    const radius = toInt(pathDiameter / 2)
    let numCellsAbove = radius
    if (radius === 0) numCellsAbove++
    let clear = true
    let cutCorners = false
    if (radius > 1) {
      cutCorners = true
      // We remove the outside corner cells from the check.
    }
    if (layer <= PathfindLayerEnum.LAYER_GROUND && this.isSquareFree(cellX - radius, cellY - radius, radius + numCellsAbove, this.m_blockOfMapCells!.m_notClear, cutCorners)) {
      return radius === 0 ? 1 : 2 * radius
    }
    for (let i = cellX - radius; i < cellX + numCellsAbove; i++) {
      const xMinOrMax = i === cellX - radius || i === cellX + numCellsAbove - 1
      for (let j = cellY - radius; j < cellY + numCellsAbove; j++) {
        const yMinOrMax = j === cellY - radius || j === cellY + numCellsAbove - 1
        if (xMinOrMax && yMinOrMax && cutCorners) {
          continue // this is an outside corner cell, and we are cutting corners. jba. :)
        }
        const cell = this.getCell(layer, i, j)
        if (cell) {
          if (cell.getType() !== PathfindCell_CellType.CELL_CLEAR) {
            if (cell.getType() === PathfindCell_CellType.CELL_OBSTACLE) {
              if (cell.isObstacleFence()) {
                if (!crusher) {
                  clear = false
                }
              } else {
                clear = false
              }
            } else {
              clear = false
            }
          }
          if (cell.getFlags() === PathfindCell_CellFlags.UNIT_PRESENT_FIXED && pathDiameter >= 2) {
            const obj = G.TheGameLogic!.findObjectByID(cell.getPosUnit())
            if (obj) {
              if (crusher) {
                if (obj.getCrushableLevel() > 1) {
                  clear = false
                }
              } else {
                if (obj.getCrushableLevel() > 0) {
                  clear = false
                }
              }
            }
          }
        } else {
          return 0 // off the map.
        }
        if (!clear) break
      }
    }
    if (clear) {
      if (radius === 0) return 1
      return 2 * radius
    }
    if (pathDiameter < 2) return 0
    return this.clearCellForDiameter(crusher, cellX, cellY, layer, pathDiameter - 2)
  }
  /** Find a short, valid path between given locations. Uses A* algorithm. */
  internalFindPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, rawTo: Coord3D | null): Path | null {
    const bCenterInCell = ref(true)
    const iRadius = intRef()
    if (obj) {
      this.getRadiusAndCenter(obj, iRadius, bCenterInCell)
    }
    const centerInCell = bCenterInCell.value
    const radius = iRadius.value

    let isHuman = true
    if (obj && obj.getControllingPlayer() && obj.getControllingPlayer()!.getPlayerType() === PlayerType.PLAYER_COMPUTER) {
      isHuman = false // computer gets to cheat.
    }

    if (rawTo!.x === 0 && rawTo!.y === 0) {
      return null
    }
    if (this.m_isMapReady === false) {
      return null
    }

    const to = rawTo!.clone()
    const clipFrom = from!.clone()
    this.clip(clipFrom, to)

    if (!centerInCell) {
      to.x = fround(to.x + PATHFIND_CELL_SIZE_F / 2)
      to.y = fround(to.y + PATHFIND_CELL_SIZE_F / 2)
    }

    this.m_isTunneling = false

    const destinationLayer = G.TheTerrainLogic!.getLayerForDestination(to)
    // determine goal cell
    const goalCell = this.getCell_PathfindLayerEnum_Coord3D(destinationLayer, to)
    if (goalCell === null) {
      return null
    }

    const cell = new ICoord2D()
    this.worldToCell(to, cell)

    if (!this.checkDestination(obj, cell.x, cell.y, destinationLayer, radius, centerInCell)) {
      return null
    }
    // determine start cell
    const startCellNdx = new ICoord2D()
    this.worldToCell(clipFrom, startCellNdx)
    let layer: PathfindLayerEnum = PathfindLayerEnum.LAYER_GROUND
    if (obj) {
      layer = obj.getLayer()
    }
    let parentCell = this.getClippedCell(layer, clipFrom)
    if (parentCell === null) {
      return null
    }

    const pos2d = new ICoord2D()
    this.worldToCell(to, pos2d)
    if (!goalCell.allocateInfo(pos2d)) {
      return null
    }
    if (parentCell !== goalCell) {
      this.worldToCell(clipFrom, pos2d)
      if (!parentCell.allocateInfo(pos2d)) {
        goalCell.releaseInfo()
        return null
      }
    }
    //
    // Determine if this pathfind is "tunneling" or not.
    // A tunneling pathfind starts from within an obstacle, and is allowed
    // to ignore obstacle cells until it reaches a cell that is no longer
    // classified as an obstacle.  At that point, the pathfind behaves normally.
    //
    this.m_isTunneling = parentCell.getType() === PathfindCell_CellType.CELL_OBSTACLE

    const isCrusher = obj ? obj.getCrusherLevel() > 0 : false
    let zone1 = this.m_zoneManager.getEffectiveZone(locomotorSet.getValidSurfaces(), isCrusher, parentCell.getZone())
    let zone2 = this.m_zoneManager.getEffectiveZone(locomotorSet.getValidSurfaces(), isCrusher, goalCell.getZone())

    if ((layer === PathfindLayerEnum.LAYER_WALL && zone1 === 0) || (destinationLayer === PathfindLayerEnum.LAYER_WALL && zone2 === 0)) {
      // The original keeps the infos of both cells.
      if (AIPathfind.s_useFixedPathfinding) {
        goalCell.releaseInfo()
        parentCell.releaseInfo()
      }
      return null
    }

    if (goalCell.isObstaclePresent(this.m_ignoreObstacleID) || this.m_isTunneling) {
      // Use terrain zones instead of building zones, since we are moving into or out of a building.
      zone2 = this.m_zoneManager.getEffectiveTerrainZone(zone2)
      zone2 = this.m_zoneManager.getEffectiveZone(locomotorSet.getValidSurfaces(), isCrusher, zone2)
      zone1 = this.m_zoneManager.getEffectiveTerrainZone(zone1)
      zone1 = this.m_zoneManager.getEffectiveZone(locomotorSet.getValidSurfaces(), isCrusher, zone1)
    }

    if (zone1 !== zone2) {
      goalCell.releaseInfo()
      parentCell.releaseInfo()
      return null
    }

    // sanity check - if destination is invalid, can't path there
    if (this.validMovementPosition_Bool_PathfindLayerEnum_LocomotorSet_Coord3D(isCrusher, destinationLayer, locomotorSet, to) === false) {
      this.m_isTunneling = false
      goalCell.releaseInfo()
      parentCell.releaseInfo()
      return null
    }

    // sanity check - if source is invalid, we have to cheat
    if (this.validMovementPosition_Bool_PathfindLayerEnum_LocomotorSet_Coord3D(isCrusher, layer, locomotorSet, from) === false) {
      // somehow we got to an impassable location.
      this.m_isTunneling = true
    }

    parentCell.startPathfind(goalCell)

    // initialize "open" list to contain start cell
    startOpenList(this, parentCell)

    // "closed" list is initially empty
    this.m_closedList.reset()

    let cellCount = 0

    //
    // Continue search until "open" list is empty, or
    // until goal is found.
    //
    while (!this.m_openList.empty()) {
      // take head cell off of open list - it has lowest estimated total path cost
      parentCell = this.m_openList.getHead()!
      parentCell.removeFromOpenList(this.m_openList)

      if (parentCell === goalCell) {
        // success - found a path to the goal
        const show = G.TheWritableGlobalData!.m_debugAI === AIDebugOptions.AI_DEBUG_PATHS
        if (show) this.debugShowSearch(true)

        this.m_isTunneling = false
        // construct and return path
        const path = this.buildActualPath(obj, locomotorSet.getValidSurfaces(), from, goalCell, centerInCell, false)
        if (!AIPathfind.s_useFixedPathfinding) {
          parentCell.releaseInfo()
          this.cleanOpenAndClosedLists()
        } else {
          this.cleanOpenAndClosedLists()
          parentCell.releaseInfo()
        }
        return path
      }

      // put parent cell onto closed list - its evaluation is finished
      parentCell.putOnClosedList(this.m_closedList)

      // Check to see if we can change layers in this cell.
      this.checkChangeLayers(parentCell)

      cellCount += this.examineNeighboringCells(parentCell, goalCell, locomotorSet, isHuman, centerInCell, radius, startCellNdx, obj, Pathfinder_NO_ATTACK)
    }

    // failure - goal cannot be reached
    this.m_isTunneling = false
    endFailedSearch(this, parentCell, goalCell)
    return null
  }
  /** Find a short, valid path between given locations. Uses A* algorithm. */
  findHierarchicalPath(isHuman: boolean, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null, crusher: boolean): Path | null {
    return this.internal_findHierarchicalPath(isHuman, locomotorSet.getValidSurfaces(), from, to, crusher, false)
  }
  /** Find a short, valid path between given locations. Uses A* algorithm. */
  findClosestHierarchicalPath(isHuman: boolean, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null, crusher: boolean): Path | null {
    return this.internal_findHierarchicalPath(isHuman, locomotorSet.getValidSurfaces(), from, to, crusher, true)
  }
  /** Find a short, valid path between given locations. Uses A* algorithm. */
  internal_findHierarchicalPath(isHuman: boolean, locomotorSurface: number, from: Coord3D | null, rawTo: Coord3D | null, crusher: boolean, closestOK: boolean): Path | null {
    if (rawTo!.x === 0 && rawTo!.y === 0) {
      return null
    }
    if (this.m_isMapReady === false) {
      return null
    }

    const to = rawTo!.clone()
    const clipFrom = from!.clone()
    this.clip(clipFrom, to)

    this.m_isTunneling = false

    const destinationLayer = G.TheTerrainLogic!.getLayerForDestination(to)

    const goalCellNdx = new ICoord2D()
    this.worldToCell(to, goalCellNdx)

    // determine goal cell
    const goalCell = this.getCell(destinationLayer, goalCellNdx.x, goalCellNdx.y)
    if (goalCell === null) {
      return null
    }
    if (!goalCell.allocateInfo(goalCellNdx)) {
      return null
    }

    // determine start cell
    const startCellNdx = new ICoord2D()
    const startLayer = G.TheTerrainLogic!.getLayerForDestination(from)
    let parentCell = this.getClippedCell(startLayer, clipFrom)
    if (parentCell === null) {
      if (AIPathfind.s_useFixedPathfinding) goalCell.releaseInfo()
      return null
    }
    if (parentCell !== goalCell) {
      this.worldToCell(clipFrom, startCellNdx)
      if (!parentCell.allocateInfo(startCellNdx)) {
        goalCell.releaseInfo()
        return null
      }
    }

    const zone1 = this.m_zoneManager.getEffectiveZone(locomotorSurface, false, parentCell.getZone())
    const zone2 = this.m_zoneManager.getEffectiveZone(locomotorSurface, false, goalCell.getZone())

    if (zone1 !== zone2) {
      goalCell.releaseInfo()
      parentCell.releaseInfo()
      return null
    }

    parentCell.startPathfind(goalCell)

    // "closed" list is initially empty
    this.m_closedList.reset()

    const cellCount = intRef()

    let goalBlockZone: number
    const goalBlockNdx = new ICoord2D()
    if (goalCell.getLayer() === PathfindLayerEnum.LAYER_GROUND) {
      goalBlockZone = this.m_zoneManager.getBlockZone(locomotorSurface, crusher, goalCell.getXIndex(), goalCell.getYIndex(), this.m_blockOfMapCells!)

      goalBlockNdx.x = toInt(goalCell.getXIndex() / PathfindZoneManager_ZONE_BLOCK_SIZE)
      goalBlockNdx.y = toInt(goalCell.getYIndex() / PathfindZoneManager_ZONE_BLOCK_SIZE)
    } else {
      goalBlockZone = goalCell.getZone()
      goalBlockNdx.x = -1
      goalBlockNdx.y = -1
    }

    // initialize "open" list to contain start cell
    startOpenList(this, parentCell)

    if (parentCell.getLayer() !== PathfindLayerEnum.LAYER_GROUND) {
      const layer = parentCell.getLayer()
      // We're starting on a bridge, so link to land at the bridge end points.
      const ndx = new ICoord2D()
      const toNdx = new ICoord2D()
      this.m_layers[layer]!.getStartCellIndex(ndx)
      this.m_layers[layer]!.getEndCellIndex(toNdx)
      const cell = this.getCell(PathfindLayerEnum.LAYER_GROUND, toNdx.x, toNdx.y)
      const startCell = this.getCell(PathfindLayerEnum.LAYER_GROUND, ndx.x, ndx.y)
      if (cell && startCell) {
        // Close parent cell;
        parentCell.removeFromOpenList(this.m_openList)
        parentCell.putOnClosedList(this.m_closedList)
        if (!startCell.allocateInfo(ndx)) {
          endSearchWithoutInfos(this, goalCell)
          return null
        }
        startCell.setParentCellHierarchical(parentCell)
        cellCount.value++
        let curCost = startCell.costToHierGoal(parentCell)
        let remCost = startCell.costToHierGoal(goalCell)
        startCell.setCostSoFar(curCost)
        startCell.setTotalCost(remCost)
        startCell.setParentCellHierarchical(parentCell)
        // insert newCell in open list such that open list is sorted, smallest total path cost first
        startCell.putOnSortedOpenList(this.m_openList)

        cellCount.value++
        if (!cell.allocateInfo(toNdx)) {
          endSearchWithoutInfos(this, goalCell)
          return null
        }
        curCost = cell.costToHierGoal(parentCell)
        remCost = cell.costToHierGoal(goalCell)
        cell.setCostSoFar(curCost)
        cell.setTotalCost(remCost)
        cell.setParentCellHierarchical(parentCell)
        // insert newCell in open list such that open list is sorted, smallest total path cost first
        cell.putOnSortedOpenList(this.m_openList)
      }
    }

    let closestCell: PathfindCell | null = null
    let closestDistSqr = sqr(HUGE_DIST)

    //
    // Continue search until "open" list is empty, or
    // until goal is found.
    //
    while (!this.m_openList.empty()) {
      // take head cell off of open list - it has lowest estimated total path cost
      parentCell = this.m_openList.getHead()!
      parentCell.removeFromOpenList(this.m_openList)

      let parentZone: number
      if (parentCell.getLayer() === PathfindLayerEnum.LAYER_GROUND) {
        parentZone = this.m_zoneManager.getBlockZone(locomotorSurface, crusher, parentCell.getXIndex(), parentCell.getYIndex(), this.m_blockOfMapCells!)
      } else {
        parentZone = parentCell.getZone()
      }

      let reachedGoal = false

      const blockX = toInt(parentCell.getXIndex() / PathfindZoneManager_ZONE_BLOCK_SIZE)
      const blockY = toInt(parentCell.getYIndex() / PathfindZoneManager_ZONE_BLOCK_SIZE)
      if (parentZone === goalBlockZone) {
        if (goalBlockNdx.x === -1 || (blockX === goalBlockNdx.x && blockY === goalBlockNdx.y)) {
          reachedGoal = true
        }
      }

      this.m_zoneManager.getExtent(zoneBlockExtent)

      if (!reachedGoal && this.m_zoneManager.interactsWithBridge(parentCell.getXIndex(), parentCell.getYIndex())) {
        for (let i = 0; i < this.m_layers.length; i++) {
          const layer = this.m_layers[i]!
          if (layer.isUnused() || layer.isDestroyed()) {
            continue
          }
          const ndx = bridgeNdx
          const toNdx = bridgeToNdx
          layer.getStartCellIndex(ndx)
          layer.getEndCellIndex(toNdx)
          if (toInt(ndx.x / PathfindZoneManager_ZONE_BLOCK_SIZE) !== blockX || toInt(ndx.y / PathfindZoneManager_ZONE_BLOCK_SIZE) !== blockY) {
            layer.getStartCellIndex(toNdx)
            layer.getEndCellIndex(ndx)
          }
          if (ndx.x < 0 || ndx.y < 0) continue
          if (toNdx.x < 0 || toNdx.y < 0) continue
          if (toInt(ndx.x / PathfindZoneManager_ZONE_BLOCK_SIZE) === blockX && toInt(ndx.y / PathfindZoneManager_ZONE_BLOCK_SIZE) === blockY) {
            // Bridge connects to this block.
            const bridgeZone = this.m_zoneManager.getBlockZone(locomotorSurface, crusher, ndx.x, ndx.y, this.m_blockOfMapCells!)
            if (bridgeZone !== parentZone) {
              continue
            }
            // We have a winner.
            if (layer.getZone() === goalBlockZone) {
              reachedGoal = true
              break
            }
            const cell = this.getCell(PathfindLayerEnum.LAYER_GROUND, toNdx.x, toNdx.y)
            if (cell === null) continue
            if (cell.hasInfo() && (cell.getClosed() || cell.getOpen())) {
              continue
            }
            const startCell = this.getCell(PathfindLayerEnum.LAYER_GROUND, ndx.x, ndx.y)
            if (startCell === null) continue
            if (startCell !== parentCell) {
              if (!startCell.allocateInfo(ndx)) {
                endSearchWithoutInfos(this, goalCell)
                return null
              }
              startCell.setParentCellHierarchical(parentCell)
              if (!startCell.getClosed() && !startCell.getOpen()) {
                startCell.putOnClosedList(this.m_closedList)
              }
            }
            if (!cell.allocateInfo(toNdx)) {
              endSearchWithoutInfos(this, goalCell)
              return null
            }
            cell.setParentCellHierarchical(startCell)

            cellCount.value++
            const curCost = cell.costToHierGoal(startCell)
            const remCost = cell.costToHierGoal(goalCell)

            cell.setCostSoFar(startCell.getCostSoFar() + curCost)
            cell.setTotalCost(cell.getCostSoFar() + remCost)
            cell.setParentCellHierarchical(startCell)
            // insert newCell in open list such that open list is sorted, smallest total path cost first
            cell.putOnSortedOpenList(this.m_openList)
          }
        }
      }

      if (reachedGoal) {
        if (parentCell !== goalCell) {
          goalCell.setParentCellHierarchical(parentCell)
        }
        // success - found a path to the goal

        this.m_isTunneling = false
        // construct and return path
        const path = this.buildHierachicalPath(from, goalCell)
        if (!AIPathfind.s_useFixedPathfinding) {
          if (goalCell.hasInfo() && !goalCell.getClosed() && !goalCell.getOpen()) {
            goalCell.releaseInfo()
          }
          parentCell.releaseInfo()
          this.cleanOpenAndClosedLists()
        } else {
          this.cleanOpenAndClosedLists()
          parentCell.releaseInfo()
          goalCell.releaseInfo()
        }
        return path
      }

      const dx = IABS(goalCell.getXIndex() - parentCell.getXIndex())
      const dy = IABS(goalCell.getYIndex() - parentCell.getYIndex())
      const distSqr = fround(fround(dx * dx) + fround(dy * dy))
      if (distSqr < closestDistSqr) {
        closestCell = parentCell
        closestDistSqr = distSqr
      }

      // put parent cell onto closed list - its evaluation is finished
      parentCell.putOnClosedList(this.m_closedList)

      const numExZones = intRef()
      // Left side.
      if (blockX > 0) {
        for (let i = 1; i <= PathfindZoneManager_ZONE_BLOCK_SIZE; i++) {
          scanCell.x = blockX * PathfindZoneManager_ZONE_BLOCK_SIZE
          scanCell.y = blockY * PathfindZoneManager_ZONE_BLOCK_SIZE
          scanCell.y += PathfindZoneManager_ZONE_BLOCK_SIZE / 2
          let offset = i >> 1
          if (i & 1) offset = -offset
          scanCell.y += offset
          scanDelta.x = -1 // left side moves -1.
          scanDelta.y = 0
          const cell = this.getCell(PathfindLayerEnum.LAYER_GROUND, scanCell.x, scanCell.y)
          if (cell === null) continue
          if (cell.hasInfo() && (cell.getClosed() || cell.getOpen())) {
            if (parentZone === this.m_zoneManager.getBlockZone(locomotorSurface, crusher, scanCell.x, scanCell.y, this.m_blockOfMapCells!)) {
              break
            }
          }
          if (isHuman) {
            if (!this.m_logicalExtent.contains(scanCell)) continue
          }
          this.processHierarchicalCell(scanCell, scanDelta, parentCell, goalCell, parentZone, examinedZones, numExZones, crusher, cellCount)
        }
      }
      // Right side.
      if (blockX < zoneBlockExtent.x - 1) {
        numExZones.value = 0
        for (let i = 1; i <= PathfindZoneManager_ZONE_BLOCK_SIZE; i++) {
          scanCell.x = blockX * PathfindZoneManager_ZONE_BLOCK_SIZE
          scanCell.x += PathfindZoneManager_ZONE_BLOCK_SIZE - 1
          scanCell.y = blockY * PathfindZoneManager_ZONE_BLOCK_SIZE
          scanCell.y += PathfindZoneManager_ZONE_BLOCK_SIZE / 2
          let offset = i >> 1
          if (i & 1) offset = -offset
          scanCell.y += offset
          scanDelta.x = 1 // right side moves +1.
          scanDelta.y = 0
          const cell = this.getCell(PathfindLayerEnum.LAYER_GROUND, scanCell.x, scanCell.y)
          if (cell === null) continue
          if (cell.hasInfo() && (cell.getClosed() || cell.getOpen())) {
            if (parentZone === this.m_zoneManager.getBlockZone(locomotorSurface, crusher, scanCell.x, scanCell.y, this.m_blockOfMapCells!)) {
              break
            }
          }
          if (isHuman) {
            if (!this.m_logicalExtent.contains(scanCell)) continue
          }
          this.processHierarchicalCell(scanCell, scanDelta, parentCell, goalCell, parentZone, examinedZones, numExZones, crusher, cellCount)
        }
      }
      // Top side.
      if (blockY > 0) {
        numExZones.value = 0
        for (let i = 1; i <= PathfindZoneManager_ZONE_BLOCK_SIZE; i++) {
          scanCell.y = blockY * PathfindZoneManager_ZONE_BLOCK_SIZE
          scanCell.x = blockX * PathfindZoneManager_ZONE_BLOCK_SIZE
          scanCell.x += PathfindZoneManager_ZONE_BLOCK_SIZE / 2
          let offset = i >> 1
          if (i & 1) offset = -offset
          scanCell.x += offset
          scanDelta.x = 0
          scanDelta.y = -1 // Top side moves -1.
          const cell = this.getCell(PathfindLayerEnum.LAYER_GROUND, scanCell.x, scanCell.y)
          if (cell === null) continue
          if (cell.hasInfo() && (cell.getClosed() || cell.getOpen())) {
            if (parentZone === this.m_zoneManager.getBlockZone(locomotorSurface, crusher, scanCell.x, scanCell.y, this.m_blockOfMapCells!)) {
              break
            }
          }
          if (isHuman) {
            if (!this.m_logicalExtent.contains(scanCell)) continue
          }
          this.processHierarchicalCell(scanCell, scanDelta, parentCell, goalCell, parentZone, examinedZones, numExZones, crusher, cellCount)
        }
      }
      // Bottom side.
      if (blockY < zoneBlockExtent.y - 1) {
        numExZones.value = 0
        for (let i = 1; i <= PathfindZoneManager_ZONE_BLOCK_SIZE; i++) {
          scanCell.y = blockY * PathfindZoneManager_ZONE_BLOCK_SIZE
          scanCell.y += PathfindZoneManager_ZONE_BLOCK_SIZE - 1
          scanCell.x = blockX * PathfindZoneManager_ZONE_BLOCK_SIZE
          scanCell.x += PathfindZoneManager_ZONE_BLOCK_SIZE / 2
          let offset = i >> 1
          if (i & 1) offset = -offset
          scanCell.x += offset
          scanDelta.x = 0
          scanDelta.y = 1 // Top side moves +1.
          const cell = this.getCell(PathfindLayerEnum.LAYER_GROUND, scanCell.x, scanCell.y)
          if (cell === null) continue
          if (cell.hasInfo() && (cell.getClosed() || cell.getOpen())) {
            if (parentZone === this.m_zoneManager.getBlockZone(locomotorSurface, crusher, scanCell.x, scanCell.y, this.m_blockOfMapCells!)) {
              break
            }
          }
          if (isHuman) {
            if (!this.m_logicalExtent.contains(scanCell)) continue
          }
          this.processHierarchicalCell(scanCell, scanDelta, parentCell, goalCell, parentZone, examinedZones, numExZones, crusher, cellCount)
        }
      }
    }

    if (closestOK && closestCell) {
      this.m_isTunneling = false
      // construct and return path
      const path = this.buildHierachicalPath(from, closestCell)
      if (!AIPathfind.s_useFixedPathfinding) {
        if (goalCell.hasInfo() && !goalCell.getClosed() && !goalCell.getOpen()) {
          goalCell.releaseInfo()
        }
        this.cleanOpenAndClosedLists()
      } else {
        this.cleanOpenAndClosedLists()
        parentCell.releaseInfo()
        goalCell.releaseInfo()
      }
      return path
    }

    // failure - goal cannot be reached
    this.m_isTunneling = false
    endFailedSearch(this, parentCell, goalCell)
    return null
  }
  processHierarchicalCell(scanCell: ICoord2D, delta: ICoord2D, parentCell: PathfindCell, goalCell: PathfindCell, parentZone: number, examinedZones: Uint32Array, numExZones: Ref<number>, crusher: boolean, cellCount: Ref<number>): void {
    if (scanCell.x < this.m_extent.lo.x || scanCell.x > this.m_extent.hi.x || scanCell.y < this.m_extent.lo.y || scanCell.y > this.m_extent.hi.y) {
      return
    }
    if (!RTS.GENERALS && parentZone === PathfindZoneManager_UNINITIALIZED_ZONE) {
      return
    }
    if (parentZone === this.m_zoneManager.getBlockZone(LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND, crusher, scanCell.x, scanCell.y, this.m_blockOfMapCells!)) {
      const newCell = this.getCell(PathfindLayerEnum.LAYER_GROUND, scanCell.x, scanCell.y)!
      // A fault of Zero Hour that stays: only a cell with a unit or an obstacle has an info here, so the search seldom leaves its first block.
      if (!RTS.GENERALS && !newCell.hasInfo()) {
        return
      }

      if (newCell.hasInfo() && (newCell.getOpen() || newCell.getClosed())) return // already looked at this one.

      adjacentCell.set(scanCell)
      if (parentZone !== newCell.getZone()) return
      adjacentCell.x += delta.x
      adjacentCell.y += delta.y
      if (adjacentCell.x < this.m_extent.lo.x || adjacentCell.x > this.m_extent.hi.x || adjacentCell.y < this.m_extent.lo.y || adjacentCell.y > this.m_extent.hi.y) {
        return
      }
      const adjNewCell = this.getCell(PathfindLayerEnum.LAYER_GROUND, adjacentCell.x, adjacentCell.y)!
      if (adjNewCell.hasInfo() && (adjNewCell.getOpen() || adjNewCell.getClosed())) return // already looked at this one.
      const parentGlobalZone = this.m_zoneManager.getEffectiveZone(LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND, crusher, parentZone)

      /// @todo - somehow out of bounds or bogus newZone.
      const newZone = this.m_zoneManager.getBlockZone(LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND, crusher, adjacentCell.x, adjacentCell.y, this.m_blockOfMapCells!)
      const newGlobalZone = this.m_zoneManager.getEffectiveZone(LocomotorSurfaceType.LOCOMOTORSURFACE_GROUND, crusher, newZone)
      if (newGlobalZone !== parentGlobalZone) {
        return // can't step over. jba.
      }
      for (let j = 0; j < numExZones.value; j++) {
        if (examinedZones[j] === newZone) {
          return
        }
      }

      if (RTS.GENERALS) newCell.allocateInfo(scanCell)
      newCell.putOnClosedList(this.m_closedList)

      if (adjNewCell.allocateInfo(adjacentCell)) {
        cellCount.value++
        let curCost = adjNewCell.costToHierGoal(parentCell)
        const remCost = adjNewCell.costToHierGoal(goalCell)
        if (adjNewCell.getPinched() || newCell.getPinched()) {
          curCost += 2 * COST_ORTHOGONAL
        } else {
          examinedZones[numExZones.value] = newZone
          numExZones.value++
        }

        adjNewCell.setCostSoFar(parentCell.getCostSoFar() + curCost)
        adjNewCell.setTotalCost(adjNewCell.getCostSoFar() + remCost)
        adjNewCell.setParentCellHierarchical(parentCell)
        // insert newCell in open list such that open list is sorted, smallest total path cost first
        adjNewCell.putOnSortedOpenList(this.m_openList)
      }
    }
  }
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
    if (RTS.GENERALS ? goalCell.getType() === PathfindCell_CellType.CELL_OBSTACLE : IS_IMPASSABLE(goalCell.getType())) return false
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
  getRadiusAndCenter(obj: Object | null, iRadius: Ref<number>, center: Ref<boolean>): void {
    if (!obj) {
      center.value = true
      iRadius.value = 0
      return
    }
    this.getRadiusAndCenter_Real(obj.getGeometryInfo().getBoundingCircleRadius(), iRadius, center)
  }
  /** The part of it that looks at the unit's bounding circle only */
  getRadiusAndCenter_Real(boundingCircleRadius: number, iRadius: Ref<number>, center: Ref<boolean>): void {
    const MAX_RADIUS = 2
    let diameter = fround(2 * boundingCircleRadius)
    if (diameter > PATHFIND_CELL_SIZE_F && diameter < 2 * PATHFIND_CELL_SIZE_F) diameter = 2 * PATHFIND_CELL_SIZE_F
    iRadius.value = REAL_TO_INT_FLOOR(fround(fround(diameter / PATHFIND_CELL_SIZE_F) + fround(0.3)))
    center.value = false
    if (iRadius.value === 0) iRadius.value++
    if (iRadius.value & 1) center.value = true
    iRadius.value = (iRadius.value / 2) | 0
    if (iRadius.value > MAX_RADIUS) {
      iRadius.value = MAX_RADIUS
      center.value = true
    }
  }
  adjustCoordToCell(cellX: number, cellY: number, centerInCell: boolean, pos: Coord3D, layer: PathfindLayerEnum): void {
    if (centerInCell) {
      pos.x = fround(fround(cellX + 0.5) * PATHFIND_CELL_SIZE_F)
      pos.y = fround(fround(cellY + 0.5) * PATHFIND_CELL_SIZE_F)
    } else {
      pos.x = fround((cellX + 0.05) * PATHFIND_CELL_SIZE_F)
      pos.y = fround((cellY + 0.05) * PATHFIND_CELL_SIZE_F)
    }
    pos.z = G.TheTerrainLogic!.getLayerHeight(pos.x, pos.y, layer)
  }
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
    if (!checkForAircraft && layer <= PathfindLayerEnum.LAYER_GROUND && this.isSquareFree(cellX - iRadius, cellY - iRadius, iRadius + numCellsAbove, this.m_blockOfMapCells!.m_impassable)) return true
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
          if (!RTS.GENERALS && IS_IMPASSABLE(cell.getType())) {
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
   * Not in the C++: is nobody in this square of cells on the ground, and nothing that `types` has a bit for? Nearly always so, and this finds it out without a look at the cells.
   * False also where the square leaves the map. checkForMovement, checkDestination and clearCellForDiameter look at the cells only then.
   */
  private isSquareFree(fromX: number, fromY: number, size: number, types: Int32Array | null, cutCorners: boolean = false): boolean {
    const { lo, hi } = this.m_extent
    if (fromX < lo.x || fromY < lo.y || fromX + size > hi.x + 1 || fromY + size > hi.y + 1) return false
    const occupied = this.m_blockOfMapCells!.m_occupied
    const height = hi.y + 1 | 0
    const all = (1 << size) - 1
    for (let i = 0, column = fromX * height + fromY | 0; i < size; i++, column = column + height | 0) {
      const found = types ? bitsFrom(occupied, column) | bitsFrom(types, column) : bitsFrom(occupied, column)
      if (found & (cutCorners && (i === 0 || i === size - 1) ? all >> 1 & ~1 : all)) return false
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
    if (Large.on) return true // A way looks at the ground only, and LargeCrowd leads around those who stand on it.

    let numCellsAbove = info.radius
    if (info.centerInCell) numCellsAbove++
    if (info.layer <= PathfindLayerEnum.LAYER_GROUND && this.isSquareFree(info.cell.x - info.radius, info.cell.y - info.radius, info.radius + numCellsAbove, null)) return true

    let ignoreId: ObjectID = ObjectID.INVALID_ID
    if (obj.getAIUpdateInterface()) {
      ignoreId = obj.getAIUpdateInterface()!.getIgnoredObstacleID()
    }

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
                if (RTS.GENERALS && !unit.getAIUpdateInterface()!.isIdle()) return false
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
  segmentIntersectsTallBuilding(curNode: PathNode | null, nextNode: PathNode | null, ignoreBuilding: ObjectID, insertPos1: Coord3D | null, insertPos2: Coord3D | null, insertPos3: Coord3D | null): boolean {
    const info: segmentIntersectsStruct = { theTallBuilding: null, ignoreBuilding }

    const fromPos = curNode!.getPosition()!.clone()
    const toPos = nextNode!.getPosition()!.clone()

    for (let i = 0; i < 2; i++) {
      const ret = this.iterateCellsAlongLine(fromPos, toPos, PathfindLayerEnum.LAYER_GROUND, Pathfinder.segmentIntersectsBuildingCallback, info)
      if (ret !== 0 && info.theTallBuilding) {
        // see if toPos is inside the radius of the tall building.
        const bldgPos = info.theTallBuilding.getPosition()!
        const delta = new Coord2D()
        const radius = fround(info.theTallBuilding.getGeometryInfo().getBoundingCircleRadius() + 2 * PATHFIND_CELL_SIZE_F)
        delta.x = fround(toPos.x - bldgPos.x)
        delta.y = fround(toPos.y - bldgPos.y)
        if (delta.length() <= radius * 0.98) {
          if (delta.length() < 0.1) delta.x = 1
          delta.normalize()
          delta.x = fround(delta.x * radius)
          delta.y = fround(delta.y * radius)
          toPos.x = fround(bldgPos.x + delta.x)
          toPos.y = fround(bldgPos.y + delta.y)
          nextNode!.setPosition(toPos)
          continue
        }
        delta.x = fround(fromPos.x - bldgPos.x)
        delta.y = fround(fromPos.y - bldgPos.y)
        if (delta.length() <= radius * 0.98) {
          if (delta.length() < 0.1) delta.x = 1
          delta.normalize()
          delta.x = fround(delta.x * radius)
          delta.y = fround(delta.y * radius)
          fromPos.x = fround(bldgPos.x + delta.x)
          fromPos.y = fround(bldgPos.y + delta.y)
        }

        computeNormalRadialOffset(fromPos, insertPos2!, toPos, info.theTallBuilding, radius)
        computeNormalRadialOffset(fromPos, insertPos1!, insertPos2!, info.theTallBuilding, radius)
        computeNormalRadialOffset(insertPos2!, insertPos3!, toPos, info.theTallBuilding, radius)

        return true
      }
    }

    return false
  }
  circleClipsTallBuilding(from: Coord3D | null, to: Coord3D | null, circleRadius: number, _ignoreBuilding: ObjectID, adjustTo: Coord3D | null): boolean {
    const filterKindof = new PartitionFilterAcceptByKindOf(MAKE_KINDOF_MASK(KindOfType.KINDOF_AIRCRAFT_PATH_AROUND), KINDOFMASK_NONE)
    const filters = [filterKindof]
    const tallBuilding = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(
      to, circleRadius, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, filters)
    if (tallBuilding) {
      let radius = fround(tallBuilding.getGeometryInfo().getBoundingCircleRadius() + 2 * PATHFIND_CELL_SIZE_F)
      computeNormalRadialOffset(from!, adjustTo!, to!, tallBuilding, fround(circleRadius + radius))
      const otherTallBuilding = G.ThePartitionManager!.getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(
        adjustTo, circleRadius, DistanceCalculationType.FROM_BOUNDINGSPHERE_2D, filters)
      if (otherTallBuilding && otherTallBuilding !== tallBuilding) {
        radius = fround(otherTallBuilding.getGeometryInfo().getBoundingCircleRadius() + 2 * PATHFIND_CELL_SIZE_F)
        const tmpTo = adjustTo!.clone()
        computeNormalRadialOffset(from!, adjustTo!, tmpTo, otherTallBuilding, fround(circleRadius + radius))
      }
      return true
    }
    return false
  }
  examineNeighboringCells(parentCell: PathfindCell, goalCell: PathfindCell | null, locomotorSet: LocomotorSet, isHuman: boolean, centerInCell: boolean, radius: number, startCellNdx: ICoord2D, obj: Object | null, attackDistance: number): number {
    const d = this.m_examineCells
    if (d.search !== this.m_search) {
      d.search = this.m_search
      d.lineBase = (LAST_SEARCH + 1 - this.m_search) * LINE_SPAN
      d.acceptableSurfaces = locomotorSet.getValidSurfaces()
      d.downhillOnly = locomotorSet.isDownhillOnly()
      d.canPathThroughUnits = false
      if (obj && obj.getAIUpdateInterface()) {
        d.canPathThroughUnits = obj.getAIUpdateInterface()!.canPathThroughUnits()
      }
      d.isCrusher = obj ? obj.getCrusherLevel() > 0 : false
      d.centerInCell = centerInCell
      d.radius = radius
      d.obj = obj
      d.isHuman = isHuman
      d.goalCell = goalCell
    }
    const parentX = parentCell.getXIndex()
    const parentY = parentCell.getYIndex()
    const layer = parentCell.getLayer()
    if (attackDistance === Pathfinder_NO_ATTACK && !this.m_isTunneling && !d.downhillOnly && goalCell) {
      if (layer === PathfindLayerEnum.LAYER_GROUND) {
        this.examineCellsOnGround(parentX, parentY, goalCell, d)
      } else {
        lineStart.x = parentX
        lineStart.y = parentY
        lineEnd.x = goalCell.getXIndex()
        lineEnd.y = goalCell.getYIndex()
        this.iterateCellsAlongLine_ICoord2D_ICoord2D_PathfindLayerEnum_CellAlongLineProc_void(lineStart, lineEnd, layer, Pathfinder.examineCellsCallback, d)
      }
    }

    const { lo, hi } = this.m_extent
    const height = hi.y + 1 | 0
    const ground = this.m_blockOfMapCells!
    const onGround = layer === PathfindLayerEnum.LAYER_GROUND
    // Most neighbors are on a list already, and m_onLine says so of those that a line may pass.
    let toExamine = 0xff
    if (onGround && parentX > lo.x && parentX < hi.x && parentY > lo.y && parentY < hi.y) toExamine = neighborsToExamine(ground.m_onLine, parentX * height + parentY | 0, height, d.lineBase)
    if (toExamine === 0) return 0

    let cellCount = 0
    let openSides = 0 // neighborFlags of the C++, one bit for each neighbor
    // expand search to neighboring orthogonal cells
    for (let i = 0; i < numNeighbors; i++) {
      if (!(toExamine & 1 << i)) continue
      // determine neighbor cell to try
      const x = parentX + neighborDelta[i]!.x | 0
      const y = parentY + neighborDelta[i]!.y | 0

      // check if cell is on the map
      if (x < lo.x || x > hi.x || y < lo.y || y > hi.y) continue

      // get the neighboring cell
      const bridgeCell = onGround ? null : this.getCell(layer, x, y)!
      const cells = bridgeCell ? bridgeCell.m_block : ground
      const index = bridgeCell ? bridgeCell.m_index : x * height + y | 0

      // check if this neighbor cell is already on the open (waiting to be tried)
      // or closed (already tried) lists
      const newInfo = cells.m_info[index]!
      if (newInfo && infos[newInfo << 3 | m_infoFlags]! & INFO_ON_LIST) {
        // we have already examined this one, so continue.
        continue
      }

      const known = this.lookAtCell(cells, index, x, y, layer, d)
      if (known & KNOWN_OUTSIDE) continue
      if (i >= firstDiagonal) {
        // make sure one of the adjacent sides is open.
        if (!(openSides & (1 << neighborAdjacent[i - 4]! | 1 << neighborAdjacent[i - 3]!))) {
          continue
        }
      }

      // do the gravity check here
      if (d.downhillOnly) {
        const fromZ = groundHeightOfCell(parentX, parentY)
        const toZ = groundHeightOfCell(x, y)
        if (fromZ < toZ) continue
      }

      let movementValid = true
      const dozerHack = (known & KNOWN_DOZER_PASSES) !== 0
      if (known & KNOWN_INVALID && !dozerHack) {
        movementValid = false
        if (!this.m_isTunneling) {
          continue
        }
      }
      if (!dozerHack) openSides |= 1 << i

      let dx = x - startCellNdx.x
      let dy = y - startCellNdx.y
      if (dx < 0) dx = -dx
      if (dy < 0) dy = -dy
      if (known & KNOWN_OCCUPIED) {
        if (!this.m_isTunneling) {
          continue
        }
        movementValid = false
      }
      const pinched = cells.m_pinched[index] !== 0
      if (movementValid && !pinched) {
        //Note to self - only turn off tunneling after check for movement.jba.
        this.m_isTunneling = false
      }
      const newCell = cells.cell(index)
      if (!newInfo) {
        newCellCoord.x = x
        newCellCoord.y = y
        if (!newCell.allocateInfo(newCellCoord)) {
          // Out of cells for pathing...
          return cellCount
        }
        cellCount++
      }

      let newCostSoFar = newCell.costSoFar(parentCell)
      if (known & KNOWN_ALLY_MOVING && dx < 10 && dy < 10) {
        newCostSoFar += 3 * COST_DIAGONAL
      }
      if (cells.m_type[index] === PathfindCell_CellType.CELL_CLIFF && !pinched) {
        const fromZ = groundHeightOfCell(parentX, parentY)
        const toZ = groundHeightOfCell(x, y)
        if (WWMath.Fabs(fround(fromZ - toZ)) < PATHFIND_CELL_SIZE_F) {
          newCostSoFar += 7 * COST_DIAGONAL
        }
      } else if (pinched) {
        newCostSoFar += COST_ORTHOGONAL
      }
      const allyFixedCount = known & KNOWN_ALLIES_FIXED
      newCell.setBlockedByAlly(allyFixedCount > 0 && !d.canPathThroughUnits)
      if (allyFixedCount > 0) {
        newCostSoFar += 3 * COST_DIAGONAL * (RTS.GENERALS ? allyFixedCount : 1)
      }
      let costRemaining = 0
      if (goalCell) {
        if (attackDistance === Pathfinder_NO_ATTACK) {
          costRemaining = newCell.costToGoal(goalCell)
        } else {
          dx = x - goalCell.getXIndex()
          dy = y - goalCell.getYIndex()
          costRemaining = toInt(fround(COST_ORTHOGONAL * WWMath.Sqrt(fround(dx * dx + dy * dy))))
          costRemaining -= toInt(attackDistance / 2)
          if (costRemaining < 0) costRemaining = 0
          if (known & KNOWN_ALLY_GOAL) {
            if (obj!.isKindOf(KindOfType.KINDOF_VEHICLE)) {
              newCostSoFar += 3 * COST_ORTHOGONAL
            } else {
              // Infantry can pass through infantry.
              newCostSoFar += COST_ORTHOGONAL
            }
          }
        }
      }
      if (known & KNOWN_ZONE_CLOSED) {
        newCostSoFar += 100 * COST_ORTHOGONAL
      }
      if (cells.m_type[index] === PathfindCell_CellType.CELL_OBSTACLE) {
        newCostSoFar += 100 * COST_ORTHOGONAL
      }
      if (this.m_isTunneling) {
        if (known & KNOWN_INVALID) {
          newCostSoFar += 10 * COST_ORTHOGONAL
        }
        costRemaining = 0 // find the closest valid cell.
      }
      // It is on none of the lists, so there is nothing to remove it from.
      this.openCell(newCell, parentCell, newCostSoFar, costRemaining)
      this.noteOnLine(cells, index, layer, known, d)
    }
    return cellCount
  }
  /** Not in the C++, which has it twice: the search comes to a cell, for the first time or in a cheaper way. */
  private openCell(cell: PathfindCell, parentCell: PathfindCell, costSoFar: number, costRemaining: number): void {
    // if the cell was on closed list, remove it from the list
    if (cell.getClosed()) cell.removeFromClosedList(this.m_closedList)

    // if the cell was already on the open list, remove it so it can be re-inserted in order
    if (cell.getOpen()) cell.removeFromOpenList(this.m_openList)

    cell.setCostSoFar(costSoFar)
    // keep track of path we're building - point back to cell we moved here from
    cell.setParentCell(parentCell)
    cell.setTotalCost(cell.getCostSoFar() + costRemaining)

    // insert the cell in open list such that open list is sorted, smallest total path cost first
    cell.putOnSortedOpenList(this.m_openList)
  }
  /**
   * Not in the C++: what a cell means for the unit that searches, as KNOWN_... The C++ asks for each neighbor and in examineCellsCallback again.
   * Where the ground is looked at from a bridge the answer is not kept, since checkForMovement then looks at the bridge's cells around it.
   */
  private lookAtCell(cells: PathfindCellBlock, index: number, x: number, y: number, layer: PathfindLayerEnum, d: ExamineCellsStruct): number {
    if (cells.m_layer[index] !== layer) return this.lookAtNewCell(cells.cell(index), x, y, layer, d)
    const known = cells.m_known[index]!
    return known >> 16 === d.search ? known : cells.m_known[index] = this.lookAtNewCell(cells.cell(index), x, y, layer, d)
  }
  private lookAtNewCell(cell: PathfindCell, x: number, y: number, layer: PathfindLayerEnum, d: ExamineCellsStruct): number {
    const obj = d.obj
    const { lo, hi } = this.m_logicalExtent
    let known = d.search << 16
    if (cell.getLayer() === PathfindLayerEnum.LAYER_GROUND && !this.m_zoneManager.isPassable(x, y)) known |= KNOWN_ZONE_CLOSED
    // check if new cell is in logical map.	(computer can move off logical map)
    if (d.isHuman && (x < lo.x || y < lo.y || x > hi.x || y > hi.y)) known |= KNOWN_OUTSIDE
    if (!this.validMovementPosition(d.isCrusher, d.acceptableSurfaces, cell)) {
      known |= KNOWN_INVALID
      if (obj && obj.isKindOf(KindOfType.KINDOF_DOZER) && cell.getType() === PathfindCell_CellType.CELL_OBSTACLE) {
        const obstacle = G.TheGameLogic!.findObjectByID(cell.getObstacleID())
        if (obstacle && !(obj.getRelationship(obstacle) === Relationship.ENEMIES)) known |= KNOWN_DOZER_PASSES
      }
    }
    const info = neighborInfo
    info.cell.x = x
    info.cell.y = y
    info.layer = layer
    info.centerInCell = d.centerInCell
    info.radius = d.radius
    info.considerTransient = false
    info.acceptableSurfaces = d.acceptableSurfaces
    if (!this.checkForMovement(obj, info) || info.enemyFixed) known |= KNOWN_OCCUPIED
    if (info.allyMoving) known |= KNOWN_ALLY_MOVING
    if (info.allyGoal) known |= KNOWN_ALLY_GOAL
    known |= info.allyFixedCount
    if (known & (KNOWN_INVALID | KNOWN_ZONE_CLOSED | KNOWN_OUTSIDE | KNOWN_OCCUPIED | KNOWN_ALLIES_FIXED) || cell.getPinched() || cell.getType() === PathfindCell_CellType.CELL_CLIFF) known |= KNOWN_ENDS_LINE
    return known
  }
  /** Not in the C++: a cell is on a list with this cost, or ends each line. The next line over it need not look at it. */
  private noteOnLine(cells: PathfindCellBlock, index: number, layer: PathfindLayerEnum, known: number, d: ExamineCellsStruct): void {
    // From a bridge the ground looks otherwise, so the next line on the ground has to look itself.
    if (cells.m_layer[index] !== layer) cells.m_onLine[index] = NOT_ON_LINE
    else cells.m_onLine[index] = d.lineBase + (known & KNOWN_ENDS_LINE ? LINE_BLOCKED : infos[cells.m_info[index]! << 3 | m_costSoFar]!)
  }
  /** Not in the C++: iterateCellsAlongLine with examineCellsCallback for a line on the ground. */
  private examineCellsOnGround(startX: number, startY: number, goalCell: PathfindCell, d: ExamineCellsStruct): void {
    const { lo, hi } = this.m_extent
    const height = hi.y + 1 | 0
    const ground = this.m_blockOfMapCells!
    const goalX = goalCell.getXIndex()
    const goalY = goalCell.getYIndex()
    const delta_x = Math.abs(goalX - startX)
    const delta_y = Math.abs(goalY - startY)
    const xinc = goalX >= startX ? height : -height
    const yinc = goalY >= startY ? 1 : -1
    // The longer side goes on with each step, the shorter one when the numerator is full, and each of the two comes to a cell of its own.
    const steep = delta_x < delta_y
    const long = steep ? yinc : xinc
    const short = steep ? xinc : yinc
    const den = steep ? delta_y : delta_x
    const numadd = steep ? delta_x : delta_y

    const at = linePosition
    at.cell = startX * height + startY | 0
    at.cost = infos[ground.m_info[at.cell]! << 3 | m_costSoFar]!
    at.num = den >> 1
    at.steps = den
    while (!followLine(ground.m_onLine, d.lineBase, at, den, numadd, long, short)) {
      at.num = at.num + numadd | 0
      if (at.num >= den) {
        at.num = at.num - den | 0
        if (!this.examineCellOnGround(ground, at, short, height, d)) return
      }
      if (!this.examineCellOnGround(ground, at, long, height, d)) return
      at.steps--
    }
    if (at.num + numadd < den) return
    // One step of the shorter side behind the goal, which may lead off the map.
    const x = steep ? goalX + (goalX >= startX ? 1 : -1) : goalX
    const y = steep ? goalY : goalY + yinc
    if (x < lo.x || x > hi.x || y < lo.y || y > hi.y) return
    this.examineCellOnGround(ground, at, short, height, d)
  }
  /** One step on such a line, as examineCellsCallback has it. False if the line ends. */
  private examineCellOnGround(ground: PathfindCellBlock, at: LinePosition, step: number, height: number, d: ExamineCellsStruct): boolean {
    const from = at.cell
    const to = from + step | 0
    const known = ground.m_onLine[to]! - d.lineBase | 0
    const newCostSoFar = at.cost + COST_ORTHOGONAL / 2 | 0
    at.cell = to
    if (known <= newCostSoFar) {
      at.cost = known
    } else if (known < LINE_BLOCKED) {
      const cell = ground.cell(to)
      this.openCell(cell, ground.cell(from), newCostSoFar, cell.costToGoal(d.goalCell))
      ground.m_onLine[to] = d.lineBase + newCostSoFar
      at.cost = newCostSoFar
    } else {
      if (known === LINE_BLOCKED) return false
      const x = to / height | 0
      if (Pathfinder.examineCellsCallback(this, ground.cell(from), ground.cell(to), x, to - x * height, d) !== 0) return false
      at.cost = infos[ground.m_info[to]! << 3 | m_costSoFar]!
    }
    return true
  }
  checkPathCost(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null): number {
    if (this.m_isMapReady === false) return 0
    const MAX_COST = 0x7fff0000
    if (!obj) return MAX_COST

    let cellCount = 0
    const MAX_CELL_COUNT = 500

    const isCrusher = obj.getCrusherLevel() > 0

    const goalLayer = G.TheTerrainLogic!.getLayerForDestination(to)
    // determine goal cell
    const goalCell = this.getClippedCell(goalLayer, to)
    if (goalCell === null) return MAX_COST

    // determine start cell
    const startCellNdx = searchStartCell
    this.worldToCell(from, startCellNdx)
    const fromLayer = G.TheTerrainLogic!.getLayerForDestination(from)
    let parentCell = this.getCell_PathfindLayerEnum_Coord3D(fromLayer, from)
    if (parentCell === null) return MAX_COST
    const pos2d = searchCell
    this.worldToCell(to, pos2d)
    if (!goalCell.allocateInfo(pos2d)) return MAX_COST

    if (parentCell !== goalCell) {
      if (!parentCell.allocateInfo(startCellNdx)) {
        goalCell.releaseInfo()
        return MAX_COST
      }
    }

    if (this.validMovementPosition(isCrusher, locomotorSet.getValidSurfaces(), parentCell) === false) {
      parentCell.releaseInfo()
      goalCell.releaseInfo()
      return MAX_COST
    }

    parentCell.startPathfind(goalCell)

    // initialize "open" list to contain start cell
    startOpenList(this, parentCell)

    // "closed" list is initially empty
    this.m_closedList.reset()

    //
    // Continue search until "open" list is empty, or
    // until goal is found.
    //
    while (!this.m_openList.empty()) {
      // take head cell off of open list - it has lowest estimated total path cost
      parentCell = this.m_openList.getHead()!
      parentCell.removeFromOpenList(this.m_openList)

      // put parent cell onto closed list - its evaluation is finished
      if (!AIPathfind.s_useFixedPathfinding) parentCell.putOnClosedList(this.m_closedList)

      if (parentCell === goalCell) {
        const cost = parentCell.getTotalCost()
        this.m_isTunneling = false
        this.cleanOpenAndClosedLists()
        if (AIPathfind.s_useFixedPathfinding) parentCell.releaseInfo()
        return cost
      }

      // put parent cell onto closed list - its evaluation is finished
      if (AIPathfind.s_useFixedPathfinding) parentCell.putOnClosedList(this.m_closedList)

      if (cellCount > MAX_CELL_COUNT) continue
      // Check to see if we can change layers in this cell.
      this.checkChangeLayers(parentCell)

      // expand search to neighboring orthogonal cells
      for (let i = 0; i < numNeighbors; i++) {
        neighborFlags[i] = false
        // determine neighbor cell to try
        newCellCoord.x = parentCell.getXIndex() + neighborDelta[i]!.x
        newCellCoord.y = parentCell.getYIndex() + neighborDelta[i]!.y

        // get the neighboring cell
        const newCell = this.getCell(parentCell.getLayer(), newCellCoord.x, newCellCoord.y)

        // check if cell is on the map
        if (newCell === null) continue

        // check if this neighbor cell is already on the open (waiting to be tried)
        // or closed (already tried) lists
        let onList = false
        if (newCell.hasInfo()) {
          if (newCell.getOpen() || newCell.getClosed()) {
            // already on one of the lists
            onList = true
          }
        }
        if (i >= firstDiagonal) {
          // make sure one of the adjacent sides is open.
          if (!neighborFlags[neighborAdjacent[i - 4]!] && !neighborFlags[neighborAdjacent[i - 3]!]) continue
        }

        if (!this.validMovementPosition(isCrusher, locomotorSet.getValidSurfaces(), newCell, parentCell)) continue

        neighborFlags[i] = true

        if (!newCell.allocateInfo(newCellCoord)) {
          // Out of cells for pathing...
          if (AIPathfind.s_useFixedPathfinding) {
            this.cleanOpenAndClosedLists()
            parentCell.releaseInfo()
            goalCell.releaseInfo()
            return MAX_COST
          }
          return cellCount
        }
        cellCount++

        const newCostSoFar = newCell.costSoFar(parentCell)
        newCell.setBlockedByAlly(false)

        // check if this neighbor cell is already on the open (waiting to be tried)
        // or closed (already tried) lists
        if (onList) {
          // already on one of the lists - if existing costSoFar is less,
          // the new cell is on a longer path, so skip it
          if (newCell.getCostSoFar() <= newCostSoFar) continue
        }

        // The original crashes when a cell without its info has come onto the open list. The reference cleans up and goes on.
        if (!AIPathfind.s_useFixedPathfinding && this.m_openList.getHead() && !this.m_openList.getHead()!.hasInfo()) {
          AIPathfind.s_useFixedPathfinding = true
          this.forceCleanCells()
          return MAX_COST
        }

        this.openCell(newCell, parentCell, newCostSoFar, newCell.costToGoal(goalCell))
      }
    }

    this.m_isTunneling = false
    if (!AIPathfind.s_useFixedPathfinding) {
      if (goalCell.hasInfo() && !goalCell.getClosed() && !goalCell.getOpen()) goalCell.releaseInfo()
      this.cleanOpenAndClosedLists()
    } else {
      this.cleanOpenAndClosedLists()
      parentCell.releaseInfo()
      goalCell.releaseInfo()
    }
    return MAX_COST
  }
  tightenPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null): void {
    const info = tightenPathInfo

    this.getRadiusAndCenter(obj, outRadius, outCenter)
    info.radius = outRadius.value
    info.center = outCenter.value
    // With this mode getLayerForDestination writes m_tightenPathCoords.
    this.m_tightenPathInitMode = Pathfinder_TightenPathInitMode_CalcCoordinates
    info.layer = G.TheTerrainLogic!.getLayerForDestination(from)
    this.m_tightenPathInitMode = Pathfinder_TightenPathInitMode_None
    info.obj = obj
    info.locomotorSet = locomotorSet
    info.foundNewDest = false
    info.orgDestPos.set(to!)
    if (RTS.GENERALS) info.newDestPos.zero()
    else info.newDestPos.set(this.m_tightenPathCoords)
    this.iterateCellsAlongLine(from!, to!, info.layer, Pathfinder.tightenPathCallback, info)
    if (info.foundNewDest) from!.set(info.newDestPos)
  }
  /** Uses Bresenham line algorithm from www.gamedev.net. */
  iterateCellsAlongLine<T>(startWorld: Coord3D, endWorld: Coord3D, layer: PathfindLayerEnum, proc: CellAlongLineProc<T>, userData: T): number {
    this.worldToCell(startWorld, lineStartCell)
    this.worldToCell(endWorld, lineEndCell)
    return this.iterateCellsAlongLine_ICoord2D_ICoord2D_PathfindLayerEnum_CellAlongLineProc_void(lineStartCell, lineEndCell, layer, proc, userData)
  }
  iterateCellsAlongLine_ICoord2D_ICoord2D_PathfindLayerEnum_CellAlongLineProc_void<T>(start: ICoord2D, end: ICoord2D, layer: PathfindLayerEnum, proc: CellAlongLineProc<T>, userData: T): number {
    const delta_x = Math.abs(end.x - start.x) // The difference between the x's
    const delta_y = Math.abs(end.y - start.y) // The difference between the y's
    let x = start.x // Start x off at the first pixel
    let y = start.y // Start y off at the first pixel

    let xinc1: number, xinc2: number
    if (end.x >= start.x) { // The x-values are increasing
      xinc1 = 1
      xinc2 = 1
    } else { // The x-values are decreasing
      xinc1 = -1
      xinc2 = -1
    }

    let yinc1: number, yinc2: number
    if (end.y >= start.y) { // The y-values are increasing
      yinc1 = 1
      yinc2 = 1
    } else { // The y-values are decreasing
      yinc1 = -1
      yinc2 = -1
    }

    let den: number, num: number, numadd: number, numpixels: number
    if (delta_x >= delta_y) { // There is at least one x-value for every y-value
      xinc1 = 0 // Don't change the x when numerator >= denominator
      yinc2 = 0 // Don't change the y for every iteration
      den = delta_x
      num = (delta_x / 2) | 0
      numadd = delta_y
      numpixels = delta_x // There are more x-values than y-values
    } else { // There is at least one y-value for every x-value
      xinc2 = 0 // Don't change the x for every iteration
      yinc1 = 0 // Don't change the y when numerator >= denominator
      den = delta_y
      num = (delta_y / 2) | 0
      numadd = delta_x
      numpixels = delta_y // There are more y-values than x-values
    }

    let from: PathfindCell | null = null
    for (let curpixel = 0; curpixel <= numpixels; curpixel++) {
      let to = this.getCell(layer, x, y)
      if (to === null) return 0

      const ret = proc(this, from, to, x, y, userData)
      if (ret !== 0) return ret

      num += numadd // Increase the numerator by the top of the fraction
      if (num >= den) { // Check if numerator >= denominator
        num -= den // Calculate the new numerator value
        x += xinc1 // Change the x as appropriate
        y += yinc1 // Change the y as appropriate
        from = to
        to = this.getCell(layer, x, y)
        if (to === null) return 0
        const ret = proc(this, from, to, x, y, userData)
        if (ret !== 0) return ret
      }
      x += xinc2 // Change the x as appropriate
      y += yinc2 // Change the y as appropriate

      from = to
    }

    return 0
  }
  static linePassableCallback(pathfinder: Pathfinder, from: PathfindCell | null, to: PathfindCell | null, to_x: number, to_y: number, d: LinePassableStruct): number {
    // The lines of Path::optimize belong to one unit that stands still meanwhile, and they go over the same cells again and again: what a cell on the ground has answered is remembered.
    const remember = d.search !== 0 && to!.getLayer() === PathfindLayerEnum.LAYER_GROUND
    const { m_block: cells, m_index: index } = to!
    if (remember && cells.m_known[index]! >> 16 === d.search) return cells.m_known[index]! & 1
    const stops = Pathfinder.lookAtLineCell(pathfinder, from, to, to_x, to_y, d)
    if (remember) cells.m_known[index] = d.search << 16 | stops
    return stops
  }
  /** linePassableCallback of the C++ */
  private static lookAtLineCell(pathfinder: Pathfinder, from: PathfindCell | null, to: PathfindCell | null, to_x: number, to_y: number, d: LinePassableStruct): number {
    const info = linePassableMovement
    info.cell.x = to_x
    info.cell.y = to_y
    info.layer = to!.getLayer()
    info.centerInCell = d.centerInCell
    info.radius = d.radius
    info.considerTransient = d.blocked
    info.acceptableSurfaces = d.acceptableSurfaces
    if (!pathfinder.checkForMovement(d.obj, info)) return 1 // bail out

    if (info.allyFixedCount || info.enemyFixed) return 1 // bail out

    if (!d.allowPinched && to!.getPinched()) return 1 // bail out.

    if (from && to!.getLayer() !== PathfindLayerEnum.LAYER_GROUND && from.getLayer() === to!.getLayer()) {
      if (to!.getType() === PathfindCell_CellType.CELL_CLEAR) return 0
    }

    if (pathfinder.validMovementPosition(d.isCrusher, d.acceptableSurfaces, to, from) === false) return 1 // bail out

    return 0 // keep going
  }
  static groundPathPassableCallback(pathfinder: Pathfinder, from: PathfindCell | null, to: PathfindCell | null, to_x: number, to_y: number, d: GroundPathPassableStruct): number {
    const curDiameter = pathfinder.lookAtGroundCell(to!, to_x, to_y, d.crusher, d.diameter) & GROUND_CLEAR_DIAMETER
    if (curDiameter === d.diameter) return 0 //  good to go.
    if (from && to!.getLayer() !== PathfindLayerEnum.LAYER_GROUND && from.getLayer() === to!.getLayer()) return 0

    return 1 // failed.
  }
  static tightenPathCallback(pathfinder: Pathfinder, from: PathfindCell | null, to: PathfindCell | null, to_x: number, to_y: number, d: TightenPathStruct): number {
    if (from === null || to === null) return 0
    if (d.layer !== to.getLayer()) {
      return 0 // abort.
    }
    // The original leaves it unset and checkForAdjust reads it. The reference begins with what the caller has put there.
    const pos = tightenPos.set(d.newDestPos)
    if (!pathfinder.checkForAdjust(d.obj, d.locomotorSet, true, to_x, to_y, to.getLayer(), d.radius, d.center, pos, null)) {
      return 0 // bail early
    }
    d.foundNewDest = true
    d.newDestPos.set(pos)

    return 0 // keep going
  }
  static attackBlockedByObstacleCallback(_pathfinder: Pathfinder, _from: PathfindCell | null, to: PathfindCell | null, _to_x: number, _to_y: number, d: ViewAttackBlockedStruct): number {
    if (d.skipCount > 0) {
      d.skipCount--
      return 0
    }
    if (to !== null && to.getType() === PathfindCell_CellType.CELL_OBSTACLE) {
      // we never block our own view!
      if (to.isObstaclePresent(d.obj!.getID())) return 0

      if (d.victim) {
        // nor does the object we're trying to attack!
        if (to.isObstaclePresent(d.victim.getID())) return 0
        // if the obstacle is the item to which objOther is slaved, ignore it as an obstacle.
        if (to.isObstaclePresent(getSlaverID(d.victim))) return 0
      }

      // if the obstacle is our container, ignore it as an obstacle.
      if (to.isObstaclePresent(getContainerID(d.obj))) return 0

      // @todo: if the obstacle is objOther's container, AND it's a "visible" container, ignore it.

      // if the obstacle is the item to which we are slaved, ignore it as an obstacle.
      if (to.isObstaclePresent(getSlaverID(d.obj!))) return 0

      if (to.isObstacleTransparent()) return 0
      if (Pro.repairs && isUnfinished(G.TheGameLogic!.findObjectByID(to.getObstacleID()))) return 0 // as in WeaponTemplate.shouldProjectileCollideWith
      //Kris: Added the check for victimCell because in China01 -- after the intro, NW of your
      //base is a cream colored building that lies in a negative coord. When you order units to
      //force attack it, it crashes.
      if (d.victimCell && to.isObstaclePresent(d.victimCell.getObstacleID())) {
        // Victim is inside the bounds of another object.  We don't let this block us,
        // as usually it is on the edge and it looks like we should be able to shoot it. jba.
        return 0
      }
      return 1 // bail early
    }

    return 0 // keep going
  }
  static examineCellsCallback(pathfinder: Pathfinder, from: PathfindCell | null, to: PathfindCell | null, to_x: number, to_y: number, d: ExamineCellsStruct): number {
    if (pathfinder.m_isTunneling) return 1 // abort.
    if (from && to) {
      const layer = from.getLayer()
      const known = pathfinder.lookAtCell(to.m_block, to.m_index, to_x, to_y, layer, d)
      if (known & KNOWN_ENDS_LINE) {
        pathfinder.noteOnLine(to.m_block, to.m_index, layer, known, d)
        return 1 // abort.
      }

      const newCostSoFar = from.getCostSoFar() + COST_ORTHOGONAL / 2
      lineCellCoord.x = to_x
      lineCellCoord.y = to_y
      if (!to.allocateInfo(lineCellCoord)) {
        // Out of cells for pathing...
        return 1
      }
      to.setBlockedByAlly(false)
      // check if this neighbor cell is already on the open (waiting to be tried)
      // or closed (already tried) lists
      // already on one of the lists - if existing costSoFar is less,
      // the new cell is on a longer path, so skip it
      if (!(to.getOpen() || to.getClosed()) || to.getCostSoFar() > newCostSoFar) {
        pathfinder.openCell(to, from, newCostSoFar, to.costToGoal(d.goalCell))
      }
      pathfinder.noteOnLine(to.m_block, to.m_index, layer, known, d)
    }

    return 0 // keep going
  }
  static groundCellsCallback(pathfinder: Pathfinder, from: PathfindCell | null, to: PathfindCell | null, to_x: number, to_y: number, d: GroundCellsStruct): number {
    if (from && to) {
      if (to.hasInfo()) {
        if (to.getOpen() || to.getClosed()) {
          // already on one of the lists
          return 1 // abort.
        }
      }
      // See how wide the cell is.
      const clearDiameter = pathfinder.lookAtGroundCell(to, to_x, to_y, d.crusher, d.pathDiameter) & GROUND_CLEAR_DIAMETER
      if (clearDiameter !== d.pathDiameter) {
        return 1
      }
      lineCellCoord.x = to_x
      lineCellCoord.y = to_y
      if (!to.allocateInfo(lineCellCoord)) {
        // Out of cells for pathing...
        return 1
      }

      const newCostSoFar = fround(from.getCostSoFar() + fround(0.5 * COST_ORTHOGONAL)) >>> 0
      to.setBlockedByAlly(false)

      const costRemaining = to.costToGoal(d.goalCell)
      to.setCostSoFar(newCostSoFar)
      // keep track of path we're building - point back to cell we moved here from
      to.setParentCell(from)
      to.setTotalCost(to.getCostSoFar() + costRemaining)

      // insert to in open list such that open list is sorted, smallest total path cost first
      to.putOnSortedOpenList(pathfinder.m_openList)
    }

    return 0 // keep going
  }
  static moveAlliesDestinationCallback(pathfinder: Pathfinder, from: PathfindCell | null, to: PathfindCell | null, to_x: number, to_y: number, d: MADStruct): number {
    if (to) {
      if (to.getPosUnit() === ObjectID.INVALID_ID) {
        return 0
      }
      if (to.getPosUnit() === d.obj.getID()) {
        return 0 // It's us.
      }
      if (to.getPosUnit() === d.ignoreID) {
        return 0 // It's the one we are ignoring.
      }
      const otherObj = G.TheGameLogic!.findObjectByID(to.getPosUnit())
      if (otherObj === null) return 0
      if (d.obj.getRelationship(otherObj) !== Relationship.ALLIES) {
        return 0 // Only move allies.
      }
      if (otherObj.getAI() && !otherObj.getAI()!.isMoving()) {
        //Kris: Patch 1.01 November 3, 2003
        //Black Lotus exploit fix -- moving while hacking.
        if (!RTS.GENERALS && (otherObj.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_USING_ABILITY) || otherObj.getAI()!.isBusy())) {
          return 0 // Packing or unpacking objects for example
        }
        otherObj.getAI()!.aiMoveAwayFromUnit(d.obj, CommandSourceType.CMD_FROM_AI)
      }
    }

    return 0 // keep going
  }
  static segmentIntersectsBuildingCallback(_pathfinder: Pathfinder, _from: PathfindCell | null, to: PathfindCell | null, _to_x: number, _to_y: number, d: segmentIntersectsStruct): number {
    if (to !== null && to.getType() === PathfindCell_CellType.CELL_OBSTACLE) {
      const obj = G.TheGameLogic!.findObjectByID(to.getObstacleID())
      if (obj && obj.isKindOf(KindOfType.KINDOF_AIRCRAFT_PATH_AROUND)) {
        if (obj.getID() === d.ignoreBuilding) return 0
        d.theTallBuilding = obj
        return 1
      }
    }

    return 0 // keep going
  }
  /** Classify all cells in grid as obstacles, etc. */
  classifyMap(): void {
    const map = this.m_blockOfMapCells!
    const { lo, hi } = this.m_extent
    const block = map ?? new PathfindCellBlock(0, 0)
    const { m_type: types, m_pinched: pinched, m_info: infos, m_obstacleID: obstacles } = block
    const column = hi.y + 1

    // for now, sample cell corners and classify cell accordingly. If any corners are underwater, this is a water cell.
    const width = hi.x + 2 - lo.x
    const isWet = G.TheTerrainLogic!.areCornersUnderwater(lo.x, lo.y, width, hi.y + 2 - lo.y)
    for (let i = lo.x; i <= hi.x; i++) {
      for (let j = lo.y, cell = i * column + j, at = i - lo.x; j <= hi.y; j++, cell++, at += width) {
        let type: PathfindCell_CellType = PathfindCell_CellType.CELL_CLEAR
        if (isWet[at] | isWet[at + 1]! | isWet[at + width]! | isWet[at + width + 1]!) type = PathfindCell_CellType.CELL_WATER
        else if (G.TheTerrainLogic!.isCliffCell(i * PATHFIND_CELL_SIZE, j * PATHFIND_CELL_SIZE)) type = PathfindCell_CellType.CELL_CLIFF
        pinched[cell] = 0
        // Note that this does NOT classify cells as OBSTACLES. OBSTACLE cells are classified only via objects.
        if (types[cell] === PathfindCell_CellType.CELL_OBSTACLE || infos[cell] || obstacles[cell] !== ObjectID.INVALID_ID) {
          map.at(i, j).setType(types[cell] === PathfindCell_CellType.CELL_OBSTACLE ? PathfindCell_CellType.CELL_OBSTACLE : type)
          map.at(i, j).releaseInfo()
        } else types[cell] = type
      }
    }
    // Expand all cliff cells one step (mark pinched)
    this.pinchBesideCliffs(block)
    // Convert pinched to cliff.
    for (let cell = 0; cell < types.length; cell++) if (pinched[cell] && types[cell] === PathfindCell_CellType.CELL_CLEAR) types[cell] = PathfindCell_CellType.CELL_CLIFF
    // Add a border of pinched cells to cliffs.
    this.pinchBesideCliffs(block)
    block.typesChanged()
    for (let i = 0; i < this.m_layers.length; i++) {
      if (i !== PathfindLayerEnum.LAYER_WALL && !this.m_layers[i].isUnused()) {
        this.m_layers[i].classifyCells()
      }
    }
    if (!this.m_layers[PathfindLayerEnum.LAYER_WALL].isUnused()) {
      this.m_layers[PathfindLayerEnum.LAYER_WALL].classifyWallCells(this.m_wallPieces, this.m_numWallPieces)
    }
    this.m_zoneManager.calculateZones(map, this.m_layers, this.m_extent)
  }
  private pinchBesideCliffs({ m_type: types, m_pinched: pinched }: PathfindCellBlock): void {
    const { lo, hi } = this.m_extent
    const column = hi.y + 1
    for (let i = lo.x; i <= hi.x; i++) {
      for (let j = lo.y, cell = i * column + j; j <= hi.y; j++, cell++) {
        if (!(types[cell]! & PathfindCell_CellType.CELL_CLIFF)) continue
        for (let k = Math.max(i - 1, lo.x); k <= Math.min(i + 1, hi.x); k++) {
          for (let l = Math.max(j - 1, lo.y); l <= Math.min(j + 1, hi.y); l++) if (types[k * column + l] === PathfindCell_CellType.CELL_CLEAR) pinched[k * column + l] = 1
        }
      }
    }
  }
  /**
   * Classify the cells under the given object
   * If 'insert' is true, object is being added
   * If 'insert' is false, object is being removed
   */
  classifyObjectFootprint(obj: Object | null, insert: boolean): void {
    obj = obj!
    if (this.m_blockOfMapCells === null) return // A building that is a ruin from the beginning is taken away before there are any cells.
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
    if (insert && Pro.repairs) lookForOtherWays(obj)
  }
  internal_classifyObjectFootprint(obj: Object | null, insert: boolean): void {
    obj = obj!
    const map = this.m_blockOfMapCells!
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
                if (map.at(cx, cy).setTypeAsObstacle(obj, false, pos) && !RTS.GENERALS) {
                  this.m_zoneManager.forgetZone(map, cx, cy)
                }
              } else {
                if (map.at(cx, cy).removeObstacle(obj) && !RTS.GENERALS) {
                  this.m_zoneManager.forgetZone(map, cx, cy)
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
                  if (map.at(i, j).setTypeAsObstacle(obj, false, pos) && !RTS.GENERALS) {
                    this.m_zoneManager.forgetZone(map, i, j)
                  }
                } else {
                  if (map.at(i, j).removeObstacle(obj) && !RTS.GENERALS) {
                    this.m_zoneManager.forgetZone(map, i, j)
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

    if (RTS.GENERALS) {
      const objBounds = new Region2D()
      obj.getGeometryInfo().get2DBounds(pos, obj.getOrientation(), objBounds)
      cellBounds.lo.x = REAL_TO_INT_FLOOR(fround(objBounds.lo.x / PATHFIND_CELL_SIZE_F)) - 1
      cellBounds.lo.y = REAL_TO_INT_FLOOR(fround(objBounds.lo.y / PATHFIND_CELL_SIZE_F)) - 1
      cellBounds.hi.x = REAL_TO_INT_CEIL(fround(objBounds.hi.x / PATHFIND_CELL_SIZE_F)) + 1
      cellBounds.hi.y = REAL_TO_INT_CEIL(fround(objBounds.hi.y / PATHFIND_CELL_SIZE_F)) + 1
    } else {
      cellBounds.lo.x -= 2
      cellBounds.lo.y -= 2
      cellBounds.hi.x += 2
      cellBounds.hi.y += 2
    }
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
          if (map.at(i, j).getType() === PathfindCell_CellType.CELL_IMPASSABLE) {
            map.at(i, j).setType(PathfindCell_CellType.CELL_CLEAR)
          }
        }
      }
    }
    // Check for pinched cells, and close them off.

    for (let j = cellBounds.lo.y; j <= cellBounds.hi.y; j++) {
      for (let i = cellBounds.lo.x; i <= cellBounds.hi.x; i++) {
        map.at(i, j).setPinched(false)
        if (map.at(i, j).getType() === PathfindCell_CellType.CELL_CLEAR) {
          let totalCount = 0
          let orthogonalCount = 0
          for (let k = i - 1; k < i + 2; k++) {
            if (k < extent.lo.x || k > extent.hi.x) continue
            for (let l = j - 1; l < j + 2; l++) {
              if (l < extent.lo.y || l > extent.hi.y) continue
              if ((k === i) && (j === l)) continue
              if (map.at(k, l).getType() === PathfindCell_CellType.CELL_CLEAR) {
                totalCount++
                if ((k === i) || (l === j)) {
                  orthogonalCount++
                }
              }
            }
          }
          // If the total open cells are < 2 or total cells < 4, we are pinched.
          if (orthogonalCount < 2 || totalCount < 4) {
            map.at(i, j).setPinched(true)
          }
        }
      }
    }

    for (let j = cellBounds.lo.y; j <= cellBounds.hi.y; j++) {
      for (let i = cellBounds.lo.x; i <= cellBounds.hi.x; i++) {
        if (map.at(i, j).getPinched() && (map.at(i, j).getType() === PathfindCell_CellType.CELL_CLEAR)) {
          map.at(i, j).setType(PathfindCell_CellType.CELL_IMPASSABLE)
          map.at(i, j).setPinched(false)
        }
      }
    }

    // Expand building bounds 1 cell.
    for (let j = cellBounds.lo.y; j <= cellBounds.hi.y; j++) {
      for (let i = cellBounds.lo.x; i <= cellBounds.hi.x; i++) {
        if (map.at(i, j).getType() === PathfindCell_CellType.CELL_CLEAR) {
          let objectAdjacent = false
          for (let k = i - 1; k < i + 2; k++) {
            if (k < extent.lo.x || k > extent.hi.x) continue
            for (let l = j - 1; l < j + 2; l++) {
              if (l < extent.lo.y || l > extent.hi.y) continue
              if ((k === i) && (l === j)) continue
              if ((k !== i) && (l !== j)) continue
              if (map.at(k, l).getType() === PathfindCell_CellType.CELL_OBSTACLE) {
                objectAdjacent = true
                break
              }
            }
          }
          if (objectAdjacent) {
            map.at(i, j).setPinched(true)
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
    const map = this.m_blockOfMapCells!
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
            if (map.at(cx, cy).setTypeAsObstacle(obj, true, pos) && !RTS.GENERALS) {
              didAnything = true
              this.m_zoneManager.forgetZone(map, cx, cy)
            }
          } else {
            if (map.at(cx, cy).removeObstacle(obj) && !RTS.GENERALS) {
              didAnything = true
              this.m_zoneManager.forgetZone(map, cx, cy)
            }
          }
          if (cellBounds.lo.x > cx) cellBounds.lo.x = cx
          if (cellBounds.lo.y > cy) cellBounds.lo.y = cy
          if (cellBounds.hi.x < cx) cellBounds.hi.x = cx
          if (cellBounds.hi.y < cy) cellBounds.hi.y = cy
        }
      }
    }
    if (didAnything || RTS.GENERALS) {
      this.m_zoneManager.markZonesDirty(insert)
      this.m_zoneManager.updateZonesForModify(map, this.m_layers, cellBounds, this.m_extent)
    }
  }
  buildActualPath(obj: Object | null, acceptableSurfaces: number, fromPos: Coord3D | null, goalCell: PathfindCell | null, center: boolean, blocked: boolean): Path | null {
    const path = Path.newInstance()

    if (goalCell!.getPinched() && goalCell!.getParentCell() && !goalCell!.getParentCell()!.getPinched()) goalCell = goalCell!.getParentCell()

    this.prependCells(path, fromPos, goalCell, center)

    // cleanup the path by checking line of sight
    path.optimize(obj, acceptableSurfaces, blocked)

    return path
  }
  /** Work backwards from goal cell to construct final path. */
  buildGroundPath(isCrusher: boolean, fromPos: Coord3D | null, goalCell: PathfindCell | null, center: boolean, pathDiameter: number): Path | null {
    const path = Path.newInstance()

    this.prependCells(path, fromPos, goalCell, center)

    // cleanup the path by checking line of sight
    path.optimizeGroundPath(isCrusher, pathDiameter)

    return path
  }
  /** Work backwards from goal cell to construct final path. */
  buildHierachicalPath(fromPos: Coord3D | null, goalCell: PathfindCell | null): Path | null {
    const path = Path.newInstance()

    this.prependCells(path, fromPos, goalCell, true)
    if (RTS.GENERALS) return path

    // Expand the hierarchical path around the starting point. jba [8/24/2003]
    // This allows the unit to get around friendly units that may be near it.
    const pos = path.getFirstNode()!.getPosition()!
    const minPos = pos.clone()
    minPos.x = fround(minPos.x - PathfindZoneManager_ZONE_BLOCK_SIZE * PATHFIND_CELL_SIZE_F)
    minPos.y = fround(minPos.y - PathfindZoneManager_ZONE_BLOCK_SIZE * PATHFIND_CELL_SIZE_F)
    const maxPos = pos.clone()
    maxPos.x = fround(maxPos.x + PathfindZoneManager_ZONE_BLOCK_SIZE * PATHFIND_CELL_SIZE_F)
    maxPos.y = fround(maxPos.y + PathfindZoneManager_ZONE_BLOCK_SIZE * PATHFIND_CELL_SIZE_F)
    const cellNdxMin = new ICoord2D()
    const cellNdxMax = new ICoord2D()
    this.worldToCell(minPos, cellNdxMin)
    this.worldToCell(maxPos, cellNdxMax)
    for (let i = cellNdxMin.x; i <= cellNdxMax.x; i++) {
      for (let j = cellNdxMin.y; j <= cellNdxMax.y; j++) {
        this.m_zoneManager.setPassable(i, j, true)
      }
    }

    return path
  }
  prependCells(path: Path | null, fromPos: Coord3D | null, goalCell: PathfindCell | null, center: boolean): void {
    // traverse path cells in REVERSE order, creating path in desired order
    // skip the LAST node, as that will be in the same cell as the unit itself - so use the unit's position
    const pos = prependPos
    let cell: PathfindCell
    let prevCell: PathfindCell | null = null
    const goalCellNull = goalCell!.getParentCell() === null
    for (cell = goalCell!; cell.getParentCell(); cell = cell.getParentCell()!) {
      this.m_zoneManager.setPassable(cell.getXIndex(), cell.getYIndex(), true)
      this.adjustCoordToCell(cell.getXIndex(), cell.getYIndex(), center, pos, cell.getLayer())
      if (prevCell && cell.getXIndex() === prevCell.getXIndex() && cell.getYIndex() === prevCell.getYIndex()) {
        // transitioning layers.
        let layer = cell.getLayer()
        if (layer === PathfindLayerEnum.LAYER_GROUND) layer = prevCell.getLayer()
        path!.getFirstNode()!.setLayer(layer)
        continue
      }

      let canOptimize = true
      if (cell.getType() === PathfindCell_CellType.CELL_CLIFF) {
        if (prevCell && prevCell.getType() !== PathfindCell_CellType.CELL_CLIFF) {
          if (path!.getFirstNode()) path!.getFirstNode()!.setCanOptimize(false)
        }
      } else {
        if (prevCell && prevCell.getType() === PathfindCell_CellType.CELL_CLIFF) canOptimize = false
      }

      path!.prependNode(pos, cell.getLayer())
      path!.getFirstNode()!.setCanOptimize(canOptimize)
      if (cell.isBlockedByAlly()) path!.setBlockedByAlly(true)
      if (prevCell) prevCell.clearParentCell()
      prevCell = cell
    }

    // The original crashes when the starting cell has a dangling parent that contains no pathing information.
    // The reference takes the cell before it, which should be the actual starting cell, cleans up and goes on.
    const crashed: boolean = !AIPathfind.s_useFixedPathfinding && !cell.hasInfo()
    if (crashed) cell = prevCell!

    this.m_zoneManager.setPassable(cell.getXIndex(), cell.getYIndex(), true)
    if (goalCellNull) {
      // Very short path.
      this.adjustCoordToCell(cell.getXIndex(), cell.getYIndex(), center, pos, cell.getLayer())
      path!.prependNode(pos, cell.getLayer())
    }
    // put actual start position as first node on the path, so it begins right at the unit's feet
    if (fromPos!.x !== path!.getFirstNode()!.getPosition()!.x || fromPos!.y !== path!.getFirstNode()!.getPosition()!.y) {
      path!.prependNode(fromPos, cell.getLayer())
    }

    if (crashed) {
      AIPathfind.s_useFixedPathfinding = true
      this.forceCleanCells()
    }
  }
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
  checkChangeLayers(parentCell: PathfindCell): void {
    if (parentCell.getConnectLayer() === PathfindLayerEnum.LAYER_INVALID) return

    changedCellCoord.x = parentCell.getXIndex()
    changedCellCoord.y = parentCell.getYIndex()
    const newCell = this.getCell(parentCell.getConnectLayer(), changedCellCoord.x, changedCellCoord.y)
    if (!newCell) return

    if (newCell.hasInfo() && (newCell.getOpen() || newCell.getClosed())) {
      return // already on one of the lists
    }
    if (!newCell.allocateInfo(changedCellCoord)) {
      return // Out of cells for pathing...
    }
    // compute cost of path thus far
    // keep track of path we're building - point back to cell we moved here from
    newCell.setParentCell(parentCell)
    // store cost of this path
    newCell.setCostSoFar(parentCell.getCostSoFar()) // same as parent cost
    newCell.setTotalCost(parentCell.getTotalCost())
    // insert newCell in open list such that open list is sorted, smallest total path cost first
    newCell.putOnSortedOpenList(this.m_openList)
  }
}

// ---- What AIPathfind.cpp keeps to itself from tightenPath to its end. ----

/**
 * return 0 to continue iterating the line, nonzero to terminate the iteration.
 * the nonzero result will be returned as the result of iterateCellsAlongLine().
 * iterateCellsAlongLine will return zero if it completes.
 */
export type CellAlongLineProc<T> = (pathfinder: Pathfinder, from: PathfindCell | null, to: PathfindCell | null, to_x: number, to_y: number, userData: T) => number

interface segmentIntersectsStruct {
  theTallBuilding: Object | null
  ignoreBuilding: ObjectID
}
interface ViewAttackBlockedStruct {
  obj: Object | null
  victim: Object | null
  victimCell: PathfindCell | null
  skipCount: number
}
interface LinePassableStruct {
  obj: Object | null
  acceptableSurfaces: number
  radius: number
  centerInCell: boolean
  blocked: boolean
  allowPinched: boolean
  // Not in the C++:
  isCrusher: boolean
  /** The number under which the cells remember their answers, or 0 */
  search: number
}
interface GroundPathPassableStruct {
  diameter: number
  crusher: boolean
}

const FLT_MAX = 3.4028234663852886e38

/** The cell of a unit that is on no cell. */
const NO_CELL = new ICoord2D(-1, -1)

// Scratch objects. The first two are read as soon as getRadiusAndCenter has written them. Those of the searches are free for all of them, since the searches
// share the open list and so never run inside each other.
const outRadius = intRef()
const outCenter = ref(false)
const searchFrom = new Coord3D()
const searchTo = new Coord3D()
const searchDelta = new Coord3D()
const searchCellCenter = new Coord3D()
const searchStartCell = new ICoord2D()
const searchCell = new ICoord2D()
const searchBounds = new Region2D()
const searchLineStart = new Coord2D()
const searchLineEnd = new Coord2D()
const searchInfo = new TCheckMovementInfo()
const prependPos = new Coord3D()
const lineStartCell = new ICoord2D()
const lineEndCell = new ICoord2D()
const tightenPathInfo = new TightenPathStruct()
const linePassableMovement = new TCheckMovementInfo()
const linePassableInfo: LinePassableStruct = { obj: null, acceptableSurfaces: 0, radius: 0, centerInCell: false, blocked: false, allowPinched: false, isCrusher: false, search: 0 }
const groundPathPassableInfo: GroundPathPassableStruct = { diameter: 0, crusher: false }
const viewAttackBlockedInfo: ViewAttackBlockedStruct = { obj: null, victim: null, victimCell: null, skipCount: 0 }
const updateNewCell = new ICoord2D()
const updateCurCell = new ICoord2D()
const oldCell = new ICoord2D()
const cellNdx = new ICoord2D()
const m_extentBytes = new Int32Array(4)

/** Out of getMoveAwayFromPath, where it stands twice. */
function pathInRegion(path: Path, bounds: Region2D): boolean {
  for (let node = path.getFirstNode(); node && node.getNextOptimized(); node = node.getNextOptimized()) {
    searchLineStart.x = node.getPosition()!.x
    searchLineStart.y = node.getPosition()!.y
    searchLineEnd.x = node.getNextOptimized()!.getPosition()!.x
    searchLineEnd.y = node.getNextOptimized()!.getPosition()!.y
    if (LineInRegion(searchLineStart, searchLineEnd, bounds)) return true
  }
  return false
}

/** Out of updatePos and removePos: takes the unit from the cells where it was. */
function clearPosUnit(pathfinder: Pathfinder, obj: Object, layer: PathfindLayerEnum, curCell: ICoord2D, radius: number, numCellsAbove: number): void {
  if (curCell.x >= 0 && curCell.y >= 0) {
    for (let i = curCell.x - radius; i < curCell.x + numCellsAbove; i++) {
      for (let j = curCell.y - radius; j < curCell.y + numCellsAbove; j++) {
        cellNdx.x = i
        cellNdx.y = j
        let cell = pathfinder.getCell(layer, i, j)
        if (cell) {
          if (cell.getPosUnit() === obj.getID()) cell.setPosUnit(ObjectID.INVALID_ID, cellNdx)
        }
        if (layer !== PathfindLayerEnum.LAYER_GROUND) {
          // Remove from the ground, if present.
          cell = pathfinder.getCell(PathfindLayerEnum.LAYER_GROUND, i, j)
          if (cell) {
            if (cell.getPosUnit() === obj.getID()) cell.setPosUnit(ObjectID.INVALID_ID, cellNdx)
          }
        }
      }
    }
  }
}

function getSlaverID(o: Object): ObjectID {
  const sdu = o.m_interfaces.m_slavedUpdate
  return sdu ? sdu.getSlaverID() : ObjectID.INVALID_ID
}

function getContainerID(o: Object | null): ObjectID {
  const container = o ? o.getContainedBy() : null
  return container ? container.getID() : ObjectID.INVALID_ID
}

function computeNormalRadialOffset(from: Coord3D, insert: Coord3D, to: Coord3D, obj: Object, radius: number): void {
  const dx = fround(to.x - from.x)
  const dy = fround(to.y - from.y)
  const objPos = obj.getPosition()!

  const objDx = fround(objPos.x - from.x)
  const objDy = fround(objPos.y - from.y)

  const crossProduct = fround(fround(dx * objDy) - fround(dy * objDx))

  const fromToNormal = new Coord3D()
  fromToNormal.z = 0
  if (crossProduct > 0) {
    fromToNormal.x = dy
    fromToNormal.y = -dx
  } else {
    fromToNormal.x = -dy
    fromToNormal.y = dx
  }
  fromToNormal.normalize()
  const length = radius
  insert.set(obj.getPosition()!)
  insert.x = fround(insert.x + fround(fromToNormal.x * length))
  insert.y = fround(insert.y + fround(fromToNormal.y * length))
}
