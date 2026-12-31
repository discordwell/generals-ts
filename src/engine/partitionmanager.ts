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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/PartitionManager.h. Take this line away when the file is translated.

import { AbleToAttackType, CellShroudStatus, CommandButton, CommandSourceType, Coord2D, Coord3D, DistanceCalculationType, FindPositionFlags, GeometryInfo, GeometryType, GhostObject, ICoord2D, type Int, IterOrderType, KindOfMaskType, Object, ObjectID, ObjectShroudStatus, ObjectStatusMaskType, PartitionData_DirtyStatus, Player, PolygonTrigger, type Real, type Ref, Region3D, ShroudLevel, SimpleObjectIterator, Snapshot, Squad, SubsystemInterface, Team, ThingTemplate, ValueOrThreat, Xfer, blank, untranslated } from './all.ts'

export class FindPositionOptions {
  flags: FindPositionFlags = 0 as FindPositionFlags
  minRadius: number = 0
  maxRadius: number = 0
  startAngle: number = 0
  maxZDelta: number = 0
  ignoreObject: Object | null = null
  sourceToPathToDest: Object | null = null
  relationshipObject: Object | null = null
  constructor() {  }
}

export class CollideLocAndNormal {
  loc: Coord3D = blank(() => new Coord3D())
  normal: Coord3D = blank(() => new Coord3D())
}

export class CellAndObjectIntersection {
  m_cell: PartitionCell | null = null
  m_module: PartitionData | null = null
  m_prevCoi: CellAndObjectIntersection | null = null
  m_nextCoi: CellAndObjectIntersection | null = null
  constructor() {  }
  destroy(): void { return untranslated('CellAndObjectIntersection::~CellAndObjectIntersection') }
  addCoverage(cell: PartitionCell | null, module: PartitionData | null): void { return untranslated('CellAndObjectIntersection::addCoverage') }
  removeAllCoverage(): void { return untranslated('CellAndObjectIntersection::removeAllCoverage') }
  getCell(): PartitionCell | null { return untranslated('CellAndObjectIntersection::getCell') }
  getModule(): PartitionData | null { return untranslated('CellAndObjectIntersection::getModule') }
  getPrevCoi(): CellAndObjectIntersection | null { return untranslated('CellAndObjectIntersection::getPrevCoi') }
  getNextCoi(): CellAndObjectIntersection | null { return untranslated('CellAndObjectIntersection::getNextCoi') }
  friend_addToCellList(pListHead: CellAndObjectIntersection | null): void { return untranslated('CellAndObjectIntersection::friend_addToCellList') }
  friend_removeFromCellList(pListHead: CellAndObjectIntersection | null): void { return untranslated('CellAndObjectIntersection::friend_removeFromCellList') }
}

