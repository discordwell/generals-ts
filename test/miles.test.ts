import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Miles } from '../src/browser/miles.ts'
import type { Order } from '../src/browser/miles-orders.ts'
import { type Layout, layoutOf, shares } from '../src/browser/speakers.ts'
import { encodeWav } from '../src/formats/wav.ts'

const RATE = 22050
let time = 0
const orders: Order[] = []
const miles = new Miles(sent => void orders.push(...sent.orders), () => time, () => new Blob())
/** What the page is told of the last sound that begins. */
const played = (): Extract<Order, { do: 'play' }> => orders.findLast(order => order.do === 'play')!
const soundOf = (milliseconds: number): Uint8Array => encodeWav(1, RATE, new Int16Array((RATE * milliseconds) / 1000))
const near = (found: number, expected: number): void => assert.ok(Math.abs(found - expected) < 2e-3, `${found} and not ${expected}`)

// The comparison with the reference ends at the calls to Miles. These numbers are what the original's mss32.dll 6.5c gives on its two sides for tones that are played through it.
test('a sound is as loud and as far to the side as the original makes it', () => {
  miles.AIL_set_3D_orientation(miles.AIL_open_3D_listener(1), 0, 1, 0, 0, 0, -1) // As MilesAudioManager does it: the listener looks along y, and x is on the right.
  const sample = miles.AIL_allocate_3D_sample_handle()
  const image = soundOf(500)
  const at = (x: number, y: number, z = 0, volume = 1): number[] => {
    miles.AIL_set_3D_sample_file(sample, image)
    miles.AIL_set_3D_sample_distances(sample, 200, 600) // Electronic Arts' code gives the smaller one first.
    miles.AIL_set_3D_position(sample, x, y, z)
    miles.AIL_set_3D_sample_volume(sample, volume)
    miles.AIL_start_3D_sample(sample)
    return shares('stereo', played().place)
  }
  const expect = (found: number[], left: number, right: number): void => {
    near(found[0]!, left)
    near(found[1]!, right)
  }
  expect(at(0, 100), 0.5, 0.5)
  expect(at(25.8819, 96.5926), 0.4165, 0.5835)
  expect(at(70.7107, 70.7107), 0.25, 0.75)
  expect(at(100, 0), 0, 1)
  expect(at(70.7107, -70.7107), 0.1875, 0.5625)
  expect(at(0, -100), 0.375, 0.375)
  expect(at(-86.6025, -50), 0.625, 0.125)
  expect(at(60, 0, -80), 0.2954, 0.7046)
  expect(at(0, 0, -100), 0.5, 0.5)
  expect(at(0, 250), 0.3999, 0.3999)
  expect(at(0, 600), 0.1665, 0.1665)
  expect(at(0, 650), 0, 0)
  expect(at(0, 100, 0, 0.5), 0.1577, 0.1577)

  const flat = miles.AIL_allocate_sample_handle()
  const panned = (volume: number, pan: number): number[] => {
    miles.AIL_init_sample(flat)
    miles.AIL_set_sample_file(flat, image)
    miles.AIL_set_sample_volume_pan(flat, volume, pan)
    miles.AIL_start_sample(flat)
    return shares('stereo', played().place)
  }
  expect(panned(1, 0.5), 0.812, 0.812)
  expect(panned(0.5, 0.5), 0.2559, 0.2559)
  expect(panned(1, 0.2), 0.9351, 0.6172)
  expect(panned(1, 1), 0, 1)
})

test('more loudspeakers and a receiver: a sound comes from where it is, and is as loud everywhere', () => {
  const at = (layout: Layout, degrees: number, up = 0): number[] => {
    const [x, ahead] = [Math.sin((degrees * Math.PI) / 180), Math.cos((degrees * Math.PI) / 180)]
    const flat = Math.sqrt(1 - up * up)
    return shares(layout, { isFlat: false, volume: 1, x: x * flat, ahead: ahead * flat, up })
  }
  const loudest = (layout: Layout, degrees: number): number[] => {
    const all = at(layout, degrees)
    return all.flatMap((value, channel) => (value > Math.max(...all) - 1e-6 ? [channel] : []))
  }
  // The channels of 5.1 as Web Audio has them: left, right, middle, the depths, and the two at the back. 7.1 has the two at the sides last.
  assert.deepEqual([0, 30, 110, 180, 250, 330].map(degrees => loudest('5.1', degrees)), [[2], [1], [5], [4, 5], [4], [0]])
  assert.deepEqual([0, 30, 90, 150, 210, 270].map(degrees => loudest('7.1', degrees)), [[2], [1], [7], [5], [4], [6]])
  assert.deepEqual([45, 135, 225, 315].map(degrees => loudest('4', degrees)), [[1], [3], [2], [0]])
  for (const layout of ['4', '5.1', '7.1', 'surround'] as const) {
    for (let degrees = 0; degrees < 360; degrees += 7) for (const up of [0, -0.5, 1]) near(at(layout, degrees, up).reduce((sum, value) => sum + value * value, 0), 0.5)
  }
  assert.ok(at('5.1', 0, -1).every((value, channel) => channel === 3 ? value === 0 : Math.abs(value - Math.sqrt(0.1)) < 1e-6), 'what is below comes from everywhere')
  const [left, right] = at('surround', 180)
  near(Math.abs(left!), 0.5)
  near(left! + right!, 0) // A receiver takes the opposite for what is behind.
})

test('what a machine cannot do falls back', () => {
  assert.deepEqual([1, 2, 4, 6, 8, 18].map(channels => layoutOf('auto', channels)), ['stereo', 'stereo', 'stereo', '5.1', '7.1', 'stereo'])
  assert.deepEqual([2, 4, 6, 8].map(channels => layoutOf('7.1', channels)), ['stereo', 'stereo', '5.1', '7.1'])
  assert.deepEqual([2, 8].map(channels => layoutOf('headphones', channels)), ['headphones', 'headphones'])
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
