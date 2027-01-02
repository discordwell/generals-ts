// One of the workers that have larger pictures in the place of the game's: from the set of enlarged pictures on the net (art.ts), and what is not in it or does not come it makes itself, on the player's machine and for him alone.
// What it has made it keeps in the browser's storage, so it is made once. src/browser/larger.ts asks.

import { giveBack } from '../../engine/giveback.ts'
import type { ArtPicture } from '../artform.ts'
import { isLayer, pointsOf, putMark, takeMark, withColour } from '../artpoints.ts'
import { apart, cutsOf, type Sheet, together } from '../cuts.ts'
import { type FromLarger, Kind, type Packed, type ToLarger } from '../larger.ts'
import { linkTo } from '../link.ts'
import { checksum } from '../checksum.ts'
import type { FromArt, ToArt } from './art.ts'
import { GpuNet } from './net.ts'
import { sideOf, withBar } from './bars/bars.ts'

/** The crates as WebAssembly, where what the net has learned is, and the way to the set, or null when there is none for this page. */
export interface Tools { crate: WebAssembly.Module | null; net: string; art: MessagePort | null }

/** The functions of rust/drawpage/src/larger.rs */
interface Exports {
  memory: WebAssembly.Memory
  _initialize?(): void
  room(words: number): number
  set_net(): number
  begin_larger(width: number, height: number, scale: number, kind: Kind, most: number): number
  see_piece(number: number): number
  take_piece(number: number, by: number): void
  draw_piece(number: number): void
  end_larger(form: number): number
  pack_picture(width: number, height: number, form: number): number
  simplify_own(): number
}

/** Whether tools/page.ts serves this page to somebody who works on it. */
declare const DEVELOPMENT: boolean

/** Another number for another way to make them: what was made before then goes. */
const WAY = 7
const ASTC = 0x93b0, RGBA8 = 0x8058
/** `form` of rust/drawpage/src/larger.rs: four bytes for each point and no smaller ones */
const RGBA = 2
const formOf = (format: number): number => (format === RGBA8 ? RGBA : format === ASTC ? 1 : 0)
const FOLDER = `larger ${WAY}`
/** Bytes that all of them may have together. */
const ROOM = 1e9

const link = linkTo(self as unknown as Worker)
const send = <K extends keyof FromLarger>(kind: K, data: FromLarger[K], transfer?: Transferable[]): void => link.send(kind, data, transfer)
let program: Promise<Exports> | null = null, learned: Promise<GpuNet | null> | null = null
let folder: Promise<FileSystemDirectoryHandle | null> | null = null
const failed = (id: number) => (error: unknown): void => {
  console.warn('No larger picture:', error)
  send('failed', id)
}
/** They are made one after the other. */
let last: Promise<void> = Promise.resolve()

let tools: Tools
link.on<Tools>('tools', given => {
  tools = given
  if (tools.art) askSet = waysTo(tools.art)
})
link.on<ToLarger['ask']>('ask', order => void answer(order).catch(failed(order.id)))
link.on<ToLarger['simplify']>('simplify', ({ id, words }) => void (program ??= start()).then(crate => {
  move(crate, new Uint8Array(words))
  const less = taken(crate, crate.simplify_own())
  send('simpler', { id, words: less.buffer }, [less.buffer])
}).catch(error => {
  console.warn('A model is not simplified here:', error)
  send('simpler', { id, words: new ArrayBuffer(0) })
}))
link.on<ToLarger['make']>('make', letter => void (last = last.then(() => make(letter)).catch(failed(letter.order.id)).then(() => giveBack(letter.points))))

async function answer(order: ToLarger['ask']): Promise<void> {
  if (order.kind === Kind.BAR) return send('missing', order.id)
  // Without a file its own points say what it is, and they are not here yet.
  const isKnown = order.scale > 1 && (order.sum[0] !== 0 || order.sum[1] !== 0), picture = isKnown && order.kind !== Kind.BODY ? await askSet(order) : null
  const kept = isKnown ? picture && await unpack(picture, order) || await read(order) : null
  if (kept) hand(order.id, kept)
  else send('missing', order.id)
}

let askSet = async (_: ToLarger['ask']): Promise<ArtPicture | null> => null
function waysTo(port: MessagePort): typeof askSet {
  const set = linkTo(port), waiting = new Map<number, (picture: ArtPicture | null) => void>()
  set.on<FromArt['picture']>('picture', ({ id, picture }) => {
    waiting.get(id)?.(picture)
    waiting.delete(id)
  })
  port.start()
  return ({ id, sum, large }) => new Promise(resolve => {
    waiting.set(id, resolve)
    set.send('ask', { id, sum, large } satisfies ToArt['ask'])
  })
}
/** They are unpacked one after the other too: a large one has 16 MB of points. */
let lastUnpacked: Promise<unknown> = Promise.resolve()
function unpack(picture: ArtPicture, { colour, format }: ToLarger['ask']): Promise<Kept | null> {
  const next = lastUnpacked.then(async () => {
    const crate = await (program ??= start()), { width, height } = picture, points = await pointsOf(picture)
    if (colour) withColour(points, colour)
    move(crate, new Uint8Array(points.buffer))
    return { width, height, format, bytes: taken(crate, crate.pack_picture(width, height, formOf(format))) }
  }).catch(error => (console.warn('A picture of the set cannot be read:', error), null))
  lastUnpacked = next
  return next
}
/** What the crate has left in its block, so many words. */
const taken = ({ memory, room }: Exports, words: number): Uint8Array<ArrayBuffer> => {
  const at = room(words)
  return new Uint8Array(memory.buffer, at, 4 * words).slice()
}

