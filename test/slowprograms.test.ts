// A card builds its programs beside whoever draws, and some take half a second and more for a large one. Who draws with one that is not there yet stands still, and the game with him: so what comes in the middle of a game, a ground or a
// model of our own or other graphics, is seen when its programs are there.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Graphics } from '../src/browser/page/graphics.ts'
import { MOST } from '../src/rust/enhance.ts'
import { Battle } from '../tools/cardbattle.ts'
import { IdleCard } from '../tools/idlecard.ts'
import { allBuilt } from '../tools/models/show.ts'
import { built } from '../tools/rust/built.ts'

const program = built('drawpage'), skip = program ? false : 'the page is without the crate that draws: rust/x wasm drawpage'
const classes = globalThis as unknown as Record<string, unknown>
for (const kind of ['WebGLTexture', 'WebGLBuffer', 'WebGLVertexArrayObject', 'WebGLProgram', 'WebGLFramebuffer', 'WebGLRenderbuffer']) classes[kind] ??= class {}

/** A battle on a card whose programs are built when `finish` says so. `stood` counts those that somebody has waited for. */
function slowly() {
  const { gl } = new IdleCard(true), { getExtension, getProgramParameter, linkProgram } = gl, building = new Set<WebGLProgram>(), COMPLETION_STATUS_KHR = 0x91b1, card = { stood: 0, finish: () => building.clear() }
  Object.assign(gl, {
    getExtension: (name: string) => (name === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR } : getExtension.call(gl, name)),
    linkProgram(made: WebGLProgram) {
      building.add(made)
      linkProgram.call(gl, made)
    },
    getProgramParameter(made: WebGLProgram, what: number) {
      if (what === COMPLETION_STATUS_KHR) return !building.has(made)
      if (building.delete(made)) card.stood++
      return getProgramParameter.call(gl, made, what) as unknown
    },
  })
  const size = { armies: 2, cells: 200, things: 40, width: 1440, height: 900, enhance: MOST, kinds: 2, hasHouses: false }, battle = new Battle(gl, new WebAssembly.Module(program![0]!), size)
  const steps = (count: number): number => {
    card.stood = 0
    for (let i = 0; i < count; i++) battle.step()
    return card.stood
  }
  assert.ok(steps(80) > 0, 'what the first pictures need is waited for, behind the loading screen')
  return { battle, drawing: battle.drawing, card, steps, size }
}
/** What a page says of the tiles of a map: `OWN` of rust/draw/src/ground.rs */
const OWN = 5
const floats = (...numbers: number[]): number[] => [...new Uint32Array(Float32Array.from(numbers).buffer)]

test('our own ground is asked for before it is shown, and then nobody waits for its programs', { skip }, () => {
  const { battle, drawing, card, steps } = slowly(), GRASS = 0, { gl } = drawing
  drawing.setGround(Uint32Array.from([OWN, 1, 4, 4, 128, GRASS, ...floats(0.3, 0.4, 0.2, 0.1, 0.1, 0.1, 0, 0.1)]))
  assert.notEqual(drawing.ownGrounds(), 0)
  assert.ok(drawing.prepare(MOST) > 0, 'src/browser/ownpaint.ts asks until none is to come')
  assert.equal(steps(40), 0, 'meanwhile the game’s own is there')
  card.finish()
  assert.equal(drawing.prepare(MOST), 0)
  drawing.setOwnGrounds(gl.createTexture(), new Int32Array(16).fill(0))
  assert.equal(steps(40), 0)
  battle.end()
})

test('a browser that builds one program after the other is asked for one at a time, and not for a dozen before the next picture', { skip }, () => {
  const { gl } = new IdleCard(true), { linkProgram } = gl, battle = new Battle(gl, new WebAssembly.Module(program![0]!), { armies: 2, cells: 200, things: 40, width: 1440, height: 900, enhance: MOST, kinds: 2 })
  let built = 0
  Object.assign(gl, { linkProgram: (made: WebGLProgram) => (built++, linkProgram.call(gl, made)) })
  for (let i = 0; i < 80; i++) battle.step()
  while (battle.drawing.prepare(MOST) > 0);
  battle.drawing.setGround(Uint32Array.from([OWN, 1, 4, 4, 128, 0, ...floats(0.3, 0.4, 0.2, 0.1, 0.1, 0.1, 0, 0.1)]))
  const each: number[] = []
  for (let isMissing = true; isMissing; each.push(built)) {
    built = 0
    isMissing = battle.drawing.prepare(MOST) > 0
  }
  assert.ok(each.length > 4 && each.every(built => built <= 1), each.join())
  built = 0
  battle.drawing.setOwnGrounds(gl.createTexture(), new Int32Array(16).fill(0))
  battle.step()
  assert.equal(built, 0)
  battle.end()
})

/** A triangle of one material on the first bone: `Words::read` in rust/draw/src/enhance_own.rs */
const TRIANGLE = Uint32Array.from([3, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, ...floats(1, 1, 1, 0, 1, 0, 1, 0, 0, 0, 0), ...new Array<number>(3 * (8 + 4)).fill(0), 0, 1, 2])

test('a model of our own stands in the place of the game’s when its programs are there', { skip }, () => {
  const { battle, drawing, card, steps } = slowly()
  assert.ok(drawing.setOwn(0, TRIANGLE))
  assert.deepEqual([drawing.showOurs(), steps(20)], [false, 0])
  card.finish()
  assert.deepEqual([drawing.showOurs(), drawing.showOurs(), steps(20)], [true, false, 0])
  battle.end()
})

// The first building that somebody was about to place was seen through, and the game stood still for it.
test('who can be seen through is drawn with programs that were asked for while the game went on', { skip }, () => {
  const { battle, drawing, card, steps, size } = slowly()
  for (let picture = 0; picture < 10; picture++) drawing.prepareMore()
  card.finish()
  size.hasHouses = true
  assert.equal(steps(40), 0)
  battle.end()
})

// The first cells of its sheets had the game's own model in the place of ours, and so had what it counted in them.
test('tools/models/check.ts draws no model before its programs are there', { skip }, async () => {
  const { battle, drawing, card } = slowly()
  assert.ok(drawing.setOwn(0, TRIANGLE))
  let isThere = false
  const all = allBuilt(drawing, MOST).then(() => void (isThere = true))
  await new Promise(resolve => setTimeout(resolve, 50))
  assert.equal(isThere, false)
  card.finish()
  await all
  assert.equal(drawing.showOurs(), true)
  battle.end()
})

test('other graphics, chosen in the middle of a game, are seen when their programs are there', () => {
  const gl = { canvas: new EventTarget(), drawingBufferWidth: 1440, drawingBufferHeight: 900, getExtension: () => null, getParameter: () => null } as unknown as WebGL2RenderingContext
  const ready = new Set([0]), graphics = new Graphics(gl, { name: 'A card', isProcessor: false }, () => {}, enhance => ready.has(enhance), () => {}, null)
  const at = (most: number, now: number): number => graphics.next({ most, isFixed: false, borne: null, art: [] }, now).enhance
  assert.equal(at(0, 0), 0)
  assert.equal(at(MOST, 100), 0)
  assert.equal(at(MOST, 4000), 0)
  for (let enhance = 0; enhance < 0x400; enhance++) ready.add(enhance)
  const then = at(MOST, 4100)
  assert.ok(then > 0)
  ready.clear()
  assert.equal(at(MOST, 4200), then, 'and it stays')
  assert.equal(at(0, 5000), then)
  assert.equal(at(0, 60_000), 0, 'nobody waits for ever')
})
