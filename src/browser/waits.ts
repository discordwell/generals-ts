// Whatever a worker of Firefox waits for inside of a call (FileReaderSync, a file of the storage, a request) lets Firefox clear all memory of that worker five seconds later, and the game stands meanwhile (page/neveridle.ts). So another worker does
// it there, and the engine's waits for that one as threads do, which Firefox does not see.
//
// And where the files come from the program on this machine it reads them in every browser. Chromium keeps what a request has brought that a worker waited for, 1.15 bytes for each one of it, until it looks for garbage in that worker: 200 MB
// while a game was loaded. Of what comes by and by, as `fetch` has it, nothing stays, and it comes as soon.

import type { SyncHandle } from './storage.ts'

/** What goes to page/waitsworker.ts. The answer to `ask` lies in the shared memory. `more`: the next piece of the last one. What shall be written lies there too, `write` bytes of it. */
export type Asked = { blob: Blob } | { address: string } | { more: true } | { file: number; write: number; at: number } | { file: number; truncate: number } | { file: number; does: 'flush' | 'close' }
export type ToWaits = { shared: SharedArrayBuffer } | { ask: Asked } | { open: FileSystemFileHandle; file: number }
/** `file`: it is open, or cannot be. Without one the worker is there. */
export interface FromWaits { file?: number; error?: string }

/** Numbers in front of the memory: whether the answer is there, its size, and the status of a request. Then the room for a piece. */
export const STATE = 0, SIZE = 1, STATUS = 2, HEAD = 16, ROOM = 1 << 20
export const PENDING = 0, DONE = 1, FAILED = 2
/** So many milliseconds without an answer, and it is not asked any more. */
const LONGEST = 60_000
/** And so long the first file waits until it has begun. */
const BEGINS = 15_000

/** What the other worker, or this one, could not do. */
const errorOf = (text: string): DOMException => {
  const [name = '', ...message] = text.split(': ')
  return new DOMException(message.join(': '), name)
}

class Waits {
  private readonly worker: Worker
  private readonly numbers: Int32Array
  private readonly room: Uint8Array
  private readonly opening = new Map<number, (error: string | undefined) => void>()
  private files = 0
  isThere = false
  /** It is there, or will not come. */
  readonly begun: Promise<void>

  constructor(script: URL) {
    const shared = new SharedArrayBuffer(HEAD + ROOM)
    this.numbers = new Int32Array(shared, 0, HEAD / 4)
    this.room = new Uint8Array(shared, HEAD)
    this.worker = new Worker(script, { type: 'module' })
    this.begun = new Promise(done => {
      this.worker.onmessage = ({ data: { file, error } }: MessageEvent<FromWaits>) => {
        if (file === undefined) {
          this.isThere = true
          return done()
        }
        this.opening.get(file)!(error)
        this.opening.delete(file)
      }
      this.worker.onerror = event => {
        event.preventDefault()
        this.isThere = false
        done()
      }
      setTimeout(done, BEGINS)
    })
    this.tell({ shared })
  }
  private tell(words: ToWaits): void { this.worker.postMessage(words) }
  /** The size of the whole answer. */
  private ask(asked: Asked): number {
    if (!this.isThere) throw new DOMException('it has ended', 'InvalidStateError')
    Atomics.store(this.numbers, STATE, PENDING)
    this.tell({ ask: asked })
    if (Atomics.wait(this.numbers, STATE, PENDING, LONGEST) === 'timed-out') {
      this.isThere = false
      throw new DOMException('no answer', 'TimeoutError')
    }
    const size = this.numbers[SIZE]!
    if (Atomics.load(this.numbers, STATE) === FAILED) throw errorOf(new TextDecoder().decode(this.room.slice(0, size)))
    return size
  }
  private whole(asked: Asked): Uint8Array<ArrayBuffer> {
    const all = new Uint8Array(this.ask(asked))
    for (let at = 0; ; this.ask({ more: true })) {
      const piece = this.room.subarray(0, Math.min(ROOM, all.length - at))
      all.set(piece, at)
      at += piece.length
      if (at === all.length) return all
    }
  }
  read(blob: Blob): Uint8Array<ArrayBuffer> { return this.whole({ blob }) }
  /** Status 0: nobody answers there. */
  get(address: string): { status: number; bytes: Uint8Array<ArrayBuffer> } {
    const bytes = this.whole({ address })
    return { status: this.numbers[STATUS]!, bytes }
  }
  async open(handle: FileSystemFileHandle): Promise<SyncHandle> {
    const file = this.files++
    const opened = new Promise<string | undefined>(done => this.opening.set(file, done))
    this.tell({ open: handle, file })
    const error = await opened
    if (error !== undefined) throw errorOf(error)
    return {
      write: (content, { at }) => {
        let written = 0
        while (written < content.length) {
          const piece = content.subarray(written, written + ROOM)
          this.room.set(piece)
          const count = this.ask({ file, write: piece.length, at: at + written })
          written += count
          if (count < piece.length) break
        }
        return written
      },
      truncate: size => void this.ask({ file, truncate: size }),
      flush: () => void this.ask({ file, does: 'flush' }),
      close: () => void this.ask({ file, does: 'close' }),
    }
  }
}

let waits: Waits | null = null
export const letWait = (script: URL): void => void (waits = new Waits(script))
/** While a game is played. Before it there is much to read, and nobody minds. */
let isPlayed = false
export const playsNow = (is: boolean): void => void (isPlayed = is)
/** Files that come from the program on this machine, as soon as that worker is there. It writes none. */
let isForProgram = false
export function letWaitForProgram(script: URL): void {
  if (waits || !globalThis.crossOriginIsolated) return
  isForProgram = true
  letWait(script)
}
/** Null: whoever asks has to do it himself. */
export const waitsForReads = (): Pick<Waits, 'read' | 'get'> | null => ((isPlayed || isForProgram) && waits?.isThere ? waits : null)
/** A file of the storage for whoever writes it at once. */
export async function openNow(handle: FileSystemFileHandle): Promise<SyncHandle> {
  if (isForProgram) return handle.createSyncAccessHandle()
  await waits?.begun
  return waits?.isThere ? waits.open(handle) : handle.createSyncAccessHandle()
}