export class SightingInfo extends Snapshot {
  m_where: Coord3D = blank(() => new Coord3D())
  m_howFar: number = 0
  m_forWhom: number = 0
  m_data: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('SightingInfo::~SightingInfo') }
  reset(): void { return untranslated('SightingInfo::reset') }
  isInvalid(): boolean { return untranslated('SightingInfo::isInvalid') }
  override crc(xfer: Xfer | null): void { return untranslated('SightingInfo::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('SightingInfo::xfer') }
  override loadPostProcess(): void { return untranslated('SightingInfo::loadPostProcess') }
}

export class ShroudStatusStoreRestore {
  m_foggedOrRevealed: ((number)[])[] = Array.from({ length: 16 }, () => [])
  m_cellsWide: number = 0
}

export class PartitionCell extends Snapshot {
  m_firstCoiInCell: CellAndObjectIntersection | null = null
  m_shroudLevel: (ShroudLevel)[] = Array.from({ length: 16 }, () => blank(() => new ShroudLevel()))
  m_loTerrainZ: number = 0
  m_hiTerrainZ: number = 0
  m_threatValue: (number)[] = Array.from({ length: 16 }, () => 0)
  m_cashValue: (number)[] = Array.from({ length: 16 }, () => 0)
  m_coiCount: number = 0
  m_cellX: number = 0
  m_cellY: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  init(x: number, y: number, loZ: number, hiZ: number): void { return untranslated('PartitionCell::init') }
  override destroy(): void { return untranslated('PartitionCell::~PartitionCell') }
  override crc(xfer: Xfer | null): void { return untranslated('PartitionCell::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('PartitionCell::xfer') }
  override loadPostProcess(): void { return untranslated('PartitionCell::loadPostProcess') }
  getCoiCount(): number { return untranslated('PartitionCell::getCoiCount') }
  getCellX(): number { return untranslated('PartitionCell::getCellX') }
  getCellY(): number { return untranslated('PartitionCell::getCellY') }
  addLooker(playerIndex: number): void { return untranslated('PartitionCell::addLooker') }
  removeLooker(playerIndex: number): void { return untranslated('PartitionCell::removeLooker') }
  addShrouder(playerIndex: number): void { return untranslated('PartitionCell::addShrouder') }
  removeShrouder(playerIndex: number): void { return untranslated('PartitionCell::removeShrouder') }
  getShroudStatusForPlayer(playerIndex: number): CellShroudStatus { return untranslated('PartitionCell::getShroudStatusForPlayer') }
  getThreatValue(playerIndex: number): number { return untranslated('PartitionCell::getThreatValue') }
  addThreatValue(playerIndex: number, threatValue: number): void { return untranslated('PartitionCell::addThreatValue') }
  removeThreatValue(playerIndex: number, threatValue: number): void { return untranslated('PartitionCell::removeThreatValue') }
  getCashValue(playerIndex: number): number { return untranslated('PartitionCell::getCashValue') }
  addCashValue(playerIndex: number, cashValue: number): void { return untranslated('PartitionCell::addCashValue') }
  removeCashValue(playerIndex: number, cashValue: number): void { return untranslated('PartitionCell::removeCashValue') }
  invalidateShroudedStatusForAllCois(playerIndex: number): void { return untranslated('PartitionCell::invalidateShroudedStatusForAllCois') }
  getLoTerrain(): number { return untranslated('PartitionCell::getLoTerrain') }
  getHiTerrain(): number { return untranslated('PartitionCell::getHiTerrain') }
  getCellCenterPos(x: Ref<number>, y: Ref<number>): void { return untranslated('PartitionCell::getCellCenterPos') }
  getFirstCoiInCell(): CellAndObjectIntersection | null { return untranslated('PartitionCell::getFirstCoiInCell') }
  friend_addToCellList(coi: CellAndObjectIntersection | null): void { return untranslated('PartitionCell::friend_addToCellList') }
  friend_removeFromCellList(coi: CellAndObjectIntersection | null): void { return untranslated('PartitionCell::friend_removeFromCellList') }
}

export class PartitionData {
  m_object: Object | null = null
  m_ghostObject: GhostObject | null = null
  m_next: PartitionData | null = null
  m_prev: PartitionData | null = null
  m_nextDirty: PartitionData | null = null
  m_prevDirty: PartitionData | null = null
  m_coiArrayCount: number = 0
  m_coiInUseCount: number = 0
  m_coiArray: CellAndObjectIntersection | null = null
  m_doneFlag: number = 0
  m_dirtyStatus: PartitionData_DirtyStatus = 0 as PartitionData_DirtyStatus
  m_shroudedness: (ObjectShroudStatus)[] = Array.from({ length: 16 }, () => 0 as ObjectShroudStatus)
  m_shroudednessPrevious: (ObjectShroudStatus)[] = Array.from({ length: 16 }, () => 0 as ObjectShroudStatus)
  m_everSeenByPlayer: (boolean)[] = Array.from({ length: 16 }, () => false)
  m_lastCell: PartitionCell | null = null
  constructor() {  }
  destroy(): void { return untranslated('PartitionData::~PartitionData') }
  calcMaxCoiForShape(geom: GeometryType, majorRadius: number, minorRadius: number, isSmall: boolean): number { return untranslated('PartitionData::calcMaxCoiForShape') }
  calcMaxCoiForObject(): number { return untranslated('PartitionData::calcMaxCoiForObject') }
  allocCoiArray(): void { return untranslated('PartitionData::allocCoiArray') }
  freeCoiArray(): void { return untranslated('PartitionData::freeCoiArray') }
  removeAllTouchedCells(): void { return untranslated('PartitionData::removeAllTouchedCells') }
  updateCellsTouched(): void { return untranslated('PartitionData::updateCellsTouched') }
  addSubPixToCoverage(cell: PartitionCell | null): void { return untranslated('PartitionData::addSubPixToCoverage') }
  doSmallFill(centerX: number, centerY: number, radius: number): void { return untranslated('PartitionData::doSmallFill') }
  hLineCircle(x1: number, x2: number, y: number): void { return untranslated('PartitionData::hLineCircle') }
  doCircleFill(centerX: number, centerY: number, radius: number): void { return untranslated('PartitionData::doCircleFill') }
  doRectFill(centerX: number, centerY: number, halfsizeX: number, halfsizeY: number, angle: number): void { return untranslated('PartitionData::doRectFill') }
  collidesWith(that: PartitionData | null, cinfo: CollideLocAndNormal | null): boolean { return untranslated('PartitionData::collidesWith') }
  attachToObject(object: Object | null): void { return untranslated('PartitionData::attachToObject') }
  detachFromObject(): void { return untranslated('PartitionData::detachFromObject') }
  attachToGhostObject(object: GhostObject | null): void { return untranslated('PartitionData::attachToGhostObject') }
  detachFromGhostObject(): void { return untranslated('PartitionData::detachFromGhostObject') }
  setNext(next: PartitionData | null): void { return untranslated('PartitionData::setNext') }
  getNext(): PartitionData | null { return untranslated('PartitionData::getNext') }
  setPrev(prev: PartitionData | null): void { return untranslated('PartitionData::setPrev') }
  getPrev(): PartitionData | null { return untranslated('PartitionData::getPrev') }
  makeDirty(needToUpdateCells: boolean): void { return untranslated('PartitionData::makeDirty') }
  isInNeedOfUpdatingCells(): boolean { return untranslated('PartitionData::isInNeedOfUpdatingCells') }
  isInNeedOfCollisionCheck(): boolean { return untranslated('PartitionData::isInNeedOfCollisionCheck') }
  invalidateShroudedStatusForPlayer(playerIndex: number): void { return untranslated('PartitionData::invalidateShroudedStatusForPlayer') }
  invalidateShroudedStatusForAllPlayers(): void { return untranslated('PartitionData::invalidateShroudedStatusForAllPlayers') }
  getShroudedStatus(playerIndex: number): ObjectShroudStatus { return untranslated('PartitionData::getShroudedStatus') }
  wasSeenByAnyPlayers(): number { return untranslated('PartitionData::wasSeenByAnyPlayers') }
  getControllingPlayerIndex(): number { return untranslated('PartitionData::getControllingPlayerIndex') }
  addPossibleCollisions(ctList: unknown): void { return untranslated('PartitionData::addPossibleCollisions') }
  getObject(): Object | null { return untranslated('PartitionData::getObject') }
  friend_setObject(object: Object | null): void { return untranslated('PartitionData::friend_setObject') }
  getGhostObject(): GhostObject | null { return untranslated('PartitionData::getGhostObject') }
  friend_setGhostObject(object: GhostObject | null): void { return untranslated('PartitionData::friend_setGhostObject') }
  friend_setShroudednessPrevious(playerIndex: number, status: ObjectShroudStatus): void { return untranslated('PartitionData::friend_setShroudednessPrevious') }
  friend_getShroudednessPrevious(playerIndex: number): ObjectShroudStatus { return untranslated('PartitionData::friend_getShroudednessPrevious') }
  friend_removeAllTouchedCells(): void { return untranslated('PartitionData::friend_removeAllTouchedCells') }
  friend_updateCellsTouched(): void { return untranslated('PartitionData::friend_updateCellsTouched') }
  friend_getCoiInUseCount(): number { return untranslated('PartitionData::friend_getCoiInUseCount') }
  friend_collidesWith(that: PartitionData | null, cinfo: CollideLocAndNormal | null): boolean { return untranslated('PartitionData::friend_collidesWith') }
  friend_getDoneFlag(): number { return untranslated('PartitionData::friend_getDoneFlag') }
  friend_setDoneFlag(i: number): void { return untranslated('PartitionData::friend_setDoneFlag') }
  isInListDirtyModules(pListHead: PartitionData | null): boolean { return untranslated('PartitionData::isInListDirtyModules') }
  prependToDirtyModules(pListHead: PartitionData | null): void { return untranslated('PartitionData::prependToDirtyModules') }
  removeFromDirtyModules(pListHead: PartitionData | null): void { return untranslated('PartitionData::removeFromDirtyModules') }
}

export class PartitionFilter {
  allow(objOther: Object | null): boolean { return untranslated('PartitionFilter::allow = 0') }
}

export class PartitionFilterIsFlying extends PartitionFilter {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>));  }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterIsFlying::allow') }
}

