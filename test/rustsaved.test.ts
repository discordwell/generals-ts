// Saved games of the engine in Rust (src/engine/savedblocks.ts).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { G, GAME_SKIRMISH, type GameState, GameState_SnapshotBlock, Object as Thing, SaveCode, type Snapshot, SnapshotType, stepsOfFile, type Xfer, XferDisk, XferMode } from '../src/engine/all.ts'
import { RustLogic } from '../src/rust/logic.ts'
import { withBlocksOf } from '../src/rust/saved.ts'

const text = (words: string): number[] => [words.length, ...Buffer.from(words)]
const block = (name: string, ...bytes: number[]): number[] => [...text(name), bytes.length, 0, 0, 0, ...bytes]

test('a file says how many steps a second its game has, and one that is cut off is only read as far as it goes', () => {
  const file = Uint8Array.from([...block('CHUNK_Players', 1, 2, 3), ...block('CHUNK_RustSteps', 60), ...text('SG_EOF')])
  assert.equal(stepsOfFile(file), 60)
  for (let length = 0; length < file.length; length++) assert.ok([0, 60].includes(stepsOfFile(file.slice(0, length))))
  assert.equal(stepsOfFile(Uint8Array.from([...text('CHUNK_Players'), 255, 255, 255, 255, 0])), 0)
})

test('a loaded game goes over to Rust with the campaign that stands in its file, and not as this engine would write it now', () => {
  const before = G.TheGameState, ofPage = new GameState_SnapshotBlock({ xfer: (to: Xfer) => to.xferUser(Uint8Array.of(7), 1) } as Snapshot, 'CHUNK_Campaign'), blocks = [ofPage]
  const file = Uint8Array.from([...block('CHUNK_Campaign', 4, 5), ...block('CHUNK_GameLogic', 4, 5, 6), ...text('SG_EOF')]), written: number[] = []
  try {
    G.TheGameState = { m_snapshotBlockList: { [SnapshotType.SNAPSHOT_SAVELOAD]: blocks } } as unknown as GameState
    withBlocksOf(file, 0, () => {
      for (const { snapshot } of G.TheGameState!.m_snapshotBlockList[SnapshotType.SNAPSHOT_SAVELOAD]!) snapshot.xfer({ xferUser: (data: Uint8Array) => written.push(...data) } as unknown as Xfer)
    })
  } finally {
    G.TheGameState = before
  }
  assert.deepEqual(written, [4, 5])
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

test('a loaded game goes on in Rust from its file before this engine has run a frame of it, whoever has saved it', t => {
  const { TheGameState, TheGameLogic, TheScriptEngine, ThePlayerList, TheRecorder, TheNetwork } = G, { files } = XferDisk
  t.after(() => { Object.assign(G, { TheGameState, TheGameLogic, TheScriptEngine, ThePlayerList, TheRecorder, TheNetwork }); XferDisk.files = files })
  const logic = { m_startNewGame: false, m_isWaitingForOthers: false, m_frame: 600, getGameMode: () => GAME_SKIRMISH, isInGame: () => true, isInShellGame: () => false, isInSinglePlayerGame: () => false, isInReplayGame: () => false, isInSkirmishGame: () => true, isInMultiplayerGame: () => false, getFrame: () => logic.m_frame }
  Object.assign(G, {
    TheGameLogic: logic, TheNetwork: null, TheRecorder: null, ThePlayerList: { getPlayerCount: () => 4 }, TheScriptEngine: { getCounter: () => null },
    TheGameState: { getFilePathInSaveDirectory: (name: string) => name, loadGame: () => SaveCode.SC_OK, saveGame() {}, xferSaveData() {} },
  })
  const begun: [file: number | null, steps: number, frame: number][] = []
  const rust = { rest() {}, frame: 5, prepared: null, loaded: null as Uint8Array | null, steps: 60, isBroken: false, onUnable: null, begin() {
    begun.push([this.loaded?.length ?? null, this.steps, logic.m_frame])
    if (this.isBroken && this.loaded) throw new Error('a block that nobody can read')
  } }
  Object.setPrototypeOf(rust, RustLogic.prototype)
  ;(rust as unknown as { hook(): void }).hook()
  const load = (name: string, file: Uint8Array): void => {
    logic.m_frame = 600
    XferDisk.files.set(name, file)
    G.TheGameState!.loadGame({ filename: name } as never)
  }
  const original = Uint8Array.from([...block('CHUNK_Players', 1, 2, 3), ...text('SG_EOF')]), ofRust = Uint8Array.from([...block('CHUNK_RustSteps', 60), ...text('SG_EOF')])
  load('original', original)
  load('of Rust', ofRust)
  assert.deepEqual(begun.splice(0), [[original.length, 30, 600], [ofRust.length, 60, 300]])
  // What this engine has read of it stands here too.
  rust.isBroken = true
  load('original', original)
  assert.deepEqual(begun, [[original.length, 30, 600], [null, 30, 600]])
})
