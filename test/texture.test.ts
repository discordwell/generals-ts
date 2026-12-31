import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { IDirect3DBaseTexture8 } from '../src/engine/d3d8.ts'
import { TextureClass } from '../src/engine/all.ts'

const picture = { AddRef: () => 1, Release: () => 0 } as unknown as IDirect3DBaseTexture8

/** Its file is always there. */
class FileTexture extends TextureClass {
  override Init(): void {
    this.Set_D3D_Base_Texture(picture)
    this.Initialized = true
  }
}

// A reset between two games lets the pictures go of what no model has. Water and the mask of the cross-fade, which only a test key of the makers starts, hand theirs over without Apply.
test('a texture that was let go is there again for whoever hands it to Direct3D', () => {
  const texture = new FileTexture('mask.tga')
  assert.equal(texture.Peek_D3D_Texture(), picture)
  texture.Invalidate()
  assert.equal(texture.Peek_D3D_Base_Texture(), null)
  assert.equal(texture.Peek_D3D_Texture(), picture)
})
