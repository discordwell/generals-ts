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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/AIPathfind.h. Take this line away when the file is translated.

import { type Bool, Bridge, Coord2D, Coord3D, ICoord2D, IRegion2D, type Int, Locomotor, LocomotorSet, Object, ObjectID, PathfindCell_CellFlags, PathfindCell_CellType, PathfindLayerEnum, type Ref, Snapshot, Weapon, Xfer, blank, untranslated } from './all.ts'

export class PathNode {
  m_id: number = 0
  m_nextOpti: PathNode | null = null
  m_next: PathNode | null = null
  m_prev: PathNode | null = null
  m_pos: Coord3D = blank(() => new Coord3D())
  m_layer: PathfindLayerEnum = 0 as PathfindLayerEnum
  m_canOptimize: boolean = false
  m_nextOptiDist2D: number = 0
  m_nextOptiDirNorm2D: Coord2D = blank(() => new Coord2D())
  constructor() {  }
  getPosition(): Coord3D | null { return untranslated('PathNode::getPosition') }
  setPosition(pos: Coord3D | null): void { return untranslated('PathNode::setPosition') }
  computeDirectionVector(): Coord3D | null { return untranslated('PathNode::computeDirectionVector') }
  getNext(): PathNode | null { return untranslated('PathNode::getNext') }
  getPrevious(): PathNode | null { return untranslated('PathNode::getPrevious') }
  getLayer(): PathfindLayerEnum { return untranslated('PathNode::getLayer') }
  setLayer(layer: PathfindLayerEnum): void { return untranslated('PathNode::setLayer') }
  setNextOptimized(node: PathNode | null): void { return untranslated('PathNode::setNextOptimized') }
  getNextOptimized(dir?: Coord2D | null, dist?: Ref<number> | null): PathNode | null { return untranslated('PathNode::getNextOptimized') }
  setCanOptimize(canOpt: boolean): void { return untranslated('PathNode::setCanOptimize') }
  getCanOptimize(): boolean { return untranslated('PathNode::getCanOptimize') }
  prependToList(list: PathNode | null): PathNode | null { return untranslated('PathNode::prependToList') }
  appendToList(list: PathNode | null): PathNode | null { return untranslated('PathNode::appendToList') }
  append(list: PathNode | null): void { return untranslated('PathNode::append') }
  destroy(): void { return untranslated('PathNode::~PathNode') }
}

export class ClosestPointOnPathInfo {
  distAlongPath: number = 0
  posOnPath: Coord3D = blank(() => new Coord3D())
  layer: PathfindLayerEnum = 0 as PathfindLayerEnum
}

