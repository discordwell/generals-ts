/**
 * Holds what the engine in Rust reads from the player's files against what this one reads: every file of all archives and folders, every line and token of the INI files and what each is as a number,
 * every number of the models, bones and animations, where these have the bones in some frames, pictures, pointers, texts, and the chunks of maps and scripts.
 *
 *   node judge/rustfiles.ts <Zero Hour> [<Generals>]              a line for each kind of file, and the first files that differ
 *   node judge/rustfiles.ts <Zero Hour> [<Generals>] --show NAME  the first number of one file that differs
 *   node judge/rustfiles.ts <Zero Hour> [<Generals>] --time       how long the processor reads each kind here and in Rust, without the disk
 *
 * With --wasm the Rust engine reads as WebAssembly in Node, as it does in a page.
 *
 * rust/judge-files does the same in Rust; both write down numbers and texts one after the other as rust/formats/src/canon.rs says.
 */
import { execFileSync } from 'node:child_process'
import { parseArgs } from 'node:util'
import { type Dict, G, mountFolder, type PivotClass } from '../src/engine/all.ts'
import { DataChunkInput, type DataChunkInfo, type DataChunkParserPtr } from '../src/engine/datachunk.ts'
import { File_access } from '../src/engine/enums.ts'
import { FileInfo, FileSystem } from '../src/engine/filesystem.ts'
import type { HAnimClass } from '../src/engine/hanim.ts'
import { HCompressedAnimClass } from '../src/engine/hcanim.ts'
import { HRawAnimClass } from '../src/engine/hrawanim.ts'
import { HTreeClass } from '../src/engine/htree.ts'
import { INI, strtok } from '../src/engine/ini.ts'
import { Matrix3D } from '../src/engine/matrix3d.ts'
import { NameKeyGenerator } from '../src/engine/namekeygenerator.ts'
import { Quaternion } from '../src/engine/quat.ts'
import { Vector3 } from '../src/engine/vector3.ts'
import { Win32BIGFileSystem } from '../src/engine/win32bigfilesystem.ts'
import { Win32LocalFileSystem } from '../src/engine/win32localfilesystem.ts'
import { WWMath } from '../src/engine/wwmath.ts'
import { readCursor } from '../src/formats/ani.ts'
import { ChunkLoadClass, MemoryFile } from '../src/formats/chunkio.ts'
import { CompressionManager, CompressionType } from '../src/formats/compression.ts'
import { clearBuffers, getCSFInfo, getStringCount, parseCSF, parseStringFile, type Readable, StringInfo } from '../src/formats/csf.ts'
import { DDSFileClass, decodeDXT, WW3DFormat } from '../src/formats/dds.ts'
import { mp3Milliseconds } from '../src/formats/mp3.ts'
import { Targa, TGAF_IMAGE, TGAF_PAL, TGAIDF_YORIGIN } from '../src/formats/tga.ts'
import { Load_Prototype } from '../src/formats/w3d.ts'
import * as F from '../src/formats/w3d_file.ts'
import { parseWav } from '../src/formats/wav.ts'
import { nodeFolder } from './disk.ts'

const { values: options, positionals: folders } = parseArgs({ allowPositionals: true, options: { show: { type: 'string' }, time: { type: 'boolean' }, wasm: { type: 'boolean' } } })
if (folders.length === 0) throw new Error('usage: node judge/rustfiles.ts <Zero Hour> [<Generals>] [--show NAME] [--time]')

// ---- the way to write things down

