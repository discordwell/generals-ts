// What a player opens that somebody else has made: whatever a file says of itself, it is read to its end, or it is not taken. None of these may take longer than a moment or more memory than the file is worth.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { standIn } from '../judge/stand-in.ts'
import { KeptFiles } from '../src/browser/stored.ts'
import {
  CachedFileInputStream, Coord3D, CountermeasuresBehaviorModuleData, DataChunkInput, DataChunkOutput, Dict, Drawable, FindPositionOptions, G, GameState, GameStateMap, GenerateMinefieldBehavior, GeometryInfo, GeometryType, INI, KindOfType, MapObject, Matrix3D, MultiIniFieldParse, NameKeyGenerator, Object as Thing, ParticleUplinkCannonUpdateModuleData, PartitionManager, Pathfinder, PolygonTrigger, RailroadBehavior, SaveGameInfo, SidesList, SnapshotType, SnowManager, StructureCollapseUpdate, TerrainLogic, W3DLaserDrawModuleData, W3DMainMenuButtonDropShadowDraw, W3DRopeDraw, W3DSupplyDraw, W3DView, WaterTracksRenderSystem, WaveGuideUpdate, WIN_STATUS_ENABLED, type GameWindow, type WinInstanceData, type Waypoint, WaypointID, Win32BIGFileSystem, WorldHeightMap,
  XferDisk, XferLoad, aroundTrack, normalizeAngle, populateRandomSideAndColor, ref,
} from '../src/engine/all.ts'
import { CompressionManager, LARGEST_UNPACKED } from '../src/formats/compression.ts'
import { ChunkLoadClass, MemoryFile } from '../src/formats/chunkio.ts'
import { getCSFInfo, parseCSF, StringInfo } from '../src/formats/csf.ts'
import { DDSFileClass } from '../src/formats/dds.ts'
import { Targa, TGAF_IMAGE, TGAERR_NOTSUPPORTED } from '../src/formats/tga.ts'
import { parseWav } from '../src/formats/wav.ts'
import { Load_Mesh } from '../src/formats/w3d.ts'
import { crc32, readZip, through } from '../src/formats/zip.ts'

G.TheNameKeyGenerator = new NameKeyGenerator()
G.TheNameKeyGenerator.init()
G.TheThingFactory = standIn<typeof G.TheThingFactory>({ findTemplate: () => null })
G.TheWritableGlobalData = standIn<typeof G.TheWritableGlobalData>({ m_waterExtentX: 0, m_waterExtentY: 0 })
const sides = (G.TheSidesList = new SidesList())

const MANY = 0x7fffffff

/** A file of chunks, as the map editor writes it. */
function fileOf(write: (out: DataChunkOutput, chunk: (name: string, version: number, content: () => void) => void) => void): CachedFileInputStream {
  const parts: Uint8Array[] = []
  const out = new DataChunkOutput({ write: (data, length) => (parts.push(data.slice(0, length)), length) })
  write(out, (name, version, content) => {
    out.openDataChunk(name, version)
    content()
    out.closeDataChunk()
  })
  out.destroy()
  return streamOf(Buffer.concat(parts))
}
function streamOf(bytes: Uint8Array): CachedFileInputStream {
  const file = new CachedFileInputStream()
  file.m_buffer = bytes
  file.m_size = bytes.length
  return file
}
/** The ground of 8 by 8 cells, and what follows it */
const ground = (out: DataChunkOutput, chunk: Parameters<Parameters<typeof fileOf>[0]>[1], borders = [[8, 8]], count = borders.length): void => chunk('HeightMapData', 4, () => {
  for (const value of [8, 8, 0, count, ...borders.flat(), 64]) out.writeInt(value)
  out.writeArrayOfBytes(new Uint8Array(64), 64)
})

test('a file that promises more names than it has is read to its end', () => {
  const file = new DataChunkInput(streamOf(Buffer.concat([Buffer.from('CkMp'), Buffer.from(Int32Array.of(MANY).buffer)])))
  assert.equal(file.isValidFileType(), false)
  assert.equal(file.parse(), false)
})

test('a file with many names and many chunks is not searched from the front for each of them', () => {
  const COUNT = 60_000
  const start = performance.now()
  const stream = fileOf((out, chunk) => { for (let i = 0; i < COUNT; i++) chunk(`name ${i}`, 1, () => out.writeInt(i)) })
  const file = new DataChunkInput(stream), seen: number[] = []
  file.registerParser('name 0', '', inside => (seen.push(inside.readInt()), true))
  file.registerParser(`name ${COUNT - 1}`, '', inside => (seen.push(inside.readInt()), true))
  assert.equal(file.parse(), true)
  assert.deepEqual(seen, [0, COUNT - 1])
  assert.ok(performance.now() - start < 3000)
})