export class Path extends Snapshot {
  m_path: PathNode | null = null
  m_pathTail: PathNode | null = null
  m_isOptimized: boolean = false
  m_blockedByAlly: boolean = false
  m_cpopValid: boolean = false
  m_cpopCountdown: number = 0
  m_cpopIn: Coord3D = blank(() => new Coord3D())
  m_cpopOut: ClosestPointOnPathInfo = blank(() => new ClosestPointOnPathInfo())
  m_cpopRecentStart: PathNode | null = null
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  getFirstNode(): PathNode | null { return untranslated('Path::getFirstNode') }
  getLastNode(): PathNode | null { return untranslated('Path::getLastNode') }
  updateLastNode(pos: Coord3D | null): void { return untranslated('Path::updateLastNode') }
  prependNode(pos: Coord3D | null, layer: PathfindLayerEnum): void { return untranslated('Path::prependNode') }
  appendNode(pos: Coord3D | null, layer: PathfindLayerEnum): void { return untranslated('Path::appendNode') }
  setBlockedByAlly(blocked: boolean): void { return untranslated('Path::setBlockedByAlly') }
  getBlockedByAlly(): boolean { return untranslated('Path::getBlockedByAlly') }
  optimize(obj: Object | null, acceptableSurfaces: number, blocked: boolean): void { return untranslated('Path::optimize') }
  optimizeGroundPath(crusher: boolean, diameter: number): void { return untranslated('Path::optimizeGroundPath') }
  computePointOnPath(obj: Object | null, locomotorSet: LocomotorSet, pos: Coord3D, out: ClosestPointOnPathInfo): void { return untranslated('Path::computePointOnPath') }
  peekCachedPointOnPath(pos: Coord3D): void { return untranslated('Path::peekCachedPointOnPath') }
  computeFlightDistToGoal(pos: Coord3D | null, goalPos: Coord3D): number { return untranslated('Path::computeFlightDistToGoal') }
  markOptimized(): void { return untranslated('Path::markOptimized') }
  override crc(xfer: Xfer | null): void { return untranslated('Path::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('Path::xfer') }
  override loadPostProcess(): void { return untranslated('Path::loadPostProcess') }
  override destroy(): void { return untranslated('Path::~Path') }
}

export class PathfindCellInfo {
  static s_infoArray: PathfindCellInfo | null = null
  static s_firstFree: PathfindCellInfo | null = null
  m_nextOpen: PathfindCellInfo | null = null
  m_prevOpen: PathfindCellInfo | null = null
  m_pathParent: PathfindCellInfo | null = null
  m_cell: PathfindCell | null = null
  m_totalCost: number = 0
  m_costSoFar: number = 0
  m_pos: ICoord2D = blank(() => new ICoord2D())
  m_goalUnitID: ObjectID = 0 as ObjectID
  m_posUnitID: ObjectID = 0 as ObjectID
  m_goalAircraftID: ObjectID = 0 as ObjectID
  m_obstacleID: ObjectID = 0 as ObjectID
  m_isFree: number = 0
  m_blockedByAlly: number = 0
  m_obstacleIsFence: number = 0
  m_obstacleIsTransparent: number = 0
  m_open: number = 0
  m_closed: number = 0
  static allocateCellInfos(): void { return untranslated('PathfindCellInfo::allocateCellInfos') }
  static releaseCellInfos(): void { return untranslated('PathfindCellInfo::releaseCellInfos') }
  static getACellInfo(cell: PathfindCell | null, pos: ICoord2D): PathfindCellInfo | null { return untranslated('PathfindCellInfo::getACellInfo') }
  static releaseACellInfo(theInfo: PathfindCellInfo | null): void { return untranslated('PathfindCellInfo::releaseACellInfo') }
}

export class PathfindCell {
  m_info: PathfindCellInfo | null = null
  m_zone: number = 0
  m_aircraftGoal: number = 0
  m_pinched: number = 0
  m_type: number = 0
  m_flags: number = 0
  m_connectsToLayer: number = 0
  m_layer: number = 0
  constructor() {  }
  reset(): void { return untranslated('PathfindCell::reset') }
  destroy(): void { return untranslated('PathfindCell::~PathfindCell') }
  setTypeAsObstacle(obstacle: Object | null, isFence: boolean, pos: ICoord2D): boolean { return untranslated('PathfindCell::setTypeAsObstacle') }
  removeObstacle(obstacle: Object | null): boolean { return untranslated('PathfindCell::removeObstacle') }
  setType(type: PathfindCell_CellType): void { return untranslated('PathfindCell::setType') }
  getType(): PathfindCell_CellType { return untranslated('PathfindCell::getType') }
  getFlags(): PathfindCell_CellFlags { return untranslated('PathfindCell::getFlags') }
  isAircraftGoal(): boolean { return untranslated('PathfindCell::isAircraftGoal') }
  isObstaclePresent(objID: ObjectID): boolean { return untranslated('PathfindCell::isObstaclePresent') }
  isObstacleTransparent(): boolean { return untranslated('PathfindCell::isObstacleTransparent') }
  isObstacleFence(): boolean { return untranslated('PathfindCell::isObstacleFence') }
  costToGoal(goal: PathfindCell | null): number { return untranslated('PathfindCell::costToGoal') }
  costToHierGoal(goal: PathfindCell | null): number { return untranslated('PathfindCell::costToHierGoal') }
  costSoFar(parent: PathfindCell | null): number { return untranslated('PathfindCell::costSoFar') }
  putOnSortedOpenList(list: PathfindCell | null): PathfindCell | null { return untranslated('PathfindCell::putOnSortedOpenList') }
  removeFromOpenList(list: PathfindCell | null): PathfindCell | null { return untranslated('PathfindCell::removeFromOpenList') }
  putOnClosedList(list: PathfindCell | null): PathfindCell | null { return untranslated('PathfindCell::putOnClosedList') }
  removeFromClosedList(list: PathfindCell | null): PathfindCell | null { return untranslated('PathfindCell::removeFromClosedList') }
  static releaseClosedList(list: PathfindCell | null): number { return untranslated('PathfindCell::releaseClosedList') }
  static releaseOpenList(list: PathfindCell | null): number { return untranslated('PathfindCell::releaseOpenList') }
  getNextOpen(): PathfindCell | null { return untranslated('PathfindCell::getNextOpen') }
  getXIndex(): number { return untranslated('PathfindCell::getXIndex') }
  getYIndex(): number { return untranslated('PathfindCell::getYIndex') }
  isBlockedByAlly(): boolean { return untranslated('PathfindCell::isBlockedByAlly') }
  setBlockedByAlly(blocked: boolean): void { return untranslated('PathfindCell::setBlockedByAlly') }
  getOpen(): boolean { return untranslated('PathfindCell::getOpen') }
  getClosed(): boolean { return untranslated('PathfindCell::getClosed') }
  getCostSoFar(): number { return untranslated('PathfindCell::getCostSoFar') }
  getTotalCost(): number { return untranslated('PathfindCell::getTotalCost') }
  setCostSoFar(cost: number): void { return untranslated('PathfindCell::setCostSoFar') }
  setTotalCost(cost: number): void { return untranslated('PathfindCell::setTotalCost') }
  setParentCell(parent: PathfindCell | null): void { return untranslated('PathfindCell::setParentCell') }
  clearParentCell(): void { return untranslated('PathfindCell::clearParentCell') }
  setParentCellHierarchical(parent: PathfindCell | null): void { return untranslated('PathfindCell::setParentCellHierarchical') }
  getParentCell(): PathfindCell | null { return untranslated('PathfindCell::getParentCell') }
  startPathfind(goalCell: PathfindCell | null): boolean { return untranslated('PathfindCell::startPathfind') }
  getPinched(): boolean { return untranslated('PathfindCell::getPinched') }
  setPinched(pinch: boolean): void { return untranslated('PathfindCell::setPinched') }
  allocateInfo(pos: ICoord2D): boolean { return untranslated('PathfindCell::allocateInfo') }
  releaseInfo(): void { return untranslated('PathfindCell::releaseInfo') }
  hasInfo(): boolean { return untranslated('PathfindCell::hasInfo') }
  getZone(): number { return untranslated('PathfindCell::getZone') }
  setZone(zone: number): void { return untranslated('PathfindCell::setZone') }
  setGoalUnit(unit: ObjectID, pos: ICoord2D): void { return untranslated('PathfindCell::setGoalUnit') }
  setGoalAircraft(unit: ObjectID, pos: ICoord2D): void { return untranslated('PathfindCell::setGoalAircraft') }
  setPosUnit(unit: ObjectID, pos: ICoord2D): void { return untranslated('PathfindCell::setPosUnit') }
  getGoalUnit(): ObjectID { return untranslated('PathfindCell::getGoalUnit') }
  getGoalAircraft(): ObjectID { return untranslated('PathfindCell::getGoalAircraft') }
  getPosUnit(): ObjectID { return untranslated('PathfindCell::getPosUnit') }
  getObstacleID(): ObjectID { return untranslated('PathfindCell::getObstacleID') }
  setLayer(layer: PathfindLayerEnum): void { return untranslated('PathfindCell::setLayer') }
  getLayer(): PathfindLayerEnum { return untranslated('PathfindCell::getLayer') }
  setConnectLayer(layer: PathfindLayerEnum): void { return untranslated('PathfindCell::setConnectLayer') }
  getConnectLayer(): PathfindLayerEnum { return untranslated('PathfindCell::getConnectLayer') }
}

export class PathfindLayer {
  m_blockOfMapCells: PathfindCell | null = null
  m_layerCells: PathfindCell | null = null
  m_width: number = 0
  m_height: number = 0
  m_xOrigin: number = 0
  m_yOrigin: number = 0
  m_startCell: ICoord2D = blank(() => new ICoord2D())
  m_endCell: ICoord2D = blank(() => new ICoord2D())
  m_layer: PathfindLayerEnum = 0 as PathfindLayerEnum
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
  isDestroyed(): boolean { return untranslated('PathfindLayer::isDestroyed') }
  getCell(x: number, y: number): PathfindCell | null { return untranslated('PathfindLayer::getCell') }
  getZone(): number { return untranslated('PathfindLayer::getZone') }
  setZone(zone: number): void { return untranslated('PathfindLayer::setZone') }
  applyZone(): void { return untranslated('PathfindLayer::applyZone') }
  getStartCellIndex(start: ICoord2D | null): void { return untranslated('PathfindLayer::getStartCellIndex') }
  getEndCellIndex(end: ICoord2D | null): void { return untranslated('PathfindLayer::getEndCellIndex') }
  getBridgeID(): ObjectID { return untranslated('PathfindLayer::getBridgeID') }
  connectsZones(zm: PathfindZoneManager | null, locomotorSet: LocomotorSet, zone1: number, zone2: number): boolean { return untranslated('PathfindLayer::connectsZones') }
  isPointOnWall(wallPieces: ObjectID | null, numPieces: number, pt: Coord3D | null): boolean { return untranslated('PathfindLayer::isPointOnWall') }
  classifyLayerMapCell(i: number, j: number, cell: PathfindCell | null, theBridge: Bridge | null): void { return untranslated('PathfindLayer::classifyLayerMapCell') }
  classifyWallMapCell(i: number, j: number, cell: PathfindCell | null, wallPieces: ObjectID | null, numPieces: number): void { return untranslated('PathfindLayer::classifyWallMapCell') }
}

export class ZoneBlock {
  m_cellOrigin: ICoord2D = blank(() => new ICoord2D())
  m_firstZone: number = 0
  m_numZones: number = 0
  m_zonesAllocated: number = 0
  m_groundCliffZones: number | null = null
  m_groundWaterZones: number | null = null
  m_groundRubbleZones: number | null = null
  m_crusherZones: number | null = null
  m_interactsWithBridge: boolean = false
  m_markedPassable: boolean = false
  constructor() {  }
  destroy(): void { return untranslated('ZoneBlock::~ZoneBlock') }
  blockCalculateZones(map: PathfindCell | null, layers: PathfindLayer | null, bounds: IRegion2D): void { return untranslated('ZoneBlock::blockCalculateZones') }
  getEffectiveZone(acceptableSurfaces: number, crusher: boolean, zone: number): number { return untranslated('ZoneBlock::getEffectiveZone') }
  clearMarkedPassable(): void { return untranslated('ZoneBlock::clearMarkedPassable') }
  isPassable(): boolean { return untranslated('ZoneBlock::isPassable') }
  setPassable(pass: boolean): void { return untranslated('ZoneBlock::setPassable') }
  getInteractsWithBridge(): boolean { return untranslated('ZoneBlock::getInteractsWithBridge') }
  setInteractsWithBridge(interacts: boolean): void { return untranslated('ZoneBlock::setInteractsWithBridge') }
  allocateZones(): void { return untranslated('ZoneBlock::allocateZones') }
  freeZones(): void { return untranslated('ZoneBlock::freeZones') }
}

export class PathfindZoneManager {
  m_blockOfZoneBlocks: ZoneBlock | null = null
  m_zoneBlocks: ZoneBlock | null = null
  m_zoneBlockExtent: ICoord2D = blank(() => new ICoord2D())
  m_maxZone: number = 0
  m_nextFrameToCalculateZones: number = 0
  m_zonesAllocated: number = 0
  m_groundCliffZones: number | null = null
  m_groundWaterZones: number | null = null
  m_groundRubbleZones: number | null = null
  m_terrainZones: number | null = null
  m_crusherZones: number | null = null
  m_hierarchicalZones: number | null = null
  constructor() {  }
  destroy(): void { return untranslated('PathfindZoneManager::~PathfindZoneManager') }
  reset(): void { return untranslated('PathfindZoneManager::reset') }
  needToCalculateZones(): boolean { return untranslated('PathfindZoneManager::needToCalculateZones') }
  markZonesDirty(insert: boolean): void { return untranslated('PathfindZoneManager::markZonesDirty') }
  updateZonesForModify(map: PathfindCell | null, layers: PathfindLayer | null, structureBounds: IRegion2D, globalBounds: IRegion2D): void { return untranslated('PathfindZoneManager::updateZonesForModify') }
  calculateZones(map: PathfindCell | null, layers: PathfindLayer | null, bounds: IRegion2D): void { return untranslated('PathfindZoneManager::calculateZones') }
  getEffectiveZone(acceptableSurfaces: number, crusher: boolean, zone: number): number { return untranslated('PathfindZoneManager::getEffectiveZone') }
  getEffectiveTerrainZone(zone: number): number { return untranslated('PathfindZoneManager::getEffectiveTerrainZone') }
  getNextZone(): number { return untranslated('PathfindZoneManager::getNextZone') }
  getExtent(extent: ICoord2D): void { return untranslated('PathfindZoneManager::getExtent') }
  getBlockZone(acceptableSurfaces: number, crusher: boolean, cellX: number, cellY: number, map: PathfindCell | null): number { return untranslated('PathfindZoneManager::getBlockZone') }
  allocateBlocks(globalBounds: IRegion2D): void { return untranslated('PathfindZoneManager::allocateBlocks') }
  clearPassableFlags(): void { return untranslated('PathfindZoneManager::clearPassableFlags') }
  isPassable(cellX: number, cellY: number): boolean { return untranslated('PathfindZoneManager::isPassable') }
  clipIsPassable(cellX: number, cellY: number): boolean { return untranslated('PathfindZoneManager::clipIsPassable') }
  setPassable(cellX: number, cellY: number, passable: boolean): void { return untranslated('PathfindZoneManager::setPassable') }
  setAllPassable(): void { return untranslated('PathfindZoneManager::setAllPassable') }
  setBridge(cellX: number, cellY: number, bridge: boolean): void { return untranslated('PathfindZoneManager::setBridge') }
  interactsWithBridge(cellX: number, cellY: number): boolean { return untranslated('PathfindZoneManager::interactsWithBridge') }
  allocateZones(): void { return untranslated('PathfindZoneManager::allocateZones') }
  freeZones(): void { return untranslated('PathfindZoneManager::freeZones') }
  freeBlocks(): void { return untranslated('PathfindZoneManager::freeBlocks') }
}

export class PathfindServicesInterface {
  findPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null): Path | null { return untranslated('PathfindServicesInterface::findPath = 0') }
  findClosestPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null, blocked: boolean, pathCostMultiplier: number, moveAllies: boolean): Path | null { return untranslated('PathfindServicesInterface::findClosestPath = 0') }
  findAttackPath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, victim: Object | null, victimPos: Coord3D | null, weapon: Weapon | null): Path | null { return untranslated('PathfindServicesInterface::findAttackPath = 0') }
  patchPath(obj: Object | null, locomotorSet: LocomotorSet, originalPath: Path | null, blocked: boolean): Path | null { return untranslated('PathfindServicesInterface::patchPath = 0') }
  findSafePath(obj: Object | null, locomotorSet: LocomotorSet, from: Coord3D | null, repulsorPos1: Coord3D | null, repulsorPos2: Coord3D | null, repulsorRadius: number): Path | null { return untranslated('PathfindServicesInterface::findSafePath = 0') }
}

