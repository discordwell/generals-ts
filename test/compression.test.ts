// A map in the player's folder that is packed in another way than the game's editor does it, or damaged, ended the game at its start.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CompressionManager } from '../src/formats/compression.ts'

const text = 'tank tank tank, '.repeat(9) + 'one map, two maps; three maps. '.repeat(3) + '='.repeat(48) + 'Zero.'
/** By the published encoders of Electronic Arts, by zlib and by LZH-Light */
const packed = {
  BTREE: '454142002201000046fb000122ff10fe3d3dfd2074fc616efbfc6bfafefef9fdfbf8f9f9f7fafaf6206df56170f4f6f5f32cf8f2f7f7f1f3f9f065f4eff1f174fbf8efefefef2c206f6ef02cfd776ff4733bfd687265f0732e206f6ef02cfd776ff4733bfd687265f0732e206f6ef02cfd776ff4733bfd687265f0732e20f2f2f25a65726f2eff00',
  HUFF: '454148002201000032fb000122759119243e221281384c1721048b82086f48fd81143231c207cd12702c04908219bfd07050705078928382838283c4941c141c141e24a0e0a0e0a0f12507050705078928382838283c4941c141c141e24a0e0a0e0a0f125070507050789d3deef69aed269e6b69ad37e0ce7d657b4d697e74f7bbda6bb49a79ada6b4df8339f595ed35a5f9d3deef69aed269e6b69ad37e0ce7d657b4d697e7e65f465f3f83fdf640',
  NOXLZH: '4e4f580022010000a18e9b982a24015685005952360084e4dc9159a8e9d5a2b434938566a3a7681a0ad0cacfc90202b40b842a03ed440a0030f253f38b9fd0',
}

const unpack = (file: Uint8Array): string | null => {
  const out = new Uint8Array(CompressionManager.getUncompressedSize(file, file.length))
  return CompressionManager.decompressData(file, file.length, out, out.length) === out.length ? new TextDecoder().decode(out) : null
}

for (const [kind, hex] of Object.entries(packed)) {
  test(`a file packed with ${kind}`, () => {
    const file = new Uint8Array(Buffer.from(hex, 'hex'))
    assert.equal(unpack(file), text)
    for (let end = 8; end < file.length - 2; end++) assert.equal(unpack(file.slice(0, end)), null)
    for (let at = 8; at < file.length; at++) for (const byte of [0, 1, 0x7f, 0xff]) unpack(file.with(at, byte)) // must not throw
  })
}
