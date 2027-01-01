// Sixty-four armies once sent a graphics card 97 GB in one picture, and the browser kept all of it until the card was through: 51 GB, and the machine stood still. So what goes there in a picture has a limit, what stays there has one, and
// whoever leaves gives all of it back.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Battle } from '../tools/cardbattle.ts'
import { CardCount, describeLook, type CardLook } from '../tools/cardcount.ts'
import { IdleCard } from '../tools/idlecard.ts'
import { built } from '../tools/rust/built.ts'
import { MOST } from '../src/rust/enhance.ts'

const program = built('drawpage'), skip = program ? false : 'the page is without the crate that draws: rust/x wasm drawpage'
const MB = 1e6
const LIMITS = { 8: { kept: 250 * MB, sent: 30 * MB, loading: 60 * MB }, 64: { kept: 300 * MB, sent: 40 * MB, loading: 150 * MB } } as const

const classes = globalThis as unknown as Record<string, unknown>
for (const kind of ['WebGLTexture', 'WebGLBuffer', 'WebGLVertexArrayObject', 'WebGLProgram', 'WebGLFramebuffer', 'WebGLRenderbuffer']) classes[kind] ??= class {}

/** What is wrong with a battle of so many, or ''. `each` does something of its own in each picture. */
function wrong(armies: 8 | 64, each: (gl: WebGL2RenderingContext, picture: number) => void = () => {}): string {
  const card = new CardCount(new IdleCard(true).gl), limits = LIMITS[armies], faults: string[] = []
  const metal = ({ most }: CardLook): number => most.copied + most.staged
  const battle = new Battle(card.gl, new WebAssembly.Module(program![0]!), { armies, cells: armies === 64 ? 1900 : 700, things: 40, width: 1440, height: 900, enhance: MOST })
  battle.step()
  card.present()
  const loaded = card.look()
  if (metal(loaded) > limits.loading) faults.push(`loading: ${describeLook(loaded)}`)
  for (let picture = 0; picture < 240; picture++) {
    battle.step()
    each(card.gl, picture)
    card.present()
  }
  const now = card.look()
  if (metal(now) > limits.sent) faults.push(`too much sent in one picture: ${describeLook(now)}`)
  if (now.bytes > limits.kept) faults.push(`too much kept: ${describeLook(now)}`)
  battle.end()
  const left = card.look()
  if (Object.values(left.kinds).some(({ alive }) => alive > 0)) faults.push(`not given back: ${describeLook(left)}`)
  return faults.join('\n')
}

for (const armies of [8, 64] as const) test(`a battle of ${armies} keeps little on the card, sends little in a picture, and leaves nothing there`, { skip }, () => assert.equal(wrong(armies), ''))

test('whoever goes back to the original’s picture has the room of the better graphics again, and they come back when he wants them', { skip }, () => {
  const kept = (...choices: number[]): number[] => {
    const card = new CardCount(new IdleCard(true).gl), battle = new Battle(card.gl, new WebAssembly.Module(program![0]!), { armies: 8, cells: 700, things: 40, width: 1440, height: 900, enhance: 0 })
    const all = choices.map(choice => {
      battle.choose(choice)
      for (let picture = 0; picture < 80; picture++) battle.step()
      return card.look().bytes
    })
    battle.end()
    assert.equal(card.look().bytes, 0)
    return all
  }
  const [, plain] = kept(0, 0) as [number, number], [better, again, once] = kept(MOST, 0, MOST) as [number, number, number]
  assert.ok(better > plain + 50 * MB, `${better} and ${plain}: the better graphics take something`)
  assert.ok(again < plain + 2 * MB, `${again / MB} MB are left and not ${plain / MB}`)
  assert.ok(once > 0.9 * better)
})

// This limit was lost when two changes of the same lines came together: everybody on the map was made round, and eight armies kept a gigabyte after twenty minutes.
test('what nobody has looked at takes only so much of the card for its rounder shapes', { skip }, () => {
  const kept = (isStill: boolean): number => {
    const card = new CardCount(new IdleCard(true).gl), battle = new Battle(card.gl, new WebAssembly.Module(program![0]!), { armies: 8, cells: 700, things: 90, width: 1440, height: 900, enhance: MOST, kinds: 700, isStill })
    for (let picture = 0; picture < 1500; picture++) battle.step()
    const { bytes } = card.look().kinds.buffers
    battle.end()
    return bytes
  }
  const [still, flies] = [kept(true), kept(false)]
  assert.ok(still < flies - 30 * MB, `${still / MB} MB with one army in the picture, ${flies / MB} with all of them`)
})

test('a picture that somebody makes in each tenth picture and never gives back is found', { skip }, () => {
  const leak = (gl: WebGL2RenderingContext, picture: number): void => {
    if (picture % 10 !== 0) return
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 64, 64)
  }
  assert.match(wrong(8, leak), /not given back: on the card 0\.4 MB.*24 textures/)
})

test('a part written into a large buffer that is being drawn with is found, as the whole that a browser on Metal makes of it', { skip }, () => {
  let buffer: WebGLBuffer
  const write = (gl: WebGL2RenderingContext, picture: number): void => {
    const isFirst = picture === 0
    if (isFirst) buffer = gl.createBuffer()
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    if (isFirst) gl.bufferData(gl.ARRAY_BUFFER, 1 << 24, gl.STATIC_DRAW)
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0)
    for (let i = 0; i < 4; i++) {
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.bufferSubData(gl.ARRAY_BUFFER, 16 * picture, new Uint8Array(16))
    }
  }
  assert.match(wrong(8, write), /too much sent in one picture/)
})