export class Pathfinder extends PathfindServicesInterface implements Snapshot {
  m_blockOfMapCells: PathfindCell | null = null
  m_map: PathfindCell | null = null
  m_extent: IRegion2D = blank(() => new IRegion2D())
  m_logicalExtent: IRegion2D = blank(() => new IRegion2D())
  m_openList: PathfindCell | null = null
  m_closedList: PathfindCell | null = null
  m_isMapReady: boolean = false
  m_isTunneling: boolean = false
  m_frameToShowObstacles: number = 0
  debugPathPos: Coord3D = blank(() => new Coord3D())
  debugPath: Path | null = null
  m_ignoreObstacleID: ObjectID = 0 as ObjectID
  m_zoneManager: PathfindZoneManager = blank(() => new PathfindZoneManager())
  m_layers: (PathfindLayer)[] = Array.from({ length: 16 }, () => blank(() => new PathfindLayer()))
  m_wallPieces: (ObjectID)[] = Array.from({ length: 128 }, () => 0 as ObjectID)
  m_numWallPieces: number = 0
  m_wallHeight: number = 0
  m_moveAlliesDepth: number = 0
  m_queuedPathfindRequests: (ObjectID)[] = Array.from({ length: 512 }, () => 0 as ObjectID)
  m_queuePRHead: number = 0
  m_queuePRTail: number = 0
  m_cumulativeCellsAllocated: number = 0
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
  addObjectToPathfindMap(obj: Object | null): void { return untranslated('Pathfinder::addObjectToPathfindMap') }
  removeObjectFromPathfindMap(obj: Object | null): void { return untranslated('Pathfinder::removeObjectFromPathfindMap') }
  removeUnitFromPathfindMap(obj: Object | null): void { return untranslated('Pathfinder::removeUnitFromPathfindMap') }
  updateGoal(obj: Object | null, newGoalPos: Coord3D | null, layer: PathfindLayerEnum): void { return untranslated('Pathfinder::updateGoal') }
  updateAircraftGoal(obj: Object | null, newGoalPos: Coord3D | null): void { return untranslated('Pathfinder::updateAircraftGoal') }
  removeGoal(obj: Object | null): void { return untranslated('Pathfinder::removeGoal') }
  updatePos(obj: Object | null, newPos: Coord3D | null): void { return untranslated('Pathfinder::updatePos') }
  removePos(obj: Object | null): void { return untranslated('Pathfinder::removePos') }
  moveAllies(obj: Object | null, path: Path | null): boolean { return untranslated('Pathfinder::moveAllies') }
  createAWallFromMyFootprint(obj: Object | null): void { return untranslated('Pathfinder::createAWallFromMyFootprint') }
  removeWallFromMyFootprint(obj: Object | null): void { return untranslated('Pathfinder::removeWallFromMyFootprint') }
  getMoveAwayFromPath(obj: Object | null, otherObj: Object | null, pathToAvoid: Path | null, otherObj2: Object | null, pathToAvoid2: Path | null): Path | null { return untranslated('Pathfinder::getMoveAwayFromPath') }
  changeBridgeState(layer: PathfindLayerEnum, repaired: boolean): void { return untranslated('Pathfinder::changeBridgeState') }
  findBrokenBridge(locomotorSet: LocomotorSet, from: Coord3D | null, to: Coord3D | null, bridgeID: ObjectID | null): boolean { return untranslated('Pathfinder::findBrokenBridge') }
  newMap(): void { return untranslated('Pathfinder::newMap') }
  getCell(layer: PathfindLayerEnum, x: number, y: number): PathfindCell | null { return untranslated('Pathfinder::getCell') }
  getCell_PathfindLayerEnum_Coord3D(layer: PathfindLayerEnum, pos: Coord3D | null): PathfindCell | null { return untranslated('Pathfinder::getCell(PathfindLayerEnum, const Coord3D *)') }
  getClippedCell(layer: PathfindLayerEnum, pos: Coord3D | null): PathfindCell | null { return untranslated('Pathfinder::getClippedCell') }
  clip(from: Coord3D | null, to: Coord3D | null): void { return untranslated('Pathfinder::clip') }
  worldToCell(pos: Coord3D | null, cell: ICoord2D | null): boolean { return untranslated('Pathfinder::worldToCell') }
  getExtent(): ICoord2D | null { return untranslated('Pathfinder::getExtent') }
  setIgnoreObstacleID(objID: ObjectID): void { return untranslated('Pathfinder::setIgnoreObstacleID') }
  validMovementPosition(isCrusher: boolean, acceptableSurfaces: number, toCell: PathfindCell | null, fromCell?: PathfindCell | null): boolean { return untranslated('Pathfinder::validMovementPosition') }
  validMovementPosition_Bool_PathfindLayerEnum_LocomotorSet_Int_Int(isCrusher: boolean, layer: PathfindLayerEnum, locomotorSet: LocomotorSet, x: number, y: number): boolean { return untranslated('Pathfinder::validMovementPosition(Bool, PathfindLayerEnum, const LocomotorSet &, Int, Int)') }
  validMovementPosition_Bool_PathfindLayerEnum_LocomotorSet_Coord3D(isCrusher: boolean, layer: PathfindLayerEnum, locomotorSet: LocomotorSet, pos: Coord3D | null): boolean { return untranslated('Pathfinder::validMovementPosition(Bool, PathfindLayerEnum, const LocomotorSet &, const Coord3D *)') }
  validMovementTerrain(layer: PathfindLayerEnum, locomotor: Locomotor | null, pos: Coord3D | null): boolean { return untranslated('Pathfinder::validMovementTerrain') }
  chooseBestLocomotorForPosition(layer: PathfindLayerEnum, locomotorSet: LocomotorSet | null, pos: Coord3D | null): Locomotor | null { return untranslated('Pathfinder::chooseBestLocomotorForPosition') }
  isViewBlockedByObstacle(obj: Object | null, objOther: Object | null): boolean { return untranslated('Pathfinder::isViewBlockedByObstacle') }
  isAttackViewBlockedByObstacle(obj: Object | null, attackerPos: Coord3D, victim: Object | null, victimPos: Coord3D): boolean { return untranslated('Pathfinder::isAttackViewBlockedByObstacle') }
  isLinePassable(obj: Object | null, acceptableSurfaces: number, layer: PathfindLayerEnum, startWorld: Coord3D, endWorld: Coord3D, blocked: boolean, allowPinched: boolean): boolean { return untranslated('Pathfinder::isLinePassable') }
  moveAlliesAwayFromDestination(obj: Object | null, destination: Coord3D): void { return untranslated('Pathfinder::moveAlliesAwayFromDestination') }
  isGroundPathPassable(isCrusher: boolean, startWorld: Coord3D, startLayer: PathfindLayerEnum, endWorld: Coord3D, pathDiameter: number): boolean { return untranslated('Pathfinder::isGroundPathPassable') }
  getDebugPathPosition(): Coord3D | null { return untranslated('Pathfinder::getDebugPathPosition') }
  setDebugPathPosition(pos: Coord3D | null): void { return untranslated('Pathfinder::setDebugPathPosition') }
  getDebugPath(): Path | null { return untranslated('Pathfinder::getDebugPath') }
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
  getWallHeight(): number { return untranslated('Pathfinder::getWallHeight') }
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
  worldToGrid(pos: Coord3D | null, cellIndex: ICoord2D | null): void { return untranslated('Pathfinder::worldToGrid') }
  evaluateCell(newCell: PathfindCell | null, parentCell: PathfindCell | null, locomotorSet: LocomotorSet, centerInCell: boolean, radius: number, obj: Object | null, attackDistance: number): boolean { return untranslated('Pathfinder::evaluateCell') }
  buildActualPath(obj: Object | null, acceptableSurfaces: number, fromPos: Coord3D | null, goalCell: PathfindCell | null, center: boolean, blocked: boolean): Path | null { return untranslated('Pathfinder::buildActualPath') }
  buildGroundPath(isCrusher: boolean, fromPos: Coord3D | null, goalCell: PathfindCell | null, center: boolean, pathDiameter: number): Path | null { return untranslated('Pathfinder::buildGroundPath') }
  buildHierachicalPath(fromPos: Coord3D | null, goalCell: PathfindCell | null): Path | null { return untranslated('Pathfinder::buildHierachicalPath') }
  prependCells(path: Path | null, fromPos: Coord3D | null, goalCell: PathfindCell | null, center: boolean): void { return untranslated('Pathfinder::prependCells') }
  debugShowSearch(pathFound: boolean): void { return untranslated('Pathfinder::debugShowSearch') }
  static validLocomotorSurfacesForCellType(t: PathfindCell_CellType): number { return untranslated('Pathfinder::validLocomotorSurfacesForCellType') }
  checkChangeLayers(parentCell: PathfindCell | null): void { return untranslated('Pathfinder::checkChangeLayers') }
}
