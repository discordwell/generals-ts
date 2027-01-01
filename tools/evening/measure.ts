// What a line is really like, so that nobody has to believe what it was told to be: packets go to the door of the guests (door.ts) and come back. A program of its own, in the network of a guest.
//
//   node tools/evening/measure.ts ADDRESS PORT

import { createSocket } from 'node:dgram'
import { fileURLToPath } from 'node:url'

export interface Measured {
  /** Milliseconds there and back, in the middle. */
  delay: number
  /** Of a hundred packets that went there and back. */
  loss: number
  /** Kilobits a second on the way back. Above 20,000 it says no more. */
  rate: number
}

const SMALL = 300
const LARGE = 60, BYTES = 1200
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [address, port] = [process.argv[2]!, Number(process.argv[3])]
  const socket = createSocket('udp4'), sent: number[] = [], trips: number[] = [], large: number[] = []
  socket.on('message', bytes => {
    const at = performance.now()
    if (bytes.length === BYTES) large.push(at)
    else trips.push(at - sent[bytes.readUInt32LE(0)]!)
  })
  for (let i = 0; i < SMALL; i++) {
    const bytes = Buffer.alloc(40)
    bytes.writeUInt32LE(i)
    sent.push(performance.now())
    socket.send(bytes, port, address)
    await sleep(10)
  }
  await sleep(1500)
  for (let i = 0; i < LARGE; i++) socket.send(Buffer.alloc(BYTES), port, address)
  await sleep(4000)
  socket.close()
  const span = (large.at(-1) ?? 0) - (large[0] ?? 0)
  console.log(JSON.stringify({ delay: Math.round(trips.toSorted((a, b) => a - b)[trips.length >> 1] ?? NaN), loss: Math.round((1000 * (SMALL - trips.length)) / SMALL) / 10, rate: Math.round(((large.length - 1) * (BYTES + 42) * 8) / Math.max(span, 1)) } satisfies Measured))
}