test('whoever registers his parser in each chunk of a kind is there once', () => {
  const file = new DataChunkInput(fileOf((_, chunk) => { for (let i = 0; i < 100; i++) chunk('ObjectsList', 3, () => {}) }))
  file.registerParser('ObjectsList', '', WorldHeightMap.ParseObjectsDataChunk)
  file.parse()
  let count = 0
  for (let it = file.m_parserList; it; it = it.next) count++
  assert.equal(count, 2)
})

test('lists of a map end with the file, and none is longer than that of any map by far', () => {
  const FEW = 9999
  const read = (name: string, version: number, parser: Parameters<DataChunkInput['registerParser']>[2], user: unknown, write: (out: DataChunkOutput) => void): void => {
    const file = new DataChunkInput(fileOf((out, chunk) => chunk(name, version, () => write(out))))
    file.registerParser(name, '', parser)
    file.parse(user)
  }
  read('PolygonTriggers', 4, PolygonTrigger.ParsePolygonTriggersDataChunk, null, out => out.writeInt(FEW))
  assert.equal(PolygonTrigger.getFirstPolygonTrigger(), null)
  assert.throws(() => read('PolygonTriggers', 4, PolygonTrigger.ParsePolygonTriggersDataChunk, null, out => out.writeInt(MANY)), /CORRUPT/)
  read('PolygonTriggers', 1, PolygonTrigger.ParsePolygonTriggersDataChunk, null, out => {
    out.writeInt(1)
    out.writeAsciiString('area')
    for (const value of [1, MANY, 10, 10, 0, 20, 20, 0]) out.writeInt(value)
  })
  assert.equal(PolygonTrigger.getFirstPolygonTrigger()!.getNumPoints(), 2)

  let ways = 0
  read('WaypointsList', 1, TerrainLogic.parseWaypointDataChunk, { parseWaypointData: TerrainLogic.prototype.parseWaypointData, getFirstWaypoint: () => null, addWaypointLink: () => void ways++ }, out => { for (const value of [MANY, 1, 2]) out.writeInt(value) })
  assert.equal(ways, 1)

  const buildings = (count: number) => (out: DataChunkOutput): void => { out.writeInt(1); out.writeDict(new Dict()); out.writeInt(count) }
  const teams = (count: number) => (out: DataChunkOutput): void => { out.writeInt(0); out.writeInt(count) }
  for (const list of [buildings, teams]) {
    read('SidesList', 3, SidesList.ParseSidesDataChunk, null, list(FEW))
    assert.ok(sides.getNumTeams() < 100)
    assert.throws(() => read('SidesList', 3, SidesList.ParseSidesDataChunk, null, list(MANY)), /CORRUPT/)
  }
})

test('what is played on is no more than the largest map has', () => {
  const read = (...of: [borders: number[][], count?: number]): WorldHeightMap => new WorldHeightMap(fileOf((out, chunk) => { ground(out, chunk, ...of); chunk('End', 1, () => out.writeInt(0)) }), true)
  assert.deepEqual(read([[8, 8], [-8, 0]]).getAllBoundaries().map(({ x, y }) => [x, y]), [[8, 8], [-8, 0]])
  for (const borders of [[[1_000_000, 8]], [[8, 1_000_000]], [[8192, 8192]]]) assert.throws(() => read(borders), /CORRUPT/)
  assert.throws(() => read([[8, 8]], MANY), /CORRUPT/)
})

test('things stand on the map or beside it, and nowhere else', () => {
  MapObject.TheMapObjectListPtr = null
  const places = [[10, 20], [Infinity, 20], [10, NaN], [1e30, 20], [10, -1e9], [-3000, 900_000]]
  new WorldHeightMap(fileOf((out, chunk) => {
    ground(out, chunk)
    chunk('ObjectsList', 3, () => {
      for (const [x, y] of places) {
        chunk('Object', 3, () => {
          for (const value of [x!, y!, 0, 1e30]) out.writeReal(value)
          out.writeInt(0)
          out.writeAsciiString('thing')
          out.writeDict(new Dict())
        })
      }
    })
    chunk('End', 1, () => out.writeInt(0))
  }), true)
  const there: number[][] = []
  for (let it = MapObject.getFirstMapObject(); it; it = it.getNext()) there.push([it.getLocation().x, it.getLocation().y, it.getAngle()])
  assert.deepEqual(there, [[10, 20, 0], [-3000, 900_000, 0]])
})

test('an angle that never comes back into the circle is none', () => {
  for (const angle of [NaN, Infinity, -Infinity, 1e30, -3e8]) assert.equal(normalizeAngle(angle), 0)
  assert.ok(Math.abs(normalizeAngle(7) - (7 - 2 * Math.PI)) < 1e-5)
})

