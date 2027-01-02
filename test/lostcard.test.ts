// The browser takes the graphics card away and gives it back: what the worker that draws still knows then.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CratePlayer } from '../src/browser/crateplay.ts'
import { TELL } from '../src/browser/d3d8tape.ts'
import { type Borne, Graphics, isWeak } from '../src/browser/page/graphics.ts'
import { MOST } from '../src/rust/enhance.ts'
import { CardCount } from '../tools/cardcount.ts'
import { IdleCard } from '../tools/idlecard.ts'
import { built } from '../tools/rust/built.ts'

/** As Chromium has it: a lost card has a picture of no points, knows no question that it was asked before, and its clock has to be asked for again. */
function card() {
  const canvas = new EventTarget(), known = new Set<object>()
  let isLost = false, hasClock = false, width = 1440
  const gl = {
    canvas, QUERY_RESULT_AVAILABLE: 1, QUERY_RESULT: 2,
    get drawingBufferWidth() { return isLost ? 0 : width },
    get drawingBufferHeight() { return isLost ? 0 : 900 },
    getExtension: () => (isLost ? null : ((hasClock = true), { TIME_ELAPSED_EXT: 3, GPU_DISJOINT_EXT: 4 })),
    getParameter: () => (isLost ? null : false),
    createQuery: () => ({}), beginQuery: (_: number, query: object) => void (!isLost && hasClock && known.add(query)), endQuery() {},
    getQueryParameter: (query: object, what: number) => (isLost || !known.has(query) ? null : what === 1 ? true : 5e6),
  }
  return {
    gl: gl as unknown as WebGL2RenderingContext,
    lose() { [isLost, hasClock] = [true, false]; known.clear(); canvas.dispatchEvent(new Event('webglcontextlost')) },
    giveBack() { isLost = false; canvas.dispatchEvent(new Event('webglcontextrestored')) },
  }
}
const chosen = { most: MOST, isFixed: false, borne: null, art: [] }, name = { name: 'A card', isProcessor: false }

test('which cards are weak is known by the names that browsers give them', () => {
  const weak = ['Intel(R) UHD Graphics 620 (0x00005917)', 'Intel(R) Iris(R) Plus Graphics 655', 'AMD Radeon(TM) Graphics (0x00001638)', 'AMD Radeon(TM) Vega 8 Graphics', 'NVIDIA GeForce MX150']
  const good = ['Intel(R) Iris(R) Xe Graphics (0x00009A49)', 'Intel(R) Arc(TM) A770 Graphics', 'AMD Radeon RX 7600', 'AMD Radeon 780M Graphics', 'Radeon RX Vega 56', 'NVIDIA GeForce GTX 1060 6GB', 'Apple M1']
  assert.deepEqual([...weak, ...good].filter(name => isWeak(`ANGLE (Maker, ${name} Direct3D11 vs_5_0 ps_5_0, D3D11), WebGL 2.0`)), weak)
})

test('a card that was lost gets smaller pictures afterwards, and on the next visit too', () => {
  const { gl, lose } = card(), told: Borne[] = [], graphics = new Graphics(gl, name, borne => told.push(borne), () => true, () => {}, null)
  const before = graphics.next(chosen, 0).enhance
  lose()
  graphics.lost()
  assert.equal(graphics.next(chosen, 20).enhance >> 8 & 15, (before >> 8 & 15) - 1)
  assert.deepEqual(told.map(({ points, enhance }) => [points, enhance]), [[1440 * 900, before - 0x100]])
})

test('the time of a picture is known again when a lost card is back', () => {
  const { gl, lose, giveBack } = card(), heard: number[] = [], graphics = new Graphics(gl, name, () => {}, () => true, () => {}, milliseconds => heard.push(milliseconds))
  const draw = (pictures: number): void => { for (let i = 0; i < pictures; i++) graphics.draw(() => {}, 1000 / 60, false) }
  draw(3)
  lose()
  draw(3)
  giveBack()
  heard.length = 0
  draw(3)
  assert.deepEqual(heard, [5, 5])
})

const program = built('drawpage'), skip = program ? false : 'the page is without the crate that draws: rust/x wasm drawpage'
const classes = globalThis as unknown as Record<string, unknown>
for (const kind of ['WebGLTexture', 'WebGLBuffer', 'WebGLVertexArrayObject', 'WebGLProgram', 'WebGLFramebuffer', 'WebGLRenderbuffer']) classes[kind] ??= class {}
function crate() {
  const card = new CardCount(new IdleCard(true).gl), faults: unknown[] = []
  Object.assign(card.gl, { isContextLost: () => false })
  const player = new CratePlayer(card.gl, new WebAssembly.Module(program![0]!), error => faults.push(error))
  player.take(TELL.RESTART, 0, new Uint8Array())
  player.take(TELL.SHADOWS, 1, new Uint8Array())
  return { player, card, faults }
}

test('a card that goes while the crate draws is no fault of the crate: it draws again when the card is back', { skip }, () => {
  const { player, card: { gl }, faults } = crate(), { createProgram } = gl
  let isLost = false
  Object.assign(gl, { isContextLost: () => isLost, createProgram() { isLost = true; throw new TypeError('WebGL answers with nothing') } })
  player.prepare(MOST)
  assert.deepEqual([isLost, player.drawing], [true, null])
  isLost = false
  Object.assign(gl, { createProgram })
  player.take(TELL.RESTART, 0, new Uint8Array())
  assert.notEqual(player.drawing, null)
  assert.deepEqual(faults, [])
})

test('a crate that breaks gives back what it had on the card', { skip }, () => {
  const { player, card, faults } = crate(), alive = (): number => Object.values(card.look().kinds).reduce((sum, { alive }) => sum + alive, 0)
  assert.ok(alive() > 0)
  player.take(TELL.FRAME, 0, new Uint8Array(4))
  assert.deepEqual([faults.length, player.drawing, alive()], [1, null, 0])
})
