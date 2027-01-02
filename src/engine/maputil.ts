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

// Translated to TypeScript and changed: MapUtil.h and MapUtil.cpp.
//
// The reference reads each MapCache.ini once and finds a map also by a part of its path. This is Electronic Arts' way, with the reference's repairs: a file that cannot be read as a map is
// passed over, and a missing MapCache.ini is no error. The rest of ParseSizeOnly behind its return, and with it m_data, is left out.

import {
  CRC, CachedFileInputStream, NAMEKEY, type ChunkInputStream, Coord3D, type DataChunkInfo, DataChunkInput, Dict, Dict_DataType, FileInfo, File_access, File_seekMode, G,
  GadgetListBoxAddEntryImage_GameWindow_Image_Int_Int_Int_Int_Bool_Color, GadgetListBoxAddEntryText, GadgetListBoxGetBottomVisibleEntry, GadgetListBoxGetColumnWidth,
  GadgetListBoxGetNumColumns, GadgetListBoxGetTopVisibleEntry, GadgetListBoxReset, GadgetListBoxSetItemData, GadgetListBoxSetSelected_GameWindow_Int_Int,
  GadgetListBoxSetTopVisibleEntry, GameMakeColor, type GameWindow, ICoord2D, INI, INILoadType, Image, ImageStatus, K_HEIGHT_MAP_VERSION_3, K_HEIGHT_MAP_VERSION_4,
  K_OBJECTS_VERSION_2, KindOfType, MAP_PREVIEW_DIR_PATH, MAP_XY_FACTOR, MAX_SLOTS, MapObject, ROWS, Region2D, Region3D, SkirmishBattleHonors, SlotState, TheKey_InitialCameraPosition,
  TheKey_mapName, TheKey_waypointID, AsciiStringToQuotedPrintable, compare, endsWithNoCase, format, insertFilename, ref, startsWithNoCase, toInt, toLower, translate_AsciiString,
  RTS, UnicodeStringToQuotedPrintable, partWidth, sizeOfPart, K_TRIGGERS_VERSION_2, K_TRIGGERS_VERSION_3, K_TRIGGERS_VERSION_4, type Limit, readLimit,
} from './all.ts'

const fround = Math.fround

const mapExtension = '.map'

/** A std::map is walked in the order of its keys. */
const inOrder = <T>(map: Map<string, T>): [string, T][] => [...map].sort(([a], [b]) => compare(a, b))

export class TechAndSupplyImages {
  m_techPosList: ICoord2D[] = []
  m_supplyPosList: ICoord2D[] = []
}

/** This matches the windows timestamp. */
export class WinTimeStamp {
  m_lowTimeStamp: number = 0
  m_highTimeStamp: number = 0
  set(that: WinTimeStamp): this { this.m_lowTimeStamp = that.m_lowTimeStamp; this.m_highTimeStamp = that.m_highTimeStamp; return this }
}

/** A std::map: whoever walks it sorts the keys. */
export class WaypointMap extends Map<string, Coord3D> {
  /** the number of multiplayer start spots found */
  m_numStartSpots: number = 0

  update(): void {
    const { m_waypoints } = MapUtilFile
    if (!m_waypoints) {
      this.m_numStartSpots = 1
      return
    }

    this.clear()

    let startingCamName = G.TheNameKeyGenerator!.keyToName(TheKey_InitialCameraPosition.key())

    let it = m_waypoints.get(startingCamName)
    if (it) this.set(startingCamName, it.clone())

    this.m_numStartSpots = 0
    for (let i = 0; i < MAX_SLOTS; ++i) {
      startingCamName = format('Player_%d_Start', i + 1) // start pos waypoints are 1-based
      it = m_waypoints.get(startingCamName)
      if (!it) break
      this.set(startingCamName, it.clone())
      ++this.m_numStartSpots
    }

    this.m_numStartSpots = Math.max(1, this.m_numStartSpots)
  }
}

/** The variables of the file. */
export const MapUtilFile = {
  /** Height map width. */
  m_width: 0,
  /** Height map height (y size of array). */
  m_height: 0,
  /** Non-playable border area. */
  m_borderSize: 0,
  /** All the boundaries we use for the map */
  m_boundaries: [] as ICoord2D[],
  worldDict: new Dict(),

  m_waypoints: null as WaypointMap | null,
  m_supplyPositions: [] as Coord3D[],
  m_techPositions: [] as Coord3D[],

  m_mapDX: 0,
  m_mapDY: 0,

  /** Not in the C++: the maps that come with this program (tools/maps.ts), by the names of their folders. Each has a MapCache.ini of its own beside it. */
  m_ownMaps: [] as string[],
  /** Earlier files of them, for recordings that were made on one: folders by the name of the map, the hour until which it was that file (UTC), and the sum that a recording has of it, as in "Meridian 2027-01-02T05 CE6AB832". No menu shows them. */
  m_oldMaps: [] as string[],
  /** And those of the pack that is played */
  m_mapsOfPack: [] as string[],
  /** Not in the C++: somebody reads hundreds of new maps, which takes minutes, and wants to hear how far it has come. */
  onNewMap: (_read: number, _all: number): void => {},
}