test('a packed map that says it is larger than any map is not unpacked', () => {
  for (const size of [-1, LARGEST_UNPACKED + 1, MANY]) {
    const packed = Buffer.concat([Buffer.from('EAR\0'), Buffer.from(Int32Array.of(size).buffer), Buffer.alloc(64)])
    assert.ok(CompressionManager.isDataCompressed(packed, packed.length))
    G.TheFileSystem = standIn<typeof G.TheFileSystem>({ openFile: () => ({ size: () => packed.length, readEntireAndClose: () => packed, close: () => {} }) })
    const file = new CachedFileInputStream()
    assert.ok(file.open('a.map'))
    assert.equal(file.m_size, packed.length)
  }
})

const int = (value: number): Buffer => Buffer.from(Int32Array.of(value).buffer)
const word = (text: string): Buffer => Buffer.concat([Buffer.of(text.length), Buffer.from(text)])

test('a block of a saved game that is shorter than nothing or longer than the file ends the reading', () => {
  const state = (G.TheGameState = new GameState())
  state.addSnapshotBlock('CHUNK_Campaign', state, SnapshotType.SNAPSHOT_SAVELOAD)
  for (const size of [-19, -1, 100, MANY]) {
    XferDisk.files.set('game.sav', Buffer.concat([word('CHUNK_Campaign'), int(size)]))
    assert.throws(() => state.getSaveGameInfoFromFile('game.sav', new SaveGameInfo()), /XFER_READ_ERROR/, String(size))
  }
})

test('the map of a saved game takes no place but that of a map', () => {
  const files = new KeptFiles(), mine = 'C:\\Documents\\Data\\Save\\00000001.sav'
  const before = XferDisk.files
  XferDisk.files = files
  try {
    files.set(mine, Buffer.from('mine'))
    G.TheWritableGlobalData = standIn<typeof G.TheWritableGlobalData>({ getPath_UserData: () => 'C:\\Documents\\Data\\', m_mapName: '' })
    G.TheGameState = new GameState()
    G.TheGameLogic = standIn<typeof G.TheGameLogic>({ setGameMode: () => {} })
    files.set('theirs', Buffer.concat([Buffer.of(2), word('Save\\00000001.sav'), word('Maps\\One\\One.map'), int(0), int(6), Buffer.from('theirs')]))
    const xfer = new XferLoad()
    xfer.open('theirs')
    assert.throws(() => new GameStateMap().xfer(xfer), /SC_INVALID_DATA/)
    assert.equal(Buffer.from(files.get(mine)!).toString(), 'mine')
  } finally {
    XferDisk.files = before
  }
})

test('files of an archive that lie at one and the same place count each time', async () => {
  const content = Buffer.alloc(1 << 20, 7), name = Buffer.from('a.map')
  const head = Buffer.alloc(30)
  head.writeUInt32LE(0x04034b50, 0)
  head.writeUInt16LE(name.length, 26)
  const entry = Buffer.alloc(46)
  entry.writeUInt32LE(0x02014b50, 0)
  entry.writeUInt32LE(crc32(content), 16)
  entry.writeUInt32LE(content.length, 20)
  entry.writeUInt32LE(content.length, 24)
  entry.writeUInt16LE(name.length, 28)
  const COUNT = 1000
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(COUNT, 10)
  end.writeUInt32LE(head.length + name.length + content.length, 16)
  const archive = new Blob([head, name, content, ...Array.from({ length: COUNT }, () => [entry, name]).flat(), end])
  await assert.rejects(readZip(archive, 8 << 20), /too large|damaged/)
})

// A megabyte that unpacks to a gigabyte took all of that gigabyte in every browser before it was refused.
test('a browser unpacks each piece whole, so it gets small ones, and none behind the one that is too much', async () => {
  let given = 0
  const browser = new TransformStream<Uint8Array, Uint8Array>({
    transform(piece, controller) {
      given += piece.length
      controller.enqueue(new Uint8Array(1000 * piece.length))
    },
  })
  await assert.rejects(through(new Uint8Array(1 << 20), browser as unknown as DecompressionStream, 1 << 20), /too large/)
  assert.ok(given < 100_000, `${given} bytes were unpacked`)
})

test('a number of the rules has an end, and so has the size of a thing', () => {
  assert.ok(Number.isFinite(INI.scanReal('1e99')))
  assert.ok(Number.isFinite(INI.scanReal(`-${'9'.repeat(60)}`)))
  const shape = ref(new GeometryInfo(GeometryType.GEOMETRY_CYLINDER, false, 1, 1, 1))
  for (const [text, is] of [['1e99', 10_000], ['-5e7', -10_000], ['1117', 1117]] as const) {
    GeometryInfo.parseGeometryMajorRadius(standIn<INI>({ getNextToken: () => text }), null, shape, null)
    assert.equal(shape.value.getMajorRadius(), is)
  }
})

