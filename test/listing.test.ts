import assert from 'node:assert/strict'
import test from 'node:test'
import { toBytes } from '../src/net/bytes.ts'
import { type Listed, Listing } from '../src/net/listing.ts'
import { Looker } from '../src/net/looker.ts'
import type { Connection } from '../src/net/member.ts'
import { GAME, LISTED, PROTOCOL, type UpLetter, upLetter, upPacket, USUAL_SLOTS } from '../src/net/protocol.ts'
import { Relay } from '../src/net/relay.ts'
import { Rooms } from '../tools/relay/rooms.ts'

/** Somebody at the relay who hears nothing. */
class Guest {
  readonly connection: Connection = { most: 0x4000, repeats: 0, send() {}, close() {} }
  private readonly relay: Relay
  private at = 0
  constructor(relay: Relay, code: string, name: string, address: string) {
    this.relay = relay
    relay.open(this.connection, address, 0)
    relay.receive(this.connection, toBytes(upPacket, { hello: { protocol: PROTOCOL, code, token: crypto.getRandomValues(new Uint8Array(16)), life: 1, name, loads: 0, isBack: false, has: null, hasStates: false, fell: null } }), 0)
  }
  tell(letter: UpLetter): void {
    const bytes = toBytes(upLetter, letter)
    const block = Uint8Array.of(bytes.length, ...bytes)
    this.relay.receive(this.connection, toBytes(upPacket, { letters: { at: this.at, bytes: block } }), 0)
    this.at += block.length
  }
}

test('strangers see the rooms whose hosts want it and nothing else of anybody, and one address does not fill the list', async () => {
  let now = 0
  const relay = new Relay(size => crypto.getRandomValues(new Uint8Array(size)))
  const listing = new Listing(() => relay.listed)
  let said = ''
  const looker = new Looker(({ opened, packet, closed }) => {
    const line = { send: (bytes: Uint8Array) => { said += String.fromCharCode(...bytes); packet(bytes) }, close: closed }
    listing.open(line, 'house 5')
    queueMicrotask(opened)
    return { most: 0x4000, repeats: 0, send: bytes => listing.receive(line, bytes, now), close: () => listing.close(line) }
  }, () => now)
  const later = async (): Promise<Listed[]> => {
    await null
    for (const end = now + 3000; now < end; now += 100) {
      relay.step(now)
      listing.step(now)
      looker.step()
    }
    return [...looker.rooms.values()]
  }
  const make = (name: string, address: string, values: { [name: string]: string } = {}): Guest => {
    const host = new Guest(relay, '', name, address)
    for (const [name, value] of Object.entries(values)) host.tell({ kind: 'set', place: GAME, name, value })
    return host
  }
  const hidden = make('Hidden', 'house 1')
  const shown = make('Shown\n\u202E', 'house 2', { [LISTED]: 'zerohour', map: 'a\nb', secret: 'nobody sees this' })
  const rooms = await later()
  assert.deepEqual(rooms.map(({ name, players, taken, places, hasBegun, canWatch }) => [name, players, taken, places, hasBegun, canWatch]), [['Shown', ['Shown'], 1, 8, false, true]])
  assert.equal(rooms[0]!.values.get('map'), 'a b')
  new Guest(relay, rooms[0]!.code, 'Friend', 'house 3')
  hidden.tell({ kind: 'set', place: GAME, name: LISTED, value: 'zerohour' })
  assert.deepEqual((await later()).map(({ players }) => players), [['Shown', 'Friend'], ['Hidden']])
  shown.tell({ kind: 'set', place: GAME, name: LISTED, value: '' })
  assert.deepEqual((await later()).map(({ name }) => name), ['Hidden'])
  for (let i = 0; i < 20; ++i) make('Many', 'house 4', { [LISTED]: 'zerohour' })
  assert.equal((await later()).length, 1 + 8)
  assert.doesNotMatch(said, /house|secret|nobody/)
})

test('whoever has the link of a room is told before he loads anything whether he gets in', async () => {
  const relay = new Relay(size => crypto.getRandomValues(new Uint8Array(size)))
  const standing = relay.stand()
  assert.deepEqual([relay.entryOf(standing), relay.entryOf('nowhere')], ['open', 'none'])
  const host = new Guest(relay, '', 'host', 'house 0')
  let now = 0
  const pass = (): void => void relay.step(now += 200)
  pass()
  const code = relay.list[0]!.code
  for (let i = 1; i < USUAL_SLOTS; ++i) {
    assert.equal(relay.entryOf(code), 'open')
    new Guest(relay, code, `guest ${i}`, `house ${i}`)
  }
  assert.equal(relay.entryOf(code), 'watch')
  host.tell({ kind: 'watch', seconds: null })
  assert.equal(relay.entryOf(code), 'full')
  host.tell({ kind: 'watch', seconds: 0 })
  host.tell({ kind: 'lock', is: true })
  assert.equal(relay.entryOf(code), 'locked')
  host.tell({ kind: 'lock', is: false })
  host.tell({ kind: 'bye' })
  assert.equal(relay.entryOf(code), 'open')
  const alone = new Guest(relay, '', 'alone', 'house 99')
  const other = relay.list.at(-1)!.code
  alone.tell({ kind: 'start', isWithout: false })
  assert.equal(relay.entryOf(other), 'late')
})

test('whoever has the link of a room reads whose it is, unless the host has given no name or has locked it', () => {
  const rooms = new Rooms(), { relay } = rooms, answerFor = (name: string, isLocked = false): string => {
    const host = new Guest(relay, '', name, 'house 0')
    relay.step(200)
    const { code } = relay.list.at(-1)!
    if (isLocked) host.tell({ kind: 'lock', is: true })
    const answer = rooms.entryFor({ url: `/ab/room/${code}`, headers: {}, socket: {} } as never)
    host.tell({ kind: 'bye' })
    return answer
  }
  assert.equal(answerFor('Zoë & Co'), `open 8 - ${encodeURIComponent('Zoë & Co')}`)
  assert.equal(answerFor('Zoë', true), 'locked 8')
  assert.equal(answerFor('Player'), 'open 8')
})
