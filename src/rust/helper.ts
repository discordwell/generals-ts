// The workers in which a program in Rust runs its threads, made by a page or by a worker of it.

import type { FromHelper, Helper } from './program.ts'

/** `script`: worker.ts, as the builder of the page has named it. */
export function helperFrom(script: string, print: (line: string, isError: boolean) => void): Helper {
  const worker = new Worker(script, { type: 'module' })
  let idle = (): void => {}
  let failed = (error: string): void => console.error(error)
  worker.addEventListener('message', ({ data }: MessageEvent<FromHelper>) => {
    if (data.kind === 'idle') idle()
    else if (data.kind === 'print') print(data.line, data.isError)
    else failed(data.error)
  })
  worker.addEventListener('error', event => failed(event.message))
  return {
    send: message => worker.postMessage(message),
    onIdle: hear => void (idle = hear),
    onFailed: hear => void (failed = hear),
    end: () => worker.terminate(),
  }
}

/** Whether this page may share memory between its workers. A browser allows it with HTTPS or on the machine itself, and when the server has said that nobody else has a part in the page (tools/page.ts). */
export const mayShare = (): boolean => globalThis.crossOriginIsolated === true
