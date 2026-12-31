// One of the workers that make the game's pictures larger, on the player's machine and for him alone. What it has made it keeps in the browser's storage, so it is made once. src/browser/larger.ts asks.

import type { FromLarger, Packed, ToLarger } from '../larger.ts'
import { linkTo } from '../link.ts'

/** The crates as WebAssembly, and what the net has learned. */
export interface Tools { crate: string; net: string }

/** The functions of rust/drawpage/src/larger.rs */
interface Exports {
  memory: WebAssembly.Memory
  _initialize?(): void
  room(words: number): number
  set_net(): number
  make_larger(width: number, height: number, scale: number): number
}

/** Another number for another way to make them: what was made before then goes. */
const WAY = 1
const FOLDER = `larger ${WAY}`
/** Bytes that all of them may have together. */
const ROOM = 1e9

const link = linkTo(self as unknown as Worker)
const send = <K extends keyof FromLarger>(kind: K, data: FromLarger[K], transfer?: Transferable[]): void => link.send(kind, data, transfer)
let started: Promise<Exports> | null = null
let folder: Promise<FileSystemDirectoryHandle | null> | null = null
const asked = new Map<number, ToLarger['ask']>()
/** One after the other. */
let last: Promise<void> = Promise.resolve()
const then = (id: number, act: () => Promise<void>): void => {
  last = last.then(act).catch(error => {
    console.warn('No larger picture:', error)
    asked.delete(id)
    send('failed', id)
  })
}

let tools: Tools
link.on<Tools>('tools', given => void (tools = given))
link.on<ToLarger['ask']>('ask', order => then(order.id, async () => {
  asked.set(order.id, order)
  const kept = await read(order)
  if (!kept) return send('missing', order.id)
  asked.delete(order.id)
  hand(order.id, kept)
}))
link.on<ToLarger['make']>('make', ({ id, width, height, points }) => then(id, async () => {
  const order = asked.get(id)!
  asked.delete(id)
  const crate = await (started ??= start())
  put(crate, width * height, points)
  const words = crate.make_larger(width, height, order.scale)
  if (words === 0) throw new Error(`${width} by ${height}`)
  const at = crate.room(words), bytes = new Uint8Array(crate.memory.buffer, at, 4 * words).slice()
  const picture = { width: order.scale * width, height: order.scale * height, format: order.format, bytes }
  await write(order, picture)
  hand(id, picture)
}))

/** All levels behind each other */
interface Kept { width: number; height: number; format: number; bytes: Uint8Array<ArrayBuffer> }

function hand(id: number, { width, height, format, bytes }: Kept): void {
  const levels: Uint8Array[] = []
  for (let level = 0, at = 0; at < bytes.length; level++) {
    const size = 16 * Math.ceil(Math.max(1, width >> level) / 4) * Math.ceil(Math.max(1, height >> level) / 4)
    levels.push(bytes.subarray(at, at += size))
  }
  send('there', { id, picture: { width, height, format, levels } satisfies Packed }, [bytes.buffer])
}

/** The memory is another one when it had to grow. */
function put({ memory, room }: Exports, words: number, from: ArrayBuffer): void {
  const at = room(words)
  new Uint8Array(memory.buffer, at, from.byteLength).set(new Uint8Array(from))
}

async function start(): Promise<Exports> {
  const [program, net] = await Promise.all([tools.crate, tools.net].map(address => fetch(address).then(answer => answer.arrayBuffer()))) as [ArrayBuffer, ArrayBuffer]
  const module = await WebAssembly.compile(program)
  // It draws nothing here, and asks for nothing of the system.
  const imports: Record<string, Record<string, () => number>> = {}
  for (const { module: from, name, kind } of WebAssembly.Module.imports(module)) if (kind === 'function') (imports[from] ??= {})[name] = () => 0
  const made = (await WebAssembly.instantiate(module, imports)).exports as unknown as Exports
  made._initialize?.()
  put(made, Math.ceil(net.byteLength / 4), net)
  if (!made.set_net()) throw new Error('This is no net.')
  return made
}

// ---- The storage. Without one they are made anew each time.

const nameOf = ({ sum: [low, high], colour, scale, format }: ToLarger['ask']): string => [high.toString(16).padStart(8, '0') + low.toString(16).padStart(8, '0'), colour.toString(16), scale, format.toString(16)].join('-')

function open(): Promise<FileSystemDirectoryHandle | null> {
  return folder ??= (async () => {
    const root = await navigator.storage.getDirectory()
    const own = await root.getDirectoryHandle(FOLDER, { create: true })
    // One of the workers tidies up.
    await navigator.locks?.request('generals-ts larger', { ifAvailable: true }, async lock => { if (lock) await tidy(root, own) })
    return own
  })().catch(() => null)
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
async function read(order: ToLarger['ask']): Promise<Kept | null> {
  const file = await (await open())?.getFileHandle(nameOf(order)).then(handle => handle.getFile()).catch(() => null)
  if (!file || file.size <= HEAD) return null
  const all = await file.arrayBuffer(), [width, height, format, length] = new Uint32Array(all, 0, 4) as unknown as [number, number, number, number]
  return length === all.byteLength - HEAD ? { width, height, format, bytes: new Uint8Array(all.slice(HEAD)) } : null // Else the browser has ended in the middle.
}
async function write(order: ToLarger['ask'], { width, height, format, bytes }: Kept): Promise<void> {
  const own = await open()
  if (!own) return
  try {
    const file = await (await own.getFileHandle(nameOf(order), { create: true })).createSyncAccessHandle()
    file.truncate(0)
    file.write(new Uint8Array(new Uint32Array([width, height, format, bytes.length]).buffer), { at: 0 })
    file.write(bytes, { at: HEAD })
    file.close()
  } catch {} // Another tab writes the same one, or there is no room.
}
