/**
 * Holds the port's packing and its reading and writing of chunks against the reference's.
 *
 *   node judge/chunks.ts <folder of GeneralsX> [blocks of 100 rounds] [--fault] [--threads 3]
 *
 * Each round makes data of its own: bytes to pack, whole and damaged streams to unpack, a tree of chunks with all kinds of values to write, and parsers that read it back,
 * plain, packed and damaged. Both sides get the same tasks as bytes and give their results as bytes, which have to be the same.
 * --fault changes one bit of one result of the port. The comparison has to find it.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { CachedFileInputStream, DataChunkInput, type DataChunkInfo, DataChunkOutput } from '../src/engine/datachunk.ts'
import { Dict } from '../src/engine/dict.ts'
import { NameKeyGenerator } from '../src/engine/namekeygenerator.ts'
import { ref } from '../src/engine/ref.ts'
import { CompressionManager, CompressionType } from '../src/formats/compression.ts'
import { Dict_DataType } from '../src/engine/enums.ts'
import { G } from '../src/engine/globals.ts'
import { standIn } from './stand-in.ts'

const program = 'build/chunks/chunks'
const ROUNDS = 100

// ----------------------------------------------------------- bytes

const latin = (b: Uint8Array): string => Buffer.from(b.buffer, b.byteOffset, b.byteLength).toString('latin1')

class Bytes {
  data = Buffer.alloc(1 << 16)
  length = 0
  private room(n: number): number {
    if (this.length + n > this.data.length) this.data = Buffer.concat([this.data], Math.max(this.length + n, this.data.length * 2))
    this.length += n
    return this.length - n
  }
  u8(v: number): this { const at = this.room(1); this.data[at] = v; return this }
  u16(v: number): this { const at = this.room(2); this.data.writeUInt16LE(v & 0xffff, at); return this }
  u32(v: number): this { const at = this.room(4); this.data.writeUInt32LE(v >>> 0, at); return this }
  raw(b: Uint8Array): this { const at = this.room(b.length); this.data.set(b, at); return this }
  text(b: Uint8Array | string): this { const bytes = typeof b === 'string' ? Buffer.from(b, 'latin1') : b; return this.u32(bytes.length).raw(bytes) }
  wide(s: string): this { this.u32(s.length); for (let i = 0; i < s.length; i++) this.u16(s.charCodeAt(i)); return this }
  get bytes(): Buffer { return this.data.subarray(0, this.length) }
}

// ----------------------------------------------------------- the tasks in the port, the same as in tools/original/chunks.cpp

class Tasks {
  at = 0
  declare data: Buffer
  constructor(data: Buffer) { this.data = data }
  u8(): number { return this.data[this.at++]! }
  u16(): number { this.at += 2; return this.data.readUInt16LE(this.at - 2) }
  u32(): number { this.at += 4; return this.data.readUInt32LE(this.at - 4) }
  real(): number { this.at += 4; return this.data.readFloatLE(this.at - 4) }
  bytes(): Buffer { const n = this.u32(); this.at += n; return this.data.subarray(this.at - n, this.at) }
  text(): string { return latin(this.bytes()) }
  wide(): string { let s = ''; for (let n = this.u32(); n; n--) s += String.fromCharCode(this.u16()); return s }
}

function pack(t: Tasks): Buffer {
  const source = t.bytes()
  const packed = new Uint8Array(source.length * 2 + 1000)
  const length = CompressionManager.compressData(CompressionType.COMPRESSION_REFPACK, source, source.length, packed, packed.length)
  const again = Buffer.alloc(source.length)
  const same = CompressionManager.decompressData(packed, length, again, source.length) === source.length && again.equals(source)
  return new Bytes().text(packed.subarray(0, length)).u32(Number(same)).bytes
}

function unpack(t: Tasks): Buffer {
  const room = t.u32()
  const packed = t.bytes()
  const type = CompressionManager.getCompressionType(packed, packed.length)
  const out = new Bytes().u32(type).u32(Number(CompressionManager.isDataCompressed(packed, packed.length))).u32(CompressionManager.getUncompressedSize(packed, packed.length))
  const dest = new Uint8Array(room).fill(0x5a)
  return out.u32(type > CompressionType.COMPRESSION_REFPACK ? 0 : CompressionManager.decompressData(packed, packed.length, dest, room)).text(dest).bytes
}

const key = (t: Tasks): number => G.TheNameKeyGenerator!.nameToKey(t.text())

function write(t: Tasks): Buffer {
  const stream = new Bytes()
  const chunks = new DataChunkOutput({ write: (p, n) => { stream.raw(p.subarray(0, n)); return n } })
  for (;;) {
    const what = String.fromCharCode(t.u8())
    if (what === 'E') break
    if (what === 'O') { const name = t.text(); chunks.openDataChunk(name, t.u16()) }
    if (what === 'C') chunks.closeDataChunk()
    if (what === 'r') chunks.writeReal(t.real())
    if (what === 'i') chunks.writeInt(t.u32() | 0)
    if (what === 'b') chunks.writeByte(t.u8() << 24 >> 24)
    if (what === 'a') chunks.writeAsciiString(t.text())
    if (what === 'u') chunks.writeUnicodeString(t.wide())
    if (what === 'y') { const b = t.bytes(); chunks.writeArrayOfBytes(b, b.length) }
    if (what === 'k') chunks.writeNameKey(key(t))
    if (what === 'd') {
      const d = new Dict()
      for (let n = t.u16(); n; n--) {
        const type = t.u8()
        const k = key(t)
        if (type === 0) d.setBool(k, t.u8() !== 0)
        if (type === 1) d.setInt(k, t.u32() | 0)
        if (type === 2) d.setReal(k, t.real())
        if (type === 3) d.setAsciiString(k, t.text())
        if (type === 4) d.setUnicodeString(k, t.wide())
      }
      chunks.writeDict(d)
    }
  }
  chunks.destroy()
  return new Bytes().text(stream.bytes).bytes
}

function read(t: Tasks): Buffer {
  const bytes = t.bytes()
  const name = t.text()
  G.TheFileSystem = standIn<typeof G.TheFileSystem>({ openFile: path => (path === 'there' ? { size: () => bytes.length, readEntireAndClose: () => bytes, close: () => {} } : null) })
  const labels: string[] = []
  const parents: string[] = []
  const steps: string[] = []
  for (let n = t.u8(); n; n--) { labels.push(t.text()); parents.push(t.text()); steps.push(t.text()) }

  const saw: string[] = []
  let left = 2000
  const say = (what: string, value: number | boolean): void => { saw.push(`${what} ${Number(value)}`) }
  const sayBytes = (what: string, b: Uint8Array): void => { saw.push([what, ...Array.from(b, x => x.toString(16).padStart(2, '0'))].join(' ')) }
  const sayText = (s: string): void => sayBytes('ascii', Buffer.from(s, 'latin1'))
  const sayWide = (s: string): void => { saw.push(['wide', ...Array.from({ length: s.length }, (_, i) => s.charCodeAt(i))].join(' ')) }
  const four = new DataView(new ArrayBuffer(4))
  const sayReal = (r: number): void => { four.setFloat32(0, r); say('real', r !== r ? -1 : four.getUint32(0)) }
  const sayDict = (d: Dict): void => {
    say('dict', d.getPairCount())
    for (let i = 0; i < d.getPairCount(); i++) {
      say('key', d.getNthKey(i))
      switch (d.getNthType(i)) {
        case Dict_DataType.DICT_BOOL: say('bool', d.getNthBool(i)); break
        case Dict_DataType.DICT_INT: say('int', d.getNthInt(i)); break
        case Dict_DataType.DICT_REAL: sayReal(d.getNthReal(i)); break
        case Dict_DataType.DICT_ASCIISTRING: sayText(d.getNthAsciiString(i)); break
        case Dict_DataType.DICT_UNICODESTRING: sayWide(d.getNthUnicodeString(i)); break
        default: say('none', 0)
      }
    }
  }
  const sayState = (file: DataChunkInput): void => {
    sayText(file.getChunkLabel())
    say('version', file.getChunkVersion())
    say('size', file.getChunkDataSize())
    say('left', file.getChunkDataSizeLeft())
    say('ends', Number(file.atEndOfChunk()) * 2 + Number(file.atEndOfFile()))
  }
  const enough = new Error('enough')
  const parser = (N: number) => (file: DataChunkInput, info: DataChunkInfo, userData: unknown): boolean => {
    say('parser', N)
    say('userData', userData as number)
    sayText(info.label)
    sayText(info.parentLabel)
    say('version', info.version)
    say('size', info.dataSize)
    for (const step of steps[N]!) {
      if (--left < 0) throw enough
      const ver = ref(0)
      const some = new Uint8Array(5)
      switch (step) {
        case 'r': sayReal(file.readReal()); break
        case 'i': say('int', file.readInt()); break
        case 'b': say('byte', file.readByte()); break
        case 'a': sayText(file.readAsciiString()); break
        case 'u': sayWide(file.readUnicodeString()); break
        case 'y': file.readArrayOfBytes(some, 5); sayBytes('bytes', some); break
        case 'k': say('key', file.readNameKey()); break
        case 'd': sayDict(file.readDict()); break
        case 'w': for (let n = 0; n < 50 && !file.atEndOfChunk(); n++) say('int', file.readInt()); break
        case 'p': say('parsed', file.parse((userData as number) + 1)); break
        case 'o': sayText(file.openDataChunk(ver)); say('version', ver.value); break
        case 'c': file.closeDataChunk(); break
        case 's': sayState(file); break
        case 'f': return false
      }
    }
    return true
  }

  const stream = new CachedFileInputStream()
  say('open', stream.open(name))
  if (name === 'there') {
    const file = new DataChunkInput(stream)
    say('valid', file.isValidFileType())
    say('at', stream.tell())
    labels.forEach((label, i) => file.registerParser(label, parents[i]!, parser(i), 77))
    for (let round = 1; round < 3; round++) {
      try {
        say('parsed', file.parse(round * 100))
      } catch (e) {
        if (e === enough) say('enough', 0)
        else if ((e as Error).message === 'ERROR_CORRUPT_FILE_FORMAT') say('error', 1)
        else throw e
      }
      say('at', stream.tell())
      sayState(file)
      file.reset()
      say('at', stream.tell())
    }
    while (!file.atEndOfFile() && --left > 0) {
      sayText(file.openDataChunk(ref(0)))
      sayState(file)
      file.closeDataChunk()
    }
    const some = new Uint8Array(5)
    say('seek', stream.absoluteSeek(3))
    say('read', stream.read(some, 5))
    sayBytes('bytes', some)
    stream.rewind()
    say('at', stream.tell())
    say('seek', stream.absoluteSeek(bytes.length * 1000 + 1))
    say('end', stream.eof())
    stream.close()
    say('read', stream.read(some, 5))
    say('end', stream.eof())
  }
  return new Bytes().text(saw.map(line => `${line}\n`).join('')).bytes
}

function runPort(task: Buffer): Buffer {
  G.TheNameKeyGenerator = new NameKeyGenerator()
  G.TheNameKeyGenerator.init()
  const t = new Tasks(task)
  return { P: pack, U: unpack, W: write, R: read }[String.fromCharCode(t.u8())]!(t)
}

// ----------------------------------------------------------- the tasks of a round

let state = 1
function next(): number {
  state ^= state << 13
  state ^= state >>> 17
  state ^= state << 5
  return state >>> 0
}
const below = (n: number): number => next() % n
const pick = <T>(list: ArrayLike<T>): T => list[below(list.length)]!
const chance = (n: number): boolean => below(n) === 0
const noise = (n: number, letters = 256): Buffer => Buffer.from(Array.from({ length: n }, () => below(letters)))
const ascii = (n: number): string => latin(Buffer.from(Array.from({ length: n }, () => 1 + below(255))))
const task = (kind: string): Bytes => new Bytes().u8(kind.charCodeAt(0))

/** Bytes with repetitions whose lengths and distances lie around the borders between the forms of RefPack. */
function material(): Buffer {
  if (chance(3)) return noise(pick([below(20), below(700), 112, 113, 116, 1000]), pick([1, 2, 3, 40, 256]))
  const limit = pick([200, 3000, 20000, 40000, 300000])
  const out = new Bytes().raw(noise(1 + below(30)))
  while (out.length < limit) {
    const distance = pick([1, 2, 3, 1 + below(40), 1022, 1023, 1024, 1025, 16382, 16383, 16384, 16385, 131069, 131070, 131071, 131072, 131073, 1 + below(130000)])
    const length = pick([2, 3, 4, 5, 9, 10, 11, 12, 66, 67, 68, 1027, 1028, 1029, 1030, below(3000), below(100)])
    if (distance <= out.length) for (let i = 0; i < length; i++) out.u8(out.data[out.length - distance]!)
    out.raw(noise(pick([0, 1, 2, 3, 4, 5, 111, 112, 113, 115, 116, 117, below(300)])))
  }
  return out.bytes
}