export class PartitionFilterWouldCollide extends PartitionFilter {
  m_position: Coord3D = blank(() => new Coord3D())
  m_geom: GeometryInfo = null as unknown as GeometryInfo
  m_angle: number = 0
  m_desiredCollisionResult: boolean = false
  constructor(pos: Coord3D, geom: GeometryInfo, angle: number, desired: boolean) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterWouldCollide::PartitionFilterWouldCollide') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterWouldCollide::allow') }
}

export class PartitionFilterSamePlayer extends PartitionFilter {
  m_player: Player | null = null
  constructor(player: Player | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterSamePlayer::PartitionFilterSamePlayer') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterSamePlayer::allow') }
}

export class PartitionFilterRelationship extends PartitionFilter {
  m_obj: Object | null = null
  m_flags: number = 0
  constructor(obj: Object | null, flags: number) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterRelationship::PartitionFilterRelationship') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterRelationship::allow') }
}

export class PartitionFilterAcceptOnTeam extends PartitionFilter {
  m_team: Team | null = null
  constructor(team: Team | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterAcceptOnTeam::PartitionFilterAcceptOnTeam') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterAcceptOnTeam::allow') }
}

export class PartitionFilterAcceptOnSquad extends PartitionFilter {
  m_squad: Squad | null = null
  constructor(squad: Squad | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterAcceptOnSquad::PartitionFilterAcceptOnSquad') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterAcceptOnSquad::allow') }
}

