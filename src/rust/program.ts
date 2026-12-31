// Starts a program in Rust. docs/rust.md

import { Exit, systemFor, type System } from './system.ts'

/** A worker for one thread at a time (thread.ts), in a browser or in Node. */
export interface Helper {
  send(message: ToHelper): void
  onIdle(hear: () => void): void
  onFailed(hear: (error: string) => void): void
  end(): void
}
export type ToHelper = { module: WebAssembly.Module; memory: WebAssembly.Memory; words: string[]; environment: string[] } | { thread: number; start: number }
export type FromHelper = { kind: 'idle' } | { kind: 'print'; line: string; isError: boolean } | { kind: 'failed'; error: string }

export interface Program {
  exports: WebAssembly.Exports
  memory: WebAssembly.Memory
  end(): void
}

const MEGABYTE = 16 // Pages of 64 KB.
/** What a program for several threads begins with. It says in its import how far its memory may grow. */
const FIRST = 32 * MEGABYTE
const MOST = 1024 * MEGABYTE

export const isThreaded = (module: WebAssembly.Module): boolean => WebAssembly.Module.imports(module).some(({ kind }) => kind === 'memory')

/**
 * `helpers`: workers that are not started before the program is, since one that waits for its threads lets nobody start a worker. A program for one thread, or none of them, runs on one.
 * What comes back has not begun yet: its export `_start` runs a program with a main, `_initialize` makes a library ready.
 */
export async function load(module: WebAssembly.Module, system: Omit<System, 'spawn'>, helpers: Helper[] = [], imports: WebAssembly.Imports = {}): Promise<Program> {
  if (!isThreaded(module)) {
    const instance = await WebAssembly.instantiate(module, { ...systemFor(module, () => memory, system), ...imports })
    const memory = instance.exports['memory'] as WebAssembly.Memory
    return { exports: instance.exports, memory, end: () => {} }
  }
  const memory = new WebAssembly.Memory({ initial: FIRST, maximum: MOST, shared: true })
  const idle: Helper[] = []
  await Promise.all(helpers.map(helper => new Promise<void>((resolve, reject) => {
    helper.onFailed(error => reject(new Error(error)))
    helper.onIdle(() => {
      idle.push(helper)
      resolve()
    })
    helper.send({ module, memory, words: system.words, environment: system.environment ?? [] })
  })))
  const spawn = (thread: number, start: number): boolean => {
    const helper = idle.pop()
    helper?.send({ thread, start })
    return helper !== undefined
  }
  const instance = await WebAssembly.instantiate(module, { ...systemFor(module, () => memory, { ...system, spawn }), env: { memory }, ...imports })
  return { exports: instance.exports, memory, end: () => helpers.forEach(helper => helper.end()) }
}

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