const float = new Float64Array(1)
const halves = new Uint32Array(float.buffer)
class Sink {
  sum = 2166136261 | 0
  /** With the names of the fields. */
  declare detail: string[] | null
  names: string[] = []
  constructor(detail = false) { this.detail = detail ? [] : null }
  private mix(x: number): void {
    const sum = Math.imul(this.sum ^ x, 16777619)
    this.sum = sum ^ (sum >>> 15)
  }
  private note(text: string): void { this.detail?.push(`${this.names.join('.')} ${text}`) }
  number(value: number): void {
    float[0] = value
    if (value !== value) halves[0] = 0, halves[1] = 0x7ff80000
    this.mix(halves[0]!)
    this.mix(halves[1]!)
    if (this.detail) this.note(`${[halves[1]!, halves[0]!].map(n => n.toString(16).padStart(8, '0')).join('')} ${value}`)
  }
  length(length: number): void {
    this.mix(length)
    if (this.detail) this.note(`[${length >>> 0}]`)
  }
  none(): void {
    this.mix(0xffffffff)
    if (this.detail) this.note('null')
  }
  text(s: string): void {
    this.mix(s.length)
    for (let i = 0; i < s.length; i++) this.mix(s.charCodeAt(i))
    if (this.detail) this.note(`[${Array.from({ length: s.length }, (_, i) => s.charCodeAt(i)).join(', ')}]`)
  }
  put(value: unknown): void {
    if (value === null || value === undefined) this.none()
    else if (typeof value === 'number') this.number(value)
    else if (typeof value === 'boolean') this.number(Number(value))
    else if (typeof value === 'string') this.text(value)
    else if (ArrayBuffer.isView(value) || Array.isArray(value)) {
      const list = value as ArrayLike<unknown>
      this.length(list.length)
      for (let i = 0; i < list.length; i++) this.put(list[i])
    } else {
      for (const [name, field] of Object.entries(value as object)) {
        if (this.detail) this.names.push(name)
        this.put(field)
        if (this.detail) this.names.pop()
      }
    }
  }
  /** Bytes, four at a time. */
  words(bytes: Uint8Array): void {
    this.length(bytes.length)
    const whole = bytes.length & ~3
    for (let i = 0; i < whole; i += 4) this.length(bytes[i]! | (bytes[i + 1]! << 8) | (bytes[i + 2]! << 16) | (bytes[i + 3]! << 24))
    let rest = 0
    for (let i = bytes.length - 1; i >= whole; i--) rest = (rest << 8) | bytes[i]!
    if (whole < bytes.length) this.length(rest)
  }
  get hex(): string { return (this.sum >>> 0).toString(16).padStart(8, '0') }
}

// ---- the readers of this engine

WWMath.Init()
const FIRST_GAME = 'C:\\Generals\\'
mountFolder('', nodeFolder(folders[0]!))
if (folders[1]) mountFolder(FIRST_GAME, nodeFolder(folders[1]))
G.TheLocalFileSystem = new Win32LocalFileSystem()
const archives = new Win32BIGFileSystem()
G.TheArchiveFileSystem = archives
G.TheFileSystem = new FileSystem()
G.TheNameKeyGenerator = new NameKeyGenerator()
const files = G.TheFileSystem
archives.loadBigFilesFromDirectory('', '*.big')
if (folders[1]) archives.loadBigFilesFromDirectory(FIRST_GAME, '*.big')

const kinds: Record<string, string> = { ini: 'ini', w3d: 'w3d', tga: 'tga', dds: 'dds', ani: 'cursor', cur: 'cursor', wav: 'wav', mp3: 'mp3', csf: 'csf', str: 'str', map: 'chunks', scb: 'chunks' }
const kindOf = (name: string): string => kinds[name.slice(name.lastIndexOf('.') + 1).toLowerCase()] ?? 'bytes'
const names: string[] = []
files.getFileListInDirectory('', '*', names, true)
const readFile = (name: string): Uint8Array | null => files.openFile(name, File_access.READ | File_access.BINARY)?.readEntireAndClose() ?? null

const trees = new Map<string, HTreeClass>()
type Open = { [name: string]: any }
const opened = <T>(it: T): Open => it as Open

function gatherTrees(): void {
  for (const name of names) {
    if (kindOf(name) !== 'w3d') continue
    const bytes = readFile(name)
    if (!bytes) continue
    const cload = new ChunkLoadClass(new MemoryFile(bytes))
    while (cload.Open_Chunk()) {
      if (cload.Cur_Chunk_ID() === F.W3D_CHUNK_HIERARCHY) {
        const tree = new HTreeClass()
        if (tree.Load_W3D(cload) === HTreeClass.OK && !trees.has(tree.Get_Name().toLowerCase())) trees.set(tree.Get_Name().toLowerCase(), tree)
      }
      cload.Close_Chunk()
    }
  }
}

