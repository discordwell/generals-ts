import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type CrateHere, Player } from '../src/browser/d3d8play.ts'
import { Recorder } from '../src/browser/d3d8record.ts'
import { OP } from '../src/browser/d3d8tape.ts'
import { Stage } from '../src/engine/crate.ts'
import { D3DCLEAR_STENCIL, D3DCLEAR_TARGET, D3DCLEAR_ZBUFFER, D3DCOLORWRITEENABLE_ALPHA, D3DFMT_A8R8G8B8, D3DFMT_D24S8, D3DPOOL_DEFAULT, D3DRS_COLORWRITEENABLE, D3DTS_PROJECTION, D3DTS_VIEW, D3DUSAGE_RENDERTARGET } from '../src/engine/d3d8.ts'
import { IdleCard } from '../tools/idlecard.ts'

test('no two commands of a tape have the same number', () => {
  const names = new Map<number, string>()
  for (const [name, number] of Object.entries(OP)) {
    assert.equal(names.get(number), undefined, `${name} and ${names.get(number)} are both ${number}`)
    names.set(number, name)
  }
})

test('the world is seen on its way between two tapes also where the windows have more draws than the world', () => {
  const canvas = { width: 100, height: 100, getContext: () => new IdleCard().gl, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas
  const player = new Player({ canvas, present() {}, lost() {}, desktop: { Width: 100, Height: 100 } }, () => {})
  const seen: number[] = []
  player.crate = { drawGround: (_part: number, turn: Float32Array) => void seen.push(turn[3]!) } as unknown as CrateHere
  const recorder = new Recorder()
  const tell = (code: number, ...numbers: number[]): void => recorder.w.set(numbers, recorder.op(code, 1 + numbers.length))
  const look = (state: number, x: number, w: number): void => {
    const at = recorder.op(OP.TRANSFORM, 18)
    recorder.w[at] = state
    recorder.f.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, w, x, 0, 0, 1 - w], at + 1)
  }
  tell(OP.RESET, 100, 100, D3DFMT_A8R8G8B8, 1, D3DFMT_D24S8)
  for (const x of [10, 20]) {
    look(D3DTS_VIEW, x, 0)
    look(D3DTS_PROJECTION, 0, 1)
    tell(OP.GROUND, 0, 0, 0, 0, 0)
    look(D3DTS_VIEW, 0, 0)
    look(D3DTS_PROJECTION, 0, 0)
    for (let i = 0; i < 50; i++) tell(OP.DRAW, 4, 0, 1)
    player.take(recorder.take({ frame: x, at: x, step: 33, beyond: 0, heard: 0, isAtOnce: false, isCameraTold: false }))
    player.draw(1)
  }
  player.draw(0.5)
  assert.deepEqual(seen, [10, 20, 15])
})