test('no more than a thousand of something are made at once', () => {
  const count = ref(0), read = (text: string): INI => standIn<INI>({ getNextToken: () => text })
  for (const [text, is, unsigned] of [['7', 7, 7], ['2000000000', 1000, 1000], ['-1', -1, 1000]] as const) {
    INI.parseCount(read(text), null, count, null)
    assert.equal(count.value, is)
    INI.parseUnsignedCount(read(text), null, count, null)
    assert.equal(count.value, unsigned)
  }
})

test('what a module makes again and again, or line by line, is never more than a thousand', () => {
  for (const [data, names] of [
    [CountermeasuresBehaviorModuleData, ['VolleySize']],
    [ParticleUplinkCannonUpdateModuleData, ['OuterEffectNumBones']], [W3DLaserDrawModuleData, ['NumBeams', 'Segments']],
  ] as const) {
    const fields = new MultiIniFieldParse(), read = (text: string): INI => standIn<INI>({ getNextToken: () => text })
    data.buildFieldParse(fields)
    const all = Array.from({ length: fields.getCount() }, (_, i) => fields.getNthFieldParse(i) ?? []).flat()
    for (const name of names) {
      const [, parse, most] = all.find(([token]) => token === name)!, count = ref(0)
      parse!(read('12'), null, count, most)
      assert.equal(count.value, 12, name)
      parse!(read('2000000000'), null, count, most)
      assert.ok(count.value <= 1000, `${name} ${count.value}`)
    }
  }
})

test('a train goes round a track, and is somewhere on one of no length', () => {
  assert.deepEqual([aroundTrack(250, 100), aroundTrack(-30, 100), aroundTrack(100, 100)], [50, 70, 100])
  for (const [distance, length] of [[5, 0], [-5, 0], [0, 0], [1e30, 100], [Infinity, 100], [NaN, 100]] as const) assert.equal(aroundTrack(distance, length), 0)
})

test('mines of no size, or along a wall of none, are laid in a moment', () => {
  G.TheTerrainLogic = standIn<typeof G.TheTerrainLogic>({ getGroundHeight: () => 0 })
  let mines = 0
  const field = standIn<GenerateMinefieldBehavior>({
    getObject: () => ({ getControllingPlayer: () => ({ getDefaultTeam: () => null }) }), getGenerateMinefieldBehaviorModuleData: () => ({ m_randomJitter: 0 }), placeMineAt: () => (mines++, null),
  })
  const mine = (size: number) => standIn<Parameters<GenerateMinefieldBehavior['placeMinesAroundCircle']>[2]>({ getTemplateGeometryInfo: () => ({ getBoundingCircleRadius: () => size }) })
  const { placeMinesAlongLine, placeMinesAroundCircle } = GenerateMinefieldBehavior.prototype
  const from = new Coord3D(), to = new Coord3D(100, 0, 0)
  const laid = (lay: () => void): number => { mines = 0; lay(); return mines }
  assert.equal(laid(() => placeMinesAlongLine.call(field, from, to, mine(5), true)), 10)
  assert.equal(laid(() => placeMinesAlongLine.call(field, from, from, mine(5), true)), 0)
  for (const size of [0, 1e-9, 5]) {
    assert.ok(laid(() => placeMinesAlongLine.call(field, from, to, mine(size), true)) <= 1001)
    assert.ok(laid(() => placeMinesAroundCircle.call(field, from, 100, mine(size))) <= 1001)
  }
})

test('a picture of a few bytes does not get room for one of gigabytes', () => {
  const tga = Buffer.alloc(64)
  tga[2] = 10
  tga.writeInt16LE(23_000, 12)
  tga.writeInt16LE(23_000, 14)
  tga[16] = 32
  assert.equal(new Targa().Load(tga, TGAF_IMAGE), TGAERR_NOTSUPPORTED)
  const dds = (width: number, levels: number): DDSFileClass => {
    const file = Buffer.alloc(256)
    for (const [at, value] of [[4, 124], [12, 64], [16, width], [28, levels]] as const) file.writeUInt32LE(value, at)
    file.write('DXT1', 84)
    return new DDSFileClass(file, 0)
  }
  assert.equal(dds(64, 7).Get_Mip_Level_Count(), 5)
  assert.ok(dds(64, 0xffffffff).Get_Mip_Level_Count() <= 32)
  assert.equal(dds(0xffffffff, 1).Is_Available(), false)
})

test('a model that says it has more points than any is none', () => {
  const mesh = (points: number): ReturnType<typeof Load_Mesh> => {
    const file = Buffer.alloc(8 + 116)
    file.writeUInt32LE(0x1f, 0)
    file.writeUInt32LE(116, 4)
    file.writeUInt32LE(points, 8 + 44)
    return Load_Mesh(new ChunkLoadClass(new MemoryFile(file)))
  }
  assert.equal(mesh(3)!.Vertex.length, 9)
  assert.equal(mesh(1 << 28), null)
})

