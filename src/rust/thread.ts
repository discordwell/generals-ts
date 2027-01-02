// The other side of a Helper (program.ts): runs one thread of a program after the other, and never returns.

import { complete, type FromHelper, type Functions, type ToHelper } from './program.ts'
import { systemFor } from './system.ts'
import { fail, startIn, waitFor } from './waiting.ts'

/** Makes what the program asks of the page out of what `load` was given to share. `say` brings a letter to the thread that began the program. */
export type FunctionsOf = (share: never, memory: () => WebAssembly.Memory, say: (letter: unknown) => void) => Functions

export function serveThreads(send: (message: FromHelper) => void, functionsOf: FunctionsOf = () => ({})): (message: ToHelper) => void {
  const serve = (module: WebAssembly.Module, { memory, words, environment, share, room, place }: ToHelper): void => {
    /** The last lines that it has printed as errors: a panic says there what it is. */
    const complaints: string[] = []
    const print = (line: string, isError: boolean): void => {
      if (isError && complaints.push(line) > 20) complaints.shift()
      send({ kind: 'print', line, isError })
    }
    try {
      const imports = complete(module, {
        ...systemFor(module, () => memory, { words, environment, print, spawn: start => startIn(room, start) }),
        ...functionsOf(share as never, () => memory, letter => send({ kind: 'said', letter })),
        env: { memory },
      })
      for (let isReady = false; ; isReady = true) {
        const { exports } = new WebAssembly.Instance(module, imports)
        const { thread, start } = waitFor(room, place, () => isReady || send({ kind: 'ready' }))
        ;(exports['wasi_thread_start'] as (thread: number, start: number) => void)(thread, start)
      }
    } catch (error) {
      const stack = String((error as Error).stack ?? error)
      fail(room, [...complaints, stack].join('\n'))
      send({ kind: 'failed', error: stack })
    }
  }
  return message => {
    const { module } = message
    if (typeof module !== 'string') return serve(module, message)
    void fetch(module).then(async answer => serve(await WebAssembly.compile(await answer.arrayBuffer()), message)).catch((error: unknown) => send({ kind: 'failed', error: String(error) }))
  }
}