/** Where the bones are in some frames, forwards, back and by leaps, since one kind of animation remembers what it was asked for. */
function poses(anim: HAnimClass, sink: Sink): void {
  const last = anim.Get_Num_Frames()
  const [transform, translation, orientation] = [new Matrix3D(), new Vector3(), new Quaternion()]
  for (const frame of [0, 1, 1.25, 2.5, 3, 9.75, 4, last - 1, last * 0.5, last * 0.5 + Math.fround(0.3), last - 0.25, 0.5].map(Math.fround)) {
    for (let pividx = 0; pividx < anim.Get_Num_Pivots(); pividx++) {
      anim.Get_Transform(transform, pividx, frame)
      anim.Get_Translation(translation, pividx, frame)
      anim.Get_Orientation(orientation, pividx, frame)
      const { X, Y, Z, W } = orientation
      sink.put({ Transform: transform.Row, Translation: [translation.X, translation.Y, translation.Z], Orientation: [X, Y, Z, W], Visibility: anim.Get_Visibility(pividx, frame) })
    }
  }
}

function assets(bytes: Uint8Array, sink: Sink): void {
  const cload = new ChunkLoadClass(new MemoryFile(bytes))
  const Get_HTree = (name: string): HTreeClass | null => trees.get(name.toLowerCase()) ?? null
  const channel = (it: unknown, fields: string[]): unknown => (it ? Object.fromEntries(fields.map(field => [field, opened(it)[field]])) : null)
  const motion = ['PivotIdx', 'Type', 'VectorLen', 'FirstFrame', 'LastFrame', 'Data']
  /** Without the zeros that fill up the last four bytes here. */
  const bits = (it: Open | null): unknown => it && { ...(channel(it, ['PivotIdx', 'Type', 'DefaultVal', 'FirstFrame', 'LastFrame']) as object), Bits: it.Bits.subarray(0, (it.LastFrame - it.FirstFrame + 8) >> 3) }
  const packed = (it: unknown): unknown => channel(it, it && 'Scale' in opened(it) ? ['PivotIdx', 'Type', 'VectorLen', 'NumFrames', 'Scale', 'Data'] : ['PivotIdx', 'Type', 'VectorLen', 'NumTimeCodes', 'Data'])
  while (cload.Open_Chunk()) {
    const id = cload.Cur_Chunk_ID()
    sink.length(id)
    if (id === F.W3D_CHUNK_HIERARCHY) {
      const tree = new HTreeClass()
      if (tree.Load_W3D(cload) !== HTreeClass.OK) sink.none()
      else {
        sink.put({ Name: tree.Get_Name() })
        for (const { Name, Parent, BaseTransform } of opened(tree).Pivot as PivotClass[]) sink.put({ Name, Parent: Parent && Parent.Index, BaseTransform: BaseTransform.Row })
      }
    } else if (id === F.W3D_CHUNK_ANIMATION) {
      const anim = new HRawAnimClass()
      if (anim.Load_W3D(cload, Get_HTree) !== HRawAnimClass.OK) sink.none()
      else {
        const NodeMotion = anim.Get_Node_Motion_Array().map(({ X, Y, Z, XR, YR, ZR, Q, Vis }) =>
          ({ X: channel(X, motion), Y: channel(Y, motion), Z: channel(Z, motion), XR: channel(XR, motion), YR: channel(YR, motion), ZR: channel(ZR, motion), Q: channel(Q, motion), Vis: bits(Vis && opened(Vis)) }))
        sink.put({ Name: anim.Get_Name(), HierarchyName: anim.Get_HName(), NumFrames: anim.Get_Num_Frames(), FrameRate: anim.Get_Frame_Rate(), NodeMotion })
        poses(anim, sink)
      }
    } else if (id === F.W3D_CHUNK_COMPRESSED_ANIMATION) {
      const anim = new HCompressedAnimClass()
      if (anim.Load_W3D(cload, Get_HTree) !== HCompressedAnimClass.OK) sink.none()
      else {
        const NodeMotion = (opened(anim).NodeMotion as Open[]).map(({ X, Y, Z, Q, Vis }) => ({ X: packed(X), Y: packed(Y), Z: packed(Z), Q: packed(Q), Vis: channel(Vis, ['PivotIdx', 'Type', 'DefaultVal', 'Bits']) }))
        sink.put({ Name: anim.Get_Name(), HierarchyName: anim.Get_HName(), NumFrames: anim.Get_Num_Frames(), Flavor: opened(anim).Flavor, FrameRate: anim.Get_Frame_Rate(), NodeMotion })
        poses(anim, sink)
      }
    } else if (id === F.W3D_CHUNK_MORPH_ANIMATION) throw new Error('an animation of the kind that no file of the game has')
    else sink.put(Load_Prototype(cload))
    cload.Close_Chunk()
  }
}

