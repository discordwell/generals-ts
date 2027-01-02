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

// Translated to TypeScript and changed: INIMapCache.cpp.

import {
  Coord3D, type FieldParse, G, INI, MAX_SLOTS, MapMetaData, QuotedPrintableToAsciiString, type Ref, Region3D, TheKey_InitialCameraPosition, WinTimeStamp,
  format, ref, theTypeTable, toLower, translate_AsciiString, QuotedPrintableToUnicodeString, RTS,
} from './all.ts'

/** Not in the C++: a map of our own may be made for so many. */
const MOST_STARTS = 64

class MapMetaDataReader {
  readonly m_extent = new Region3D()
  m_numPlayers = 0
  m_isMultiplayer = false
  m_asciiDisplayName = ''
  m_asciiNameLookupTag = ''

  m_isOfficial = false
  readonly m_timestamp = new WinTimeStamp()
  m_filesize = 0
  m_CRC = 0

  readonly m_waypoints = Array.from({ length: MOST_STARTS }, () => new Coord3D())
  readonly m_initialCameraPosition = new Coord3D()
  readonly m_supplyPositions: Coord3D[] = []
  readonly m_techPositions: Coord3D[] = []

  /** the parse table for INI definition */
  static readonly m_mapFieldParseTable: readonly FieldParse<MapMetaDataReader>[] = [
    ['isOfficial', INI.parseBool, null, 'm_isOfficial'],
    ['isMultiplayer', INI.parseBool, null, 'm_isMultiplayer'],
    ['extentMin', INI.parseCoord3D, null, 'm_extent.lo'],
    ['extentMax', INI.parseCoord3D, null, 'm_extent.hi'],
    ['numPlayers', INI.parseCount, null, 'm_numPlayers'],
    ['fileSize', INI.parseUnsignedInt, null, 'm_filesize'],
    ['fileCRC', INI.parseUnsignedInt, null, 'm_CRC'],
    ['timestampLo', INI.parseUnsignedInt, null, 'm_timestamp.m_lowTimeStamp'],
    ['timestampHi', INI.parseUnsignedInt, null, 'm_timestamp.m_highTimeStamp'],
    ['displayName', INI.parseAsciiString, null, 'm_asciiDisplayName'],
    ['nameLookupTag', INI.parseAsciiString, null, 'm_asciiNameLookupTag'],
    ['supplyPosition', parseSupplyPositionCoord3D, null, 0],
    ['techPosition', parseTechPositionsCoord3D, null, 0],
    ['Player_1_Start', INI.parseCoord3D, null, 'm_waypoints.0'],
    ['Player_2_Start', INI.parseCoord3D, null, 'm_waypoints.1'],
    ['Player_3_Start', INI.parseCoord3D, null, 'm_waypoints.2'],
    ['Player_4_Start', INI.parseCoord3D, null, 'm_waypoints.3'],
    ['Player_5_Start', INI.parseCoord3D, null, 'm_waypoints.4'],
    ['Player_6_Start', INI.parseCoord3D, null, 'm_waypoints.5'],
    ['Player_7_Start', INI.parseCoord3D, null, 'm_waypoints.6'],
    ['Player_8_Start', INI.parseCoord3D, null, 'm_waypoints.7'],
    ...Array.from({ length: MOST_STARTS - 8 }, (_, i): FieldParse<MapMetaDataReader> => [`Player_${i + 9}_Start`, INI.parseCoord3D, null, `m_waypoints.${i + 8}`]),
    ['InitialCameraPosition', INI.parseCoord3D, null, 'm_initialCameraPosition'],
    [null, null, null, 0],
  ]
  getFieldParse(): readonly FieldParse<MapMetaDataReader>[] { return MapMetaDataReader.m_mapFieldParseTable }
}

function parseSupplyPositionCoord3D(ini: INI, instance: MapMetaDataReader, store: Ref<unknown>, userData: unknown): void {
  const mmdr = instance
  const coord3d = new Coord3D()
  INI.parseCoord3D(ini, null, ref(coord3d), null)
  mmdr.m_supplyPositions.unshift(coord3d)
}

function parseTechPositionsCoord3D(ini: INI, instance: MapMetaDataReader, store: Ref<unknown>, userData: unknown): void {
  const mmdr = instance
  const coord3d = new Coord3D()
  INI.parseCoord3D(ini, null, ref(coord3d), null)
  mmdr.m_techPositions.unshift(coord3d)
}

/** INI::parseMapCacheDefinition */
export function parseMapCacheDefinition(ini: INI): void {
  const mdr = new MapMetaDataReader()
  const md = new MapMetaData()

  // read the name
  const name = QuotedPrintableToAsciiString(ini.getNextToken(' \n\r\t'))
  md.m_waypoints.clear()

  ini.initFromINI(mdr, mdr.getFieldParse())

  md.m_extent.set(mdr.m_extent)
  md.m_isOfficial = mdr.m_isOfficial
  md.m_isMultiplayer = mdr.m_isMultiplayer
  md.m_numPlayers = mdr.m_numPlayers
  md.m_filesize = mdr.m_filesize
  md.m_CRC = mdr.m_CRC
  md.m_timestamp.set(mdr.m_timestamp)

  md.m_waypoints.set(G.TheNameKeyGenerator!.keyToName(TheKey_InitialCameraPosition.key()), mdr.m_initialCameraPosition.clone())

  // m_asciiDisplayName is never to be used, but we'll leave it in to allow people with an old mapcache.ini to parse it
  md.m_nameLookupTag = QuotedPrintableToAsciiString(mdr.m_asciiNameLookupTag)

  if (RTS.GENERALS) md.m_displayName = QuotedPrintableToUnicodeString(mdr.m_asciiDisplayName)
  else if (md.m_nameLookupTag === '') {
    // maps without localized name tags. The original knows only the backslash and ends at a name without one. As in the reference, a slash counts too, and a name without a folder is taken whole.
    const tempdisplayname = name.slice(Math.max(name.lastIndexOf('\\'), name.lastIndexOf('/')) + 1)
    md.m_displayName = translate_AsciiString(tempdisplayname)
    if (md.m_numPlayers >= 2) {
      md.m_displayName += format(' (%d)', md.m_numPlayers)
    }
  } else {
    // official maps with name tags
    md.m_displayName = G.TheGameText!.fetch(md.m_nameLookupTag)
    if (md.m_numPlayers >= 2) {
      md.m_displayName += format(' (%d)', md.m_numPlayers)
    }
  }

  md.m_numStarts = md.m_numPlayers
  md.m_numPlayers = Math.min(md.m_numPlayers, MAX_SLOTS) // a map of our own may be made for more
  for (let i = 0; i < Math.min(md.m_numStarts, MOST_STARTS); ++i) { // all of them, for the picture of the map (manyplaces.ts)
    const startingCamName = format('Player_%d_Start', i + 1) // start pos waypoints are 1-based
    md.m_waypoints.set(startingCamName, mdr.m_waypoints[i]!.clone())
  }

  for (const it of mdr.m_supplyPositions) {
    md.m_supplyPositions.unshift(it.clone())
  }

  for (const it of mdr.m_techPositions) {
    md.m_techPositions.unshift(it.clone())
  }

  if (G.TheMapCache && md.m_displayName !== '') {
    const lowerName = toLower(name)
    G.TheMapCache.set(lowerName, md) // md ends here, so it is not copied
  }
}
theTypeTable.MapCache = parseMapCacheDefinition
