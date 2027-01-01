// What lineaside.ts starts.

import { abreast } from '../../net/abreast.ts'
import type { Transport } from '../../net/client.ts'
import type { FromLine, ToLine } from './lineaside.ts'

const tell = (words: FromLine): void => self.postMessage(words)
let line: Transport | null = null

self.onmessage = ({ data }: MessageEvent<ToLine>) => {
  if ('bytes' in data) line?.send(data.bytes)
  else if ('ends' in data) line?.close()
  else line = abreast(data.address)({
    opened: () => tell({ kind: 'opened' }),
    packet: bytes => tell({ kind: 'packet', bytes, at: performance.timeOrigin + performance.now() }),
    closed: () => tell({ kind: 'closed' }),
  })
}