test('of a tape that nobody has seen only that is drawn which the next one still needs: the blur of a flight shows the world of one picture for a second', () => {
  const canvas = { width: 100, height: 100, getContext: () => new IdleCard().gl, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas
  const player = new Player({ canvas, present() {}, lost() {}, desktop: { Width: 100, Height: 100 } }, () => {})
  const drawn: number[] = []
  player.crate = { draw: (stage: number) => void drawn.push(stage) } as unknown as CrateHere
  const recorder = new Recorder()
  const tell = (code: number, ...numbers: number[]): void => recorder.w.set(numbers, recorder.op(code, 1 + numbers.length))
  const [texture, screen] = [1, 0], [intoTexture, ontoScreen] = [Stage.SOLID, Stage.GLASS]
  tell(OP.RESET, 100, 100, D3DFMT_A8R8G8B8, 1, D3DFMT_D24S8)
  tell(OP.TEXTURE, texture, 1, 100, 100, 1, 1, D3DUSAGE_RENDERTARGET, D3DFMT_A8R8G8B8, D3DPOOL_DEFAULT)
  const take = (frame: number, hasWorld: boolean): void => {
    tell(OP.TARGET, screen, 0, 1)
    tell(OP.CLEAR, D3DCLEAR_TARGET | D3DCLEAR_ZBUFFER | D3DCLEAR_STENCIL, 0, 0, 0, 0)
    tell(OP.TARGET, texture, 0, 1)
    if (hasWorld) {
      tell(OP.CLEAR, D3DCLEAR_TARGET, 0, 0, 0, 0)
      tell(OP.WORLD, intoTexture, 0)
    }
    tell(OP.TARGET, screen, 0, 1)
    tell(OP.SETTEXTURE, 0, texture)
    tell(OP.WORLD, ontoScreen, 0)
    player.take(recorder.take({ frame, at: frame, step: 33, beyond: 0, heard: 0, isAtOnce: false, isCameraTold: false }))
  }
  take(1, true)
  take(2, true)
  assert.deepEqual(drawn, [], 'the second one wipes the texture')
  const device = player.device!, clear = device.Clear, wiped: number[] = []
  device.Clear = (...how) => {
    wiped.push(how[2])
    return clear.apply(device, how)
  }
  take(3, false)
  assert.deepEqual(drawn, [intoTexture], 'the third one shows what the second drew')
  assert.deepEqual(wiped, [D3DCLEAR_ZBUFFER | D3DCLEAR_STENCIL, D3DCLEAR_TARGET], 'the depths that both share begin anew, else old ones hide the world and shadows are black')
})

test('over round ground what only says how clear the water is lies a hair nearer, or flecks of dark water lie on a dry shore. With Original nothing does', () => {
  const canvas = { width: 100, height: 100, getContext: () => new IdleCard().gl, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas
  const player = new Player({ canvas, present() {}, lost() {}, desktop: { Width: 100, Height: 100 } }, () => {})
  const nearer: number[] = []
  player.crate = { open: () => null, drawGround: (_part: number, turn: Float32Array) => void nearer.push(turn[18]!) } as unknown as CrateHere
  const recorder = new Recorder()
  const tell = (code: number, ...numbers: number[]): void => recorder.w.set(numbers, recorder.op(code, 1 + numbers.length))
  tell(OP.RESET, 100, 100, D3DFMT_A8R8G8B8, 1, D3DFMT_D24S8)
  for (const parts of [15, D3DCOLORWRITEENABLE_ALPHA, 15]) {
    tell(OP.RENDERSTATE, D3DRS_COLORWRITEENABLE, parts)
    tell(OP.GROUND, 0, 0, 0, 0, 0)
  }
  player.take(recorder.take({ frame: 1, at: 1, step: 33, beyond: 0, heard: 0, isAtOnce: false, isCameraTold: false }))
  player.draw(1)
  assert.deepEqual(nearer.splice(0), [0, 0, 0])
  player.enhance = 0x020
  player.draw(1)
  const [before, shore, behind] = nearer
  assert.deepEqual([before, behind], [0, 0])
  assert.ok(shore! > 0)
})

test('what the crate copies out of a picture, for hot air, comes from the one into which it draws, also when a picture was read back before', () => {
  const { gl } = new IdleCard(), from = new Map<number, unknown>()
  gl.bindFramebuffer = (target, framebuffer) => {
    if (target !== gl.DRAW_FRAMEBUFFER) from.set(gl.READ_FRAMEBUFFER, framebuffer)
    if (target !== gl.READ_FRAMEBUFFER) from.set(gl.DRAW_FRAMEBUFFER, framebuffer)
  }
  const canvas = { width: 100, height: 100, getContext: () => gl, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas
  const player = new Player({ canvas, present() {}, lost() {}, desktop: { Width: 100, Height: 100 } }, () => {})
  let drawn = 0
  player.crate = { draw: () => {
    drawn++
    assert.ok(from.get(gl.DRAW_FRAMEBUFFER))
    assert.equal(from.get(gl.READ_FRAMEBUFFER), from.get(gl.DRAW_FRAMEBUFFER))
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, {}) // As whoever makes the game's pictures larger, which he reads back
  } } as unknown as CrateHere
  const recorder = new Recorder()
  recorder.w.set([100, 100, D3DFMT_A8R8G8B8, 1, D3DFMT_D24S8], recorder.op(OP.RESET, 6))
  for (const stage of [Stage.SOLID, Stage.EFFECTS]) recorder.w.set([stage, 0], recorder.op(OP.WORLD, 3))
  player.take(recorder.take({ frame: 1, at: 0, step: 33, beyond: 0, heard: 0, isAtOnce: false, isCameraTold: false }))
  player.draw(1)
  assert.equal(drawn, 2)
})
