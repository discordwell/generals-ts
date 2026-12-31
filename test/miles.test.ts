import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Miles } from '../src/browser/miles.ts'
import type { Order } from '../src/browser/miles-orders.ts'
import { encodeWav } from '../src/formats/wav.ts'

const RATE = 22050
let time = 0
const orders: Order[] = []
const miles = new Miles(sent => void orders.push(...sent.orders), () => time, () => new Blob())
/** What the page is told of the last sound that begins. */
const played = (): Extract<Order, { do: 'play' }> => orders.findLast(order => order.do === 'play')!
const soundOf = (milliseconds: number): Uint8Array => encodeWav(1, RATE, new Int16Array((RATE * milliseconds) / 1000))
const near = (found: number, expected: number): void => assert.ok(Math.abs(found - expected) < 2e-3, `${found} and not ${expected}`)

// The comparison with the reference ends at the calls to Miles. These rules stand in its version history: 6.5a, 6.0b and 5.0f.
test('a sound is as loud and as far to the side as Miles 6.5 makes it', () => {
  miles.AIL_set_3D_orientation(miles.AIL_open_3D_listener(1), 0, 1, 0, 0, 0, -1) // As MilesAudioManager does it: the listener looks along y, and x is on the right.
  const sample = miles.AIL_allocate_3D_sample_handle()
  const image = soundOf(500)
  const at = (x: number, y: number, volume = 1): number[] => {
    miles.AIL_set_3D_sample_file(sample, image)
    miles.AIL_set_3D_sample_distances(sample, 100, 400) // Electronic Arts' code gives the smaller one first.
    miles.AIL_set_3D_position(sample, x, y, 0)
    miles.AIL_set_3D_sample_volume(sample, volume)
    miles.AIL_start_3D_sample(sample)
    return [played().left, played().right]
  }
  const expect = (found: number[], left: number, right: number): void => {
    near(found[0]!, left)
    near(found[1]!, right)
  }
  const half = Math.SQRT1_2 // Both sides together have the power of one.
  expect(at(0, 50), half, half)
  expect(at(50, 0), 0, 1)
  expect(at(-50, 0), 1, 0)
  expect(at(0, 200), half / 2, half / 2)
  expect(at(0, 400), 0, 0)
  expect(at(0, -50), half * half, half * half)
  expect(at(50, 0, 0.5), 0, 10 ** (-10 / 20)) // Ten decibels down
})

test('a loop holds when each frame of the engine takes a fifth of a second', () => {
  const sample = miles.AIL_allocate_sample_handle()
  const image = soundOf(700)
  let began = 0
  const start = (): void => {
    miles.AIL_init_sample(sample)
    miles.AIL_register_EOS_callback(sample, start)
    miles.AIL_set_sample_file(sample, image)
    miles.AIL_start_sample(sample)
    began++
  }
  start()
  const first = time
  for (let i = 0; i < 10; i++) miles.serve((time += 200)) // The timer has been late before the first loop ends.
  time = first
  began = 0
  start()
  for (let i = 0; i < 40; i++) {
    const heardUntil = first + began * 700
    time += 200
    assert.ok(time < heardUntil, `nothing is heard at ${time}`)
    miles.serve()
    assert.equal(played().after, began > 1)
  }
  miles.AIL_release_sample_handle(sample)
})

test('the page forgets a sound that the engine has freed', () => {
  const sample = miles.AIL_allocate_sample_handle()
  const image = soundOf(100)
  miles.AIL_init_sample(sample)
  miles.AIL_set_sample_file(sample, image)
  miles.AIL_start_sample(sample)
  miles.AIL_stop_sample(sample)
  miles.freeImage(image)
  miles.serve()
  assert.deepEqual(orders.at(-1), { do: 'forget', sound: played().sound })
})
