// What waits.ts starts: it reads and writes for the engine's worker, one thing after the other, and says in the memory that both share when it is done.

import { giveBack } from '../../engine/giveback.ts'
import type { SyncHandle } from '../storage.ts'
import { type Asked, DONE, FAILED, type FromWaits, HEAD, ROOM, SIZE, STATE, STATUS, type ToWaits } from '../waits.ts'

let numbers = new Int32Array(0), room = new Uint8Array(0)
const files = new Map<number, SyncHandle>()
/** What of the last answer has not gone yet. */
let rest = new Uint8Array(0)

function finish(state: number, size: number): void {
  numbers[SIZE] = size
  Atomics.store(numbers, STATE, state)
  Atomics.notify(numbers, STATE)
}
function give(size = rest.length): void {
  const piece = rest.subarray(0, ROOM)
  room.set(piece)
  rest = rest.subarray(piece.length)
  if (rest.length === 0) giveBack(rest.buffer)
  finish(DONE, size)
}
const textOf = (error: unknown): string => (error instanceof Error || error instanceof DOMException ? `${error.name}: ${error.message}` : String(error))

async function answer(asked: Asked): Promise<void> {
  if ('more' in asked) return give()
  if ('blob' in asked) {
    rest = new Uint8Array(await asked.blob.arrayBuffer())
    return give()
  }
  if ('address' in asked) {
    const found = await fetch(asked.address).catch(() => null)
    rest = new Uint8Array(await found?.arrayBuffer() ?? new ArrayBuffer(0))
    numbers[STATUS] = found?.status ?? 0
    return give()
  }
  const file = files.get(asked.file)!
  if ('write' in asked) return finish(DONE, file.write(room.slice(0, asked.write), { at: asked.at }))
  if ('truncate' in asked) file.truncate(asked.truncate)
  else {
    file[asked.does]()
    if (asked.does === 'close') files.delete(asked.file)
  }
  finish(DONE, 0)
}

const tell = (words: FromWaits): void => self.postMessage(words)
self.onmessage = ({ data }: MessageEvent<ToWaits>) => {
  if ('shared' in data) {
    numbers = new Int32Array(data.shared, 0, HEAD / 4)
    room = new Uint8Array(data.shared, HEAD)
    tell({})
  } else if ('open' in data) data.open.createSyncAccessHandle().then(file => {
    files.set(data.file, file)
    tell({ file: data.file })
  }, (error: unknown) => tell({ file: data.file, error: textOf(error) }))
  else answer(data.ask).catch((error: unknown) => {
    const text = new TextEncoder().encode(textOf(error)).subarray(0, ROOM)
    room.set(text)
    finish(FAILED, text.length)
  })
}
