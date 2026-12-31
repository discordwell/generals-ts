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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/TerrainLogic.h. Take this line away when the file is translated.

import { BodyDamageType, BridgeTowerType, Coord2D, Coord3D, DataChunkInfo, DataChunkInput, Dict, Drawable, ICoord2D, MapObject, Matrix3D, Object, ObjectID, PathfindLayerEnum, PolygonTrigger, type Ref, Region2D, Region3D, Snapshot, SubsystemInterface, ThingTemplate, Vector3, WaterHandle, WaypointID, Xfer, blank, mixin, untranslated } from './all.ts'

export class Waypoint {
  m_id: WaypointID = 0 as WaypointID
  m_name: string = ''
  m_location: Coord3D = blank(() => new Coord3D())
  m_pNext: Waypoint | null = null
  m_links: (Waypoint | null)[] = Array.from({ length: 8 }, () => null)
  m_numLinks: number = 0
  m_pathLabel1: string = ''
  m_pathLabel2: string = ''
  m_pathLabel3: string = ''
  m_biDirectional: boolean = false
  constructor(id: WaypointID, name: string, pLoc: Coord3D | null, label1: string, label2: string, label3: string, biDirectional: boolean) { untranslated('Waypoint::Waypoint') }
  destroy(): void { return untranslated('Waypoint::~Waypoint') }
  setNext(pNext: Waypoint | null): void { return untranslated('Waypoint::setNext') }
  addLink(pLink: Waypoint | null): void { return untranslated('Waypoint::addLink') }
  getNext(): Waypoint | null { return untranslated('Waypoint::getNext') }
  getNumLinks(): number { return untranslated('Waypoint::getNumLinks') }
  getLink(ndx: number): Waypoint | null { return untranslated('Waypoint::getLink') }
  getName(): string { return untranslated('Waypoint::getName') }
  getID(): WaypointID { return untranslated('Waypoint::getID') }
  getLocation(): Coord3D | null { return untranslated('Waypoint::getLocation') }
  getPathLabel1(): string { return untranslated('Waypoint::getPathLabel1') }
  getPathLabel2(): string { return untranslated('Waypoint::getPathLabel2') }
  getPathLabel3(): string { return untranslated('Waypoint::getPathLabel3') }
  getBiDirectional(): boolean { return untranslated('Waypoint::getBiDirectional') }
  setLocationZ(z: number): void { return untranslated('Waypoint::setLocationZ') }
}

export class BridgeInfo {
  from: Coord3D = blank(() => new Coord3D())
  to: Coord3D = blank(() => new Coord3D())
  bridgeWidth: number = 0
  fromLeft: Coord3D = blank(() => new Coord3D())
  fromRight: Coord3D = blank(() => new Coord3D())
  toLeft: Coord3D = blank(() => new Coord3D())
  toRight: Coord3D = blank(() => new Coord3D())
  bridgeIndex: number = 0
  curDamageState: BodyDamageType = 0 as BodyDamageType
  bridgeObjectID: ObjectID = 0 as ObjectID
  towerObjectID: (ObjectID)[] = Array.from({ length: 4 }, () => 0 as ObjectID)
  damageStateChanged: boolean = false
  constructor() {  }
}

export class TBridgeAttackInfo {
  attackPoint1: Coord3D = blank(() => new Coord3D())
  attackPoint2: Coord3D = blank(() => new Coord3D())
}

export class Bridge {
  m_next: Bridge | null = null
  m_templateName: string = ''
  m_bridgeInfo: BridgeInfo = blank(() => new BridgeInfo())
  m_bounds: Region2D = blank(() => new Region2D())
  m_layer: PathfindLayerEnum = 0 as PathfindLayerEnum
  /** The C++ has others: (Object *) */
  constructor(theInfo: BridgeInfo, props: Dict | null, bridgeTemplateName: string) { untranslated('Bridge::Bridge') }
  destroy(): void { return untranslated('Bridge::~Bridge') }
  setNext(pNext: Bridge | null): void { return untranslated('Bridge::setNext') }
  createTower(worldPos: Coord3D | null, towerPos: BridgeTowerType, towerTemplate: ThingTemplate | null, bridge: Object | null): Object | null { return untranslated('Bridge::createTower') }
  getBridgeTemplateName(): string { return untranslated('Bridge::getBridgeTemplateName') }
  getNext(): Bridge | null { return untranslated('Bridge::getNext') }
  getBridgeHeight(pLoc: Coord3D | null, normal: Coord3D | null): number { return untranslated('Bridge::getBridgeHeight') }
  getBridgeInfo(pInfo: BridgeInfo | null): void { return untranslated('Bridge::getBridgeInfo') }
  isPointOnBridge(pLoc: Coord3D | null): boolean { return untranslated('Bridge::isPointOnBridge') }
  pickBridge(from: Vector3, to: Vector3, pos: Vector3 | null): Drawable | null { return untranslated('Bridge::pickBridge') }
  updateDamageState(): void { return untranslated('Bridge::updateDamageState') }
  peekBridgeInfo(): BridgeInfo | null { return untranslated('Bridge::peekBridgeInfo') }
  getLayer(): PathfindLayerEnum { return untranslated('Bridge::getLayer') }
  setLayer(layer: PathfindLayerEnum): void { return untranslated('Bridge::setLayer') }
  getBounds(): Region2D | null { return untranslated('Bridge::getBounds') }
  isCellOnEnd(cell: Region2D | null): boolean { return untranslated('Bridge::isCellOnEnd') }
  isCellOnSide(cell: Region2D | null): boolean { return untranslated('Bridge::isCellOnSide') }
  isCellEntryPoint(cell: Region2D | null): boolean { return untranslated('Bridge::isCellEntryPoint') }
  setBridgeObjectID(id: ObjectID): void { return untranslated('Bridge::setBridgeObjectID') }
  setTowerObjectID(id: ObjectID, which: BridgeTowerType): void { return untranslated('Bridge::setTowerObjectID') }
}

