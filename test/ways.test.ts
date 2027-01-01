// By which address a page comes to its room: src/net/either.ts.

import assert from 'node:assert/strict'
import test from 'node:test'
import type { Connect } from '../src/net/client.ts'
import { addressesIn, addressesOf, Ways } from '../src/net/either.ts'

const RELAY = 'wss://relay.example.org/go/line', SECOND = 'wss://second.example.org/go/line', NAME = 'wss://name.example.org/go/line'

/** The addresses that a page tries one after the other, each after so many milliseconds, until one of those that answer has let it in. */
function tried(addresses: string[], answers: string[], ...pauses: number[]): string[] {
  let now = 0
  const seen: string[] = [], isIn = (): boolean => answers.includes(seen.at(-1)!)
  const ways = new Ways(addresses.map((address): Connect => events => {
    seen.push(address)
    if (isIn()) for (let i = 0; i < 3; ++i) events.packet(new Uint8Array(1), now)
    return { most: 1000, repeats: 0, send() {}, close() {} }
  }), () => now)
  for (const pause of pauses) {
    now += pause
    ways.connect({ opened() {}, packet() {}, closed() {} })
    if (isIn()) break
  }
  return seen
}

test('a page that came by a name goes to the relay itself, also when it was too busy for its first answer', () => {
  const addresses = addressesOf(RELAY, 'https://second.example.org', 'https://name.example.org')
  assert.deepEqual(tried(addresses, [RELAY, NAME], 0), [RELAY])
  // Three seconds of loading, and it has to begin anew. The second relay lets nobody in as long as the first one lives.
  assert.deepEqual(tried(addresses, [RELAY, NAME], 3000), [SECOND])
  assert.deepEqual(tried(addresses, [RELAY, NAME], 3000, 200), [SECOND, RELAY])
  // Who does not get there has the way round, and without a first relay everybody has the second one.
  assert.deepEqual(tried(addresses, [NAME], 0, 3000, 200, 400), [RELAY, SECOND, RELAY, NAME])
  assert.deepEqual(tried(addresses, [SECOND], 0, 3000), [RELAY, SECOND])
})

test('a page that came from the relay itself has no way round', () => {
  assert.deepEqual(addressesOf(RELAY, '', ''), [RELAY])
  assert.deepEqual(addressesOf(RELAY, 'https://second.example.org', ''), [RELAY, SECOND])
  assert.deepEqual(addressesOf(RELAY, '', 'https://name.example.org'), [RELAY, RELAY, NAME])
})

test('a program without a browser finds the same addresses in the head of the page', () => {
  const head = (...told: [name: string, address: string][]): string => `<!doctype html><meta charset="utf-8"><base href="/go/">${told.map(([name, address]) => `<meta name="${name}" content="${address}">`).join('')}<title>page</title>`
  assert.deepEqual(addressesIn(head(), 'https://relay.example.org/gocode'), [RELAY])
  assert.deepEqual(addressesIn(head(['second', 'https://second.example.org'], ['own', 'https://relay.example.org'], ['name', 'https://name.example.org']), 'https://name.example.org/gocode'), [RELAY, SECOND, RELAY, NAME])
  assert.deepEqual(addressesIn(head(['own', 'https://relay.example.org']), 'https://relay.example.org/'), [RELAY])
})