function lines(bytes: Uint8Array, sink: Sink): void {
  const ini = opened(new INI())
  ini.m_readBuffer = bytes
  const number = (scan: (token: string) => number, token: string): number | null => {
    try {
      return scan(token)
    } catch {
      return null
    }
  }
  const put = (token: string): void => {
    sink.words(Uint8Array.from(token, c => c.charCodeAt(0)))
    sink.put(number(INI.scanInt, token))
    sink.put(number(INI.scanReal, token))
    sink.put(number(INI.scanPercentToReal, token))
  }
  while (!ini.m_endOfFile) {
    ini.readLine()
    const line: string = ini.m_buffer
    let token = strtok(line, ini.getSeps())
    if (token === null) continue
    sink.length(ini.m_lineNum)
    sink.words(Uint8Array.from(line, c => c.charCodeAt(0)))
    for (; token !== null; token = strtok(null, ini.getSeps())) put(token)
  }
  sink.length(ini.m_lineNum)
}

function chunks(packed: Uint8Array, sink: Sink): void {
  let data = packed
  if (CompressionManager.isDataCompressed(packed, packed.length)) {
    data = new Uint8Array(CompressionManager.getUncompressedSize(packed, packed.length))
    if (CompressionManager.decompressData(packed, packed.length, data, data.length) !== data.length) return sink.none()
  }
  G.TheNameKeyGenerator = new NameKeyGenerator()
  G.TheNameKeyGenerator.init()
  let pos = 0
  const file = new DataChunkInput({
    read(to, count) {
      count = Math.min(count, data.length - pos)
      to.set(data.subarray(pos, pos + count))
      pos += count
      return count
    },
    tell: () => pos,
    absoluteSeek(to) {
      pos = Math.min(to, data.length)
      return true
    },
    eof: () => pos === data.length,
    bytesLeft: () => data.length - pos,
  })
  const head = (info: DataChunkInfo): void => {
    sink.put(info.label)
    sink.put([info.version, info.dataSize])
  }
  const dict = (d: Dict): void => {
    const pairs = Array.from({ length: d.getPairCount() }, (_, i) => [d.getNthKey(i), d.getNthType(i), [d.getNthBool(i), d.getNthInt(i), d.getNthReal(i), d.getNthAsciiString(i), d.getNthUnicodeString(i)]] as const)
    if (sink.detail) sink.names.push('pairs')
    sink.length(pairs.length)
    for (const [key, type, values] of pairs) {
      sink.number(key)
      sink.put(values[type as 0])
    }
    if (sink.detail) sink.names.pop()
  }
  const holds: DataChunkParserPtr = (file, info) => {
    head(info)
    return file.parse()
  }
  const bytes: DataChunkParserPtr = (file, info) => {
    head(info)
    const size = Math.min(Math.max(info.dataSize, 0), data.length - pos)
    const all = new Uint8Array(size)
    file.readArrayOfBytes(all, Math.max(info.dataSize, 0))
    sink.words(all)
    return true
  }
  const reals = (): void => sink.put([file.readReal(), file.readReal(), file.readReal(), file.readReal()])
  const texts = (count: number): void => { for (; count > 0; count--) sink.put(file.readAsciiString()) }
  const flags = (count: number): void => { for (; count > 0; count--) sink.put(file.readByte()) }
  const script: DataChunkParserPtr = (file, info) => {
    head(info)
    texts(4)
    flags(6)
    if (info.version >= 2) sink.put(file.readInt())
    return file.parse()
  }
  const parsers: [string, string, DataChunkParserPtr][] = [
    ...['HeightMapData', 'BlendTileData', 'GlobalLighting', 'PolygonTriggers', 'WaypointsList', 'ScriptsPlayers', 'ScriptTeams'].map((label): [string, string, DataChunkParserPtr] => [label, '', bytes]),
    ['WorldInfo', '', (file, info) => (head(info), dict(file.readDict()), true)],
    ['ObjectsList', '', holds],
    ['Object', 'ObjectsList', (file, info) => {
      head(info)
      reals()
      sink.put(file.readInt())
      texts(1)
      if (info.version >= 2) dict(file.readDict())
      return true
    }],
    ['SidesList', '', (file, info) => {
      head(info)
      for (let sides = file.readInt(); sides > 0; sides--) {
        dict(file.readDict())
        for (let builds = file.readInt(); builds > 0; builds--) {
          sink.put([file.readAsciiString(), file.readAsciiString()])
          reals()
          flags(1)
          sink.put(file.readInt())
          if (info.version < 3) continue
          texts(1)
          sink.put(file.readInt())
          sink.put([file.readByte(), file.readByte(), file.readByte()])
        }
      }
      if (info.version >= 2) for (let teams = file.readInt(); teams > 0; teams--) dict(file.readDict())
      return file.parse()
    }],
    ['PlayerScriptsList', '', holds], ['PlayerScriptsList', 'SidesList', holds], ['ScriptList', 'PlayerScriptsList', holds],
    ['ScriptGroup', 'ScriptList', (file, info) => {
      head(info)
      texts(1)
      flags(info.version === 2 ? 2 : 1)
      return file.parse()
    }],
    ['Script', 'ScriptList', script], ['Script', 'ScriptGroup', script], ['OrCondition', 'Script', holds], ['Condition', 'OrCondition', bytes], ['ScriptAction', 'Script', bytes], ['ScriptActionFalse', 'Script', bytes],
  ]
  for (const [label, parent, parser] of parsers) file.registerParser(label, parent, parser)
  let whole: boolean | null
  try {
    whole = file.parse()
  } catch {
    whole = null
  }
  sink.put(file.isValidFileType())
  sink.put(whole)
  // Its beginning packed again.
  const part = data.subarray(0, 200_000)
  const again = new Uint8Array(2 * part.length + 100)
  sink.words(again.subarray(0, CompressionManager.compressData(CompressionType.COMPRESSION_REFPACK, part, part.length, again, again.length)))
}