/** The same with other bytes, too short, or both. The first `spared` bytes stay. */
function damaged(whole: Buffer, spared: number): Buffer {
  const bytes = Buffer.from(chance(2) ? whole : whole.subarray(0, spared + below(Math.max(whole.length - spared, 1))))
  if (bytes.length > spared) for (let n = below(4); n; n--) bytes[spared + (chance(2) ? below(Math.min(40, bytes.length - spared)) : below(bytes.length - spared))] = below(256)
  return bytes
}

function packed(source: Uint8Array): Buffer {
  const dest = Buffer.alloc(source.length * 2 + 1000)
  return dest.subarray(0, CompressionManager.compressData(CompressionType.COMPRESSION_REFPACK, source, source.length, dest, dest.length))
}

function opened(file: Uint8Array): CachedFileInputStream {
  const stream = new CachedFileInputStream()
  G.TheFileSystem = standIn<typeof G.TheFileSystem>({ openFile: () => ({ size: () => file.length, readEntireAndClose: () => file, close: () => {} }) })
  stream.open('')
  return stream
}

/** How many names the table of contents of a file of chunks promises. */
function namesIn(file: Uint8Array): number {
  const head = Buffer.alloc(8)
  opened(file).read(head, 8)
  return head.readInt32LE(4)
}