test('a table of texts ends with its file', () => {
  const file = (bytes: Uint8Array): Parameters<typeof parseCSF>[0] => {
    let at = 0
    return { read: (to, count) => { const piece = bytes.subarray(at, at + count); to.set(piece); at += piece.length; return piece.length } }
  }
  const words = (...all: number[]): Uint8Array => Buffer.from(Int32Array.from(all).buffer)
  const [ID, LABEL, STRING] = [0x43534620, 0x4c424c20, 0x53545220]
  assert.equal(getCSFInfo(file(words(ID, 3, MANY, 0, 0, 0))), null)
  assert.equal(getCSFInfo(file(words(ID, 3, 5, 0, 0, 0))), 5)
  assert.equal(parseCSF(file(words(ID, 3, 1, 0, 0, 0, LABEL, MANY, 0, STRING, 0)), [new StringInfo()]), false)
})

test('the waves beside a map end with their file', () => {
  const bytes = Buffer.concat([Buffer.from(Float32Array.of(1, 2, 3, 4).buffer), int(0), int(MANY)])
  let at = 0, waves = 0
  const file = { seek: (to: number, mode?: number) => (at = mode ? bytes.length + to : to), read: (to: Uint8Array | null, count: number) => { const piece = bytes.subarray(at, at + count); to!.set(piece); at += piece.length; return piece.length }, close: () => {} }
  G.TheTerrainLogic = standIn<typeof G.TheTerrainLogic>({ getSourceFilename: () => 'a.map' })
  G.TheGameState = standIn<typeof G.TheGameState>({ isInSaveDirectory: () => false })
  G.TheFileSystem = standIn<typeof G.TheFileSystem>({ openFile: () => file })
  WaterTracksRenderSystem.prototype.loadTracks.call(standIn<WaterTracksRenderSystem>({ findTrack: () => null, bindTrack: () => (waves++, null) }))
  assert.equal(waves, 1)
})

test('a file that is larger than the archive in which it lies is not there', () => {
  const big = (number: number): Buffer => { const bytes = Buffer.alloc(4); bytes.writeUInt32BE(number); return bytes }
  const bytes = Buffer.concat([Buffer.from('BIGF'), big(0), big(2), big(0), big(0), big(4), Buffer.from('a.ini\0'), big(0), big(0xfffffff0), Buffer.from('b.ini\0')])
  let at = 0
  G.TheLocalFileSystem = standIn<typeof G.TheLocalFileSystem>({ openFile: () => ({
    size: () => bytes.length, seek: (to: number) => (at = to), close: () => {},
    read: (to: Uint8Array | null, count: number) => { const piece = bytes.subarray(at, at + count); to!.set(piece); at += piece.length; return piece.length },
  }) })
  const archive = new Win32BIGFileSystem().openArchiveFile('mod.big')!
  assert.ok(archive.getArchivedFileInfo('a.ini'))
  assert.equal(archive.getArchivedFileInfo('b.ini'), null)
})

test('a sound that is none is not heard, and ends nothing', () => {
  const sound = (format: number, channels: number, rate: number, align: number, bits: number, cut = 0): ReturnType<typeof parseWav> => {
    const file = Buffer.alloc(44 + 64)
    file.write('RIFF', 0)
    file.write('WAVEfmt ', 8)
    for (const [at, value] of [[16, 16], [24, rate], [40, 64]] as const) file.writeUInt32LE(value, at)
    for (const [at, value] of [[20, format], [22, channels], [32, align], [34, bits]] as const) file.writeUInt16LE(value, at)
    file.write('data', 36)
    const bytes = new Uint8Array(file.subarray(0, file.length - cut))
    return parseWav((offset, count) => bytes.slice(offset, offset + count), bytes.length)
  }
  assert.equal(sound(1, 2, 22050, 4, 16)!.samples, 16)
  assert.ok(sound(17, 1, 22050, 32, 4)!.samples > 0)
  for (const bad of [sound(1, 2, 22050, 4, 0), sound(1, 1, 0, 2, 16), sound(17, 2, 22050, 0, 4), sound(1, 2, 22050, 4, 16, 80)]) assert.equal(bad, null)
})

test('a packed map that has nothing but tables in it ends soon', () => {
  // The word for a new table stands nearly at the end at first, and in front as soon as it has come more often than all others. Behind it: how many bits each of sixteen groups has.
  const table = '001' + '01' + '1'.repeat(14), many = ('111111100' + table + ('000000' + table).repeat(400_007)).slice(0, 10_000_000), bytes = Buffer.from(Array.from({ length: many.length / 8 }, (_, i) => parseInt(many.slice(8 * i, 8 * i + 8), 2)))
  const start = performance.now()
  assert.equal(CompressionManager.decompressData(Buffer.concat([Buffer.from('NOX\0'), int(1000), bytes]), bytes.length + 8, new Uint8Array(1000), 1000), 0)
  assert.ok(performance.now() - start < 1000)
})