function picture(bytes: Uint8Array, sink: Sink): void {
  for (const other of [false, true]) {
    const targa = new Targa()
    let error = targa.Open(bytes)
    if (!error) {
      if (other) targa.Header.ImageDescriptor ^= TGAIDF_YORIGIN
      error = targa.Load(bytes, TGAF_IMAGE | TGAF_PAL, other)
    }
    if (error) sink.put(error)
    else sink.put({ Header: targa.Header, Image: targa.GetImage(), Palette: targa.GetPalette() })
  }
}

function texture(bytes: Uint8Array, sink: Sink): void {
  for (const reduction of [0, 1]) {
    const file = new DDSFileClass(bytes, reduction)
    if (!file.Is_Available()) {
      sink.none()
      continue
    }
    file.Load()
    const format = file.Get_Format()
    sink.put(format)
    sink.put(file.Get_Type())
    sink.put([file.Get_Full_Width(), file.Get_Full_Height(), file.Get_Full_Depth(), file.Get_Mip_Level_Count()])
    for (let level = 0; level < file.Get_Mip_Level_Count(); level++) {
      const [width, height] = [file.Get_Width(level), file.Get_Height(level)]
      sink.put([width, height, file.Get_Depth(level)])
      const blocks = opened(file).DDSMemory ? file.Get_Memory_Pointer(level) : new Uint8Array(0)
      sink.words(blocks)
      if (width * height > 128 * 128) continue
      const pitch = ((width + 3) & ~3) * 4
      const pixels = new Uint8Array(pitch * ((height + 3) & ~3))
      const drawn = blocks.length > 0 && (format === WW3DFormat.WW3D_FORMAT_DXT1 || format === WW3DFormat.WW3D_FORMAT_DXT5)
      file.Copy_Level_To_Surface(level, WW3DFormat.WW3D_FORMAT_A8R8G8B8, width, height, pixels, pitch)
      sink.words(drawn ? pixels : new Uint8Array(0))
      sink.words(decodeDXT(blocks, width, height, format))
    }
  }
}

const reading = (bytes: Uint8Array): Readable => {
  let at = 0
  return {
    read(buffer, count) {
      const part = bytes.subarray(at, at + count)
      buffer.set(part)
      at += part.length
      return part.length
    },
  }
}
const strings = (count: number): StringInfo[] => Array.from({ length: count }, () => new StringInfo())

