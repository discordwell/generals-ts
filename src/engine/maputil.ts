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

// Skeleton written by tools/skeletons.ts from GameEngine/Include/GameClient/MapUtil.h. Take this line away when the file is translated.

import { Coord3D, DataChunkInfo, DataChunkInput, FileInfo, GameWindow, ICoord2D, Image, Region3D, blank, untranslated } from './all.ts'

export class TechAndSupplyImages {
  m_techPosList: (ICoord2D)[] = []
  m_supplyPosList: (ICoord2D)[] = []
}

export class WinTimeStamp {
  m_lowTimeStamp: number = 0
  m_highTimeStamp: number = 0
  set(that: WinTimeStamp): this { this.m_lowTimeStamp = that.m_lowTimeStamp; this.m_highTimeStamp = that.m_highTimeStamp; return this }
}

export class WaypointMap extends Map<string, Coord3D> {
  m_numStartSpots: number = 0
  update(): void { return untranslated('WaypointMap::update') }
}

export class MapMetaData {
  m_displayName: string = ''
  m_nameLookupTag: string = ''
  m_extent: Region3D = blank(() => new Region3D())
  m_numPlayers: number = 0
  m_isMultiplayer: boolean = false
  m_isOfficial: boolean = false
  m_filesize: number = 0
  m_CRC: number = 0
  m_timestamp: WinTimeStamp = blank(() => new WinTimeStamp())
  m_waypoints: WaypointMap = blank(() => new WaypointMap())
  m_supplyPositions: (Coord3D)[] = []
  m_techPositions: (Coord3D)[] = []
  m_fileName: string = ''
}

export class MapCache extends Map<string, MapMetaData> {
  static m_mapCacheName: string | null = null
  m_seen: Map<string, boolean> = new Map()
  m_allowedMaps: Set<string> = new Set()
  constructor() { super() }
  updateCache(): void { return untranslated('MapCache::updateCache') }
  getMapDir(): string { return untranslated('MapCache::getMapDir') }
  getUserMapDir(): string { return untranslated('MapCache::getUserMapDir') }
  getMapExtension(): string { return untranslated('MapCache::getMapExtension') }
  findMap(mapName: string): MapMetaData | null { return untranslated('MapCache::findMap') }
  addShippingMap(mapName: string): void { return untranslated('MapCache::addShippingMap') }
  clearUnseenMaps(dirName: string): boolean { return untranslated('MapCache::clearUnseenMaps') }
  loadStandardMaps(): void { return untranslated('MapCache::loadStandardMaps') }
  loadUserMaps(): boolean { return untranslated('MapCache::loadUserMaps') }
  addMap(dirName: string, fname: string, fileInfo: FileInfo | null, isOfficial: boolean): boolean { return untranslated('MapCache::addMap') }
  writeCacheINI(userDir: boolean): void { return untranslated('MapCache::writeCacheINI') }
}

export function populateMapListbox(listbox: GameWindow | null, useSystemMaps: boolean, isMultiplayer: boolean, mapToSelect?: string): number { return untranslated('populateMapListbox') }

export function populateMapListboxNoReset(listbox: GameWindow | null, useSystemMaps: boolean, isMultiplayer: boolean, mapToSelect?: string): number { return untranslated('populateMapListboxNoReset') }

export function isValidMap(mapName: string, isMultiplayer: boolean): boolean { return untranslated('isValidMap') }

export function getMapPreviewImage(mapName: string): Image | null { return untranslated('getMapPreviewImage') }

export function getDefaultMap(isMultiplayer: boolean): string { return untranslated('getDefaultMap') }

export function getDefaultOfficialMap(): string { return untranslated('getDefaultOfficialMap') }

export function isOfficialMap(mapName: string): boolean { return untranslated('isOfficialMap') }

export function parseMapPreviewChunk(file: DataChunkInput, info: DataChunkInfo | null, userData: void | null): boolean { return untranslated('parseMapPreviewChunk') }

export function findDrawPositions(startX: number, startY: number, width: number, height: number, extent: Region3D, ul: ICoord2D | null, lr: ICoord2D | null): void { return untranslated('findDrawPositions') }

export function WouldMapTransfer(mapName: string): boolean { return untranslated('WouldMapTransfer') }