export class PartitionFilterLineOfSight extends PartitionFilter {
  m_obj: Object | null = null
  constructor(obj: Object | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterLineOfSight::PartitionFilterLineOfSight') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterLineOfSight::allow') }
}

export class PartitionFilterPossibleToAttack extends PartitionFilter {
  m_obj: Object | null = null
  m_commandSource: CommandSourceType = 0 as CommandSourceType
  m_attackType: AbleToAttackType = 0 as AbleToAttackType
  constructor(t: AbleToAttackType, obj: Object | null, commandSource: CommandSourceType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterPossibleToAttack::PartitionFilterPossibleToAttack') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterPossibleToAttack::allow') }
}

export class PartitionFilterPossibleToEnter extends PartitionFilter {
  m_obj: Object | null = null
  m_commandSource: CommandSourceType = 0 as CommandSourceType
  constructor(obj: Object | null, commandSource: CommandSourceType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterPossibleToEnter::PartitionFilterPossibleToEnter') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterPossibleToEnter::allow') }
}

export class PartitionFilterPossibleToHijack extends PartitionFilter {
  m_obj: Object | null = null
  m_commandSource: CommandSourceType = 0 as CommandSourceType
  constructor(obj: Object | null, commandSource: CommandSourceType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterPossibleToHijack::PartitionFilterPossibleToHijack') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterPossibleToHijack::allow') }
}

export class PartitionFilterLastAttackedBy extends PartitionFilter {
  m_lastAttackedBy: ObjectID = 0 as ObjectID
  constructor(obj: Object | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterLastAttackedBy::PartitionFilterLastAttackedBy') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterLastAttackedBy::allow') }
}

export class PartitionFilterAcceptByObjectStatus extends PartitionFilter {
  m_mustBeSet: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  m_mustBeClear: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  constructor(mustBeSet: ObjectStatusMaskType, mustBeClear: ObjectStatusMaskType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterAcceptByObjectStatus::PartitionFilterAcceptByObjectStatus') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterAcceptByObjectStatus::allow') }
}

export class PartitionFilterRejectByObjectStatus extends PartitionFilter {
  m_mustBeSet: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  m_mustBeClear: ObjectStatusMaskType = null as unknown as ObjectStatusMaskType
  constructor(mustBeSet: ObjectStatusMaskType, mustBeClear: ObjectStatusMaskType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterRejectByObjectStatus::PartitionFilterRejectByObjectStatus') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterRejectByObjectStatus::allow') }
}

export class PartitionFilterStealthedAndUndetected extends PartitionFilter {
  m_obj: Object | null = null
  m_allow: boolean = false
  constructor(obj: Object | null, allow: boolean) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterStealthedAndUndetected::PartitionFilterStealthedAndUndetected') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterStealthedAndUndetected::allow') }
}

export class PartitionFilterAcceptByKindOf extends PartitionFilter {
  m_mustBeSet: KindOfMaskType = null as unknown as KindOfMaskType
  m_mustBeClear: KindOfMaskType = null as unknown as KindOfMaskType
  constructor(mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterAcceptByKindOf::PartitionFilterAcceptByKindOf') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterAcceptByKindOf::allow') }
}

export class PartitionFilterRejectByKindOf extends PartitionFilter {
  m_mustBeSet: KindOfMaskType = null as unknown as KindOfMaskType
  m_mustBeClear: KindOfMaskType = null as unknown as KindOfMaskType
  constructor(mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterRejectByKindOf::PartitionFilterRejectByKindOf') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterRejectByKindOf::allow') }
}

export class PartitionFilterRejectBehind extends PartitionFilter {
  m_obj: Object | null = null
  constructor(obj: Object | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterRejectBehind::PartitionFilterRejectBehind') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterRejectBehind::allow') }
}

