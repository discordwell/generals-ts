import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Before, household, NameServer, visitor, Visitors } from '../tools/relay/limits.ts'

/** Of the range that is kept for examples. */
const example = (last: number): string => [203, 0, 113, last].join('.')

test('behind a proxy each visitor has an address of his own, also when a helper on the machine adds itself', () => {
  for (const itself of ['127.0.0.1', '::1', '::ffff:127.0.0.1']) assert.equal(visitor(`${example(7)}, ${itself}`), example(7))
  assert.equal(visitor(example(7)), example(7))
  assert.equal(visitor('2001:db8::7, ::1'), '2001:db8::7')
  assert.equal(visitor(`${example(1)}, ${example(7)}, 127.0.0.1`), example(7), 'what a visitor writes himself stands in front')
  assert.equal(visitor('127.0.0.1'), '')
  assert.equal(visitor(''), '')
  assert.notEqual(household(visitor(`${example(7)}, 127.0.0.1`)), household(visitor(`${example(8)}, 127.0.0.1`)))
})

test('guests who load the page by a name on another server are told apart, and nobody else is believed who says so', async () => {
  const server = new NameServer('https://localhost') // Of this name everybody knows the address.
  await server.look()
  const own = example(9), leads = (address: string): boolean => address === own
  assert.ok(server.has('127.0.0.1') && !server.has(own))
  assert.equal(visitor(`${example(7)}, ${own}`, leads), example(7))
  // What he has written himself stands before what that server says.
  assert.equal(visitor(`${example(1)}, ${example(7)}, ${own}`, leads), example(7))
  // Whoever comes straight to the relay can write that server into his own words, and it does not help him.
  assert.equal(visitor(`${example(1)}, ${own}, ${example(7)}`, leads), example(7))
  assert.equal(visitor(own, leads), own)
  const visitors = new Visitors(), refused = (from: (guest: number) => string): number => Array.from({ length: 300 * 14 }, (_, i) => visitors.comes(visitor(from(i % 300), leads), 0)).filter(is => !is).length
  assert.equal(refused(guest => `${[198, 51, 100 + Math.floor(guest / 250), guest % 250].join('.')}, ${own}`), 0)
})

test('sixty-four people behind one address get to the second relay when the first one dies, and nobody can come like that for long', () => {
  const visitors = new Visitors(), all = (now: number, each: number): number => Array.from({ length: 64 * each }, () => visitors.comes('hall', now)).filter(is => !is).length
  // For the room and for the match, and twice more for the room, which that one gives to nobody in its first seconds.
  assert.equal(all(0, 8), 0)
  for (const now of [3000, 7000]) {
    for (let i = 0; i < 64 * 4; ++i) visitors.gone('hall')
    assert.equal(all(now, 4), 0)
  }
  assert.ok(all(7500, 8) > 0)
})

test('a relay says it when all guests come from one address, and nobody can make it say so', () => {
  const sharedBy = (isTold: boolean, ...requests: [address: string, isLoopback: boolean, forwarded: string, isOwn?: boolean][]): string => {
    const before = new Before()
    for (const [address, isLoopback, forwarded, isOwn = false] of requests) before.comes(address, isLoopback, forwarded, isOwn, isTold)
    return before.shared
  }
  const proxy = '127.0.0.1', house = [192, 168, 1, 2].join('.')
  assert.match(sharedBy(false, [proxy, true, example(1)]), /Start it with --proxy\.$/)
  assert.match(sharedBy(false, [proxy, true, '']), /Start it with --proxy\.$/)
  const nameless = [1, 2, 3].map(() => [proxy, true, ''] as [string, boolean, string])
  assert.match(sharedBy(true, ...nameless), /does not say who comes/)
  // Something on the machine that looks now and then whether the relay is there is no proxy that is silent.
  assert.equal(sharedBy(true, [proxy, true, ''], [proxy, true, example(1)], ...nameless), '')
  assert.match(sharedBy(false, ...[1, 2, 3].map(last => [house, false, example(last)] as [string, boolean, string])), /Let the proxy run on this machine/)
  assert.equal(sharedBy(true, [proxy, true, example(1)], [proxy, true, example(2)], [proxy, true, '', true]), '')
  assert.equal(sharedBy(false, [proxy, true, '', true], [example(1), false, '']), '')
  // Somebody who writes names himself, beside guests who come as they are.
  assert.equal(sharedBy(false, [example(9), false, ''], ...[1, 2, 3, 4].map(last => [example(8), false, example(last)] as [string, boolean, string])), '')
})
