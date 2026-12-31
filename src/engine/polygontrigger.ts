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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameLogic/PolygonTrigger.h. Take this line away when the file is translated.

import { Coord3D, DataChunkInfo, DataChunkInput, DataChunkOutput, ICoord3D, IRegion2D, Snapshot, Xfer, blank, untranslated } from './all.ts'

export class WaterHandle {
  m_polygon: PolygonTrigger | null = null
  constructor() {  }
}

export class PolygonTrigger extends Snapshot {
  m_nextPolygonTrigger: PolygonTrigger | null = null
  m_triggerName: string = ''
  m_triggerID: number = 0
  m_waterHandle: WaterHandle = blank(() => new WaterHandle())
  m_points: ICoord3D | null = null
  m_numPoints: number = 0
  m_sizePoints: number = 0
  m_bounds: IRegion2D = blank(() => new IRegion2D())
  m_radius: number = 0
  m_riverStart: number = 0
  m_boundsNeedsUpdate: boolean = false
  m_exportWithScripts: boolean = false
  m_isWaterArea: boolean = false
  m_isRiver: boolean = false
  m_layerName: string = ''
  m_shouldRender: boolean = false
  m_selected: boolean = false
  static ThePolygonTriggerListPtr: PolygonTrigger | null = null
  static s_currentID: number = 0
  constructor(initialAllocation: number) { super(...([] as unknown as ConstructorParameters<typeof Snapshot>)); untranslated('PolygonTrigger::PolygonTrigger') }
  override destroy(): void { return untranslated('PolygonTrigger::~PolygonTrigger') }
  reallocate(): void { return untranslated('PolygonTrigger::reallocate') }
  updateBounds(): void { return untranslated('PolygonTrigger::updateBounds') }
  override crc(xfer: Xfer | null): void { return untranslated('PolygonTrigger::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('PolygonTrigger::xfer') }
  override loadPostProcess(): void { return untranslated('PolygonTrigger::loadPostProcess') }
  static getFirstPolygonTrigger(): PolygonTrigger | null { return untranslated('PolygonTrigger::getFirstPolygonTrigger') }
  static getPolygonTriggerByID(triggerID: number): PolygonTrigger | null { return untranslated('PolygonTrigger::getPolygonTriggerByID') }
  static ParsePolygonTriggersDataChunk(file: DataChunkInput, info: DataChunkInfo | null, userData: void | null): boolean { return untranslated('PolygonTrigger::ParsePolygonTriggersDataChunk') }
  static WritePolygonTriggersDataChunk(chunkWriter: DataChunkOutput): void { return untranslated('PolygonTrigger::WritePolygonTriggersDataChunk') }
  static deleteTriggers(): void { return untranslated('PolygonTrigger::deleteTriggers') }
  static addPolygonTrigger(pTrigger: PolygonTrigger | null): void { return untranslated('PolygonTrigger::addPolygonTrigger') }
  static removePolygonTrigger(pTrigger: PolygonTrigger | null): void { return untranslated('PolygonTrigger::removePolygonTrigger') }
  setNextPoly(nextPoly: PolygonTrigger | null): void { return untranslated('PolygonTrigger::setNextPoly') }
  addPoint(point: ICoord3D): void { return untranslated('PolygonTrigger::addPoint') }
  setPoint(point: ICoord3D, ndx: number): void { return untranslated('PolygonTrigger::setPoint') }
  insertPoint(point: ICoord3D, ndx: number): void { return untranslated('PolygonTrigger::insertPoint') }
  deletePoint(ndx: number): void { return untranslated('PolygonTrigger::deletePoint') }
  setTriggerName(name: string): void { return untranslated('PolygonTrigger::setTriggerName') }
  setLayerName(name: string): void { return untranslated('PolygonTrigger::setLayerName') }
  getLayerName(): string { return untranslated('PolygonTrigger::getLayerName') }
  setShouldRender(toggle: boolean): void { return untranslated('PolygonTrigger::setShouldRender') }
  getShouldRender(): boolean { return untranslated('PolygonTrigger::getShouldRender') }
  setSelected(toggle: boolean): void { return untranslated('PolygonTrigger::setSelected') }
  getSelected(): boolean { return untranslated('PolygonTrigger::getSelected') }
  getCenterPoint(pOutCoord: Coord3D | null): void { return untranslated('PolygonTrigger::getCenterPoint') }
  getRadius(): number { return untranslated('PolygonTrigger::getRadius') }
  getPoint(ndx: number): ICoord3D | null { return untranslated('PolygonTrigger::getPoint') }
  getNumPoints(): number { return untranslated('PolygonTrigger::getNumPoints') }
  getID(): number { return untranslated('PolygonTrigger::getID') }
  getNext(): PolygonTrigger | null { return untranslated('PolygonTrigger::getNext') }
  getTriggerName(): string { return untranslated('PolygonTrigger::getTriggerName') }
  pointInTrigger(point: ICoord3D): boolean { return untranslated('PolygonTrigger::pointInTrigger') }
  doExportWithScripts(): boolean { return untranslated('PolygonTrigger::doExportWithScripts') }
  setDoExportWithScripts(val: boolean): void { return untranslated('PolygonTrigger::setDoExportWithScripts') }
  isWaterArea(): boolean { return untranslated('PolygonTrigger::isWaterArea') }
  setWaterArea(val: boolean): void { return untranslated('PolygonTrigger::setWaterArea') }
  isRiver(): boolean { return untranslated('PolygonTrigger::isRiver') }
  setRiver(val: boolean): void { return untranslated('PolygonTrigger::setRiver') }
  getRiverStart(): number { return untranslated('PolygonTrigger::getRiverStart') }
  setRiverStart(val: number): void { return untranslated('PolygonTrigger::setRiverStart') }
  getWaterHandle(): WaterHandle | null { return untranslated('PolygonTrigger::getWaterHandle') }
  isValid(): boolean { return untranslated('PolygonTrigger::isValid') }
}
