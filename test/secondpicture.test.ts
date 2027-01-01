// With the better light two pictures are drawn into at once: the world, and how it shines. WebGL refuses a draw whose program says nothing for the second one while that can be written.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MOST } from '../src/rust/enhance.ts'
import { Battle } from '../tools/cardbattle.ts'
import { IdleCard } from '../tools/idlecard.ts'
import { built } from '../tools/rust/built.ts'

const program = built('drawpage'), skip = program ? false : 'the page is without the crate that draws: rust/x wasm drawpage'
const classes = globalThis as unknown as Record<string, unknown>
for (const kind of ['WebGLTexture', 'WebGLBuffer', 'WebGLVertexArrayObject', 'WebGLProgram', 'WebGLFramebuffer', 'WebGLRenderbuffer']) classes[kind] ??= class {}

/** A card that keeps to that rule, and the draws that it has refused, by what their programs are for. */
function strict(): { gl: WebGL2RenderingContext; refused: Set<string>; draws: { count: number } } {
  const { gl } = new IdleCard(true), refused = new Set<string>(), draws = { count: 0 }, shines = new WeakMap<WebGLProgram, string | null>(), two = new WeakSet<WebGLFramebuffer>()
  let used: WebGLProgram | null = null, frame: WebGLFramebuffer | null = null, isSecondWritten = true
  const look = (): void => {
    draws.count++
    if (frame && two.has(frame) && isSecondWritten && used && shines.get(used)) refused.add(shines.get(used)!)
  }
  const over = (name: string, before: (...words: never[]) => void): void => {
    const was = (gl as unknown as Record<string, (...words: never[]) => unknown>)[name]!
    Object.assign(gl, { [name]: (...words: never[]) => (before(...words), was.call(gl, ...words)) })
  }
  over('attachShader', ((made: WebGLProgram, { source }: { source: string }) => {
    if (/\bout vec4 pixel;/.test(source)) shines.set(made, /layout\(location=1\) ?out/.test(source) ? null : `a program with ${source.split('\n').filter(line => line.startsWith('#define')).map(line => line.slice(8)).join(', ') || 'nothing of its own'}`)
  }) as never)
  over('useProgram', ((next: WebGLProgram | null) => void (used = next)) as never)
  over('bindFramebuffer', ((target: number, next: WebGLFramebuffer | null) => { if (target !== gl.READ_FRAMEBUFFER) frame = next }) as never)
  over('drawBuffers', ((list: number[]) => { if (frame && list.length > 1) two.add(frame) }) as never)
  over('colorMask', ((...parts: boolean[]) => void (isSecondWritten = parts.some(Boolean))) as never)
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) over(name, look as never)
  const { getExtension } = gl
  Object.assign(gl, { getExtension: (name: string) => name === 'OES_draw_buffers_indexed' ? { colorMaskiOES: (_: number, ...parts: boolean[]) => void (isSecondWritten = parts.some(Boolean)) } : getExtension.call(gl, name) })
  return { gl, refused, draws }
}

// Somebody who can be seen through had no silhouette behind a building with Graphics: Upscaled: the card refused the draw that marks him.
test('no draw of a battle with houses is refused, whoever stands behind them', { skip }, () => {
  const { gl, refused, draws } = strict()
  const battle = new Battle(gl, new WebAssembly.Module(program![0]!), { armies: 2, cells: 200, things: 60, width: 1440, height: 900, enhance: MOST, hasHouses: true })
  for (let i = 0; i < 120; i++) battle.step()
  battle.end()
  assert.ok(draws.count > 1000)
  assert.deepEqual([...refused], [])
})