const EAR = Buffer.from('EAR\0\0\0\0\0', 'latin1')

function* packing(): Generator<Bytes> {
  const source = material()
  yield task('P').text(source)
  const whole = packed(source)
  const room = (): number => (chance(3) ? Math.max(0, source.length + below(9) - 4) : source.length)
  yield task('U').u32(room()).text(damaged(whole, 8))
  // The other headers: with a size to skip, and with sizes of four bytes.
  const size = Buffer.alloc(4)
  size.writeUInt32BE(chance(9) ? next() : source.length)
  const type = pick([0x10, 0x11, 0x90, 0x91])
  const field = type & 0x80 ? size : size.subarray(1)
  const header = Buffer.concat([EAR, Buffer.from([type, 0xfb]), type & 1 ? noise(field.length) : Buffer.alloc(0), field])
  const other = Buffer.concat([header, whole.subarray(13)])
  yield task('U').u32(room()).text(chance(2) ? other : damaged(other, 8))
  yield task('U').u32(below(3000)).text(Buffer.concat([EAR, Buffer.from([0x10, 0xfb, 0, below(12), below(256)]), noise(below(600))]))
  yield task('U').u32(20).text(Buffer.concat([Buffer.from(pick(['NOX', 'ZL0', 'ZL1', 'ZL5', 'ZL9', 'ZLA', 'EAB', 'EAH', 'EAR', 'EAX', 'zl5']) + pick(['\0', '\0', ' ']), 'latin1'), noise(below(9))]))
}

