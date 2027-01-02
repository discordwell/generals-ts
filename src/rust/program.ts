// Starts a program in Rust. docs/rust.md

import { Exit, systemFor, type System } from './system.ts'
import { lookForFailure, startIn, waitingRoom } from './waiting.ts'

/** A worker for one thread at a time (thread.ts), in a browser or in Node. */
export interface Helper {
  send(message: ToHelper): void
  onMessage(hear: (message: FromHelper) => void): void
  end(): void
}
/** All that it ever gets. `module`: the program, or where it lies, when each thread has to compile it for itself (More.from). `place`: its own in the waiting room (waiting.ts). `share` is what `load` was given. */
export interface ToHelper { module: WebAssembly.Module | string; memory: WebAssembly.Memory; words: string[]; environment: string[]; share: unknown; room: Int32Array; place: number }
export type FromHelper =
  /** It waits for a thread. */
  | { kind: 'ready' }
  | { kind: 'print'; line: string; isError: boolean }
  | { kind: 'failed'; error: string }
  /** From the functions made of `share`. */
  | { kind: 'said'; letter: unknown }

export interface Program {
  exports: WebAssembly.Exports
  memory: WebAssembly.Memory
  end(): void
}

const MEGABYTE = 16 // Pages of 64 KB.
/** What a program for several threads begins with. */
const FIRST = 32 * MEGABYTE
/** How far its memory may grow has to be said at once, and the program itself says no more than 2 GB (rust/x): beyond that its addresses are below 0 here. Sixty-four players on a large map need more than one of them. A browser that has no room for so much gives less. */
function sharedMemory(): WebAssembly.Memory {
  const upTo = (most: number): WebAssembly.Memory => new WebAssembly.Memory({ initial: FIRST, maximum: most * MEGABYTE, shared: true })
  try {
    return upTo(2048)
  } catch {
    return upTo(1024)
  }
}

export const isThreaded = (module: WebAssembly.Module): boolean => WebAssembly.Module.imports(module).some(({ kind }) => kind === 'memory')

export type Functions = Record<string, Record<string, (...words: number[]) => number | void>>

/** Those that nobody gave are for another thread. */
export function complete(module: WebAssembly.Module, imports: WebAssembly.Imports): WebAssembly.Imports {
  const all: Record<string, Record<string, WebAssembly.ImportValue>> = {}
  for (const [from, names] of Object.entries(imports)) all[from] = { ...names }
  for (const { module: from, name, kind } of WebAssembly.Module.imports(module)) {
    if (kind === 'function') (all[from] ??= {})[name] ??= () => { throw new Error(`${from}.${name} is not for this thread`) }
  }
  return all
}

/** Text of the program's. A decoder takes no shared memory, so it is copied. */
export const textAt = (memory: WebAssembly.Memory, at: number, size: number): string => new TextDecoder().decode(new Uint8Array(memory.buffer, at, size).slice())

export interface More {
  /** What the program asks of the page beside WASI, on the thread that begins it. */
  functions?: (memory: () => WebAssembly.Memory) => Functions
  /** Where the program lies, when no two threads may share a compiled one (`fromFor` in helper.ts): each helper fetches and compiles it for itself then. */
  from?: string | undefined
  /** What the helpers get, to make such functions themselves. It has to go through a message. */
  share?: unknown
  /** From a helper. */
  onSaid?: (letter: unknown) => void
  /** A helper has ended with an error, and the program with it. */
  onFailed?: (error: string) => void
}

/**
 * `helpers`: workers that are not started before the program is, since one that waits for its threads lets nobody start a worker. A program for one thread, or none of them, runs on one.
 * What comes back has not begun yet: `main` runs it, or `initialize` makes a library ready whose functions are then called.
 */
export async function load(module: WebAssembly.Module, system: Omit<System, 'spawn' | 'waits'>, helpers: Helper[] = [], { functions, from, share, onSaid = () => {}, onFailed = () => {} }: More = {}): Promise<Program> {
  const importsFor = (memory: () => WebAssembly.Memory, all: System): WebAssembly.Imports => complete(module, { ...systemFor(module, memory, all), ...functions?.(memory) })
  if (!isThreaded(module)) {
    const instance = await WebAssembly.instantiate(module, importsFor(() => memory, system))
    const memory = instance.exports['memory'] as WebAssembly.Memory
    return { exports: instance.exports, memory, end: () => {} }
  }
  const memory = sharedMemory()
  const room = waitingRoom(helpers.length)
  // Before those of the helpers: the first instance fills the memory, and what belongs to one thread (thread_local) lies there for it alone.
  const instance = await WebAssembly.instantiate(module, { ...importsFor(() => memory, { ...system, spawn: start => startIn(room, start), waits: () => lookForFailure(room) }), env: { memory } })
  await Promise.all(helpers.map((helper, place) => new Promise<void>((resolve, reject) => {
    helper.onMessage(message => {
      if (message.kind === 'ready') resolve()
      else if (message.kind === 'print') system.print(message.line, message.isError)
      else if (message.kind === 'said') onSaid(message.letter)
      else {
        reject(new Error(message.error))
        onFailed(message.error)
      }
    })
    helper.send({ module: from ?? module, memory, words: system.words, environment: system.environment ?? [], share, room, place })
  })))
  return { exports: instance.exports, memory, end: () => helpers.forEach(helper => helper.end()) }
}

export const initialize = ({ exports }: Program): void => (exports['_initialize'] as () => void)()

/** Runs its main. The program ends with this number. */
export function main({ exports }: Program): number {
  try {
    ;(exports['_start'] as () => void)()
    return 0
  } catch (error) {
    if (error instanceof Exit) return error.code
    throw error
  }
}
