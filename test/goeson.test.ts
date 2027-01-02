import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import type { IncomingMessage } from 'node:http'
import type { Socket } from 'node:net'
import { test } from 'node:test'
import { fromBytes, toBytes } from '../src/net/bytes.ts'
import { downHosted, HOSTED, upHosted, type UpHosted } from '../src/net/hosted.ts'
import { fromMachine } from '../src/net/machines.ts'
import { GUEST, SAID } from '../tools/relay/called.ts'
import { type Far, Frames, type FromFar, leadOn, type Leads } from '../tools/relay/goeson.ts'
import { PlayingMachines } from '../tools/relay/machines.ts'
import type { WebSocketLine } from '../tools/relay/websocket.ts'

const FIRST = 'GET /play/x HTTP/1.1\r\n\r\n', ANSWER = 'HTTP/1.1 101 Switching Protocols\r\n\r\n', CLOSE = Buffer.from([0x88, 0])
/** A frame as a machine sends it, or with a mask as a page does. */
function frame(bytes: Uint8Array, mask?: readonly number[]): Buffer {
  const head = bytes.length < 126 ? [0x82, bytes.length] : [0x82, 126, bytes.length >> 8, bytes.length & 255]
  if (mask) head[1]! |= 128
  return Buffer.concat([Buffer.from([...head, ...mask ?? []]), mask ? bytes.map((byte, i) => byte ^ mask[i & 3]!) : bytes])
}
const says = (packet: UpHosted): Buffer => frame(toBytes(upHosted, packet), [1, 2, 3, 4])
const hello = says({ hello: { protocol: HOSTED, ticket: new Uint8Array(16), life: 7, series: 1, news: 300 } }), ping = says({ ping: 5 })

class Guest extends EventEmitter {
  readonly got: Buffer[] = []
  isGone = false
  writableLength = 0
  isFull = false
  write(bytes: Buffer): boolean {
    this.got.push(Buffer.from(bytes))
    return !this.isFull
  }
  destroy(): void { this.isGone = true }
}
class Machine {
  readonly heard: Buffer[] = []
  from!: FromFar
  isClosed = false
  readonly leads: Leads = (first, from): Far => {
    this.from = from
    this.heard.push(first('machine'))
    return { send: bytes => void this.heard.push(Buffer.from(bytes)), close: () => { this.isClosed = true } }
  }
}
const wait = (milliseconds: number): Promise<void> => new Promise(done => setTimeout(done, milliseconds))

test('pieces of a stream become whole frames, wherever it was cut', () => {
  const all = [frame(new Uint8Array(5)), ping, frame(new Uint8Array(300).fill(9)), CLOSE], stream = Buffer.concat(all)
  for (const size of [1, 2, 7, 1000]) {
    const frames = new Frames(), whole: Buffer[] = []
    for (let at = 0; at < stream.length; at += size) whole.push(...frames.take(stream.subarray(at, at + size)).map(it => Buffer.from(it)))
    assert.deepEqual([whole, frames.hasClosed, frames.waiting], [all, true, 0], `${size} bytes at once`)
  }
})

test('the line of a guest outlives the machine: he is asked anew who he is, and the other machine hears that first and nothing that was for the one before', async () => {
  const guest = new Guest(), [one, other] = [new Machine(), new Machine()]
  let count = 0
  leadOn(guest as unknown as Socket, () => Buffer.from(FIRST), () => ({ leads: [one, other][count]!.leads, isOther: count++ > 0 }))
  const letter = frame(new Uint8Array(200).fill(3))
  one.from.came(Buffer.concat([Buffer.from(ANSWER), letter, letter.subarray(0, 50)])) // It dies in the middle of the next one.
  guest.emit('data', hello)
  one.from.gone()
  guest.emit('data', ping)
  await wait(80)
  assert.deepEqual(one.heard.map(String), [FIRST, String(hello)])
  assert.deepEqual(guest.got.slice(0, 2).map(String), [ANSWER, String(letter)])
  assert.equal(fromBytes(downHosted, guest.got[2]!.subarray(2)).anew, true)
  guest.emit('data', Buffer.concat([ping, hello, ping]))
  other.from.came(Buffer.concat([Buffer.from(ANSWER), letter]))
  assert.deepEqual(other.heard.map(String), [FIRST, String(hello), String(ping)])
  assert.deepEqual([guest.got.length, String(guest.got[3]), guest.isGone], [4, String(letter), false])
})

test('where one line alone has broken off the same machine goes on with it, and nobody is asked anything', async () => {
  const guest = new Guest(), machine = new Machine()
  leadOn(guest as unknown as Socket, () => Buffer.from(FIRST), () => ({ leads: machine.leads, isOther: false }))
  machine.from.came(Buffer.from(ANSWER))
  machine.from.gone()
  guest.emit('data', ping)
  await wait(80)
  machine.from.came(Buffer.from(ANSWER))
  assert.deepEqual([machine.heard.map(String), guest.got.map(String), guest.isGone], [[FIRST, FIRST, String(ping)], [ANSWER], false])
})