function read(kind: string, bytes: Uint8Array, sink: Sink): void {
  const piece = (offset: number, count: number): Uint8Array => bytes.subarray(offset, offset + count)
  if (kind === 'ini') lines(bytes, sink)
  else if (kind === 'w3d') assets(bytes, sink)
  else if (kind === 'tga') picture(bytes, sink)
  else if (kind === 'dds') texture(bytes, sink)
  else if (kind === 'cursor') {
    let cursor
    try {
      cursor = readCursor(bytes)
    } catch {
      cursor = null
    }
    sink.put(cursor)
  } else if (kind === 'wav') sink.put(parseWav(piece, bytes.length))
  else if (kind === 'mp3') sink.put(mp3Milliseconds(piece, bytes.length))
  else if (kind === 'csf') {
    clearBuffers()
    const count = getCSFInfo(reading(bytes))
    const list = strings(count ?? 0)
    sink.put(count !== null && parseCSF(reading(bytes), list) ? list : null)
  } else if (kind === 'str') {
    clearBuffers()
    const list = strings(getStringCount(reading(bytes)))
    clearBuffers()
    const whole = parseStringFile(reading(bytes), list)
    while (list.length > 0 && list.at(-1)!.label === '') list.pop()
    sink.put(list)
    sink.put(whole)
  } else if (kind === 'chunks') chunks(bytes, sink)
}

let kept: unknown = null
/** Only reads, and forgets what it has read. */
function only(kind: string, bytes: Uint8Array): void {
  const piece = (offset: number, count: number): Uint8Array => bytes.subarray(offset, offset + count)
  if (kind === 'ini') {
    const ini = opened(new INI())
    ini.m_readBuffer = bytes
    let sum = 0
    while (!ini.m_endOfFile) {
      ini.readLine()
      if (strtok(ini.m_buffer as string, ini.getSeps()) === null) continue
      for (let token = strtok(null, ini.getSeps()); token !== null; token = strtok(null, ini.getSeps())) {
        if (/^[0-9.-]/.test(token)) {
          try {
            sum += INI.scanReal(token)
          } catch {
            sum++
          }
        } else sum += token.length
      }
    }
    kept = sum
  } else if (kind === 'w3d') {
    const cload = new ChunkLoadClass(new MemoryFile(bytes))
    const Get_HTree = (name: string): HTreeClass | null => trees.get(name.toLowerCase()) ?? null
    while (cload.Open_Chunk()) {
      const id = cload.Cur_Chunk_ID()
      if (id === F.W3D_CHUNK_HIERARCHY) kept = new HTreeClass().Load_W3D(cload)
      else if (id === F.W3D_CHUNK_ANIMATION) kept = new HRawAnimClass().Load_W3D(cload, Get_HTree)
      else if (id === F.W3D_CHUNK_COMPRESSED_ANIMATION) kept = new HCompressedAnimClass().Load_W3D(cload, Get_HTree)
      else kept = Load_Prototype(cload)
      cload.Close_Chunk()
    }
  } else if (kind === 'tga') kept = new Targa().Load(bytes, TGAF_IMAGE, false)
  else if (kind === 'dds') {
    const file = new DDSFileClass(bytes, 0)
    if (file.Is_Available() && file.Load()) kept = decodeDXT(file.Get_Memory_Pointer(0), file.Get_Width(0), file.Get_Height(0), file.Get_Format())
  } else if (kind === 'cursor') {
    try {
      kept = readCursor(bytes)
    } catch {
      kept = null
    }
  } else if (kind === 'wav') kept = parseWav(piece, bytes.length)
  else if (kind === 'mp3') kept = mp3Milliseconds(piece, bytes.length)
  else if (kind === 'csf') parseCSF(reading(bytes), (kept = strings(getCSFInfo(reading(bytes)) ?? 0)) as StringInfo[])
  else if (kind === 'str') parseStringFile(reading(bytes), (kept = strings(getStringCount(reading(bytes)))) as StringInfo[])
  else if (kind === 'chunks' && CompressionManager.isDataCompressed(bytes, bytes.length)) {
    const out = new Uint8Array(CompressionManager.getUncompressedSize(bytes, bytes.length))
    kept = CompressionManager.decompressData(bytes, bytes.length, out, out.length)
  }
}

const rust = (...words: string[]): string =>
  execFileSync('rust/x', [options.wasm ? 'node' : 'run', 'judge-files', ...words], { encoding: 'utf8', maxBuffer: 2 ** 31 - 1, stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, MODS: 'yes', ZEROHOUR: folders[0], GENERALS: folders[1] } })

// ---- what is asked for