/** The frame of the control bar. It is drawn sooner than it would be read out of the browser's storage, so none is kept. */
async function makeBar({ order: { id, scale, format }, width, height, points }: ToLarger['make']): Promise<void> {
  const side = sideOf({ width, height, points: new Uint8Array(points) })
  if (!side) return send('failed', id)
  const crate = await (program ??= start()), picture = { width: scale * width, height: scale * height }
  put(crate, withBar(side, scale))
  hand(id, { ...picture, format, bytes: taken(crate, crate.pack_picture(picture.width, picture.height, formOf(format))) })
}

async function make(letter: ToLarger['make']): Promise<void> {
  const { order, width, height, points } = letter
  if (order.kind === Kind.BAR) return makeBar(letter)
  // Who only packs one needs no net.
  const crate = await (program ??= start()), card = order.scale > 1 && order.kind !== Kind.BODY ? await (learned ??= learn(crate)) : null, form = formOf(order.format)
  if (!order.sum[0] && !order.sum[1]) order.sum = checksum(new Uint8Array(points))
  // It may have been made since it was asked for, by another one or before the card was lost.
  const isKept = order.scale > 1 || DEVELOPMENT, kept = isKept ? await read(order) : null
  if (kept) return hand(order.id, kept)
  const own: Sheet = { width, height, points: new Uint8Array(points) }, { scale } = order, cuts = scale > 1 ? cutsOf(order.cuts ?? [], width, height) : []
  const pack = (points: Uint8Array): Uint8Array<ArrayBuffer> => {
    move(crate, points)
    return taken(crate, crate.pack_picture(scale * width, scale * height, form))
  }
  let bytes: Uint8Array<ArrayBuffer>
  if (scale === 1) bytes = pack(own.points)
  else if (cuts.length > 0) {
    const { sheet, places } = apart(own, cuts), large = await enlarge(crate, card, sheet, scale, RGBA, order.kind)
    bytes = pack(together({ width: scale * sheet.width, height: scale * sheet.height, points: large }, places, cuts, scale, width, height).points)
    giveBack(large.buffer)
  } else if (isLayer(order.colour)) {
    const mark = takeMark(own.points), large = await enlarge(crate, card, own, scale, RGBA, order.kind)
    putMark(large, mark, width, height, scale)
    bytes = pack(large)
  } else bytes = await enlarge(crate, card, own, scale, form, order.kind)
  if (bytes.length === 0) throw new Error(`${width} by ${height}`)
  const picture = { width: scale * width, height: scale * height, format: order.format, bytes }
  if (isKept) await write(order, picture)
  hand(order.id, picture, scale > 1 && order.kind !== Kind.BODY ? card !== null && !card.isLost : undefined)
}

/** Points along a side of what the net makes at once: it has up to seven tables with 48 numbers for each of them. On the processor these are twice as long, and stay in the crate's memory. */
const PIECE = { card: 384, processor: 256 }
/** The larger one, or nothing. Between two pieces the crate does what others ask of it. */
async function enlarge(crate: Exports, card: GpuNet | null, { width, height, points }: Sheet, scale: number, form: number, kind: Kind): Promise<Uint8Array<ArrayBuffer>> {
  const isOnCard = card !== null && !card.isLost
  move(crate, points)
  const count = crate.begin_larger(width, height, scale, kind, isOnCard ? PIECE.card : PIECE.processor)
  for (let number = 0; number < count; number++) {
    if (isOnCard) {
      const size = crate.see_piece(number), wide = size & 0x3fff, high = size >> 14 & 0x3fff
      const large = await card.run(taken(crate, wide * high), wide, high, size >> 28)
      move(crate, large)
      crate.take_piece(number, card.scale)
    } else {
      crate.draw_piece(number)
      await new Promise(resolve => setTimeout(resolve))
    }
  }
  return taken(crate, crate.end_larger(form))
}

/** All levels behind each other */
interface Kept { width: number; height: number; format: number; bytes: Uint8Array<ArrayBuffer> }

function hand(id: number, { width, height, format, bytes }: Kept, isByCard?: boolean): void {
  const levels: Uint8Array[] = []
  for (let level = 0, at = 0; at < bytes.length; level++) {
    const size = (format === RGBA8 ? 64 : 16) * Math.ceil(Math.max(1, width >> level) / 4) * Math.ceil(Math.max(1, height >> level) / 4)
    levels.push(bytes.subarray(at, at += size))
  }
  send('there', { id, picture: { width, height, format, levels } satisfies Packed, ...(isByCard !== undefined && { isByCard }) }, [bytes.buffer])
}

