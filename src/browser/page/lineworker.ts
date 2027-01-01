// What lineaside.ts starts.

import { abreast } from '../../net/abreast.ts'
import type { Transport } from '../../net/client.ts'
import type { FromLine, ToLine } from './lineaside.ts'

/** Milliseconds for the last words of a line */
const GOES = 1000

const tell = (words: FromLine): void => self.postMessage(words)
let line: Transport | null = null

self.onmessage = ({ data }: MessageEvent<ToLine>) => {
  if ('bytes' in data) line?.send(data.bytes)
  else if ('ends' in data) {
    line?.close()
    // Nobody hears of it, and what the last packet says still has to go.
    setTimeout(() => self.close(), GOES)
  }
  else line = abreast(data.address)({
    opened: () => tell({ kind: 'opened' }),
    packet: bytes => tell({ kind: 'packet', bytes, at: performance.timeOrigin + performance.now() }),
    closed: () => tell({ kind: 'closed' }),
  })
}
