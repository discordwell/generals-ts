// The line to a machine that plays the match for all (src/net/hosted.ts) in a thread of its own, which has nothing else to do. The host reckons how much a line bears by when each letter has come. Where the engine is busy for some hundredths of a second a
// letter waits in front of it, and the host would take a slow computer for a full line and tell it less and less.

import { LINES } from '../../net/abreast.ts'
import type { Connect } from '../../net/client.ts'
import { LARGEST_MESSAGE } from '../../net/websocket.ts'

/** `at`: when it came, in milliseconds since 1970 */
export type FromLine = { kind: 'opened' | 'closed' } | { kind: 'packet'; bytes: Uint8Array; at: number }
export type ToLine = { address: string } | { bytes: Uint8Array } | { ends: true }

/** The name of the script of lineworker.ts. */
declare const LINE: string

/** As `abreast`. */
export const aside = (address: string): Connect => ({ opened, packet, closed }) => {
  const worker = new Worker(new URL(LINE, self.location.href), { type: 'module' }), tell = (words: ToLine): void => worker.postMessage(words)
  const end = (): void => {
    worker.terminate()
    closed()
  }
  worker.onmessage = ({ data }: MessageEvent<FromLine>) => {
    if (data.kind === 'packet') packet(data.bytes, data.at - performance.timeOrigin)
    else if (data.kind === 'opened') opened()
    else end()
  }
  worker.onerror = end
  tell({ address })
  return {
    most: LARGEST_MESSAGE, repeats: LINES - 1,
    send: bytes => tell({ bytes }),
    close: () => tell({ ends: true }),
  }
}