test('a mod with fewer colours than players, or without a side to begin with, does not draw for ever', () => {
  const slots = Array.from({ length: 8 }, () => ({ color: -1, side: -1 }))
  const game = standIn<NonNullable<Parameters<typeof populateRandomSideAndColor>[0]>>({
    getNumPlayers: () => slots.length, oldFactionsOnly: () => false, isColorTaken: (color: number) => slots.some(slot => slot.color === color),
    getSlot: (i: number) => slots[i] ? { isOccupied: () => true, getPlayerTemplate: () => slots[i]!.side, setPlayerTemplate: (side: number) => void (slots[i]!.side = side), getColor: () => slots[i]!.color, setColor: (color: number) => void (slots[i]!.color = color) } : null,
  })
  const mod = (building: string, colors = 3): void => {
    G.TheMultiplayerSettings = standIn<typeof G.TheMultiplayerSettings>({ getNumColors: () => colors })
    G.ThePlayerTemplateStore = standIn<typeof G.ThePlayerTemplateStore>({ getPlayerTemplateCount: () => 1, getNthPlayerTemplate: (i: number) => i === 0 ? { getStartingBuilding: () => building, isOldFaction: () => true, getName: () => 'A', getSide: () => 'A' } : null })
  }
  mod('')
  assert.throws(() => populateRandomSideAndColor(game), /no side/)
  mod('base', 0)
  assert.throws(() => populateRandomSideAndColor(game), /no colour/)
  mod('base')
  populateRandomSideAndColor(game)
  assert.deepEqual([0, 1, 2].map(color => slots.filter(slot => slot.color === color).length).sort(), [2, 3, 3])
})

test('a building that shall leave more kinds of debris than there are leaves each once', () => {
  const left: string[] = [], of = (name: string): object => ({ doFXPos_Coord3D_Matrix3D_Real_Coord3D_Real: () => void left.push(name) })
  const building = standIn<StructureCollapseUpdate>({
    getObject: () => ({ getPosition: () => new Coord3D(), getShroudedStatus: () => 0, getOrientation: () => 0 }),
    getStructureCollapseUpdateModuleData: () => ({ m_fxs: [[of('a'), of('b')]], m_fxCount: [5], m_ocls: [[]], m_oclCount: [5] }),
  } as never)
  StructureCollapseUpdate.prototype.doPhaseStuff.call(building, 0, new Coord3D())
  assert.deepEqual(left.sort(), ['a', 'b'])
})

/** Each at this x, and from it to these others */
function waypoints(ways: { x: number; links: number[] }[]): Waypoint[] {
  const all: Waypoint[] = ways.map(({ links, x }, i) => standIn<Waypoint>({
    getNumLinks: () => links.length, getLink: (n: number) => all[links[n]!] ?? null, getLocation: () => new Coord3D(x, 0, 0), getName: () => `W${i}`, getID: () => i, getNext: () => all[i + 1] ?? null,
  } as never))
  G.TheTerrainLogic = standIn<typeof G.TheTerrainLogic>({ getFirstWaypoint: () => all[0], getWaypointByName: () => all[0] } as never)
  return all
}

test('a track that runs into a loop behind its beginning ends', () => {
  waypoints([{ x: 0, links: [1] }, { x: 100, links: [2] }, { x: 200, links: [1] }])
  const train = standIn<RailroadBehavior>({ m_track: null, m_anchorWaypointID: WaypointID.INVALID_WAYPOINT_ID, getObject: () => ({ getPosition: () => new Coord3D() }) } as never)
  RailroadBehavior.prototype.loadTrackData.call(train)
  assert.equal(train.m_track!.m_isLooping, false)
  assert.ok(train.m_track!.getPointList()!.length <= 5)
})

test('a wave and a camera on a way that leads back into itself come to an end', () => {
  const [first] = waypoints([{ x: 0, links: [1] }, { x: 0, links: [0] }])
  const wave = standIn<WaveGuideUpdate>({ m_finalDestination: new Coord3D(), getObject: () => ({ getID: () => 1 }), getWaveGuideUpdateModuleData: () => ({ m_loopingSound: { clone: () => ({ setObjectID: () => {} }) } }) } as never)
  G.TheAudio = standIn<typeof G.TheAudio>({ addAudioEvent: () => 0 })
  assert.equal(WaveGuideUpdate.prototype.startMoving.call(wave), false)
  let isSet = false
  const view = standIn<W3DView>({
    m_pos: new Coord3D(), getAngle: () => 0, setupWaypointPath: () => void (isSet = true),
    m_mcwpInfo: { waypoints: Array.from({ length: 30 }, () => new Coord3D()), cameraAngle: [], waySegLength: [], ease: { setEaseTimes: () => {} } },
  } as never)
  W3DView.prototype.moveCameraAlongWaypointPath.call(view, first!, 1000, 0, false, 0, 0)
  assert.ok(isSet)
})

