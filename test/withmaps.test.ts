import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withMaps } from '../judge/disk.ts'
import type { DiskFolder } from '../src/engine/disk.ts'

/** A folder made of paths, where each file has its own path in it. */
const made = (...files: string[]): DiskFolder => ({
  list(path) {
    const inside = files.filter(file => path === '' || file.startsWith(`${path}/`)).map(file => file.slice(path === '' ? 0 : path.length + 1).split('/'))
    return [...new Map(inside.map(([name, ...rest]) => [name!, rest.length > 0] as const))].map(([name, isDirectory]) => ({ name, isDirectory, size: 0, time: 0 }))
  },
  read(path, offset, buffer) {
    if (!files.includes(path)) throw new Error(path)
    return new TextEncoder().encodeInto(path.slice(offset), buffer).written
  },
})
const text = (folder: DiskFolder, path: string): string => {
  const buffer = new Uint8Array(100)
  return new TextDecoder().decode(buffer.subarray(0, folder.read(path, 0, buffer)))
}
const names = (folder: DiskFolder, path: string): string[] => folder.list(path).map(({ name, isDirectory }) => name + (isDirectory ? '/' : '')).sort()

test('our maps lie among those of the game, however its folder is spelled and also where it has none', () => {
  const ours = made('Lake/Lake.map', 'Lake/Lake.tga')
  const without = withMaps(made('INI.big'), ours)
  assert.deepEqual([names(without, ''), names(without, 'Maps'), names(without, 'Maps/Lake')], [['INI.big', 'Maps/'], ['Lake/'], ['Lake.map', 'Lake.tga']])
  assert.equal(text(without, 'Maps/Lake/Lake.map'), 'Lake/Lake.map')
  assert.equal(text(without, 'INI.big'), 'INI.big')
  // One of the same name that the player has is another one than that of the room.
  const own = withMaps(made('INI.big', 'maps/Hill/Hill.map', 'maps/Lake/Old.map'), ours)
  assert.deepEqual([names(own, ''), names(own, 'maps'), names(own, 'maps/Lake')], [['INI.big', 'maps/'], ['Hill/', 'Lake/'], ['Lake.map', 'Lake.tga']])
  assert.deepEqual([text(own, 'maps/Hill/Hill.map'), text(own, 'maps/Lake/Lake.map')], ['maps/Hill/Hill.map', 'Lake/Lake.map'])
})
