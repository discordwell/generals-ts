// How long a stream of thirty small packets a second stands still on a bad line, over a WebSocket and over packets that may be lost, each of which carries the last frames again.
// It knows nothing of the game or of src/net: it says what the two ways can do at best. Linux alone, with sudo (tools/netns.ts).
//
//   node tools/loss.ts [--seconds 60] [--delays 50,150,300] [--losses 0,1,5] [--ways websocket1,websocket3,packets]
//
// websocket3 is three WebSockets side by side: each packet goes over the next one, with its own frame and the two before it. What is lost holds up one of them, and the others have it already.

import { spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { createSocket } from 'node:dgram'
import { createServer } from 'node:http'
import type { Socket } from 'node:net'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { Network } from './netns.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { seconds: { type: 'string', default: '60' }, delays: { type: 'string', default: '50,150,300' }, losses: { type: 'string', default: '0,1,5' }, ways: { type: 'string', default: 'websocket1,websocket2,websocket3,websocket4,packets' } },
})
const PORT = 9777, ENTRY = 12, AGAIN = 12, FRAME = 1000 / 30
const seconds = Number(values.seconds)

/** Both ends run on one machine, whose clock is the same for all its processes. */
const now = (): number => performance.timeOrigin + performance.now()

/** Frame i is made at `begun + i * FRAME`; what a player gets says when that was. */
function frames(send: (frame: number, made: number) => void): void {
  const begun = now()
  let frame = 0
  const timer = setInterval(() => {
    for (; begun + frame * FRAME <= now(); frame++) send(frame, begun + frame * FRAME)
    if (frame > seconds * 30 + 60) clearInterval(timer)
  }, 1)
}

/** The newest frames, the last one first. */
function packing(again: number): (frame: number, made: number) => Buffer {
  const last: Buffer[] = []
  return (frame, made) => {
    const one = Buffer.alloc(ENTRY)
    one.writeUInt32LE(frame, 0)
    one.writeDoubleLE(made, 4)
    last.unshift(one)
    last.length = Math.min(last.length, again)
    return Buffer.concat(last)
  }
}

function relay(way: string): void {
  if (way.startsWith('websocket')) {
    const wanted = Number(way.slice(9))
    const players = new Map<string, Socket[]>()
    // A server of WebSockets that only sends, by hand.
    const server = createServer()
    server.on('upgrade', (request, stream) => {
      const socket = stream as Socket
      const accept = createHash('sha1').update(`${request.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')
      socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`)
      socket.setNoDelay(true)
      socket.on('error', () => {})
      const who = socket.remoteAddress!, sockets = players.get(who) ?? []
      players.set(who, sockets)
      if (sockets.push(socket) < wanted) return
      const pack = packing(wanted)
      frames((frame, made) => {
        const packet = pack(frame, made)
        const head = packet.length < 126 ? Buffer.from([0x82, packet.length]) : Buffer.from([0x82, 126, packet.length >> 8, packet.length & 0xFF])
        sockets[frame % wanted]!.write(Buffer.concat([head, packet]))
      })
    })
    server.listen(PORT, '0.0.0.0')
  } else {
    const socket = createSocket('udp4')
    socket.on('message', (_, { address, port }) => {
      const pack = packing(AGAIN)
      frames((frame, made) => socket.send(pack(frame, made), port, address))
    })
    socket.bind(PORT)
  }
}

/** Says how much later than it was made each frame could be run, in order. */
async function player(way: string, address: string): Promise<void> {
  const late: number[] = []
  const got = (frame: number, made: number): void => {
    if (late[frame] === undefined) late[frame] = now() - made
  }
  const unpack = (packet: DataView): void => {
    for (let at = 0; at < packet.byteLength; at += ENTRY) got(packet.getUint32(at, true), packet.getFloat64(at + 4, true))
  }
  if (way.startsWith('websocket')) {
    for (let i = 0; i < Number(way.slice(9)); i++) {
      const socket = new WebSocket(`ws://${address}:${PORT}/`)
      socket.binaryType = 'arraybuffer'
      socket.onmessage = ({ data }) => unpack(new DataView(data as ArrayBuffer))
    }
  } else {
    const socket = createSocket('udp4')
    let isHere = false
    socket.on('message', packet => {
      isHere = true
      unpack(new DataView(packet.buffer, packet.byteOffset, packet.length))
    })
    const knock = setInterval(() => (isHere ? clearInterval(knock) : socket.send(randomBytes(4), PORT, address)), 700)
    socket.send(randomBytes(4), PORT, address)
  }
  setTimeout(() => {
    let last = 0
    const ran = Array.from({ length: seconds * 30 }, (_, i) => (last = Math.max(last - FRAME, late[i + 30] ?? 1e5)))
    process.stdout.write(JSON.stringify(ran), () => process.exit())
  }, (seconds + 3) * 1000)
}

const [role, way, address] = positionals
if (role === 'relay') relay(way!)
else if (role === 'player') await player(way!, address!)
else {
  const lists = values.delays.split(',').flatMap(delay => values.losses.split(',').map(loss => ({ delay: Number(delay), loss: Number(loss) })))
  const network = new Network('loss', lists)
  const me = fileURLToPath(import.meta.url)
  const start = (who: number | 'relay', ...words: string[]): ReturnType<typeof spawn> => {
    const [command, ...rest] = [...network.words(who), process.execPath, me, ...words, '--seconds', values.seconds]
    return spawn(command!, rest, { stdio: ['ignore', 'pipe', 'inherit'] })
  }
  try {
    console.log('| There and back | Lost | Way | A frame is late by: middle | 95 of 100 | 99 of 100 | most | A cushion of 33 ms runs out, times a minute | standing still, ms a minute | of 100 ms, times | ms | up, KB a second |')
    console.log('|---|---|---|---|---|---|---|---|---|---|---|---|')
    for (const way of values.ways.split(',')) {
      const server = start('relay', 'relay', way)
      await new Promise(done => setTimeout(done, 700))
      const rows = await Promise.all(lists.map(async ({ delay, loss }, i) => {
        const before = network.traffic(i).up
        const child = start(i, 'player', way, network.address(i))
        let said = ''
        for await (const piece of child.stdout!) said += piece
        const up = network.traffic(i).up - before
        // Behind what the line needs in any case.
        const late = (JSON.parse(said) as number[]).map(ms => ms - delay / 2)
        const sorted = late.toSorted((a, b) => a - b)
        const at = (part: number): string => sorted[Math.min(sorted.length - 1, Math.floor(part * sorted.length))]!.toFixed(0)
        /** Whoever runs each frame so long after it was made stands still when it is not there, and is then behind by that much; he catches up when he can. */
        const still = (cushion: number): string => {
          let times = 0, sum = 0, before = 0
          for (const ms of late) {
            const over = Math.max(0, ms - cushion)
            if (over > 0 && over > before) {
              if (before === 0) times++
              sum += over - before
            }
            before = over
          }
          return `${(times * 60 / seconds).toFixed(1)} | ${(sum * 60 / seconds).toFixed(0)}`
        }
        return `| ${delay} ms | ${loss} % | ${way} | ${at(0.5)} | ${at(0.95)} | ${at(0.99)} | ${at(1)} | ${still(33)} | ${still(100)} | ${(up / seconds / 1000).toFixed(1)} |`
      }))
      for (const row of rows) console.log(row)
      server.kill()
    }
  } finally {
    network.close()
  }
  process.exit()
}
