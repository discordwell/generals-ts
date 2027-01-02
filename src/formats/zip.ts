// Archives of the kind ZIP, as every computer opens them: packed with deflate or not at all, not encrypted, and smaller than 4 GB.

export interface ZipFile {
  /** With / between the names of folders. */
  name: string
  content: Uint8Array<ArrayBuffer>
  time: Date
}

const LOCAL = 0x04034b50
const CENTRAL = 0x02014b50
const END = 0x06054b50
const DEFLATED = 8
const UTF8 = 0x800

const Table = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n
})
export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) crc = Table[(crc ^ byte) & 255]! ^ (crc >>> 8)
  return ~crc >>> 0
}

/** A browser unpacks each piece whole before anybody can count what comes out, and that is a thousand times as much at most. */
const PIECE = 16 << 10
/** Throws when more than `most` bytes come out. */
export const through = async (content: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream, most = Infinity): Promise<Uint8Array<ArrayBuffer>> => {
  let size = 0, at = 0
  const pieces = new ReadableStream<Uint8Array<ArrayBuffer>>({
    pull(controller) {
      if (at < content.length) controller.enqueue(content.subarray(at, (at += PIECE)))
      else controller.close()
    },
  })
  const counted = new TransformStream<Uint8Array, Uint8Array>({
    transform(piece, controller) {
      size += piece.length
      if (size > most) controller.terminate()
      else controller.enqueue(piece)
    },
  })
  const all = await new Response(pieces.pipeThrough(stream).pipeThrough(counted)).arrayBuffer()
  if (size > most) throw new RangeError('it is too large')
  return new Uint8Array(all)
}

const dayOf = (time: Date): number => ((time.getFullYear() - 1980) << 9) | ((time.getMonth() + 1) << 5) | time.getDate()
const hourOf = (time: Date): number => (time.getHours() << 11) | (time.getMinutes() << 5) | (time.getSeconds() >> 1)

/** Numbers of two and four bytes, one behind the other. */
function record(...numbers: [size: 2 | 4, value: number][]): Uint8Array<ArrayBuffer> {
  const view = new DataView(new ArrayBuffer(numbers.reduce((sum, [size]) => sum + size, 0)))
  let at = 0
  for (const [size, value] of numbers) {
    if (size === 2) view.setUint16(at, value, true)
    else view.setUint32(at, value, true)
    at += size
  }
  return new Uint8Array(view.buffer)
}

interface Packed { name: string; method: number; packed: Uint8Array<ArrayBuffer>; size: number; sum: number; hour: number; day: number }
function archiveOf(files: readonly Packed[]): Uint8Array<ArrayBuffer>[] {
  const parts: Uint8Array<ArrayBuffer>[] = []
  const list: Uint8Array<ArrayBuffer>[] = []
  let offset = 0
  let listed = 0
  for (const { name, method, packed, size, sum, hour, day } of files) {
    const path = new TextEncoder().encode(name)
    const common: [2 | 4, number][] = [[2, 20], [2, UTF8], [2, method], [2, hour], [2, day], [4, sum], [4, packed.length], [4, size], [2, path.length], [2, 0]]
    const head = record([4, LOCAL], ...common)
    const entry = record([4, CENTRAL], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset])
    parts.push(head, path, packed)
    list.push(entry, path)
    offset += head.length + path.length + packed.length
    listed += entry.length + path.length
  }
  return [...parts, ...list, record([4, END], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, listed], [4, offset], [2, 0])]
}

export async function writeZip(files: readonly ZipFile[]): Promise<Blob> {
  const all: Packed[] = []
  for (const { name, content, time } of files) {
    all.push({ name, method: DEFLATED, packed: await through(content, new CompressionStream('deflate-raw')), size: content.length, sum: crc32(content), hour: hourOf(time), day: dayOf(time) })
  }
  return new Blob(archiveOf(all), { type: 'application/zip' })
}

/** One whose bytes follow from names and contents alone: nothing is made smaller, since that comes out differently from program to program, and each file is of 1 January 1980. */
export function storeZip(files: readonly { name: string; content: Uint8Array<ArrayBuffer> }[]): Uint8Array<ArrayBuffer> {
  const parts = archiveOf(files.map(({ name, content }) => ({ name, method: 0, packed: content, size: content.length, sum: crc32(content), hour: 0, day: 1 << 5 | 1 })))
  const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let at = 0
  for (const part of parts) {
    all.set(part, at)
    at += part.length
  }
  return all
}

/** Bytes in the files of an archive, if nobody says less: all of them lie in memory at once. */
const LARGEST = 1 << 30

/** Throws when it is none, one of a kind that is not read here, or one with more than `most` bytes in its files or more than `count` of them. */
export async function readZip(archive: Blob, most = LARGEST, count = 0xffff): Promise<ZipFile[]> {
  const bytes = new Uint8Array(await archive.arrayBuffer())
  const damaged = new Error('this ZIP archive is damaged')
  const view = new DataView(bytes.buffer)
  let end = bytes.length - 22
  while (end >= 0 && view.getUint32(end, true) !== END) end-- // A comment may stand behind it.
  if (end < 0) throw new Error('this is no ZIP archive')
  const files: ZipFile[] = []
  // Many may name the same place, and one that gives nothing would be unpacked for hours.
  let unread = bytes.length
  if (view.getUint16(end + 10, true) > count) throw new RangeError(`there are more than ${count} files in it`)
  let at = view.getUint32(end + 16, true)
  for (let left = view.getUint16(end + 10, true); left > 0; left--) {
    if (at + 46 > end || view.getUint32(at, true) !== CENTRAL) throw damaged
    const [flags, method, hour, day] = [8, 10, 12, 14].map(offset => view.getUint16(at + offset, true)) as [number, number, number, number]
    const [nameSize, extraSize, commentSize] = [28, 30, 32].map(offset => view.getUint16(at + offset, true)) as [number, number, number]
    const sum = view.getUint32(at + 16, true)
    const size = view.getUint32(at + 20, true)
    const local = view.getUint32(at + 42, true)
    const name = new TextDecoder(flags & UTF8 ? 'utf-8' : 'windows-1252').decode(bytes.subarray(at + 46, at + 46 + nameSize)).replaceAll('\\', '/')
    at += 46 + nameSize + extraSize + commentSize
    if (name.endsWith('/')) continue
    if (flags & 1 || (method !== 0 && method !== DEFLATED)) throw new Error('this ZIP archive is encrypted or packed in an unusual way')
    if (local + 30 > end) throw damaged
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
    if (method === 0 && size > most) throw new RangeError('it is too large')
    if ((unread -= size) < 0) throw damaged
    const packed = bytes.subarray(start, start + size)
    const time = new Date((day >> 9) + 1980, ((day >> 5) & 15) - 1, day & 31, hour >> 11, (hour >> 5) & 63, (hour & 31) * 2)
    const content = method === 0 ? packed.slice() : await through(packed, new DecompressionStream('deflate-raw'), most).catch(() => null)
    if (content === null || crc32(content) !== sum) throw damaged
    files.push({ name, content, time })
    most -= content.length
  }
  return files
}