test('who sees farther than the map sees all of it, and no more', () => {
  const WIDE = 30, HIGH = 20, manager = new PartitionManager()
  Object.assign(manager, { m_cellSize: 40, m_cellSizeInv: Math.fround(1 / 40), m_cellCountX: WIDE, m_cellCountY: HIGH, m_totalCellCount: WIDE * HIGH })
  const seen = new Uint8Array(WIDE * HIGH)
  manager.m_cells = Array.from({ length: seen.length }, (_, i) => ({ addLooker: () => void seen[i]!++ })) as never
  G.ThePartitionManager = manager
  G.ThePlayerList = standIn<typeof G.ThePlayerList>({ getPlayerCount: () => 1, getNthPlayer: () => ({ getPlayerMask: () => 1 }) } as never)
  const look = (x: number, y: number, far: number): number => { seen.fill(0); manager.doShroudReveal(x, y, far, 1); return seen.reduce((sum, n) => sum + n, 0) }
  const all = WIDE * HIGH, some = look(600, 400, 150)
  assert.ok(some > 20 && some < all)
  for (const [x, y] of [[600, 400], [0, 0], [-4000, 9000]] as const) for (const far of [20_000, 1e9]) assert.equal(look(x, y, far), all, `${x} ${y} ${far}`)
})

test('a free place is looked for on the map and not behind it, however far a file wants to go', () => {
  G.TheTerrainLogic = standIn<typeof G.TheTerrainLogic>({ getMaximumPathfindExtent: (extent: { lo: Coord3D; hi: Coord3D }) => { extent.lo = new Coord3D(0, 0, 0); extent.hi = new Coord3D(400, 300, 0) } } as never)
  const look = (minRadius: number, maxRadius: number, freeAt: number): { found: boolean; tries: number } => {
    let tries = 0
    const manager = standIn<PartitionManager>({ tryPosition: (_center: Coord3D, dist: number) => { tries++; return dist >= freeAt } } as never)
    const options = Object.assign(new FindPositionOptions(), { minRadius, maxRadius, startAngle: 0 })
    return { found: PartitionManager.prototype.findPositionAround.call(manager, new Coord3D(200, 100, 0), options, new Coord3D()), tries }
  }
  assert.equal(look(0, 100, 100).found, true)
  assert.equal(look(0, 99, 100).found, false)
  assert.equal(look(0, 1e9, 500).found, true) // from one corner to the other
  for (const [from, to] of [[0, 1e9], [1e9, 1e9], [0, Infinity]] as const) assert.ok(look(from, to, Infinity).tries < 100_000)
})

test('a rope has no more than a thousand pieces, and one whose waves have no length has none', () => {
  const pieces = (m_maxLen: number, m_wobbleLen: number): number => {
    const rope = standIn<W3DRopeDraw>({ m_segments: [], m_maxLen, m_wobbleLen, getDrawable: () => ({ getPosition: () => new Coord3D() }) } as never)
    W3DRopeDraw.prototype.buildSegments.call(rope)
    return rope.m_segments.length
  }
  assert.deepEqual([pieces(100, 10), pieces(95, 10), pieces(100, 0), pieces(100, 1e-7)], [10, 10, 0, 1000])
})

test('however thick the snow of a map is to be, a row of it has no more than a thousand flakes', () => {
  const row = (m_snowBoxDimensions: number, m_snowBoxDensity: number): number => {
    const snow = standIn<SnowManager>({ m_startingHeights: new Float32Array(1), m_emitterSpacing: 0 } as never)
    G.TheWeatherSetting = standIn<typeof G.TheWeatherSetting>({ getFinalOverride: () => ({ m_snowBoxDimensions, m_snowBoxDensity }) } as never)
    SnowManager.prototype.updateIniSettings.call(snow)
    return Math.round(m_snowBoxDimensions / snow.m_emitterSpacing)
  }
  assert.deepEqual([row(200, 1), row(200, 4), row(200, 0), row(200, -1), row(200, 1e6), row(1e9, 1)], [200, 800, 0, -200, 1000, 1000])
})

test('a supply pile that never had a box shows none', () => {
  const shown = (most: number, now: number): number => {
    let changed = 0
    const pile = Object.assign(Object.create(W3DSupplyDraw.prototype) as W3DSupplyDraw, {
      m_totalBones: 8, m_lastNumberShown: 8, getW3DSupplyDrawModuleData: () => ({ m_supplyBonePrefix: 'BOX' }),
      getDrawable: () => ({ setModelConditionState: () => {}, clearModelConditionState: () => {} }), doHideShowSubObjs: (them: unknown[]) => void (changed = them.length),
    })
    pile.updateDrawModuleSupplyStatus(most, now)
    assert.equal(changed, 8 - pile.m_lastNumberShown)
    return pile.m_lastNumberShown
  }
  assert.deepEqual([shown(100, 100), shown(100, 50), shown(100, 0), shown(0, 0), shown(-5, 0)], [8, 4, 0, 0, 0])
})

