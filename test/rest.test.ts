import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HEAD_WORDS, UNIT_WORDS } from '../src/browser/cratelook.ts'
import { Recorder } from '../src/browser/d3d8record.ts'
import { OP, TELL } from '../src/browser/d3d8tape.ts'
import type { News } from '../src/browser/rest.ts'
import { D3DTS_TEXTURE0, D3DTS_VIEW } from '../src/engine/d3d8.ts'

interface Scene { clouds?: number; camera?: number; clock?: number; units?: { x: number; pose: number }[]; born?: number; lights?: number; radar?: boolean; who?: number; text?: number }

/** One tape of a small game, as the engine writes it. */
function write(tape: Recorder, number: number, { clouds = 0, camera = 0, clock = 0, units = [{ x: 5, pose: 0 }], born = 0, lights = 0, radar = false, who = 0, text = 0 }: Scene): void {
  const turn = (state: number, x: number): void => { const at = tape.op(OP.TRANSFORM, 18); tape.w[at] = state; tape.f.fill(0, at + 1, at + 17); tape.f[at + 13] = x }
  turn(D3DTS_VIEW, camera)
  turn(D3DTS_TEXTURE0 + 1, clouds)
  if (radar) tape.w.set([7, 0, 0, 0, 1, 1, 0, 0], tape.op(OP.PIXELS, 9))
  const frame = new Uint32Array(HEAD_WORDS + units.length * UNIT_WORDS + lights * 12), floats = new Float32Array(frame.buffer)
  frame.set([1, number, units.length, 0, lights, clock, clock])
  units.forEach(({ x, pose }, i) => { floats[HEAD_WORDS + i * UNIT_WORDS] = x; floats[HEAD_WORDS + i * UNIT_WORDS + 3] = pose })
  tape.tellCrate(TELL.FRAME, 0, frame)
  const effects = new Uint32Array(16)
  effects[6] = born
  tape.tellCrate(TELL.EFFECTS, 0, effects)
  tape.turn(0, clock)
  // Of these words somebody writes only the first.
  tape.space(16).u32[tape.at >> 2] = 100 + text
  tape.w.set([9, 0, 16, tape.piece, tape.at, 0, who, who && 16], tape.op(OP.WRITEDYNAMIC, 9))
}

/** What is said of so many tapes, 33 milliseconds from one to the next. The memory in which the next one is written has something else in it. */
function run(scene: (i: number) => Scene, count: number, touched = 0, tape = new Recorder(), from = 0): News[] {
  tape.rest.touch(touched)
  return Array.from({ length: count }, (_, i) => {
    write(tape, from + i, scene(i))
    const news = tape.rest.look(tape, from + i * 33)
    if (news === 'none') tape.again()
    else tape.back(tape.take(null))
    for (const piece of (tape as unknown as { freePieces: ArrayBuffer[] }).freePieces) new Uint8Array(piece).fill(i + 1)
    return news
  })
}
const last = (scene: (i: number) => Scene, count = 600): News => run(scene, count).at(-1)!

test('a picture that shows nothing new is not drawn again, a second after somebody has touched something', () => {
  const news = run(() => ({}), 200)
  assert.ok(news.slice(0, 31).every(it => it === 'much'))
  assert.ok(news.slice(40).every(it => it === 'none'), 'also though nobody writes all of what he locks')
})
test('clouds, flags, smoke and the radar alone are calm, ten seconds after that', () => {
  const calm = (i: number): Scene => ({ clouds: i, clock: i, units: [{ x: 5, pose: i }], born: i % 3, radar: i % 5 === 0, text: i })
  const news = run(calm, 600)
  assert.ok(news.slice(0, 300).every(it => it === 'much'), 'not sooner')
  assert.ok(news.slice(310).every(it => it === 'calm'))
})
test('whoever moves, shoots or bursts has all pictures, and so has the camera', () => {
  const clock = (i: number): Scene => ({ clouds: i, clock: i })
  assert.equal(last(clock), 'calm')
  for (const more of [(i: number): Scene => ({ units: [{ x: i, pose: 0 }] }), (i: number): Scene => ({ camera: i }), (): Scene => ({ lights: 1 }), (): Scene => ({ born: 40 }), (i: number): Scene => ({ who: 4, text: i })]) {
    assert.equal(last(i => ({ ...clock(i), ...more(i) })), 'much')
  }
  // A tank that sets out after minutes is seen with the very tape on which it does, and for a second behind its stop.
  const news = run(i => ({ ...clock(i), units: [{ x: i < 500 ? 5 : Math.min(i, 510), pose: 0 }] }), 600)
  assert.equal(news[499], 'calm')
  assert.deepEqual(news.slice(500, 535), Array(35).fill('much'))
  assert.equal(news[545], 'calm')
})
test('the battle behind a menu has 30 pictures when nobody has touched anything for a minute, and a game never for that alone', () => {
  const tape = new Recorder(), moves = (i: number): Scene => ({ units: [{ x: i, pose: 0 }], camera: i })
  tape.rest.isShow = () => true
  const news = run(moves, 2000, 0, tape)
  assert.ok(news.slice(0, 1800).every(it => it === 'much'))
  assert.ok(news.slice(1830).every(it => it === 'calm') && tape.rest.isCalm)
  tape.rest.touch(66_000)
  assert.equal(tape.rest.isCalm, false)
  assert.equal(last(moves, 2000), 'much')
})
test('with a hand on the mouse nobody looks at a tape', () => {
  const tape = new Recorder()
  assert.ok(run(() => ({}), 100, 0, tape).at(-1) === 'none' && tape.rest.isStill)
  tape.rest.touch(3300)
  write(tape, 101, {})
  assert.equal(tape.rest.look(tape, 3310), 'much')
  assert.equal(tape.rest.isStill, false)
})
test('a small tape goes as large as it is, and a large one in the memory in which it was written', () => {
  const tape = new Recorder()
  write(tape, 1, { units: [{ x: 7, pose: 0 }] })
  const own = tape.w.buffer, small = tape.take(null)
  assert.equal(small.words.byteLength, 4 * small.count)
  assert.ok(small.pieces.length === 1 && small.pieces[0]!.byteLength < 2000 && new Float32Array(small.pieces[0]!)[HEAD_WORDS] === 7)
  assert.equal(tape.w.buffer, own)
  assert.deepEqual([tape.count, tape.bytes, tape.pieces.length], [0, 0, 0])
  write(tape, 2, {})
  tape.space(400_000)
  assert.equal(tape.take(null).words, own)
})
