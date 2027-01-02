import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type CrateHere, Player } from '../src/browser/d3d8play.ts'
import { Recorder } from '../src/browser/d3d8record.ts'
import { OP } from '../src/browser/d3d8tape.ts'
import { hearOfProgram } from '../src/browser/newprograms.ts'
import { Stage } from '../src/engine/crate.ts'
import { D3DCLEAR_STENCIL, D3DCLEAR_TARGET, D3DCLEAR_ZBUFFER, D3DCMP_EQUAL, D3DCMP_LESSEQUAL, D3DCOLORWRITEENABLE_ALPHA, D3DFMT_A8R8G8B8, D3DFMT_D24S8, D3DPOOL_DEFAULT, D3DRS_COLORWRITEENABLE, D3DRS_ZFUNC, D3DRS_ZWRITEENABLE, D3DTS_PROJECTION, D3DTS_VIEW, D3DTS_WORLD, D3DUSAGE_DYNAMIC, D3DUSAGE_RENDERTARGET, D3D_OK } from '../src/engine/d3d8.ts'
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

// The world has the screen above the control bar alone. A bar went a quarter too far up and down beside a unit that drove, and back with each tape, and so it did while the camera moved.
test('what stands beside a unit on the screen goes as far as the unit does, from point to point', () => {
  const canvas = { width: 100, height: 100, getContext: () => new IdleCard().gl, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas
  const player = new Player({ canvas, present() {}, lost() {}, desktop: { Width: 100, Height: 100 } }, () => {})
  player.crate = { drawGround() {} } as unknown as CrateHere
  const recorder = new Recorder()
  const tell = (code: number, ...numbers: number[]): void => recorder.w.set(numbers, recorder.op(code, 1 + numbers.length))
  const turn = (state: number, matrix: number[]): void => {
    const at = recorder.op(OP.TRANSFORM, 18)
    recorder.w[at] = state
    recorder.f.set(matrix, at + 1)
  }
  const WHOLE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], TENTH = [0.1, 0, 0, 0, 0, 0.1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
  tell(OP.RESET, 100, 100, D3DFMT_A8R8G8B8, 1, D3DFMT_D24S8)
  for (const [frame, high] of [[1, 0], [2, 2.1]] as const) {
    tell(OP.VIEWPORT, 0, 0, 100, 50, 0, 0)
    turn(D3DTS_VIEW, WHOLE)
    turn(D3DTS_PROJECTION, TENTH)
    tell(OP.GROUND, 0, 0, 0, 0, 0)
    const at = recorder.op(OP.PLACE, 14)
    recorder.w[at] = 7
    recorder.f.set([1, 0, 0, 0, 0, 1, 0, high, 0, 0, 1, 0], at + 1)
    tell(OP.VIEWPORT, 0, 0, 100, 100, 0, 0)
    turn(D3DTS_WORLD, WHOLE)
    tell(OP.BESIDE, 7)
    tell(OP.DRAW, 4, 0, 1)
    player.take(recorder.take({ frame, at: 33 * frame, step: 33, beyond: 0, heard: 0, isAtOnce: false, isCameraTold: false }))
  }
  const { device } = player as unknown as { device: { SetTransform(state: number, matrix: ArrayLike<number>): number } }, { SetTransform } = device, seen: number[] = []
  device.SetTransform = function (state, matrix) {
    if (state === D3DTS_WORLD) seen.push(matrix[13]! * 50)
    return SetTransform.call(this, state, matrix)
  }
  // From the middle of 50 points, at 25, it goes to 19 (19.75 of them, cut off).
  for (const phase of [0, 0.5, 1]) player.draw(phase)
  assert.deepEqual(seen.map(points => Math.round(points * 100) / 100), [-6, -3, 0])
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

test('the mark of a blast lies over the sand that the wind has carried onto a road, or pieces of a large one are hidden, with straight edges', () => {
  const canvas = { width: 100, height: 100, getContext: () => new IdleCard().gl, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas
  const player = new Player({ canvas, present() {}, lost() {}, desktop: { Width: 100, Height: 100 } }, () => {})
  const drawn: string[] = []
  player.crate = { open: () => null, air: () => null, layOnRoads: () => void drawn.push('sand'), drawGround: () => void drawn.push('draw') } as unknown as CrateHere
  const recorder = new Recorder()
  const tell = (code: number, ...numbers: number[]): void => recorder.w.set(numbers, recorder.op(code, 1 + numbers.length))
  tell(OP.RESET, 100, 100, D3DFMT_A8R8G8B8, 1, D3DFMT_D24S8)
  for (const painted of [1, 2, 1, 0] as const) {
    recorder.painted(painted)
    tell(OP.GROUND, 0, 0, 0, 0, 0)
  }
  player.take(recorder.take({ frame: 1, at: 1, step: 33, beyond: 0, heard: 0, isAtOnce: false, isCameraTold: false }))
  player.draw(1)
  assert.deepEqual(drawn, ['draw', 'sand', 'draw', 'draw', 'draw'])
})

test('a white ring on snow is drawn twice, first its dark edge a little above it', () => {
  const canvas = { width: 100, height: 100, getContext: () => new IdleCard().gl, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas
  const player = new Player({ canvas, present() {}, lost() {}, desktop: { Width: 100, Height: 100 } }, () => {})
  const recorder = new Recorder(), drawn: number[] = []
  const tell = (code: number, ...numbers: number[]): void => recorder.w.set(numbers, recorder.op(code, 1 + numbers.length))
  const play = (frame: number): void => {
    player.take(recorder.take({ frame, at: 33 * frame, step: 33, beyond: 0, heard: 0, isAtOnce: false, isCameraTold: false }))
    player.draw(1)
  }
  tell(OP.RESET, 100, 100, D3DFMT_A8R8G8B8, 1, D3DFMT_D24S8)
  play(1)
  player.crate = { open: () => null, air: (_: number, isSign: boolean) => (isSign ? [0.2, 0.2, 0.3] : null) } as unknown as CrateHere
  let high = 0
  player.device!.SetTransform = (_, matrix) => ((high = (matrix as Float32Array)[14]!), D3D_OK)
  player.device!.DrawIndexedPrimitive = () => (drawn.push(high), D3D_OK)
  for (const painted of [1, 3, 0] as const) {
    recorder.painted(painted)
    tell(OP.DRAWINDEXED, 4, 0, 3, 0, 1)
  }
  play(2)
  assert.equal(drawn.length, 4)
  assert.ok(drawn[1]! > drawn[2]! && drawn[2] === drawn[3])
})

test('a river is seen through the clear rim of another one that lies a little higher: water writes its depth, which the mirror needs, only when all of it has its colours', () => {
  const { gl } = new IdleCard()
  let colours = true, depth = true, isEqual = false
  gl.colorMask = red => { colours = red }
  gl.depthMask = is => { depth = is }
  gl.depthFunc = how => { isEqual = how === gl.NEVER + D3DCMP_EQUAL - 1 }
  const canvas = { width: 100, height: 100, getContext: () => gl, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas
  const player = new Player({ canvas, present() {}, lost() {}, desktop: { Width: 100, Height: 100 } }, () => {})
  const drawn: string[] = []
  player.crate = {
    open: () => ({}), air: () => null, close() {}, beginWater: () => void drawn.push('marks'), endWater: () => void drawn.push('mirror'),
    drawGround: (part: number) => void drawn.push(`${part}${colours ? ' colours' : ''}${depth ? ' depth' : ''}${isEqual ? ' equal' : ''}`),
  } as unknown as CrateHere
  const recorder = new Recorder()
  const tell = (code: number, ...numbers: number[]): void => recorder.w.set(numbers, recorder.op(code, 1 + numbers.length))
  const draw = (part: number): void => tell(OP.GROUND, part, 0, 0, 0, 0)
  tell(OP.RESET, 100, 100, D3DFMT_A8R8G8B8, 1, D3DFMT_D24S8)
  tell(OP.RENDERSTATE, D3DRS_ZFUNC, D3DCMP_LESSEQUAL)
  tell(OP.RENDERSTATE, D3DRS_ZWRITEENABLE, 0)
  recorder.water(null)
  draw(1)
  draw(2)
  tell(OP.RENDERSTATE, D3DRS_ZFUNC, D3DCMP_EQUAL) // As the shroud over a river leaves it. The first piece must not find it when it comes again.
  recorder.water(0)
  draw(3)
  recorder.done()
  player.take(recorder.take({ frame: 1, at: 1, step: 33, beyond: 0, heard: 0, isAtOnce: false, isCameraTold: false }))
  player.draw(1)
  assert.deepEqual(drawn.splice(0), ['1 colours', '2 colours', '3 colours equal'])
  player.enhance = 0x324
  player.draw(1)
  assert.deepEqual(drawn, ['1 colours', '2 colours', 'marks', '1 depth', '2 depth', 'mirror', '3 colours equal'])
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

// On a slow computer it was drawn again behind the end of the rehearsal, without what that had freed, and the page ended with the match just begun.
test('the loading screen can still be drawn when a rehearsal has ended that began by freeing what it is made of', () => {
  const canvas = { width: 100, height: 100, getContext: () => new IdleCard().gl, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas
  const player = new Player({ canvas, present() {}, lost() {}, desktop: { Width: 100, Height: 100 } }, () => {}), recorder = new Recorder()
  const tell = (code: number, ...numbers: number[]): void => recorder.w.set(numbers, recorder.op(code, 1 + numbers.length))
  const words = { frame: 1, at: 1, step: 33, beyond: 0, heard: 0, isAtOnce: true, isCameraTold: false }, buffer = 1
  tell(OP.RESET, 100, 100, D3DFMT_A8R8G8B8, 1, D3DFMT_D24S8)
  tell(OP.VERTEXBUFFER, buffer, 64, D3DUSAGE_DYNAMIC, 0, D3DPOOL_DEFAULT)
  recorder.space(64)
  tell(OP.WRITEDYNAMIC, buffer, 0, 64, recorder.piece, recorder.at, 0, 0, 0)
  player.take(recorder.take({ ...words, isRehearsal: false }))
  player.draw(1)
  tell(OP.FREE, buffer)
  player.rehearse(recorder.take({ ...words, isRehearsal: true }))
  while (player.isRehearsing) player.rehearseOn()
  player.draw(1)
  player.take(recorder.take({ ...words, isRehearsal: false }))
  player.draw(1)
  player.take(recorder.take({ ...words, isRehearsal: false }))
  player.take(recorder.take({ ...words, isRehearsal: false }))
  assert.equal((player as unknown as { buffers: object[] }).buffers[buffer], undefined, 'and then it goes')
})

test('a picture that nobody shall see is drawn bit by bit, each thing in it once, the loading screen stands between two bits, and what it needs is not freed before its end', () => {
  const canvas = { width: 100, height: 100, getContext: () => new IdleCard().gl, addEventListener() {}, removeEventListener() {} } as unknown as OffscreenCanvas
  let shown = 0
  const back: object[] = [], drawn: string[] = [], player = new Player({ canvas, present: () => void shown++, lost() {}, desktop: { Width: 100, Height: 100 } }, used => void back.push(used))
  player.crate = { prepare: () => (hearOfProgram('new to this card'), 0), draw: (stage: number) => void drawn.push(`stage ${stage}`), drawGround: (part: number) => void drawn.push(`ground ${part}`) } as unknown as CrateHere
  const recorder = new Recorder()
  const tell = (code: number, ...numbers: number[]): void => recorder.w.set(numbers, recorder.op(code, 1 + numbers.length))
  const take = (isRehearsal: boolean): void => player[isRehearsal ? 'rehearse' : 'take'](recorder.take({ frame: 1, at: 1, step: 33, beyond: 0, heard: 0, isAtOnce: true, isRehearsal, isCameraTold: false }))
  const texture = 1, isThere = (): boolean => (player as unknown as { pictures: object[] }).pictures[texture] !== undefined
  tell(OP.RESET, 100, 100, D3DFMT_A8R8G8B8, 1, D3DFMT_D24S8)
  tell(OP.TEXTURE, texture, 1, 8, 8, 1, 0, D3DFMT_A8R8G8B8, D3DPOOL_DEFAULT)
  take(false)
  tell(OP.SETTEXTURE, 0, texture)
  tell(OP.GROUND, 0, 0, 0, 0, 0)
  tell(OP.WORLD, Stage.SOLID, 0)
  tell(OP.WORLD, Stage.GLASS, 0)
  take(true)
  assert.deepEqual(drawn, [], 'first only its programs are built')
  tell(OP.FREE, texture)
  take(false)
  const parts: number[] = []
  while (player.isRehearsing) {
    player.draw(1)
    parts.push(player.rehearseOn())
    take(false)
    assert.equal(isThere(), player.isRehearsing, 'the texture goes when it is over, and not before')
  }
  assert.deepEqual(drawn, ['ground 0', `stage ${Stage.SOLID}`, `stage ${Stage.GLASS}`])
  assert.ok(parts.length > 1 && parts.at(-1) === 1 && parts.every((part, i) => i === 0 || part > parts[i - 1]!), String(parts))
  assert.equal(shown, parts.length, 'and nobody has seen it')

  drawn.length = 0
  tell(OP.WORLD, Stage.SOLID, 0)
  take(true)
  assert.ok(!player.isRehearsing && player.rehearseOn() === 1 && drawn.length === 0, 'a card that has had all programs needs no rehearsal')
})