export class PartitionFilterAlive extends PartitionFilter {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>));  }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterAlive::allow') }
}

export class PartitionFilterSameMapStatus extends PartitionFilter {
  m_obj: Object | null = null
  constructor(obj: Object | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterSameMapStatus::PartitionFilterSameMapStatus') }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterSameMapStatus::allow') }
}

export class PartitionFilterOnMap extends PartitionFilter {
  constructor() { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>));  }
  override allow(objOther: Object | null): boolean { return untranslated('PartitionFilterOnMap::allow') }
}

export class PartitionFilterRejectBuildings extends PartitionFilter {
  m_self: Object | null = null
  m_acquireEnemies: boolean = false
  constructor(o: Object | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterRejectBuildings::PartitionFilterRejectBuildings') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterRejectBuildings::allow') }
}

export class PartitionFilterInsignificantBuildings extends PartitionFilter {
  m_allowNonBuildings: boolean = false
  m_allowInsignificant: boolean = false
  constructor(allowNonBuildings: boolean, allowInsignificant: boolean) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterInsignificantBuildings::PartitionFilterInsignificantBuildings') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterInsignificantBuildings::allow') }
}

export class PartitionFilterFreeOfFog extends PartitionFilter {
  m_comparisonIndex: number = 0
  constructor(toWhom: number) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterFreeOfFog::PartitionFilterFreeOfFog') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterFreeOfFog::allow') }
}

export class PartitionFilterRepulsor extends PartitionFilter {
  m_self: Object | null = null
  constructor(o: Object | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterRepulsor::PartitionFilterRepulsor') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterRepulsor::allow') }
}

export class PartitionFilterIrregularArea extends PartitionFilter {
  m_area: Coord3D | null = null
  m_numPointsInArea: number = 0
  constructor(area: Coord3D | null, numPointsInArea: number) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterIrregularArea::PartitionFilterIrregularArea') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterIrregularArea::allow') }
}

export class PartitionFilterPolygonTrigger extends PartitionFilter {
  m_trigger: PolygonTrigger | null = null
  constructor(trigger: PolygonTrigger | null) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterPolygonTrigger::PartitionFilterPolygonTrigger') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterPolygonTrigger::allow') }
}

export class PartitionFilterPlayer extends PartitionFilter {
  m_player: Player | null = null
  m_match: boolean = false
  constructor(player: Player | null, match: boolean) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterPlayer::PartitionFilterPlayer') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterPlayer::allow') }
}

export class PartitionFilterPlayerAffiliation extends PartitionFilter {
  m_player: Player | null = null
  m_match: boolean = false
  m_affiliation: number = 0
  constructor(player: Player | null, whichAffiliation: number, match: boolean) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterPlayerAffiliation::PartitionFilterPlayerAffiliation') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterPlayerAffiliation::allow') }
}

export class PartitionFilterThing extends PartitionFilter {
  m_tThing: ThingTemplate | null = null
  m_match: boolean = false
  constructor(thing: ThingTemplate | null, match: boolean) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterThing::PartitionFilterThing') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterThing::allow') }
}

export class PartitionFilterGarrisonable extends PartitionFilter {
  m_player: Player | null = null
  m_match: boolean = false
  constructor(match: boolean) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterGarrisonable::PartitionFilterGarrisonable') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterGarrisonable::allow') }
}

export class PartitionFilterGarrisonableByPlayer extends PartitionFilter {
  m_player: Player | null = null
  m_match: boolean = false
  m_commandSource: CommandSourceType = 0 as CommandSourceType
  constructor(player: Player | null, match: boolean, commandSource: CommandSourceType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterGarrisonableByPlayer::PartitionFilterGarrisonableByPlayer') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterGarrisonableByPlayer::allow') }
}

export class PartitionFilterUnmannedObject extends PartitionFilter {
  m_match: boolean = false
  constructor(match: boolean) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterUnmannedObject::PartitionFilterUnmannedObject') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterUnmannedObject::allow') }
}

export class PartitionFilterValidCommandButtonTarget extends PartitionFilter {
  m_source: Object | null = null
  m_commandButton: CommandButton | null = null
  m_match: boolean = false
  m_commandSource: CommandSourceType = 0 as CommandSourceType
  constructor(source: Object | null, commandButton: CommandButton | null, match: boolean, commandSource: CommandSourceType) { super(...([] as unknown as ConstructorParameters<typeof PartitionFilter>)); untranslated('PartitionFilterValidCommandButtonTarget::PartitionFilterValidCommandButtonTarget') }
  override allow(other: Object | null): boolean { return untranslated('PartitionFilterValidCommandButtonTarget::allow') }
}