const isOneOf = (names: readonly string[], path: string): boolean => names.some(name => startsWithNoCase(path, `Maps\\${name}\\`))
export const isMapOfPack = (path: string): boolean => isOneOf(MapUtilFile.m_mapsOfPack, path)
export const isOwnMap = (path: string): boolean => isOneOf(MapUtilFile.m_ownMaps, path) || isMapOfPack(path)

/**
 * The file that a game was played on, where the map has another one by now and the earlier one is here: else the same path. `sum` is what the recording has of it, and `began` its first second. Recordings of matches that a machine has
 * played had no sum, 0, until that day, and no time either, which is 0 too and so before it. Others without a sum go by their time.
 */
export function fileOfGame(map: string, sum: number, began: number): string {
  if (!isOneOf(MapUtilFile.m_ownMaps, map) || sum !== 0 && G.TheMapCache!.findMap(map)?.m_CRC === sum) return map
  const earlier = MapUtilFile.m_oldMaps.map(folder => ({ folder, parts: /^(.*) (\S+) ([0-9A-F]{8})$/.exec(folder) })).filter(({ parts }) => parts && startsWithNoCase(map, `Maps\\${parts[1]!}\\`))
    .map(({ folder, parts }) => ({ folder, until: Date.parse(`${parts![2]!}:00Z`), sum: parseInt(parts![3]!, 16) })).sort((a, b) => a.until - b.until)
  const old = earlier.find(one => sum === 0 ? began * 1000 < one.until : one.sum === sum)
  return old ? `Maps\\${old.folder}\\${old.folder}.map` : map
}

/** What one machine has to have the same as another: the map, and the rules that lie beside it (GameLogic.loadMapINI). The original compares the map alone. Empty when it is not there. */
export function sumOfMap(map: string): string {
  const md = G.TheMapCache!.findMap(map)
  const folder = map.slice(0, map.lastIndexOf('\\') + 1)
  return md ? [md.m_CRC, ...['map.ini', 'solo.ini'].map(name => calcCRC('', folder + name))].map(sum => sum >>> 0).join(' ') : ''
}

function calcCRC(dirName: string, fname: string): number {
  const theCRC = new CRC()
  theCRC.clear()

  const fp = G.TheFileSystem!.openFile(fname, File_access.READ)
  if (!fp) return 0

  const buf = new Uint8Array(4096)
  let num: number
  while ((num = fp.read(buf, 4096)) > 0) theCRC.computeCRC(buf, num)

  fp.close()

  return theCRC.get()
}

/** Of the reference: what the parsers need to see that a chunk is not longer than the rest of the file. */
interface MapLoadStreamInfo {
  stream: ChunkInputStream
  size: number
  hasHeightMapData: boolean
}

function requireChunkFitsInStream(info: DataChunkInfo, userData: unknown): void {
  const streamInfo = userData as MapLoadStreamInfo
  const bytesLeft = Math.max(0, streamInfo.size - streamInfo.stream.tell())
  if (info.dataSize < 0 || info.dataSize > bytesLeft) throw new Error('ERROR_CORRUPT_FILE_FORMAT')
}

function ParseObjectDataChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
  requireChunkFitsInStream(info, userData)
  const readDict = info.version >= K_OBJECTS_VERSION_2

  const loc = new Coord3D()
  loc.x = file.readReal()
  loc.y = file.readReal()
  loc.z = file.readReal()
  if (info.version <= K_OBJECTS_VERSION_2) loc.z = 0

  const angle = file.readReal()
  const flags = file.readInt()
  const name = file.readAsciiString()
  let d = new Dict()
  if (readDict) d = file.readDict()

  // create the map object
  const pThisOne = new MapObject(loc, name, angle, flags, d, G.TheThingFactory!.findTemplate(name, false))

  if (pThisOne.getProperties()!.getType(TheKey_waypointID.key()) === Dict_DataType.DICT_INT) {
    pThisOne.setIsWaypoint()

    // grab useful info
    MapUtilFile.m_waypoints!.set(pThisOne.getWaypointName(), loc.clone())
  } else if (pThisOne.getThingTemplate()?.isKindOf(KindOfType.KINDOF_TECH_BUILDING)) {
    MapUtilFile.m_techPositions.push(loc.clone())
  } else if (pThisOne.getThingTemplate()?.isKindOf(KindOfType.KINDOF_SUPPLY_SOURCE_ON_PREVIEW)) {
    MapUtilFile.m_supplyPositions.push(loc.clone())
  }

  pThisOne.destroy()
  return true
}

function ParseObjectsDataChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
  requireChunkFitsInStream(info, userData)
  file.m_currentObject = null
  file.registerParser('Object', info.label, ParseObjectDataChunk)
  return file.parse(userData)
}

function ParseWorldDictDataChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
  requireChunkFitsInStream(info, userData)
  MapUtilFile.worldDict = file.readDict()
  return true
}

function ParseSizeOnly(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
  requireChunkFitsInStream(info, userData)
  let headerInts = 2
  if (info.version >= K_HEIGHT_MAP_VERSION_3) ++headerInts
  if (info.version >= K_HEIGHT_MAP_VERSION_4) ++headerInts
  if (info.dataSize < headerInts * 4) throw new Error('ERROR_CORRUPT_FILE_FORMAT')

  MapUtilFile.m_width = file.readInt()
  MapUtilFile.m_height = file.readInt()
  if (info.version >= K_HEIGHT_MAP_VERSION_3) MapUtilFile.m_borderSize = file.readInt()
  else MapUtilFile.m_borderSize = 0

  if (info.version >= K_HEIGHT_MAP_VERSION_4) {
    const numBorders = file.readInt()
    if (numBorders < 0 || numBorders > Math.floor(file.getChunkDataSizeLeft() / 8)) throw new Error('ERROR_CORRUPT_FILE_FORMAT')
    MapUtilFile.m_boundaries = []
    for (let i = 0; i < numBorders; ++i) {
      const boundary = new ICoord2D()
      boundary.x = file.readInt()
      boundary.y = file.readInt()
      MapUtilFile.m_boundaries.push(boundary)
    }
  }
  ;(userData as MapLoadStreamInfo).hasHeightMapData = true
  return true
}

