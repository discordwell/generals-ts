import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Drawing } from '../src/rust/drawing.ts'

// With the better light the world is drawn apart and then comes into the picture of the device. That one is only lent: it was deleted with the crate when the next map began, and the screen stood still from then on.
test('a crate that ends deletes what it has made, and nothing that was lent to it', () => {
  const kinds = ['WebGLTexture', 'WebGLBuffer', 'WebGLVertexArrayObject', 'WebGLProgram', 'WebGLFramebuffer', 'WebGLRenderbuffer'] as const
  const world = globalThis as unknown as Record<string, new () => object>, before = kinds.map(kind => world[kind])
  for (const kind of kinds) world[kind] = class {}
  try {
    const deleted: object[] = [], own = [new world.WebGLFramebuffer!(), new world.WebGLTexture!()], picture = new world.WebGLFramebuffer!(), skin = new world.WebGLTexture!()
    const gl = new Proxy({}, { get: (_, name) => (object: object) => { if (String(name).startsWith('delete')) deleted.push(object) } })
    const drawing: Drawing = Object.assign(Object.create(Drawing.prototype), { gl, objects: [null, ...own, skin], borrowed: new Set([skin]), crate: { close_world: () => {} } })
    drawing.closeWorld(picture as WebGLFramebuffer)
    drawing.destroy()
    assert.deepEqual(deleted, own)
  } finally {
    kinds.forEach((kind, i) => { world[kind] = before[i]! })
  }
})
