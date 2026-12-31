// The workers in which a program in Rust runs its threads, made by a page or by a worker of it.

import type { FromHelper, Helper } from './program.ts'

/** `script`: what serves threads (thread.ts), as the builder of the page has named it. */
export function helperFrom(script: string): Helper {
  const worker = new Worker(script, { type: 'module' })
  return {
    send: message => worker.postMessage(message),
    onMessage(hear) {
      worker.addEventListener('message', ({ data }: MessageEvent<FromHelper>) => hear(data))
      worker.addEventListener('error', ({ message }) => hear({ kind: 'failed', error: message }))
    },
    end: () => worker.terminate(),
  }
}

/** Whether this page may share memory between its workers. A browser allows it with HTTPS or on the machine itself, and when the server has said that nobody else has a part in the page (tools/relay/server.ts, ALONE). */
export const mayShare = (): boolean => globalThis.crossOriginIsolated === true