const LABELS = ['Hill', 'Pond', 'Stone', 'Fence', 'Mill', 'Cart', 'A label that is longer than others', 'L'.repeat(258)]
const KEYS = Array.from({ length: 40 }, (_, i) => `key${i * i}`)

const real = (): number => (chance(3) ? pick([0, 0x80000000, 0x3f800000, 1, 0x7f800000]) : next() % 0x7f800000 + (chance(2) ? 0x80000000 : 0))
const wide = (): string => String.fromCharCode(...Array.from({ length: below(12) }, () => 1 + below(65535)))

function* chunks(): Generator<Bytes> {
  // Each label has its fields. A chunk with 'p' ends with chunks inside it.
  const fields = LABELS.map(() => Array.from({ length: below(6) }, () => pick('ribauykd')).join('') + pick(['', '', 'p', 'p', 'w']))
  const scopes = new Set<string>()
  const t = task('W')
  const op = (c: string): Bytes => t.u8(c.charCodeAt(0))
  const tree = (parent: number, depth: number): void => {
    for (let n = below(depth ? 4 : 6); n; n--) {
      const label = below(chance(4) ? LABELS.length : 4)
      scopes.add(`${label} ${parent}`)
      op('O').text(LABELS[label]!).u16(next())
      for (const f of fields[label]!) {
        if (f === 'r') op('r').u32(real())
        if (f === 'i') op('i').u32(next())
        if (f === 'b') op('b').u8(next())
        if (f === 'a') op('a').text(ascii(chance(200) ? 65536 + below(9) : below(20)))
        if (f === 'u') op('u').wide(wide())
        if (f === 'y') op('y').text(noise(5))
        if (f === 'k') op('k').text(pick(KEYS))
        if (f === 'w') for (let i = below(4); i; i--) op('i').u32(next())
        if (f === 'd') {
          const n = below(8)
          op('d').u16(n)
          for (let i = 0; i < n; i++) {
            const type = below(5)
            t.u8(type).text(pick(KEYS))
            if (type === 0) t.u8(below(2))
            if (type === 1) t.u32(next())
            if (type === 2) t.u32(real())
            if (type === 3) t.text(ascii(below(9)))
            if (type === 4) t.wide(wide())
          }
        }
        if (f === 'p' && depth < 4) tree(label, depth + 1)
      }
      if (chance(6)) op('y').text(noise(below(14)))
      if (!chance(60)) op('C')
      if (chance(60)) op('C')
    }
  }
  tree(-1, 0)
  op('E')
  yield t

  const file = Buffer.from(runPort(t.bytes).subarray(4))
  for (const form of ['whole', 'packed', 'damaged', 'damaged']) {
    const r = task('R')
    let bytes = form === 'whole' ? file : form === 'packed' ? packed(file) : chance(3) ? damaged(packed(file), 8) : damaged(file, chance(4) ? 0 : 4)
    if (form === 'damaged' && chance(4)) {
      // The size of the first chunk, too large, too small or negative.
      bytes = Buffer.from(file)
      const at = new DataChunkInput(opened(file)).m_fileposOfFirstChunk
      if (at + 10 <= bytes.length) bytes.writeInt32LE(pick([below(200), -below(200), next() | 0]), at + 6)
    }
    // Both sides would read millions of names that are not there, until the memory is full.
    if (namesIn(bytes) > 100000) bytes = file
    r.text(bytes).text(chance(30) ? 'not there' : 'there')
    const parsers = [...scopes].map(s => s.split(' ').map(Number) as [number, number]).filter(() => !chance(6)).sort(() => below(3) - 1).slice(0, 7)
    if (parsers.length && chance(4)) parsers.push(parsers[0]!)
    r.u8(parsers.length)
    for (const [label, parent] of parsers) {
      let steps = ''
      for (const f of fields[label]!) steps += (chance(5) ? 's' : '') + (chance(40) ? pick('ribauykdwpocsf') : f)
      if (chance(12)) steps = steps.slice(0, below(steps.length + 1))
      if (chance(12)) steps += pick(['f', 'oc', 'osrc', 'cs', 'p', 'w'])
      r.text(LABELS[label]!.slice(0, 256)).text(parent < 0 ? '' : LABELS[parent]!).text(steps)
    }
    yield r
  }
}