export class PartitionManager extends SubsystemInterface implements Snapshot {
  m_moduleList: PartitionData | null = null
  m_worldExtents: Region3D = blank(() => new Region3D())
  m_cellSize: number = 0
  m_cellSizeInv: number = 0
  m_cellCountX: number = 0
  m_cellCountY: number = 0
  m_totalCellCount: number = 0
  m_cells: PartitionCell | null = null
  m_dirtyModules: PartitionData | null = null
  m_updatedSinceLastReset: boolean = false
  m_pendingUndoShroudReveals: unknown = null
  m_maxGcoRadius: number = 0
  m_radiusVec: ((ICoord2D)[])[] = []
  constructor() { super(...([] as unknown as ConstructorParameters<typeof SubsystemInterface>));  }
  getClosestObjects(obj: Object | null, pos: Coord3D | null, maxDist: number, dc: DistanceCalculationType, filters: (PartitionFilter | null)[] | null, iter: SimpleObjectIterator | null, closestDistArg: Ref<number> | null, closestVecArg: Coord3D | null): Object | null { return untranslated('PartitionManager::getClosestObjects') }
  shutdown(): void { return untranslated('PartitionManager::shutdown') }
  tryPosition(center: Coord3D | null, dist: number, angle: number, options: FindPositionOptions | null, result: Coord3D | null): boolean { return untranslated('PartitionManager::tryPosition') }
  iterateCellsAlongLine(pos: Coord3D, posOther: Coord3D, proc: ((...args: any[]) => any) | null, userData: void | null): number { return untranslated('PartitionManager::iterateCellsAlongLine') }
  iterateCellsBreadthFirst(pos: Coord3D | null, proc: ((...args: any[]) => any) | null, userData: void | null): number { return untranslated('PartitionManager::iterateCellsBreadthFirst') }
  calcMinRadius(cur: ICoord2D): number { return untranslated('PartitionManager::calcMinRadius') }
  calcRadiusVec(): void { return untranslated('PartitionManager::calcRadiusVec') }
  processPendingUndoShroudRevealQueue(considerTimestamp?: boolean): void { return untranslated('PartitionManager::processPendingUndoShroudRevealQueue') }
  resetPendingUndoShroudRevealQueue(): void { return untranslated('PartitionManager::resetPendingUndoShroudRevealQueue') }
  override destroy(): void { return untranslated('PartitionManager::~PartitionManager') }
  override init(): void { return untranslated('PartitionManager::init') }
  override reset(): void { return untranslated('PartitionManager::reset') }
  override update(): void { return untranslated('PartitionManager::update') }
  crc(xfer: Xfer | null): void { return untranslated('PartitionManager::crc') }
  xfer(xfer: Xfer | null): void { return untranslated('PartitionManager::xfer') }
  loadPostProcess(): void { return untranslated('PartitionManager::loadPostProcess') }
  getUpdatedSinceLastReset(): boolean { return untranslated('PartitionManager::getUpdatedSinceLastReset') }
  registerObject(object: Object | null): void { return untranslated('PartitionManager::registerObject') }
  unRegisterObject(object: Object | null): void { return untranslated('PartitionManager::unRegisterObject') }
  registerGhostObject(object: GhostObject | null): void { return untranslated('PartitionManager::registerGhostObject') }
  unRegisterGhostObject(object: GhostObject | null): void { return untranslated('PartitionManager::unRegisterGhostObject') }
  processEntirePendingUndoShroudRevealQueue(): void { return untranslated('PartitionManager::processEntirePendingUndoShroudRevealQueue') }
  getCellCountX(): number { return untranslated('PartitionManager::getCellCountX') }
  getCellCountY(): number { return untranslated('PartitionManager::getCellCountY') }
  getCellAt(x: number, y: number): PartitionCell | null { return untranslated('PartitionManager::getCellAt') }
  doShroudReveal(centerX: number, centerY: number, radius: number, playerMask: number): void { return untranslated('PartitionManager::doShroudReveal') }
  undoShroudReveal(centerX: number, centerY: number, radius: number, playerMask: number): void { return untranslated('PartitionManager::undoShroudReveal') }
  queueUndoShroudReveal(centerX: number, centerY: number, radius: number, playerMask: number): void { return untranslated('PartitionManager::queueUndoShroudReveal') }
  doShroudCover(centerX: number, centerY: number, radius: number, playerMask: number): void { return untranslated('PartitionManager::doShroudCover') }
  undoShroudCover(centerX: number, centerY: number, radius: number, playerMask: number): void { return untranslated('PartitionManager::undoShroudCover') }
  doThreatAffect(centerX: number, centerY: number, radius: number, threatVal: number, playerMask: number): void { return untranslated('PartitionManager::doThreatAffect') }
  undoThreatAffect(centerX: number, centerY: number, radius: number, threatVal: number, playerMask: number): void { return untranslated('PartitionManager::undoThreatAffect') }
  doValueAffect(centerX: number, centerY: number, radius: number, valueVal: number, playerMask: number): void { return untranslated('PartitionManager::doValueAffect') }
  undoValueAffect(centerX: number, centerY: number, radius: number, valueVal: number, playerMask: number): void { return untranslated('PartitionManager::undoValueAffect') }
  getCellCenterPos(x: number, y: number, xx: Ref<number>, yy: Ref<number>): void { return untranslated('PartitionManager::getCellCenterPos') }
  worldToCell(wx: number, wy: number, cx: Ref<number> | null, cy: Ref<number> | null): void { return untranslated('PartitionManager::worldToCell') }
  worldToCellDist(w: number): number { return untranslated('PartitionManager::worldToCellDist') }
  getClosestObject(obj: Object | null, maxDist: number, dc: DistanceCalculationType, filters?: (PartitionFilter | null)[] | null, closestDist?: Ref<number> | null, closestDistVec?: Coord3D | null): Object | null { return untranslated('PartitionManager::getClosestObject') }
  getClosestObject_Coord3D_Real_DistanceCalculationType_PartitionFilter_Real_Coord3D(pos: Coord3D | null, maxDist: number, dc: DistanceCalculationType, filters?: (PartitionFilter | null)[] | null, closestDist?: Ref<number> | null, closestDistVec?: Coord3D | null): Object | null { return untranslated('PartitionManager::getClosestObject(const Coord3D *, Real, DistanceCalculationType, PartitionFilter **, Real *, Coord3D *)') }
  getRelativeAngle2D(obj: Object | null, otherObj: Object | null): number { return untranslated('PartitionManager::getRelativeAngle2D') }
  getRelativeAngle2D_Object_Coord3D(obj: Object | null, pos: Coord3D | null): number { return untranslated('PartitionManager::getRelativeAngle2D(const Object *, const Coord3D *)') }
  getVectorTo(obj: Object | null, otherObj: Object | null, dc: DistanceCalculationType, vec: Coord3D): void { return untranslated('PartitionManager::getVectorTo') }
  getVectorTo_Object_Coord3D_DistanceCalculationType_Coord3D(obj: Object | null, pos: Coord3D | null, dc: DistanceCalculationType, vec: Coord3D): void { return untranslated('PartitionManager::getVectorTo(const Object *, const Coord3D *, DistanceCalculationType, Coord3D &)') }
  getDistanceSquared(obj: Object | null, otherObj: Object | null, dc: DistanceCalculationType, vec?: Coord3D | null): number { return untranslated('PartitionManager::getDistanceSquared') }
  getDistanceSquared_Object_Coord3D_DistanceCalculationType_Coord3D(obj: Object | null, pos: Coord3D | null, dc: DistanceCalculationType, vec?: Coord3D | null): number { return untranslated('PartitionManager::getDistanceSquared(const Object *, const Coord3D *, DistanceCalculationType, Coord3D *)') }
  getGoalDistanceSquared(obj: Object | null, goalPos: Coord3D | null, otherObj: Object | null, dc: DistanceCalculationType, vec?: Coord3D | null): number { return untranslated('PartitionManager::getGoalDistanceSquared') }
  getGoalDistanceSquared_Object_Coord3D_Coord3D_DistanceCalculationType_Coord3D(obj: Object | null, goalPos: Coord3D | null, otherPos: Coord3D | null, dc: DistanceCalculationType, vec?: Coord3D | null): number { return untranslated('PartitionManager::getGoalDistanceSquared(const Object *, const Coord3D *, const Coord3D *, DistanceCalculationType, Coord3D *)') }
  estimateTerrainExtremesAlongLine(startWorld: Coord3D, endWorld: Coord3D, minZ: Ref<number> | null, maxZ: Ref<number> | null, minZPos: Coord2D | null, maxZPos: Coord2D | null): boolean { return untranslated('PartitionManager::estimateTerrainExtremesAlongLine') }
  iterateObjectsInRange(obj: Object | null, maxDist: number, dc: DistanceCalculationType, filters?: (PartitionFilter | null)[] | null, order?: IterOrderType): SimpleObjectIterator | null { return untranslated('PartitionManager::iterateObjectsInRange') }
  iterateObjectsInRange_Coord3D_Real_DistanceCalculationType_PartitionFilter_IterOrderType(pos: Coord3D | null, maxDist: number, dc: DistanceCalculationType, filters?: (PartitionFilter | null)[] | null, order?: IterOrderType): SimpleObjectIterator | null { return untranslated('PartitionManager::iterateObjectsInRange(const Coord3D *, Real, DistanceCalculationType, PartitionFilter **, IterOrderType)') }
  iterateAllObjects(filters?: (PartitionFilter | null)[] | null): SimpleObjectIterator | null { return untranslated('PartitionManager::iterateAllObjects') }
  iteratePotentialCollisions(pos: Coord3D | null, geom: GeometryInfo, angle: number, use2D?: boolean): SimpleObjectIterator | null { return untranslated('PartitionManager::iteratePotentialCollisions') }
  isColliding(a: Object | null, b: Object | null): boolean { return untranslated('PartitionManager::isColliding') }
  geomCollidesWithGeom(pos1: Coord3D | null, geom1: GeometryInfo, angle1: number, pos2: Coord3D | null, geom2: GeometryInfo, angle2: number): boolean { return untranslated('PartitionManager::geomCollidesWithGeom') }
  findPositionAround(center: Coord3D | null, options: FindPositionOptions | null, result: Coord3D | null): boolean { return untranslated('PartitionManager::findPositionAround') }
  getCellSize(): number { return untranslated('PartitionManager::getCellSize') }
  getCellSizeInv(): number { return untranslated('PartitionManager::getCellSizeInv') }
  isClearLineOfSightTerrain(obj: Object | null, objPos: Coord3D, other: Object | null, otherPos: Coord3D): boolean { return untranslated('PartitionManager::isClearLineOfSightTerrain') }
  isInListDirtyModules(o: PartitionData | null): boolean { return untranslated('PartitionManager::isInListDirtyModules') }
  prependToDirtyModules(o: PartitionData | null): void { return untranslated('PartitionManager::prependToDirtyModules') }
  removeFromDirtyModules(o: PartitionData | null): void { return untranslated('PartitionManager::removeFromDirtyModules') }
  removeAllDirtyModules(): void { return untranslated('PartitionManager::removeAllDirtyModules') }
  revealMapForPlayer(playerIndex: number): void { return untranslated('PartitionManager::revealMapForPlayer') }
  revealMapForPlayerPermanently(playerIndex: number): void { return untranslated('PartitionManager::revealMapForPlayerPermanently') }
  undoRevealMapForPlayerPermanently(playerIndex: number): void { return untranslated('PartitionManager::undoRevealMapForPlayerPermanently') }
  shroudMapForPlayer(playerIndex: number): void { return untranslated('PartitionManager::shroudMapForPlayer') }
  refreshShroudForLocalPlayer(): void { return untranslated('PartitionManager::refreshShroudForLocalPlayer') }
  getShroudStatusForPlayer(playerIndex: number, x: number, y: number): CellShroudStatus { return untranslated('PartitionManager::getShroudStatusForPlayer') }
  getShroudStatusForPlayer_Int_Coord3D(playerIndex: number, loc: Coord3D | null): CellShroudStatus { return untranslated('PartitionManager::getShroudStatusForPlayer(Int, const Coord3D *)') }
  getPropShroudStatusForPlayer(playerIndex: number, loc: Coord3D | null): ObjectShroudStatus { return untranslated('PartitionManager::getPropShroudStatusForPlayer') }
  getGroundOrStructureHeight(posx: number, posy: number): number { return untranslated('PartitionManager::getGroundOrStructureHeight') }
  getMostValuableLocation(playerIndex: number, whichPlayerTypes: number, valType: ValueOrThreat, outLocation: Coord3D | null): void { return untranslated('PartitionManager::getMostValuableLocation') }
  getNearestGroupWithValue(playerIndex: number, whichPlayerTypes: number, valType: ValueOrThreat, sourceLocation: Coord3D | null, valueRequired: number, greaterThan: boolean, outLocation: Coord3D | null): void { return untranslated('PartitionManager::getNearestGroupWithValue') }
  storeFoggedCells(outPartitionStore: ShroudStatusStoreRestore, storeToFog: boolean): void { return untranslated('PartitionManager::storeFoggedCells') }
  restoreFoggedCells(inPartitionStore: ShroudStatusStoreRestore, restoreToFog: boolean): void { return untranslated('PartitionManager::restoreFoggedCells') }
}