export interface TerrainLogic extends SubsystemInterface {}
export class TerrainLogic extends Snapshot implements SubsystemInterface {
  m_mapData: number | null = null
  m_mapDX: number = 0
  m_mapDY: number = 0
  m_boundaries: (ICoord2D)[] = []
  m_activeBoundary: number = 0
  m_waypointListHead: Waypoint | null = null
  m_bridgeListHead: Bridge | null = null
  m_bridgeDamageStatesChanged: boolean = false
  m_filenameString: string = ''
  m_waterGridEnabled: boolean = false
  static m_gridWaterHandle: WaterHandle = blank(() => new WaterHandle())
  m_waterToUpdate: (TerrainLogic_DynamicWaterEntry)[] = Array.from({ length: 64 }, () => blank(() => new TerrainLogic_DynamicWaterEntry()))
  m_numWaterToUpdate: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('TerrainLogic::~TerrainLogic') }
  init(): void { return untranslated('TerrainLogic::init') }
  reset(): void { return untranslated('TerrainLogic::reset') }
  update(): void { return untranslated('TerrainLogic::update') }
  loadMap(filename: string, query: boolean): boolean { return untranslated('TerrainLogic::loadMap') }
  newMap(saveGame: boolean): void { return untranslated('TerrainLogic::newMap') }
  getGroundHeight(x: number, y: number, normal?: Coord3D | null): number { return untranslated('TerrainLogic::getGroundHeight') }
  getLayerHeight(x: number, y: number, layer: PathfindLayerEnum, normal?: Coord3D | null, clip?: boolean): number { return untranslated('TerrainLogic::getLayerHeight') }
  getExtent(extent: Region3D | null): void { return untranslated('TerrainLogic::getExtent') }
  getExtentIncludingBorder(extent: Region3D | null): void { return untranslated('TerrainLogic::getExtentIncludingBorder') }
  getMaximumPathfindExtent(extent: Region3D | null): void { return untranslated('TerrainLogic::getMaximumPathfindExtent') }
  findClosestEdgePoint(closestTo: Coord3D | null): Coord3D { return untranslated('TerrainLogic::findClosestEdgePoint') }
  findFarthestEdgePoint(farthestFrom: Coord3D | null): Coord3D { return untranslated('TerrainLogic::findFarthestEdgePoint') }
  isClearLineOfSight(pos: Coord3D, posOther: Coord3D): boolean { return untranslated('TerrainLogic::isClearLineOfSight') }
  getSourceFilename(): string { return untranslated('TerrainLogic::getSourceFilename') }
  alignOnTerrain(angle: number, pos: Coord3D, stickToGround: boolean, mtx: Matrix3D): PathfindLayerEnum { return untranslated('TerrainLogic::alignOnTerrain') }
  isUnderwater(x: number, y: number, waterZ?: Ref<number> | null, terrainZ?: Ref<number> | null): boolean { return untranslated('TerrainLogic::isUnderwater') }
  isCliffCell(x: number, y: number): boolean { return untranslated('TerrainLogic::isCliffCell') }
  getWaterHandle(x: number, y: number): WaterHandle | null { return untranslated('TerrainLogic::getWaterHandle') }
  getWaterHandleByName(name: string): WaterHandle | null { return untranslated('TerrainLogic::getWaterHandleByName') }
  getWaterHeight(water: WaterHandle | null): number { return untranslated('TerrainLogic::getWaterHeight') }
  setWaterHeight(water: WaterHandle | null, height: number, damageAmount: number, forcePathfindUpdate: boolean): void { return untranslated('TerrainLogic::setWaterHeight') }
  changeWaterHeightOverTime(water: WaterHandle | null, finalHeight: number, transitionTimeInSeconds: number, damageAmount: number): void { return untranslated('TerrainLogic::changeWaterHeightOverTime') }
  getFirstWaypoint(): Waypoint | null { return untranslated('TerrainLogic::getFirstWaypoint') }
  getWaypointByName(name: string): Waypoint | null { return untranslated('TerrainLogic::getWaypointByName') }
  getWaypointByID(id: number): Waypoint | null { return untranslated('TerrainLogic::getWaypointByID') }
  getClosestWaypointOnPath(pos: Coord3D | null, label: string): Waypoint | null { return untranslated('TerrainLogic::getClosestWaypointOnPath') }
  isPurposeOfPath(pWay: Waypoint | null, label: string): boolean { return untranslated('TerrainLogic::isPurposeOfPath') }
  getTriggerAreaByName(name: string): PolygonTrigger | null { return untranslated('TerrainLogic::getTriggerAreaByName') }
  getFirstBridge(): Bridge | null { return untranslated('TerrainLogic::getFirstBridge') }
  findBridgeAt(pLoc: Coord3D | null): Bridge | null { return untranslated('TerrainLogic::findBridgeAt') }
  findBridgeLayerAt(pLoc: Coord3D | null, layer: PathfindLayerEnum, clip?: boolean): Bridge | null { return untranslated('TerrainLogic::findBridgeLayerAt') }
  objectInteractsWithBridgeLayer(obj: Object | null, layer: number, considerBridgeHealth?: boolean): boolean { return untranslated('TerrainLogic::objectInteractsWithBridgeLayer') }
  objectInteractsWithBridgeEnd(obj: Object | null, layer: number): boolean { return untranslated('TerrainLogic::objectInteractsWithBridgeEnd') }
  pickBridge(from: Vector3, to: Vector3, pos: Vector3 | null): Drawable | null { return untranslated('TerrainLogic::pickBridge') }
  addBridgeToLogic(pInfo: BridgeInfo | null, props: Dict | null, bridgeTemplateName: string): void { return untranslated('TerrainLogic::addBridgeToLogic') }
  addLandmarkBridgeToLogic(bridgeObj: Object | null): void { return untranslated('TerrainLogic::addLandmarkBridgeToLogic') }
  deleteBridge(bridge: Bridge | null): void { return untranslated('TerrainLogic::deleteBridge') }
  updateBridgeDamageStates(): void { return untranslated('TerrainLogic::updateBridgeDamageStates') }
  anyBridgesDamageStatesChanged(): boolean { return untranslated('TerrainLogic::anyBridgesDamageStatesChanged') }
  isBridgeRepaired(bridge: Object | null): boolean { return untranslated('TerrainLogic::isBridgeRepaired') }
  isBridgeBroken(bridge: Object | null): boolean { return untranslated('TerrainLogic::isBridgeBroken') }
  getBridgeAttackPoints(bridge: Object | null, info: TBridgeAttackInfo | null): void { return untranslated('TerrainLogic::getBridgeAttackPoints') }
  getLayerForDestination(pos: Coord3D | null): PathfindLayerEnum { return untranslated('TerrainLogic::getLayerForDestination') }
  getHighestLayerForDestination(pos: Coord3D | null, onlyHealthyBridges?: boolean): PathfindLayerEnum { return untranslated('TerrainLogic::getHighestLayerForDestination') }
  enableWaterGrid(enable: boolean): void { return untranslated('TerrainLogic::enableWaterGrid') }
  getActiveBoundary(): number { return untranslated('TerrainLogic::getActiveBoundary') }
  setActiveBoundary(newActiveBoundary: number): void { return untranslated('TerrainLogic::setActiveBoundary') }
  flattenTerrain(obj: Object | null): void { return untranslated('TerrainLogic::flattenTerrain') }
  createCraterInTerrain(obj: Object | null): void { return untranslated('TerrainLogic::createCraterInTerrain') }
  override crc(xfer: Xfer | null): void { return untranslated('TerrainLogic::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('TerrainLogic::xfer') }
  override loadPostProcess(): void { return untranslated('TerrainLogic::loadPostProcess') }
  static parseWaypointDataChunk(file: DataChunkInput, info: DataChunkInfo | null, userData: void | null): boolean { return untranslated('TerrainLogic::parseWaypointDataChunk') }
  parseWaypointData(file: DataChunkInput, info: DataChunkInfo | null, userData: void | null): boolean { return untranslated('TerrainLogic::parseWaypointData') }
  addWaypoint(pMapObj: MapObject | null): void { return untranslated('TerrainLogic::addWaypoint') }
  addWaypointLink(id1: number, id2: number): void { return untranslated('TerrainLogic::addWaypointLink') }
  deleteWaypoints(): void { return untranslated('TerrainLogic::deleteWaypoints') }
  deleteBridges(): void { return untranslated('TerrainLogic::deleteBridges') }
  findAxisAlignedBoundingRect(waterHandle: WaterHandle | null, region: Region3D | null): void { return untranslated('TerrainLogic::findAxisAlignedBoundingRect') }
}
mixin(TerrainLogic, SubsystemInterface)

export class TerrainLogic_DynamicWaterEntry {
  waterTable: WaterHandle | null = null
  changePerFrame: number = 0
  targetHeight: number = 0
  damageAmount: number = 0
  currentHeight: number = 0
}

export function makeAlignToNormalMatrix(angle: number, pos: Coord3D, normal: Coord3D, mtx: Matrix3D): void { return untranslated('makeAlignToNormalMatrix') }

export function LineInRegion(p1: Coord2D | null, p2: Coord2D | null, clipRegion: Region2D | null): boolean { return untranslated('LineInRegion') }