/** The tasks of a block in which the port gives something else than the reference. */
function differing(block: number): { count: number; bad: string[] } {
  const tasks: Buffer[] = []
  state = (0x9e3779b9 ^ Math.imul(block, 2654435761)) | 0 || 1
  for (let i = 0; i < ROUNDS; i++) for (const make of [packing, chunks]) for (const t of make()) tasks.push(Buffer.from(t.bytes))
  // Once a source of more than 0xffffff bytes, whose header is another.
  if (block === 0) tasks.push(Buffer.from(task('P').text(Buffer.concat(Array.from({ length: 300 }, () => Buffer.concat([noise(500), Buffer.alloc(56000, below(256))])))).bytes))
  const theirs = execFileSync(program, { input: Buffer.concat(tasks), maxBuffer: 1 << 30, env: { ...process.env, GLIBC_TUNABLES: 'glibc.malloc.perturb=255:glibc.malloc.tcache_count=0' } })
  const bad: string[] = []
  let at = 0
  tasks.forEach((t, i) => {
    const length = theirs.readUInt32LE(at)
    const original = theirs.subarray(at + 4, at + 4 + length)
    at += 4 + length
    const ours = Buffer.from(runPort(t))
    if (workerData.fault && block === 1 && i === 77) ours[ours.length - 1]! ^= 1
    if (ours.equals(original)) return
    // What a reading task saw is text after its length.
    const text = t[0] === 0x52
    let first = text ? 4 : 0
    while (first < ours.length && ours[first] === original[first]) first++
    const near = (b: Buffer): string => (text ? JSON.stringify(latin(b.subarray(Math.max(4, first - 60), first + 30))) : b.subarray(first, first + 16).toString('hex'))
    bad.push(`block ${block}, task ${i} (${String.fromCharCode(t[0]!)}): from byte ${first} on (${ours.length} and ${original.length}): port ${near(ours)}, reference ${near(original)}`)
  })
  if (at !== theirs.length) throw new Error(`block ${block}: the reference gave ${theirs.length - at} bytes too many`)
  return { count: tasks.length, bad }
}

