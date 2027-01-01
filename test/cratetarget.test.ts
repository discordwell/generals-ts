// The crate rust/draw copies a picture into a texture in the middle of somebody else's drawing: src/rust/gl.ts.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { glImports } from '../src/rust/gl.ts'

test('whoever drew before finds all states of the card as he left them when the crate has copied a picture', () => {
  const [BLEND, CULL_FACE, DEPTH_TEST, SCISSOR_TEST, STENCIL_TEST, FRAMEBUFFER] = [1, 2, 3, 4, 5, 6], values = new Map<number, unknown>()
  const [FRAMEBUFFER_BINDING, COLOR_WRITEMASK, VIEWPORT, COLOR_CLEAR_VALUE] = [10, 11, 12, 13]
  const gl = {
    BLEND, CULL_FACE, DEPTH_TEST, SCISSOR_TEST, STENCIL_TEST, FRAMEBUFFER, FRAMEBUFFER_BINDING, COLOR_WRITEMASK, VIEWPORT, COLOR_CLEAR_VALUE,
    isEnabled: (state: number) => values.get(state) === true, enable: (state: number) => values.set(state, true), disable: (state: number) => values.set(state, false),
    getParameter: (name: number) => values.get(name), createFramebuffer: () => 'of the crate', bindFramebuffer: (_: number, target: unknown) => values.set(FRAMEBUFFER_BINDING, target),
    getExtension: () => null, colorMask: (...mask: boolean[]) => values.set(COLOR_WRITEMASK, mask), viewport: (...place: number[]) => values.set(VIEWPORT, place), clearColor: (...colour: number[]) => values.set(COLOR_CLEAR_VALUE, colour),
  }
  gl.enable(BLEND)
  gl.enable(SCISSOR_TEST)
  for (const state of [CULL_FACE, DEPTH_TEST, STENCIL_TEST]) gl.disable(state)
  gl.colorMask(true, true, true, false)
  gl.viewport(0, 100, 640, 380)
  gl.clearColor(0, 0, 0, 1)
  gl.bindFramebuffer(FRAMEBUFFER, 'a picture')
  const before = new Map(values)

  const objects: unknown[] = [null], calls = glImports(gl as unknown as WebGL2RenderingContext, () => new WebAssembly.Memory({ initial: 1 }), objects)
  calls.begin_target!()
  assert.deepEqual([values.get(BLEND), values.get(SCISSOR_TEST), values.get(COLOR_WRITEMASK), values.get(FRAMEBUFFER_BINDING)], [false, false, [true, true, true, true], 'of the crate'])
  calls.viewport!(0, 0, 32, 32)
  calls.clear_color!(1, 1, 1, 1)
  calls.end_target!()
  assert.deepEqual(values, before)
  assert.ok(objects.includes('of the crate'), 'who ends the crate knows of what it drew into')
})
