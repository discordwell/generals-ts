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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/Common/Radar.h. Take this line away when the file is translated.

import { CellShroudStatus, Coord3D, GameWindow, ICoord2D, type Int, Object, Player, RGBAColorInt, RadarEventType, RadarPriorityType, Region3D, Snapshot, SubsystemInterface, TerrainLogic, Xfer, blank, mixin, untranslated } from './all.ts'

export class RadarObject extends Snapshot {
  m_object: Object | null = null
  m_next: RadarObject | null = null
  m_color: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('RadarObject::~RadarObject') }
  setColor(c: number): void { return untranslated('RadarObject::setColor') }
  getColor(): number { return untranslated('RadarObject::getColor') }
  friend_setObject(obj: Object | null): void { return untranslated('RadarObject::friend_setObject') }
  friend_getObject(): Object | null { return untranslated('RadarObject::friend_getObject') }
  friend_setNext(next: RadarObject | null): void { return untranslated('RadarObject::friend_setNext') }
  friend_getNext(): RadarObject | null { return untranslated('RadarObject::friend_getNext') }
  isTemporarilyHidden(): boolean { return untranslated('RadarObject::isTemporarilyHidden') }
  override crc(xfer: Xfer | null): void { return untranslated('RadarObject::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('RadarObject::xfer') }
  override loadPostProcess(): void { return untranslated('RadarObject::loadPostProcess') }
}

export interface Radar extends SubsystemInterface {}
export class Radar extends Snapshot implements SubsystemInterface {
  m_radarHidden: boolean = false
  m_radarForceOn: boolean = false
  m_objectList: RadarObject | null = null
  m_localObjectList: RadarObject | null = null
  m_terrainAverageZ: number = 0
  m_waterAverageZ: number = 0
  m_xSample: number = 0
  m_ySample: number = 0
  m_event: (Radar_RadarEvent)[] = Array.from({ length: 64 }, () => blank(() => new Radar_RadarEvent()))
  m_nextFreeRadarEvent: number = 0
  m_lastRadarEvent: number = 0
  m_radarWindow: GameWindow | null = null
  m_mapExtent: Region3D = blank(() => new Region3D())
  m_queueTerrainRefreshFrame: number = 0
  constructor() { super(...([] as unknown as ConstructorParameters<typeof Snapshot>));  }
  override destroy(): void { return untranslated('Radar::~Radar') }
  init(): void { return untranslated('Radar::init') }
  reset(): void { return untranslated('Radar::reset') }
  update(): void { return untranslated('Radar::update') }
  isRadarWindow(window: GameWindow | null): boolean { return untranslated('Radar::isRadarWindow') }
  radarToWorld(radar: ICoord2D | null, world: Coord3D | null): boolean { return untranslated('Radar::radarToWorld') }
  radarToWorld2D(radar: ICoord2D | null, world: Coord3D | null): boolean { return untranslated('Radar::radarToWorld2D') }
  worldToRadar(world: Coord3D | null, radar: ICoord2D | null): boolean { return untranslated('Radar::worldToRadar') }
  localPixelToRadar(pixel: ICoord2D | null, radar: ICoord2D | null): boolean { return untranslated('Radar::localPixelToRadar') }
  screenPixelToWorld(pixel: ICoord2D | null, world: Coord3D | null): boolean { return untranslated('Radar::screenPixelToWorld') }
  objectUnderRadarPixel(pixel: ICoord2D | null): Object | null { return untranslated('Radar::objectUnderRadarPixel') }
  findDrawPositions(startX: number, startY: number, width: number, height: number, ul: ICoord2D | null, lr: ICoord2D | null): void { return untranslated('Radar::findDrawPositions') }
  isPriorityVisible(priority: RadarPriorityType): boolean { return untranslated('Radar::isPriorityVisible') }
  createEvent(world: Coord3D | null, type: RadarEventType, secondsToLive?: number): void { return untranslated('Radar::createEvent') }
  createPlayerEvent(player: Player | null, world: Coord3D | null, type: RadarEventType, secondsToLive?: number): void { return untranslated('Radar::createPlayerEvent') }
  getLastEventLoc(eventPos: Coord3D | null): boolean { return untranslated('Radar::getLastEventLoc') }
  tryUnderAttackEvent(obj: Object | null): void { return untranslated('Radar::tryUnderAttackEvent') }
  tryInfiltrationEvent(obj: Object | null): void { return untranslated('Radar::tryInfiltrationEvent') }
  tryEvent(event: RadarEventType, pos: Coord3D | null): boolean { return untranslated('Radar::tryEvent') }
  addObject(obj: Object | null): void { return untranslated('Radar::addObject') }
  removeObject(obj: Object | null): void { return untranslated('Radar::removeObject') }
  examineObject(obj: Object | null): void { return untranslated('Radar::examineObject') }
  hide(hide: boolean): void { return untranslated('Radar::hide') }
  isRadarHidden(): boolean { return untranslated('Radar::isRadarHidden') }
  forceOn(force: boolean): void { return untranslated('Radar::forceOn') }
  isRadarForced(): boolean { return untranslated('Radar::isRadarForced') }
  refreshTerrain(terrain: TerrainLogic | null): void { return untranslated('Radar::refreshTerrain') }
  queueTerrainRefresh(): void { return untranslated('Radar::queueTerrainRefresh') }
  newMap(terrain: TerrainLogic | null): void { return untranslated('Radar::newMap') }
  draw_Int_Int_Int_Int(pixelX: number, pixelY: number, width: number, height: number): void { return untranslated('Radar::draw(Int, Int, Int, Int) = 0') }
  clearShroud(): void { return untranslated('Radar::clearShroud = 0') }
  setShroudLevel(x: number, y: number, setting: CellShroudStatus): void { return untranslated('Radar::setShroudLevel = 0') }
  override crc(xfer: Xfer | null): void { return untranslated('Radar::crc') }
  override xfer(xfer: Xfer | null): void { return untranslated('Radar::xfer') }
  override loadPostProcess(): void { return untranslated('Radar::loadPostProcess') }
  internalCreateEvent(world: Coord3D | null, type: RadarEventType, secondsToLive: number, color1: RGBAColorInt | null, color2: RGBAColorInt | null): void { return untranslated('Radar::internalCreateEvent') }
  deleteListResources(): void { return untranslated('Radar::deleteListResources') }
  deleteFromList(obj: Object | null, list: RadarObject | null): boolean { return untranslated('Radar::deleteFromList') }
  getTerrainAverageZ(): number { return untranslated('Radar::getTerrainAverageZ') }
  getWaterAverageZ(): number { return untranslated('Radar::getWaterAverageZ') }
  getObjectList(): RadarObject | null { return untranslated('Radar::getObjectList') }
  getLocalObjectList(): RadarObject | null { return untranslated('Radar::getLocalObjectList') }
  clearAllEvents(): void { return untranslated('Radar::clearAllEvents') }
  searchListForRadarLocationMatch(listHead: RadarObject | null, radarMatch: ICoord2D | null): Object | null { return untranslated('Radar::searchListForRadarLocationMatch') }
}
mixin(Radar, SubsystemInterface)

export class Radar_RadarEvent {
  type: RadarEventType = 0 as RadarEventType
  active: boolean = false
  createFrame: number = 0
  dieFrame: number = 0
  fadeFrame: number = 0
  color1: RGBAColorInt = blank(() => new RGBAColorInt())
  color2: RGBAColorInt = blank(() => new RGBAColorInt())
  worldLoc: Coord3D = blank(() => new Coord3D())
  radarLoc: ICoord2D = blank(() => new ICoord2D())
  soundPlayed: boolean = false
}
