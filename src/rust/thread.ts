// The other side of a Helper (program.ts): runs one thread of a program after the other, and never returns.

import { complete, type FromHelper, type Functions, type ToHelper } from './program.ts'
import { systemFor } from './system.ts'
import { startIn, waitFor } from './waiting.ts'

/** Makes what the program asks of the page out of what `load` was given to share. `say` brings a letter to the thread that began the program. */
export type FunctionsOf = (share: never, memory: () => WebAssembly.Memory, say: (letter: unknown) => void) => Functions

export function serveThreads(send: (message: FromHelper) => void, functionsOf: FunctionsOf = () => ({})): (message: ToHelper) => void {
  return ({ module, memory, words, environment, share, room, place }) => {
    try {
      const imports = complete(module, {
        ...systemFor(module, () => memory, { words, environment, print: (line, isError) => send({ kind: 'print', line, isError }), spawn: start => startIn(room, start) }),
        ...functionsOf(share as never, () => memory, letter => send({ kind: 'said', letter })),
        env: { memory },
      })
      for (let isReady = false; ; isReady = true) {
        const { exports } = new WebAssembly.Instance(module, imports)
        const { thread, start } = waitFor(room, place, () => isReady || send({ kind: 'ready' }))
        ;(exports['wasi_thread_start'] as (thread: number, start: number) => void)(thread, start)
      }
    } catch (error) {
      send({ kind: 'failed', error: String((error as Error).stack ?? error) })
    }
  }
}