if (options.show !== undefined) {
  gatherTrees()
  const sink = new Sink(true)
  read(kindOf(options.show), readFile(options.show)!, sink)
  const theirs = rust('show', options.show).trimEnd().split('\n')
  const ours = sink.detail!
  /** Of a number the bits, since the two languages print it otherwise. */
  const value = (line = ''): string => (/ [0-9a-f]{16} /.test(line) ? line.slice(0, line.lastIndexOf(' ')) : line)
  const at = (ours.length > theirs.length ? ours : theirs).findIndex((_, i) => value(ours[i]) !== value(theirs[i]))
  if (at < 0) console.log(`the same, ${ours.length} numbers and texts`)
  else for (let i = Math.max(0, at - 5); i < at + 3; i++) console.log(`${i}\n  TypeScript ${ours[i]}\n  Rust       ${theirs[i]}`)
} else if (options.time) {
  gatherTrees()
  const contents = new Map<string, Uint8Array[]>()
  for (const name of names) {
    const kind = kindOf(name)
    const bytes = kind === 'bytes' ? null : readFile(name)
    if (bytes) contents.set(kind, [...(contents.get(kind) ?? []), bytes])
  }
  for (const [kind, list] of [...contents].sort(([a], [b]) => (a < b ? -1 : 1))) {
    // Of the processor, with what the engine of JavaScript does beside it.
    const times = [1, 2, 3].map(() => {
      const start = process.cpuUsage()
      for (const bytes of list) only(kind, bytes)
      const { user, system } = process.cpuUsage(start)
      return (user + system) / 1000
    })
    console.log(`TypeScript ${kind}: ${list.length} files, first ${times[0]!.toFixed(1)} ms, best ${Math.min(...times).toFixed(1)} ms`)
  }
  console.log(rust('time'), kept === undefined ? '' : ' ')
} else {
  gatherTrees()
  const theirs = new Map(rust('list').trimEnd().split('\n').map(line => {
    const [kind, value, ...name] = line.split(' ')
    return [`${kind} ${name.join(' ')}`, value!]
  }))
  const tally = new Map<string, { files: number; same: number }>()
  const wrong: string[] = []
  const compare = (kind: string, name: string, value: string): void => {
    const all = tally.get(kind) ?? { files: 0, same: 0 }
    tally.set(kind, all)
    all.files++
    const theirValue = theirs.get(`${kind} ${name}`)
    if (theirValue === value) all.same++
    else wrong.push(`${kind} ${name}: ${value}, Rust ${theirValue}`)
    theirs.delete(`${kind} ${name}`)
  }
  for (const [name, tree] of trees) compare('tree', name, String(tree.Num_Pivots()))
  const PART = 1 << 18
  for (const name of names) {
    const info = new FileInfo()
    files.getFileInfo(name, info)
    const file = files.openFile(name, File_access.READ | File_access.BINARY | File_access.STREAMING)
    if (!file) {
      compare('closed', name, String(info.sizeLow))
      continue
    }
    const kind = kindOf(name)
    const size = file.size()
    let bytes: Uint8Array
    if (kind === 'bytes' && size > 2 * PART) {
      bytes = new Uint8Array(2 * PART)
      file.read(bytes.subarray(0, PART), PART)
      file.seek(size - PART, 0)
      file.read(bytes.subarray(PART), PART)
      file.close()
    } else {
      file.close()
      const whole = readFile(name)
      if (!whole) { // Its archive breaks off: only who reads it piece by piece gets what is there.
        compare('closed', name, String(info.sizeLow))
        continue
      }
      bytes = whole
    }
    const content = new Sink()
    content.length(size)
    for (let i = 0; i < bytes.length; i += 4) content.length((bytes[i]! | (bytes[i + 1]! << 8) | (bytes[i + 2]! << 16) | (bytes[i + 3]! << 24)) | 0)
    compare('bytes', name, content.hex)
    if (kind === 'bytes') continue
    const sink = new Sink()
    read(kind, bytes, sink)
    compare(kind, name, sink.hex)
  }
  for (const rest of theirs.keys()) wrong.push(`only in Rust: ${rest}`)
  for (const [kind, { files, same }] of tally) console.log(`${kind}: ${same} of ${files} are the same`)
  console.log(wrong.slice(0, 40).join('\n'))
  process.exitCode = wrong.length > 0 ? 1 : 0
}
