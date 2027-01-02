import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { IDirect3DBaseTexture8 } from '../src/engine/d3d8.ts'
import { DX8Wrapper, TextureClass } from '../src/engine/all.ts'
import { RTS } from '../src/engine/basetype.ts'
import { Fit_Compressed } from '../src/engine/textureloader.ts'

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

// The stream that runs from Black Lotus or a hacker to a building was not to be seen in the first game: its picture is sixteen times as long as it is wide, and was empty.
test('the first game has the picture of a long thin stream on the card, as its next smaller level', () => {
  const caps = DX8Wrapper.Get_Current_Caps, limits = { MaxTextureWidth: 2048, MaxTextureHeight: 2048, MaxVolumeExtent: 256 }
  DX8Wrapper.Get_Current_Caps = () => ({ Get_DX8_Caps: () => limits }) as unknown as ReturnType<typeof caps>
  try {
    RTS.GENERALS = true
    assert.deepEqual(Fit_Compressed(16, 256, 9), { width: 16, height: 256, skipped: 1 })
    assert.deepEqual(Fit_Compressed(32, 256, 9), { width: 32, height: 256, skipped: 0 })
  } finally {
    RTS.GENERALS = false
    DX8Wrapper.Get_Current_Caps = caps
  }
})