function put({ memory, room }: Exports, ...parts: Uint8Array[]): void {
  let at = room(Math.ceil(parts.reduce((sum, part) => sum + part.length, 0) / 4))
  for (const part of parts) {
    new Uint8Array(memory.buffer).set(part, at) // It is another one when it had to grow.
    at += part.length
  }
}

/** Nobody here needs them any more. */
function move(crate: Exports, points: Uint8Array): void {
  put(crate, points)
  giveBack(points.buffer)
}

async function start(): Promise<Exports> {
  const module = tools.crate
  if (!module) throw new Error('The crate that draws is not there.')
  // It draws nothing here, and asks for nothing of the system.
  const imports: Record<string, Record<string, () => number>> = {}
  for (const { module: from, name, kind } of WebAssembly.Module.imports(module)) if (kind === 'function') (imports[from] ??= {})[name] = () => 0
  const made = (await WebAssembly.instantiate(module, imports)).exports as unknown as Exports
  made._initialize?.()
  return made
}
/** Only whoever makes one needs the net, and nobody for a body. On the graphics card, or null: then the crate has it. */
async function learn(crate: Exports): Promise<GpuNet | null> {
  const answer = await fetch(tools.net)
  if (!answer.ok) throw new Error(`${tools.net}: ${answer.status}`)
  const net = await answer.arrayBuffer()
  put(crate, new Uint8Array(net))
  if (!crate.set_net()) throw new Error('This is no net.')
  return GpuNet.open(net)
}

// ---- The storage. Without one they are made anew each time.

const nameOf = ({ sum: [low, high], colour, scale, format }: ToLarger['ask']): string => [high.toString(16).padStart(8, '0') + low.toString(16).padStart(8, '0'), colour.toString(16), scale, format.toString(16)].join('-')

function open(): Promise<FileSystemDirectoryHandle | null> {
  return folder ??= (async () => {
    const root = await navigator.storage.getDirectory()
    return root.getDirectoryHandle(FOLDER, { create: true })
  })().catch(() => null)
}
let isTidy = false
/** To look at some thousand pictures takes most of a second, and these workers come and go all through a game: so only who puts something there does it, once, and nobody waits for it. One of the workers is enough. */
function tidyOnce(own: FileSystemDirectoryHandle): void {
  if (isTidy) return
  isTidy = true
  void navigator.locks?.request('generals-ts larger', { ifAvailable: true }, async lock => { if (lock) await tidy(await navigator.storage.getDirectory(), own) }).catch(() => {})
}
async function tidy(root: FileSystemDirectoryHandle, own: FileSystemDirectoryHandle): Promise<void> {
  for await (const name of (root as unknown as { keys(): AsyncIterable<string> }).keys()) if (name.startsWith('larger ') && name !== FOLDER) await root.removeEntry(name, { recursive: true })
  const files: { name: string; size: number; time: number }[] = []
  for await (const handle of (own as unknown as { values(): AsyncIterable<FileSystemFileHandle> }).values()) {
    const { size, lastModified } = await handle.getFile()
    files.push({ name: handle.name, size, time: lastModified })
  }
  let sum = files.reduce((sum, { size }) => sum + size, 0)
  if (sum <= ROOM) return
  for (const { name, size } of files.sort((a, b) => a.time - b.time)) {
    if (sum <= 0.7 * ROOM) break
    await own.removeEntry(name).catch(() => {})
    sum -= size
  }
}

/** Width, height, format, bytes behind it */
const HEAD = 16
/** Where a tool keeps it for the next browser that it starts, whose storage is empty: serve() of tools/page.ts. */
const placeOf = (order: ToLarger['ask']): string => `kept/${WAY}/${nameOf(order)}`
async function read(order: ToLarger['ask']): Promise<Kept | null> {
  const file = await (await open())?.getFileHandle(nameOf(order)).then(handle => handle.getFile()).catch(() => null)
    ?? (DEVELOPMENT ? await fetch(placeOf(order)).then(answer => (answer.ok ? answer.blob() : null)).catch(() => null) : null)
  if (!file || file.size <= HEAD) return null
  const all = await file.arrayBuffer(), [width, height, format, length] = new Uint32Array(all, 0, 4) as unknown as [number, number, number, number]
  return length === all.byteLength - HEAD ? { width, height, format, bytes: new Uint8Array(all, HEAD) } : null // Else the browser has ended in the middle.
}
async function write(order: ToLarger['ask'], { width, height, format, bytes }: Kept): Promise<void> {
  const own = await open(), head = new Uint8Array(new Uint32Array([width, height, format, bytes.length]).buffer)
  if (DEVELOPMENT) await fetch(placeOf(order), { method: 'PUT', body: new Blob([head, bytes]) }).catch(() => {})
  if (!own) return
  tidyOnce(own)
  try {
    const file = await (await own.getFileHandle(nameOf(order), { create: true })).createSyncAccessHandle()
    try {
      file.truncate(0)
      file.write(head, { at: 0 })
      file.write(bytes, { at: HEAD })
    } finally {
      file.close()
    }
  } catch {} // Another tab writes the same one, or there is no room.
}
