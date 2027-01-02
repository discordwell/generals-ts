// Several matches on one machine: which one gets the next match, how many are free, and what happens when two processes of a relay want the same place.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { fromBytes, toBytes } from '../src/net/bytes.ts'
import { type FromMachine, fromMachine, type Match, type ToMachine, toMachine } from '../src/net/machines.ts'
import { PlayingMachines } from '../tools/relay/machines.ts'
import type { WebSocketLine } from '../tools/relay/websocket.ts'

const secrets = ['a', 'b', 'c'].map(letter => letter.repeat(64)), sums = secrets.map(secret => `call:${createHash('sha256').update(secret).digest('hex')}`)
const match = (name: string): Match => ({ name, number: 1, settings: '', steps: 60, wait: { each: 20, inAll: 1800, then: 'computer' }, strength: 1, watchDelay: 0, gathering: 0, seats: [], host: new Uint8Array(16), map: new Uint8Array(0) })

const begin = (relay: PlayingMachines, name: string, isMany = false): boolean => relay.begin(match(name), { isBeside: false, isMany, isLent: true })

/** A program on such a machine, for every relay that it calls */
class Place {
  match = ''
  readonly lines: WebSocketLine[] = []
  readonly name: string
  constructor(name: string) { this.name = name }
  say(what: FromMachine): void { for (const line of this.lines) line.onMessage(Buffer.concat([Uint8Array.of(0), toBytes(fromMachine, what)])) }
  tell(): void { this.say({ kind: 'state', match: this.match, seconds: 0, here: 0, isOver: false, back: 0 }) }
  hear(wish: ToMachine): void {
    if (wish.kind !== 'begin') return
    if (this.match !== '') return this.say({ kind: 'busy', match: wish.setup.name })
    this.match = wish.setup.name
    this.tell()
  }
  call(relay: PlayingMachines, secret: string): boolean {
    let isOpen = true
    const line = { onMessage() {}, onGone() {}, close: () => { isOpen = false }, send: (bytes: Uint8Array) => { if (bytes[0] === 0) setImmediate(() => this.hear(fromBytes(toMachine, bytes.slice(1)))) } } as unknown as WebSocketLine
    relay.comes(undefined, line)
    line.onMessage(new TextEncoder().encode(secret))
    if (isOpen) this.lines.push(line)
    return isOpen
  }
}
/** So many places on each of these machines, and they call each of these relays. */
function stand(relays: readonly PlayingMachines[], counts: readonly number[]): Place[] {
  return counts.flatMap((count, machine) => Array.from({ length: count }, (_, i) => {
    const place = new Place(`${'ABC'[machine]}${i}`)
    for (const relay of relays) assert.ok(place.call(relay, `${secrets[machine]}${i > 0 ? `/${i}` : ''}`), place.name)
    place.tell()
    return place
  }))
}
const turn = (): Promise<void> => new Promise(done => setTimeout(done, 5))
const taken = (places: readonly Place[]): string => places.filter(({ match }) => match !== '').map(({ name }) => name[0]).sort().join('')

test('each match gets the machine on which the fewest run, and the relay knows how many places are left', async () => {
  const relay = new PlayingMachines(`${sums[0]}*4,${sums[1]}*2`, ''), places = stand([relay], [4, 2])
  assert.deepEqual(relay.places, { all: 6, free: 6 })
  for (const wanted of ['AB', 'AABB']) {
    for (const name of ['x', 'y']) {
      assert.ok(begin(relay, `${name}${wanted}`))
      await turn()
    }
    assert.equal(taken(places), wanted)
  }
  assert.deepEqual(relay.places, { all: 6, free: 2 })
  for (const name of ['v', 'w']) assert.ok(begin(relay, name))
  await turn()
  assert.equal(begin(relay, 'z'), false)
  assert.deepEqual(relay.places, { all: 6, free: 0 })
  // One that has ended is free again, and one that has fallen is not there.
  const [first, second] = places
  first!.match = ''
  first!.tell()
  second!.lines[0]!.onMessage(Uint8Array.of(3))
  assert.deepEqual(relay.places, { all: 5, free: 1 })
  relay.close()
})

test('two that want the same place in the same moment both get one, and who finds none left hears that', async () => {
  const relays = [1, 2, 3].map(() => new PlayingMachines(`${sums[0]}*2`, '')), places = stand(relays, [2])
  assert.deepEqual(relays.map((relay, i) => begin(relay, `m${i}`)), [true, true, true], 'none of them knows of the others yet')
  for (let i = 0; i < 20; ++i) await turn()
  assert.equal(new Set(places.map(({ match }) => match)).size, 2)
  for (const place of places) place.tell()
  const states = relays.map((relay, i) => relay.stateOf(`m${i}`)), none = states.filter(state => state?.isRefused)
  assert.deepEqual(none, [{ seconds: 0, isOver: true, back: 0, isRefused: true, isFull: true }])
  // Whoever asks first, such as the list of all rooms, takes it from nobody: its room waited twenty minutes.
  assert.deepEqual(relays.map((relay, i) => relay.stateOf(`m${i}`)), states)
  assert.equal(states.filter(state => state && !state.isOver).length, 2)
  for (const relay of relays) relay.close()
})

test('a match of more than eight armies goes only where it has a machine for itself, and small ones leave that one free', async () => {
  const relay = new PlayingMachines(`${sums[0]}*3,${sums[1]}`, ''), places = stand([relay], [3, 1])
  for (const name of ['a', 'b', 'c']) {
    assert.ok(begin(relay, name))
    await turn()
  }
  assert.equal(taken(places), 'AAA')
  assert.equal(begin(relay, 'd'), false)
  assert.ok(begin(relay, 'large', true))
  await turn()
  assert.equal(taken(places), 'AAAB')
  assert.equal(begin(relay, 'next', true), false)
  relay.close()
})

test('places for matches beside a large one keep no other machine from small matches', () => {
  const relay = new PlayingMachines(`${sums[0]},beside=${sums[1]}*2`, ''), places = stand([relay], [1, 2])
  assert.deepEqual([relay.places, begin(relay, 'a'), places.length], [{ all: 1, free: 1 }, true, 3])
  relay.close()
})

test('a place is taken only by who has the secret of its machine, and machines that stand by for each other have as many', () => {
  const relay = new PlayingMachines(`${sums[0]}*2+${sums[1]}*2`, '')
  for (const wrong of [secrets[2]!, `${secrets[0]}/2`, `${secrets[0]}/x`, `/${secrets[0]}`, `${secrets[2]}/1`]) assert.equal(new Place('').call(relay, wrong), false, wrong)
  stand([relay], [2, 2])
  assert.deepEqual(relay.places, { all: 2, free: 2 }, 'two matches, each worked out on both')
  relay.close()
  assert.throws(() => new PlayingMachines(`${sums[0]}*2+${sums[1]}`, ''))
  // And where they are called: one after the other, ten ports apart.
  const called = new PlayingMachines('ws://127.0.0.1:9*3', 'k'.repeat(32))
  assert.deepEqual(called['pairs'].map(({ machines: [machine] }) => (machine!.way as unknown as { url: URL }).url.port), ['9', '19', '29'])
  called.close()
})