function ParseSizeOnlyInChunk(file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean {
  return ParseSizeOnly(file, info, userData)
}

function loadMap(filename: string): boolean {
  const fileStrm = new CachedFileInputStream()
  if (!fileStrm.open(filename)) return false

  const pStrm: ChunkInputStream = fileStrm
  const file = new DataChunkInput(pStrm)

  MapUtilFile.m_waypoints = new WaypointMap()

  file.registerParser('HeightMapData', '', ParseSizeOnlyInChunk)
  file.registerParser('WorldInfo', '', ParseWorldDictDataChunk)
  file.registerParser('ObjectsList', '', ParseObjectsDataChunk)
  const streamInfo: MapLoadStreamInfo = { stream: pStrm, size: fileStrm.m_size, hasHeightMapData: false }
  if (!file.parse(streamInfo) || !streamInfo.hasHeightMapData) throw new Error('ERROR_CORRUPT_FILE_FORMAT')

  MapUtilFile.m_mapDX = (MapUtilFile.m_width - 2 * MapUtilFile.m_borderSize) | 0
  MapUtilFile.m_mapDY = (MapUtilFile.m_height - 2 * MapUtilFile.m_borderSize) | 0

  return true
}

/**
 * Not in the C++: for each start of a map the team to which it belongs when so many play against each other, from 0 on: those who stand beside each other. Our own maps say it among their own values, as teams4 = '1 2, 3 4, 5 6, 7 8'
 * (docs/maps.md). On others it goes by the numbers.
 */
export function teamsOfMap(map: string, teams: number): number[] {
  const starts = G.TheMapCache!.findMap(map)?.m_numStarts ?? 0, before = MapUtilFile.worldDict, stream = new CachedFileInputStream()
  let sides: string[] = []
  try {
    if (stream.open(map)) {
      const file = new DataChunkInput(stream)
      file.registerParser('WorldInfo', '', ParseWorldDictDataChunk)
      file.parse({ stream, size: stream.m_size, hasHeightMapData: false } satisfies MapLoadStreamInfo)
      sides = MapUtilFile.worldDict.getAsciiString(NAMEKEY(`teams${teams}`), ref(false)).split(',')
    }
  } catch (error) {
    console.warn(`${map} says nothing of its teams:`, error)
  }
  MapUtilFile.worldDict = before
  const of = new Map(sides.flatMap((side, team) => side.trim().split(' ').map(number => [Number(number) - 1, team] as const)))
  return Array.from({ length: starts }, (_, i) => (sides.length === teams ? of.get(i) : undefined) ?? Math.floor(i * teams / starts))
}

let limited = { map: '', CRC: 0, limits: [] as readonly Limit[] }
/** Not in the C++: what the places of a map limit, by the names of its areas (docs/maps.md). Of the map that was asked for last it is known already. */
export function limitsOfMap(map: string): readonly Limit[] {
  const CRC = G.TheMapCache!.findMap(map)?.m_CRC ?? 0, stream = new CachedFileInputStream(), limits: Limit[] = []
  if (limited.map === map && limited.CRC === CRC) return limited.limits
  try {
    if (stream.open(map)) {
      const file = new DataChunkInput(stream)
      file.registerParser('PolygonTriggers', '', (_, { version }) => {
        for (let count = file.readInt(); count > 0 && !file.atEndOfFile(); count--) {
          const limit = readLimit(file.readAsciiString())
          if (limit) limits.push(limit)
          if (version >= K_TRIGGERS_VERSION_4) file.readAsciiString()
          file.readInt()
          if (version >= K_TRIGGERS_VERSION_2) file.readByte()
          if (version >= K_TRIGGERS_VERSION_3) (file.readByte(), file.readInt())
          for (let n = Math.min(file.readInt(), Math.ceil(file.bytesLeft() / 12)) * 3; n > 0; n--) file.readInt()
        }
        return true
      })
      file.parse({ stream, size: stream.m_size, hasHeightMapData: false } satisfies MapLoadStreamInfo)
    }
  } catch (error) {
    console.warn(`${map} says nothing of its places:`, error)
  }
  limited = { map, CRC, limits }
  return limits
}

function resetMap(): void {
  MapUtilFile.m_waypoints = null
  MapUtilFile.m_techPositions = []
  MapUtilFile.m_supplyPositions = []
  MapUtilFile.m_width = 0
  MapUtilFile.m_height = 0
  MapUtilFile.m_borderSize = 0
  MapUtilFile.m_mapDX = 0
  MapUtilFile.m_mapDY = 0
  MapUtilFile.m_boundaries = []
}

function getExtent(extent: Region3D): void {
  extent.lo.x = 0
  extent.lo.y = 0

  // Note - m_mapDX & Y are the number of height map grids wide, so we have to
  // multiply by the grid width.
  extent.hi.x = fround(fround(MapUtilFile.m_mapDX) * MAP_XY_FACTOR)
  extent.hi.y = fround(fround(MapUtilFile.m_mapDY) * MAP_XY_FACTOR)

  extent.lo.z = 0
  extent.hi.z = 0
}

export class MapMetaData {
  m_displayName: string = ''
  m_nameLookupTag: string = ''
  readonly m_extent = new Region3D()
  m_numPlayers: number = 0
  /** Not in the C++: how many starts it has, also where the engine has room for fewer players (many.ts). */
  m_numStarts: number = 0
  m_isMultiplayer: boolean = false

  m_isOfficial: boolean = false
  m_filesize: number = 0
  m_CRC: number = 0

  readonly m_timestamp = new WinTimeStamp()

  readonly m_waypoints = new WaypointMap()
  m_supplyPositions: Coord3D[] = []
  m_techPositions: Coord3D[] = []
}

/** A std::map: whoever walks it sorts the keys. */
export class MapCache extends Map<string, MapMetaData> {
  static readonly m_mapCacheName = 'MapCache.ini'
  m_seen: Map<string, boolean> = new Map()
  m_allowedMaps: Set<string> = new Set()

  getMapDir(): string { return 'Maps' }
  getUserMapDir(): string { return G.TheWritableGlobalData!.getPath_UserData() + this.getMapDir() }
  getMapExtension(): string { return 'map' }

  writeCacheINI(userDir: boolean): void {
    let mapDir: string
    if (!userDir || G.TheWritableGlobalData!.m_buildMapCache) mapDir = this.getMapDir()
    else mapDir = this.getUserMapDir()

    const filepath = `${mapDir}\\${MapCache.m_mapCacheName}`

    G.TheFileSystem!.createDirectory(mapDir)

    const fp = G.TheLocalFileSystem!.openFile(filepath, File_access.WRITE | File_access.CREATE | File_access.TEXT) // fopen
    if (fp === null) return
    let text = format('; FILE: %s /////////////////////////////////////////////////////////////\n', filepath)
    text += '; This INI file is auto-generated - do not modify\n'
    text += '; /////////////////////////////////////////////////////////////////////////////\n'
    mapDir = toLower(mapDir)

    for (const [name, md] of inOrder(this)) {
      if (startsWithNoCase(name, mapDir)) {
        text += format('\nMapCache %s\n', AsciiStringToQuotedPrintable(name))
        text += format('  fileSize = %u\n', md.m_filesize)
        text += format('  fileCRC = %u\n', md.m_CRC)
        text += format('  timestampLo = %d\n', md.m_timestamp.m_lowTimeStamp)
        text += format('  timestampHi = %d\n', md.m_timestamp.m_highTimeStamp)
        text += format('  isOfficial = %s\n', md.m_isOfficial ? 'yes' : 'no')

        text += format('  isMultiplayer = %s\n', md.m_isMultiplayer ? 'yes' : 'no')
        text += format('  numPlayers = %d\n', Math.max(md.m_numPlayers, md.m_numStarts))

        text += format('  extentMin = X:%2.2f Y:%2.2f Z:%2.2f\n', md.m_extent.lo.x, md.m_extent.lo.y, md.m_extent.lo.z)
        text += format('  extentMax = X:%2.2f Y:%2.2f Z:%2.2f\n', md.m_extent.hi.x, md.m_extent.hi.y, md.m_extent.hi.z)

        // the mapcache.ini should not contain localized data... using the lookup tag instead
        text += RTS.GENERALS ? format('  displayName = %s\n', UnicodeStringToQuotedPrintable(md.m_displayName)) : format('  nameLookupTag = %s\n', md.m_nameLookupTag)

        for (const [waypoint, pos] of inOrder(md.m_waypoints)) text += format('  %s = X:%2.2f Y:%2.2f Z:%2.2f\n', waypoint, pos.x, pos.y, pos.z)
        for (const pos of md.m_techPositions) text += format('  techPosition = X:%2.2f Y:%2.2f Z:%2.2f\n', pos.x, pos.y, pos.z)
        for (const pos of md.m_supplyPositions) text += format('  supplyPosition = X:%2.2f Y:%2.2f Z:%2.2f\n', pos.x, pos.y, pos.z)
        text += 'END\n\n'
      }
    }

    fp.write(Uint8Array.from(text, c => c.charCodeAt(0)), text.length)
    fp.close()
  }

  updateCache(): void {
    G.TheFileSystem!.createDirectory(this.getUserMapDir())

    if (this.loadUserMaps()) this.writeCacheINI(true)
    this.loadStandardMaps() // we shall overwrite info from matching user maps to prevent munkees from getting rowdy :)
  }

  clearUnseenMaps(dirName: string): boolean {
    dirName = toLower(dirName)
    let erasedSomething = false

    for (const [mapName, seen] of this.m_seen) {
      if (seen === false && startsWithNoCase(mapName, dirName)) {
        // not seen in the dir - clear it out.
        this.delete(mapName)
        erasedSomething = true
      }
    }
    return erasedSomething
  }

  loadStandardMaps(): void {
    const ini = new INI()
    const fname = format('%s\\%s', this.getMapDir(), MapCache.m_mapCacheName)
    const fp = G.TheFileSystem!.openFile(fname, File_access.READ)
    if (fp !== null) {
      fp.close()
      ini.load(fname, INILoadType.INI_LOAD_OVERWRITE, null)
    }
    for (const name of MapUtilFile.m_ownMaps) {
      ini.load(`${this.getMapDir()}\\${name}\\${MapCache.m_mapCacheName}`, INILoadType.INI_LOAD_OVERWRITE, null)
      // The name as it is written, in place of the file's in lower case.
      const md = this.findMap(`${this.getMapDir()}\\${name}\\${name}${mapExtension}`)
      if (md) md.m_displayName = name + md.m_displayName.slice(md.m_displayName.lastIndexOf(' ('))
    }
  }

  /** Not in the C++: an earlier file of one of our maps, which only a recording asks for. */
  loadOldMap(map: string): void { new INI().load(map.slice(0, map.lastIndexOf('\\') + 1) + MapCache.m_mapCacheName, INILoadType.INI_LOAD_OVERWRITE, null) }

  /** returns true if we needed to (re)parse a map */
  loadUserMaps(): boolean {
    const { m_buildMapCache } = G.TheWritableGlobalData!
    // Read in map list from disk
    let mapDir: string
    if (m_buildMapCache) {
      mapDir = this.getMapDir()
    } else {
      mapDir = this.getUserMapDir()

      const ini = new INI()
      const fname = format('%s\\%s', mapDir, MapCache.m_mapCacheName)
      const fp = G.TheFileSystem!.openFile(fname, File_access.READ)
      if (fp) {
        fp.close()
        ini.load(fname, INILoadType.INI_LOAD_OVERWRITE, null)
      }
    }

    // mark all as unseen
    this.m_seen.clear()
    for (const name of this.keys()) this.m_seen.set(name, false)

    const filenameList: string[] = []
    let parsedAMap = false

    G.TheFileSystem!.getFileListInDirectory(`${mapDir}\\`, `*.${this.getMapExtension()}`, filenameList, true)

    for (const [i, iter] of filenameList.entries()) {
      const fileInfo = new FileInfo()
      const tempfilename = toLower(iter)

      const s = tempfilename.lastIndexOf('\\')
      if (s < 0) continue

      const fname = tempfilename.slice(s + 1, -mapExtension.length)
      const endingStr = `${fname}\\${fname}${mapExtension}`

      if (m_buildMapCache && this.m_allowedMaps.size !== 0 && !this.m_allowedMaps.has(fname)) continue
      // else it is in the wrong spot
      if (!endsWithNoCase(tempfilename, endingStr)) continue

      // the reference asks for the name as the file has it, for a disk that tells upper from lower case
      if (G.TheFileSystem!.getFileInfo(iter, fileInfo)) {
        this.m_seen.set(tempfilename, true)
        if (!this.addMap(mapDir, iter, fileInfo, m_buildMapCache)) continue
        parsedAMap = true
        MapUtilFile.onNewMap(i + 1, filenameList.length)
      }
    }

    // clean out unseen maps
    if (this.clearUnseenMaps(mapDir)) return true

    return parsedAMap
  }

  /** returns true if it had to (re)parse the map */
  addMap(dirName: string, fname: string, fileInfo: FileInfo | null, isOfficial: boolean): boolean {
    if (fileInfo === null) return false

    const lowerFname = toLower(fname)
    const it = this.get(lowerFname)

    const filesize = fileInfo.sizeLow >>> 0

    if (it) {
      // Found the map in our cache.  Check to see if it has changed.
      // A page with room for eight has written down no more starts than that.
      const lacksStarts = it.m_numPlayers > ROWS && !it.m_waypoints.get(`Player_${ROWS + 1}_Start`)?.length()
      if (it.m_filesize === filesize && it.m_CRC !== 0 && !lacksStarts) {
        if (RTS.GENERALS) return false
        // Force a lookup so that we don't display the English localization in all builds.
        if (it.m_nameLookupTag === '') {
          // unofficial maps or maps without names
          it.m_displayName = translate_AsciiString(fname.slice(fname.lastIndexOf('\\') + 1))
        } else {
          // official maps with name tags. The tag of a map with texts of its own is MISSING here, since its map.str is not loaded.
          it.m_displayName = G.TheGameText!.fetch(it.m_nameLookupTag)
        }
        if (it.m_numPlayers >= 2) it.m_displayName += format(' (%d)', it.m_numStarts)
        return false // OK, it checks out.
      }
    }

    let mapLoaded = false
    try {
      mapLoaded = loadMap(fname) // Just load for querying the data, since we aren't playing this map.
    } catch (e) {
      console.warn(`${fname} is not listed:`, e) // One bad file among the player's maps does not stop the game.
    }
    if (!mapLoaded) {
      resetMap()
      if (it) this.m_seen.set(lowerFname, false)
      return false
    }

    // The map is now loaded.  Pick out what we need.
    const md = new MapMetaData()
    md.m_filesize = filesize
    md.m_isOfficial = isOfficial
    md.m_waypoints.update()
    md.m_numPlayers = md.m_waypoints.m_numStartSpots
    while (MapUtilFile.m_waypoints?.has(`Player_${md.m_numStarts + 1}_Start`)) ++md.m_numStarts
    md.m_isMultiplayer = md.m_numPlayers >= 2
    md.m_timestamp.m_highTimeStamp = fileInfo.timestampHigh >>> 0
    md.m_timestamp.m_lowTimeStamp = fileInfo.timestampLow >>> 0
    md.m_supplyPositions = MapUtilFile.m_supplyPositions.map(pos => pos.clone())
    md.m_techPositions = MapUtilFile.m_techPositions.map(pos => pos.clone())
    md.m_CRC = calcCRC(dirName, fname)

    const exists = ref(false)
    const munkee = MapUtilFile.worldDict.getAsciiString(TheKey_mapName.key(), exists)
    md.m_nameLookupTag = munkee
    if (!exists.value || munkee === '') {
      md.m_displayName = translate_AsciiString(fname.slice(fname.lastIndexOf('\\') + 1))
    } else {
      // fname begins with dirName already, so this file is never found and the text is MISSING
      const stringFileName = `${format('%s\\%s', dirName, fname).slice(0, -4)}\\map.str`
      G.TheGameText!.initMapStringFile(stringFileName)
      md.m_displayName = G.TheGameText!.fetch(munkee)
    }
    if (md.m_numPlayers >= 2) md.m_displayName += format(' (%d)', md.m_numStarts)
    G.TheGameText!.reset()

    getExtent(md.m_extent)

    this.set(lowerFname, md) // md ends here, so it is not copied

    resetMap()

    return true
  }

  findMap(mapName: string): MapMetaData | null { return this.get(toLower(mapName)) ?? null }
}

export function WouldMapTransfer(mapName: string): boolean {
  return startsWithNoCase(mapName, G.TheMapCache!.getUserMapDir())
}

/** Load the listbox with all the map files available to play. Return the selected index */
export function populateMapListboxNoReset(listbox: GameWindow | null, useSystemMaps: boolean, isMultiplayer: boolean, mapToSelect = ''): number {
  if (!G.TheMapCache) return -1

  if (!listbox) return -1

  const numColumns = GadgetListBoxGetNumColumns(listbox)
  let easyImage: Image | null = null
  let mediumImage: Image | null = null
  let brutalImage: Image | null = null
  let maxBrutalImage: Image | null = null
  let battleHonors: SkirmishBattleHonors | null = null
  let w = 10
  let h = 10
  if (numColumns > 1) {
    easyImage = G.TheMappedImageCollection!.findImageByName('Star-Bronze')
    mediumImage = G.TheMappedImageCollection!.findImageByName('Star-Silver')
    brutalImage = G.TheMappedImageCollection!.findImageByName('Star-Gold')
    maxBrutalImage = G.TheMappedImageCollection!.findImageByName('RedYell_Star')
    battleHonors = new SkirmishBattleHonors()

    w = brutalImage ? partWidth(brutalImage) : sizeOfPart(10)
    w = Math.min(GadgetListBoxGetColumnWidth(listbox, 0), w)
    h = w
  }

  const color = GameMakeColor(255, 255, 255, 255)

  let selectionIndex = 0 // always select *something*

  let mapDir: string
  if (useSystemMaps) mapDir = G.TheMapCache.getMapDir()
  else mapDir = G.TheWritableGlobalData!.getPath_UserData() + G.TheMapCache.getMapDir()
  mapDir = toLower(mapDir)

  const maps = inOrder(G.TheMapCache)
  let numMapsListed = 0
  let curNumPlayersInMap = 0

  while (numMapsListed < G.TheMapCache.size) {
    // the names, without regard to upper and lower case: of two that differ in nothing else only the first is listed
    const tempCache: string[] = []
    const filenameMap = new Map<string, string>()
    for (const [name, md] of maps) {
      if (Math.max(md.m_numPlayers, md.m_numStarts) === curNumPlayersInMap) { // m_numPlayers ends at 8, also where 64 can begin.
        insertFilename(tempCache, md.m_displayName)
        filenameMap.set(md.m_displayName, name)
        ++numMapsListed
      }
    }

    for (const tempit of tempCache) {
      const asciiMapName = filenameMap.get(tempit)!
      const md = G.TheMapCache.get(asciiMapName)!

      //Patch 1.03 -- Purposely filter out these broken maps that exist in Generals.
      if (!RTS.GENERALS && (asciiMapName === 'maps\\armored fury\\armored fury.map' || asciiMapName === 'maps\\scorched earth\\scorched earth.map')) continue

      if (startsWithNoCase(asciiMapName, mapDir) && isMultiplayer === md.m_isMultiplayer && md.m_displayName !== '' && !isOneOf(MapUtilFile.m_oldMaps, asciiMapName)) {
        const mapDisplayName = md.m_displayName
        let index = -1
        let imageItemData = -1
        if (numColumns > 1 && md.m_isMultiplayer) {
          const numEasy = battleHonors!.getEnduranceMedal(asciiMapName, SlotState.SLOT_EASY_AI)
          const numMedium = battleHonors!.getEnduranceMedal(asciiMapName, SlotState.SLOT_MED_AI)
          const numBrutal = battleHonors!.getEnduranceMedal(asciiMapName, SlotState.SLOT_BRUTAL_AI)
          let image: Image | null
          if (numBrutal) {
            const maxBrutalSlots = md.m_numPlayers - 1
            if (!RTS.GENERALS && numBrutal === maxBrutalSlots) {
              image = maxBrutalImage
              imageItemData = 4
            } else {
              image = brutalImage
              imageItemData = 3
            }
          } else if (numMedium) {
            imageItemData = 2
            image = mediumImage
          } else if (numEasy) {
            imageItemData = 1
            image = easyImage
          } else {
            imageItemData = 0
            image = null
          }
          index = GadgetListBoxAddEntryImage_GameWindow_Image_Int_Int_Int_Int_Bool_Color(listbox, image, index, 0, w, h, true)
        }
        index = GadgetListBoxAddEntryText(listbox, mapDisplayName, color, index, numColumns - 1)

        if (asciiMapName === mapToSelect) selectionIndex = index

        GadgetListBoxSetItemData(listbox, asciiMapName, index)

        if (numColumns > 1) GadgetListBoxSetItemData(listbox, imageItemData, index, 1)
      }
    }

    ++curNumPlayersInMap
  }

  battleHonors?.destroy()

  GadgetListBoxSetSelected_GameWindow_Int_Int(listbox, [selectionIndex], 1)
  if (selectionIndex >= 0) {
    const topIndex = GadgetListBoxGetTopVisibleEntry(listbox)
    const bottomIndex = GadgetListBoxGetBottomVisibleEntry(listbox)
    const rowsOnScreen = bottomIndex - topIndex

    if (selectionIndex >= bottomIndex) {
      //The trouble is that rowsonscreen/2 can be zero if bottom is 1 and top is zero
      const newTop = Math.max(0, selectionIndex - Math.max(1, Math.trunc(rowsOnScreen / 2)))
      GadgetListBoxSetTopVisibleEntry(listbox, newTop)
    }
  }
  return selectionIndex
}

/** Load the listbox with all the map files available to play. Return the selected index */
export function populateMapListbox(listbox: GameWindow | null, useSystemMaps: boolean, isMultiplayer: boolean, mapToSelect = ''): number {
  if (!G.TheMapCache) return -1

  if (!listbox) return -1

  // reset the listbox content
  GadgetListBoxReset(listbox)

  return populateMapListboxNoReset(listbox, useSystemMaps, isMultiplayer, mapToSelect)
}

/** Validate a map */
export function isValidMap(mapName: string, isMultiplayer: boolean): boolean {
  if (!G.TheMapCache || mapName === '') return false
  G.TheMapCache.updateCache()

  const it = G.TheMapCache.get(toLower(mapName))
  return it !== undefined && isMultiplayer === it.m_isMultiplayer
}

/** Find a valid map */
export function getDefaultMap(isMultiplayer: boolean): string {
  if (!G.TheMapCache) return ''
  G.TheMapCache.updateCache()

  for (const [name, md] of inOrder(G.TheMapCache)) {
    if (isMultiplayer === md.m_isMultiplayer) return name
  }

  return ''
}

/** Embed the pristine map into the xfer stream */
function copyFromBigToDir(infile: string, outfile: string): void {
  // open the map file
  const file = G.TheFileSystem!.openFile(infile, File_access.READ | File_access.BINARY)
  if (file === null) throw new Error('SC_INVALID_DATA')

  // how big is the map file
  const fileSize = file.seek(0, File_seekMode.END)

  // rewind to beginning of file
  file.seek(0, File_seekMode.START)

  // copy the file to the buffer
  const buffer = new Uint8Array(fileSize)
  if (file.read(buffer, fileSize) < fileSize) throw new Error('SC_INVALID_DATA')
  // close the BIG file
  file.close()

  const filenew = G.TheFileSystem!.openFile(outfile, File_access.WRITE | File_access.CREATE | File_access.BINARY)

  if (!filenew || filenew.write(buffer, fileSize) < fileSize) throw new Error('SC_INVALID_DATA')

  filenew.close()
}

export function getMapPreviewImage(mapName: string): Image | null {
  if (!G.TheWritableGlobalData) return null
  const name = mapName.slice(0, -4) // .map
  const tgaName = `${name}.tga`

  const portableName = G.TheGameState!.realMapPathToPortableMapPath(name)
  const tempName = portableName.replace(/[\\:]/g, '_')

  // copy file over
  // copy source tgaName, to name

  let image = G.TheMappedImageCollection!.findImageByName(tempName)
  if (!image) {
    if (!G.TheFileSystem!.doesFileExist(tgaName)) return null
    const mapPreviewDir = format(MAP_PREVIEW_DIR_PATH, G.TheWritableGlobalData.getPath_UserData())
    G.TheFileSystem!.createDirectory(mapPreviewDir)

    try {
      copyFromBigToDir(tgaName, `${mapPreviewDir}${tempName}.tga`)
    } catch {
      return null // no rethrow
    }

    image = new Image()
    image.setName(tempName)
    image.setFilename(`${tempName}.tga`)
    image.setStatus(ImageStatus.IMAGE_STATUS_NONE)
    const uv = new Region2D()
    uv.hi.x = 1
    uv.hi.y = 1
    uv.lo.x = 0
    uv.lo.y = 0
    image.setUV(uv)
    image.setTextureHeight(128)
    image.setTextureWidth(128)
    G.TheMappedImageCollection!.addImage(image)
  }

  return image
}

export function findDrawPositions(startX: number, startY: number, width: number, height: number, extent: Region3D, ul: ICoord2D, lr: ICoord2D): void {
  const ratioWidth = fround(extent.width() / fround(width))
  const ratioHeight = fround(extent.height() / fround(height))

  if (ratioWidth >= ratioHeight) {
    const radarX = fround(extent.width() / ratioWidth)
    const radarY = fround(extent.height() / ratioWidth)
    ul.x = 0
    ul.y = toInt(fround(fround(fround(height) - radarY) / 2))
    lr.x = toInt(radarX)
    lr.y = (height - ul.y) | 0
  } else {
    const radarX = fround(extent.width() / ratioHeight)
    const radarY = fround(extent.height() / ratioHeight)
    ul.x = toInt(fround(fround(fround(width) - radarX) / 2))
    ul.y = 0
    lr.x = (width - ul.x) | 0
    lr.y = toInt(radarY)
  }

  // make them pixel positions
  ul.x = (ul.x + startX) | 0
  ul.y = (ul.y + startY) | 0
  lr.x = (lr.x + startX) | 0
  lr.y = (lr.y + startY) | 0
}
