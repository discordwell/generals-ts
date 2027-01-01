// Beside a program that plays matches (rust/host) on a machine that nobody can call: it calls the relays and opens nothing. node calls.mjs PORT SECRET KEY https://RELAY [https://SECOND]
// Where several of them stand on one machine the how manieth it is, from 0 on, comes before the relays.
//
// A relay is several processes, each with rooms of its own and with a sign in its addresses, and it says at /machines which there are. Each of them is called.
//
// PORT is that of the program on this machine, SECRET a file with what this machine alone knows and KEY that with which one steers the program. Over the first line to a relay goes what the two say to each other, and for each guest that the relay announces one more line outwards, which
// leads to PORT and nowhere else. tools/relay/called.ts is the other end, and this file is sent to the machine as it is, so it needs nothing but Node.

import { readFileSync } from 'node:fs'
import { connect } from 'node:net'

const SAID = 0, GUEST = 1, GONE = 3
/** Milliseconds: until it calls again, and without a word of the relay until it takes the line for dead. */
const AGAIN = 1000, SILENT = 8000
/** So often it asks which processes a relay has. */
const ASKS = 5000
/** So much may wait for a line that takes nothing. */
const WAITING = 1 << 20

const [port, secretFile, keyFile, ...words] = process.argv.slice(2), place = /^\d+$/.test(words[0] ?? '') ? Number(words.shift()) : 0, relays = words
if (relays.length === 0) throw new Error('usage: node calls.mjs PORT SECRET KEY [PLACE] https://RELAY [https://SECOND]')
const [secret, key] = [secretFile, keyFile].map(file => new TextEncoder().encode(readFileSync(file, 'utf8').trim()))

/** A line that calls itself off when nothing opens, and whose end is heard once. */
function open(address, { opened, message, gone }) {
  const line = new WebSocket(address)
  line.binaryType = 'arraybuffer'
  let isOver = false
  const end = () => {
    if (isOver) return
    isOver = true
    clearTimeout(late)
    gone()
    line.close()
  }
  const late = setTimeout(end, SILENT)
  line.onopen = () => {
    clearTimeout(late)
    if (!isOver) opened(line)
  }
  line.onmessage = ({ data }) => isOver || message(new Uint8Array(data))
  line.onclose = line.onerror = end
  return { end, send: bytes => { if (!isOver && line.readyState === WebSocket.OPEN) line.send(bytes) }, get waits() { return line.bufferedAmount } }
}

/** One guest: what comes from the relay goes to the program, and back. */
function lead(relay, number) {
  const near = connect(Number(port), '127.0.0.1')
  near.setNoDelay(true)
  const far = open(`${relay}/machine/${number}`, { opened() {}, message: bytes => near.write(bytes), gone: () => near.destroy() })
  near.on('data', piece => {
    far.send(piece)
    if (far.waits > WAITING) far.end()
  }).on('error', () => {}).on('close', () => far.end())
}

/** `isThere`: whether the relay still has this process. */
function call(relay, isThere) {
  let heardAt = Date.now(), steer = null, isOver = false
  const far = open(`${relay}/machine`, {
    opened: line => {
      line.send(place > 0 ? Buffer.concat([secret, Buffer.from(`/${place}`)]) : secret)
      steerIt()
    },
    message(bytes) {
      heardAt = Date.now()
      if (bytes[0] === SAID) steer?.send(bytes.slice(1))
      else if (bytes[0] === GUEST) lead(relay, Buffer.from(bytes.subarray(1, 17)).toString('hex'))
    },
    gone() {
      isOver = true
      clearInterval(clock)
      steer?.end()
      setTimeout(() => isThere() && call(relay, isThere), AGAIN)
    },
  })
  const clock = setInterval(() => { if (Date.now() - heardAt > SILENT) far.end() }, 1000)
  /** The program on this machine may end and begin again. */
  const steerIt = () => {
    if (isOver) return
    steer = open(`ws://127.0.0.1:${port}/steer`, {
      opened: line => line.send(key),
      message: bytes => far.send(Buffer.concat([Uint8Array.of(SAID), bytes])),
      gone() {
        far.send(Uint8Array.of(GONE))
        setTimeout(steerIt, AGAIN)
      },
    })
  }
}
/** The signs of its processes, or [''] for a relay that is only one. Null: it does not answer. */
async function signsOf(relay) {
  try {
    const answer = await fetch(`${relay}/machines`, { signal: AbortSignal.timeout(ASKS) })
    if (answer.status === 404) return ['']
    const signs = answer.ok ? await answer.json() : null
    return Array.isArray(signs) ? signs.filter(sign => /^[a-z0-9]{1,8}$/.test(sign)) : null
  } catch {
    return null
  }
}
for (const relay of relays.map(relay => relay.replace(/\/$/, ''))) {
  let known = new Set()
  const ask = async () => {
    const signs = await signsOf(relay)
    if (signs) {
      const before = known
      known = new Set(signs)
      for (const sign of known) if (!before.has(sign)) call(`${relay.replace(/^http/, 'ws')}${sign && `/${sign}`}`, () => known.has(sign))
    }
    setTimeout(ask, signs ? ASKS : AGAIN)
  }
  void ask()
}