// ----------------------------------------------------------- the reference, built from its own files

function build(folder: string): void {
  const include = 'build/chunks/include'
  mkdirSync(join(include, 'Common'), { recursive: true })
  for (const header of ['PreRTS.h', 'windows_compat.h', 'vfw_compat.h', 'Common/INI.h', 'Common/file.h', 'Common/FileSystem.h']) writeFileSync(join(include, header), '#include "chunks.h"\n')
  const engine = 'Core/GameEngine/Source/Common'
  const hour = 'GeneralsMD/Code/GameEngine'
  const libraries = 'Core/Libraries/Source'
  const packing = `${libraries}/Compression`
  const folders = [`${hour}/Include`, 'Core/GameEngine/Include', `${libraries}/Lib/Include`, packing, `${libraries}/WWVegas`, `${libraries}/WWVegas/WWLib`,
    'Dependencies/Utility', 'Dependencies/Precompiled', 'Dependencies/ICU', 'Core/GeneralsX/CompatLib/Include']
  const sources = [`${hour}/Source/Common/System/DataChunk.cpp`, `${hour}/Source/Common/NameKeyGenerator.cpp`, `${engine}/Dict.cpp`,
    ...['AsciiString', 'UnicodeString', 'GameMemoryNull'].map(f => `${engine}/System/${f}.cpp`),
    `${packing}/CompressionManager.cpp`, ...['ref', 'btree', 'huff'].flatMap(f => [`${packing}/EAC/${f}decode.cpp`, `${packing}/EAC/${f}encode.cpp`])]
  const defines = ['DISABLE_GAMEMEMORY', 'RTS_ZEROHOUR=1', 'RTS_RELEASE', 'NDEBUG', 'HAVE_STRLCPY', 'HAVE_STRLCAT', 'HAVE_WCSLCPY', 'HAVE_WCSLCAT']
  // Local variables that nobody sets, and with GLIBC_TUNABLES new memory, are zero: that is what the port gives for bytes past the end of a file.
  execFileSync('g++', ['-std=c++20', '-O1', '-w', '-ftrivial-auto-var-init=zero', ...defines.map(d => `-D${d}`), '-I', include, '-I', 'tools/original',
    ...folders.flatMap(f => ['-I', join(folder, f)]), '-include', 'Precompiled/BasePrecomp.h', 'tools/original/chunks.cpp', ...sources.map(f => join(folder, f)), '-lz', '-o', program],
  { stdio: 'inherit' })
}

if (isMainThread) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { fault: { type: 'boolean', default: false }, threads: { type: 'string', default: '3' } } })
  const folder = positionals[0]
  if (!folder) throw new Error('usage: node judge/chunks.ts <folder of GeneralsX> [blocks] [--fault] [--threads 3]')
  build(folder)
  const blocks = Number(positionals[1] ?? 6)
  let given = 0
  let count = 0
  let different = 0
  await Promise.all(Array.from({ length: Number(values.threads) }, () => new Promise<void>((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { fault: values.fault } })
    const give = (): void => {
      if (given < blocks) worker.postMessage(given++)
      else void worker.terminate().then(() => done())
    }
    worker.on('error', fail)
    worker.on('message', (answer: { count: number; bad: string[] }) => {
      count += answer.count
      different += answer.bad.length
      for (const line of answer.bad.slice(0, 3)) console.log(line)
      give()
    })
    give()
  })))
  console.log(`${count - different} of ${count} tasks give the same bytes`)
  process.exitCode = different ? 1 : 0
} else parentPort!.on('message', (block: number) => parentPort!.postMessage(differing(block)))
