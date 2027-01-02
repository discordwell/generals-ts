// The workers in which a program in Rust runs its threads, made by a page or by a worker of it.

import { isWebKit } from '../browser/page/which.ts'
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

/** So many threads this machine runs at once. ?cores=4 says it for whoever tries a smaller one. */
export const processors = Number(new URLSearchParams(globalThis.location?.search ?? '').get('cores')) || navigator.hardwareConcurrency

/** Whether this page may share memory between its workers. A browser allows it with HTTPS or on the machine itself, and when the server has said that nobody else has a part in the page (tools/relay/server.ts, ALONE). */
export const mayShare = (): boolean => globalThis.crossOriginIsolated === true

/**
 * Where the program at `address` lies for `load`, if each thread has to compile it for itself. In WebKit it has to: when eight threads shared a compiled one its process ended itself some 15 seconds after the start of a game, in 19 of 258 games alone
 * (2 January 2027, WebKit of Playwright on Linux). It makes better code of a function while threads are still in the first one, and when one more thread asks for the first one again, it finds two and gives up. Of 239 games with a program for each thread
 * none ended so. They take some 200 MB more.
 */
export const fromFor = (address: URL, agent?: string): string | undefined => (isWebKit(agent) ? address.href : undefined)