test('whoever is sent away by the machine, or never gets through to one, is not led on', async () => {
  for (const came of [Buffer.concat([Buffer.from(ANSWER), CLOSE]), null]) {
    const guest = new Guest(), machine = new Machine()
    let count = 0
    leadOn(guest as unknown as Socket, () => Buffer.from(FIRST), () => (++count, { leads: machine.leads, isOther: false }))
    if (came) machine.from.came(came)
    machine.from.gone()
    await wait(80)
    assert.deepEqual([count, guest.isGone], [1, true])
  }
})

test('a guest whose line takes nothing for a moment does not lose it: the machine waits for him', () => {
  const guest = new Guest(), waits: boolean[] = []
  let from!: FromFar
  leadOn(guest as unknown as Socket, () => Buffer.from(FIRST), () => ({ leads: (_, hears) => (from = hears, { send() {}, close() {}, waits: is => void waits.push(is) }), isOther: false }))
  from.came(Buffer.from(ANSWER))
  Object.assign(guest, { isFull: true, writableLength: 2 << 20 })
  from.came(frame(new Uint8Array(60_000)))
  guest.emit('drain')
  assert.deepEqual([waits, guest.isGone], [[true, false], false])
})

test('the first machine has only slept and the second one lets nobody in: he says to each who he is, and is with the first one again', async () => {
  const guest = new Guest(), [one, other] = [new Machine(), new Machine()], turns = [one, other, one]
  let count = 0
  leadOn(guest as unknown as Socket, () => Buffer.from(FIRST), () => ({ leads: turns[count]!.leads, isOther: count++ > 0 }))
  const letter = frame(new Uint8Array(200).fill(3)), anew = (): number => guest.got.filter(bytes => bytes[0] === 0x82 && bytes.length < 20 && fromBytes(downHosted, bytes.subarray(2)).anew).length
  one.from.came(Buffer.concat([Buffer.from(ANSWER), letter]))
  for (const from of [one, other]) {
    from.from.gone()
    await wait(80)
    guest.emit('data', hello)
    // The second one answers and closes the door without a word.
    if (from === one) other.from.came(Buffer.concat([Buffer.from(ANSWER), CLOSE]))
  }
  assert.deepEqual([count, anew(), guest.isGone, String(one.heard.at(-1)), String(other.heard.at(-1))], [3, 2, false, String(hello), String(hello)])
  one.from.came(Buffer.concat([Buffer.from(ANSWER), letter, CLOSE]))
  one.from.gone()
  assert.deepEqual([String(guest.got.at(-2)), guest.isGone], [String(letter), true], 'whom a machine that knows him sends away is not led on')
})

test('a machine that has slept finds the lines of its guests closed, and of two that lead the one with the guests counts', { timeout: 20_000 }, async () => {
  const lineOf = (): WebSocketLine & { isClosed: boolean; sent: Buffer[] } => Object.assign(Object.create(null), { isClosed: false, sent: [], send(this: { sent: Buffer[] }, bytes: Uint8Array) { this.sent.push(Buffer.from(bytes)) }, close(this: { isClosed: boolean }) { this.isClosed = true } })
  const [one, other] = ['a', 'b'].map(secret => ({ secret, line: lineOf() }))
  const machines = new PlayingMachines(['a', 'b'].map(secret => `call:${createHash('sha256').update(secret).digest('hex')}`).join('+'), '')
  for (const machine of [one!, other!]) {
    machines.comes(undefined, machine.line)
    machine.line.onMessage!(Buffer.from(machine.secret))
  }
  const say = (machine: typeof one, match: string, here: number): void => machine!.line.onMessage!(Buffer.concat([Uint8Array.of(SAID), toBytes(fromMachine, { kind: 'state', match, seconds: 9, here, isOver: false, back: 0 })]))
  /** Opens the line that the relay has asked this machine for. */
  const opens = (machine: typeof one): ReturnType<typeof lineOf> => {
    const asked = machine!.line.sent.filter(bytes => bytes[0] === GUEST).at(-1)!, near = lineOf()
    machines.comes(asked.subarray(1).toString('hex'), near)
    near.onMessage!(Buffer.from(ANSWER))
    return near
  }
  const guest = Object.assign(new Guest(), { setNoDelay() {}, setTimeout() {} })
  say(one, 'abc-1', 1)
  say(other, '', 0)
  machines.take({ url: `/play/abc-1/${'0'.repeat(33)}`, headers: {}, httpVersion: '1.1' } as IncomingMessage, guest as unknown as Socket, Buffer.alloc(0), '')
  const near = opens(one)
  for (let i = 0; i < 20; ++i) {
    await wait(100)
    say(other, '', 0)
  }
  assert.equal(near.isClosed, true)
  opens(other)
  say(other, 'abc-1', 1)
  // It wakes and has not seen yet that they are gone.
  say(one, 'abc-1', 1)
  const ordersOf = (machine: typeof one): number => machine!.line.sent.filter(bytes => bytes[0] === SAID).length, had = [one, other].map(ordersOf)
  machines.save('abc-1')
  assert.deepEqual([one, other].map((machine, i) => ordersOf(machine) - had[i]!), [0, 1])
  machines.close()
})
