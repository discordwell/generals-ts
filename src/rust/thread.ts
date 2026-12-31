// The other side of a Helper (program.ts): runs one thread of a program after the other.

import type { FromHelper, ToHelper } from './program.ts'
import { systemFor } from './system.ts'

export function serveThreads(send: (message: FromHelper) => void): (message: ToHelper) => Promise<void> {
  let make: () => Promise<WebAssembly.Instance>
  /** Made ahead, so that a thread begins at once. */
  let next: Promise<WebAssembly.Instance>
  return async message => {
    try {
      if ('module' in message) {
        const { module, memory, words, environment } = message
        const system = systemFor(module, () => memory, { words, environment, print: (line, isError) => send({ kind: 'print', line, isError }) })
        make = () => WebAssembly.instantiate(module, { ...system, env: { memory } })
        await (next = make())
      } else {
        const { exports } = await next
        next = make()
        ;(exports['wasi_thread_start'] as (thread: number, start: number) => void)(message.thread, message.start)
      }
      send({ kind: 'idle' })
    } catch (error) {
      send({ kind: 'failed', error: String((error as Error).stack ?? error) })
    }
  }
}
