// Saved games of the engine in Rust (src/engine/savedblocks.ts).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, type GameState, GameState_SnapshotBlock, Object as Thing, type Snapshot, SnapshotType, stepsOfFile, type Xfer, XferMode } from '../src/engine/all.ts'
import { withBlocksOf } from '../src/rust/saved.ts'

const text = (words: string): number[] => [words.length, ...Buffer.from(words)]
const block = (name: string, ...bytes: number[]): number[] => [...text(name), bytes.length, 0, 0, 0, ...bytes]

test('a file says how many steps a second its game has, and one that is cut off is only read as far as it goes', () => {
  const file = Uint8Array.from([...block('CHUNK_Players', 1, 2, 3), ...block('CHUNK_RustSteps', 60), ...text('SG_EOF')])
  assert.equal(stepsOfFile(file), 60)
  for (let length = 0; length < file.length; length++) assert.ok([0, 60].includes(stepsOfFile(file.slice(0, length))))
  assert.equal(stepsOfFile(Uint8Array.from([...text('CHUNK_Players'), 255, 255, 255, 255, 0])), 0)
})

/** What goes to Rust, or with `steps` into a file, of these blocks: each has a 7 when the page writes it. */
function writtenOf(names: readonly string[], file: readonly number[], steps = 0): number[] {
  const before = G.TheGameState, blocks = names.map(name => new GameState_SnapshotBlock({ xfer: (to: Xfer) => to.xferUser(Uint8Array.of(7), 1) } as Snapshot, name)), written: number[] = []
  try {
    G.TheGameState = { m_snapshotBlockList: { [SnapshotType.SNAPSHOT_SAVELOAD]: blocks } } as unknown as GameState
    withBlocksOf(Uint8Array.from([...file, ...text('SG_EOF')]), steps, () => {
      for (const { snapshot } of G.TheGameState!.m_snapshotBlockList[SnapshotType.SNAPSHOT_SAVELOAD]!) snapshot.xfer({ xferUser: (data: Uint8Array) => written.push(...data) } as unknown as Xfer)
    })
  } finally {
    G.TheGameState = before
  }
  return written
}

test('a loaded game goes over to Rust with the campaign that stands in its file, and not as this engine would write it now', () => {
  assert.deepEqual(writtenOf(['CHUNK_Campaign'], [...block('CHUNK_Campaign', 4, 5), ...block('CHUNK_GameLogic', 4, 5, 6)]), [4, 5])
})

test('what is large in a loaded game goes over as it stands in its file, and into a new file as the page has it by then', () => {
  const file = block('CHUNK_GameClient', 1, 2)
  assert.deepEqual(writtenOf(['CHUNK_GameClient', 'CHUNK_TerrainLogic'], file), [1, 2, 7])
  assert.deepEqual(writtenOf(['CHUNK_GameClient'], file, 60), [7, 60])
  assert.deepEqual(writtenOf(['CHUNK_GameClient'], []), [7], 'a file without it')
})

test('two modules of a thing with one name, as older saved games have them, each read the block of their own', t => {
  const { TheNameKeyGenerator } = G
  t.after(() => void Object.assign(G, { TheNameKeyGenerator }))
  Object.assign(G, { TheNameKeyGenerator: { nameToKey: (name: string) => name } })
  const module = (name: string) => ({ name, getModuleTagNameKey: () => 'ModuleTag_03' }), modules = [module('rank'), module('death')], read: unknown[] = []
  const thing = Object.assign(new Proxy(Object.create(Thing.prototype), {}), { m_behaviors: modules }) as unknown as Thing
  // All but the modules reads nothing.
  const xfer = new Proxy({ getXferMode: () => XferMode.XFER_LOAD, xferAsciiString: (to: { value: string }) => void (to.value = 'ModuleTag_03'), beginBlock: () => 5, xferSnapshot: (it: unknown) => void read.push(it), endBlock() {}, skip: () => read.push(null) }, {
    get: (mine, name) => (mine as Record<string | symbol, unknown>)[name] ?? (() => {}),
  }) as unknown as Xfer
  ;(thing as unknown as { xferModules(xfer: Xfer): void }).xferModules(xfer)
  assert.deepEqual(read, modules)
})