test('a button of the main menu is drawn also where a mod gives its middle a picture without a width', () => {
  const drawn = (middle: number): number => {
    let pictures = 0
    const image = (width: number): { getImageWidth: () => number } => ({ getImageWidth: () => width }), images = [image(10), image(middle), image(10)]
    G.TheDisplay = standIn<typeof G.TheDisplay>({ setClipRegion: () => {}, enableClipping: () => {} } as never)
    G.TheWindowManager = standIn<typeof G.TheWindowManager>({ winDrawImage: () => void pictures++ } as never)
    const window = standIn<GameWindow>({
      winGetScreenPosition: (x: { value: number }, y: { value: number }) => { x.value = y.value = 0 }, winGetSize: (x: { value: number }, y: { value: number }) => { x.value = 100; y.value = 20 },
      winGetStatus: () => WIN_STATUS_ENABLED, winGetUserData: () => null, winGetEnabledImage: (i: number) => images[i === 0 ? 0 : i === 5 ? 1 : 2],
    } as never)
    W3DMainMenuButtonDropShadowDraw(window, standIn<WinInstanceData>({ m_imageOffset: { x: 0, y: 0 }, getState: () => 0, getTextLength: () => 0, m_videoBuffer: null } as never))
    return pictures
  }
  assert.deepEqual([drawn(20), drawn(30), drawn(0)], [6, 5, 3])
})

test('however large a cell of the partition is to be, the heights in it are asked in a moment', () => {
  let asked = 0
  G.TheTerrainLogic = standIn<typeof G.TheTerrainLogic>({
    getExtent: (extent: { lo: Coord3D; hi: Coord3D }) => { extent.lo = new Coord3D(0, 0, 0); extent.hi = new Coord3D(400, 300, 0) }, getGroundHeight: () => { if (++asked > 5_000_000) throw new Error('no end'); return 7 },
    getCornerHeights: (_x: number, _y: number, width: number, height: number) => new Uint8Array(width * height),
  } as never)
  for (const [m_partitionCellSize, is] of [[40, 40], [2147483647, 10_000], [0.001, 10]] as const) {
    G.TheWritableGlobalData = standIn<typeof G.TheWritableGlobalData>({ m_partitionCellSize } as never)
    const manager = new PartitionManager()
    manager.init()
    assert.equal(manager.m_cellSize, is)
  }
})

test('a saved game gives its things and their pictures only numbers for which there is room', () => {
  const before = XferDisk.files
  XferDisk.files = new KeptFiles()
  /** The number that it gets, out of a file that ends behind it */
  const given = (what: { prototype: { xfer(xfer: XferLoad): void } }, version: number, number: number, isOfPicture = false): number | undefined => {
    let got: number | undefined
    // Behind the number of a thing come its matrix, its team, who made and who built it, and then the number of its picture.
    const head = Buffer.alloc(isOfPicture ? 70 : 5)
    head[0] = version
    head.writeUInt32LE(number, head.length - 4)
    XferDisk.files.set('theirs', head)
    const xfer = new XferLoad()
    xfer.open('theirs')
    assert.throws(() => what.prototype.xfer.call(Object.assign(Object.create(what.prototype) as object, {
      getID: () => 1, setID: (id: number) => { if (!isOfPicture) got = id }, getDrawable: () => ({ getID: () => 1, setID: (id: number) => { got = id } }),
      getTransformMatrix: () => new Matrix3D(true), setTransformMatrix: () => {}, getTeam: () => null,
    }), xfer))
    return got
  }
  try {
    for (const [what, version] of [[Thing, 9], [Drawable, 5]] as const) {
      assert.equal(given(what, version, 20_000_000), 20_000_000)
      assert.equal(given(what, version, 0x7fc00000), undefined)
    }
    assert.equal(given(Thing, 9, 20_000_000, true), 20_000_000)
    assert.equal(given(Thing, 9, 0x7fc00000, true), undefined)
  } finally {
    XferDisk.files = before
  }
})

test('a building of a map that is a ruin from the beginning does not keep the match from beginning', () => {
  const pathfinder = new Pathfinder(), shape = new GeometryInfo(GeometryType.GEOMETRY_BOX, false, 20, 30, 40)
  const ruin = standIn<Thing>({
    isKindOf: (kind: KindOfType) => kind === KindOfType.KINDOF_STRUCTURE, isMobile: () => false, getTemplate: () => ({ getFenceWidth: () => 0 }), getGeometryInfo: () => shape,
    getHeightAboveTerrain: () => 0, getPosition: () => new Coord3D(100, 100, 0), getOrientation: () => 0, getID: () => 1, getAI: () => null, getAIUpdateInterface: () => null,
  } as never)
  pathfinder.removeObjectFromPathfindMap(ruin)
  assert.equal(pathfinder.m_blockOfMapCells, null)
})
