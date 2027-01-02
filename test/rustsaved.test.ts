// Saved games of the engine in Rust (src/engine/savedblocks.ts).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ActiveBody, ActiveBodyFile, Coord3D, G, GAME_SKIRMISH, type GameState, GameState_SnapshotBlock, Object as Thing, SaveCode, type Snapshot, SnapshotType, stepsOfFile, type Xfer, XferDisk, XferMode } from '../src/engine/all.ts'
import { knowLoadedSmokes, readDying } from '../src/rust/dying.ts'
import { RustLogic } from '../src/rust/logic.ts'
import { withBlocksOf } from '../src/rust/saved.ts'
import { readMore, takeLoops } from '../src/rust/seen.ts'
import { forgetGame } from '../src/rust/thisgame.ts'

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

test('the map and the ghosts of a loaded game go over as they stand in its file, and into a new file as the page has them by then', () => {
  const file = [...block('CHUNK_GameStateMap', 1, 2), ...block('CHUNK_GhostObject', 3), ...block('CHUNK_GameClient', 4, 5)]
  // Which pictures of its models a thing goes by is settled behind the loading: on a large map the file says something else of some.
  assert.deepEqual(writtenOf(['CHUNK_GameStateMap', 'CHUNK_GhostObject', 'CHUNK_GameClient', 'CHUNK_TerrainLogic'], file), [1, 2, 3, 7, 7])
  assert.deepEqual(writtenOf(['CHUNK_GameStateMap'], file, 60), [7, 60])
  assert.deepEqual(writtenOf(['CHUNK_GameStateMap'], []), [7], 'a file without it')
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
  const { TheGameState, TheGameLogic, TheScriptEngine, ThePlayerList, TheRecorder, TheNetwork, TheAudio, TheParticleSystemManager } = G, { files } = XferDisk
  t.after(() => { Object.assign(G, { TheGameState, TheGameLogic, TheScriptEngine, ThePlayerList, TheRecorder, TheNetwork, TheAudio, TheParticleSystemManager }); XferDisk.files = files })
  const logic = { m_startNewGame: false, m_isWaitingForOthers: false, m_frame: 600, getGameMode: () => GAME_SKIRMISH, isInGame: () => true, isInShellGame: () => false, isInSinglePlayerGame: () => false, isInReplayGame: () => false, isInSkirmishGame: () => true, isInMultiplayerGame: () => false, getFrame: () => logic.m_frame }
  Object.assign(G, {
    TheAudio: { addAudioEvent: () => 0 }, TheParticleSystemManager: { getSystems: () => [] }, TheGameLogic: logic, TheNetwork: null, TheRecorder: null, ThePlayerList: { getPlayerCount: () => 4 }, TheScriptEngine: { getCounter: () => null },
    TheGameState: { getFilePathInSaveDirectory: (name: string) => name, loadGame: () => SaveCode.SC_OK, saveGame() {}, xferSaveData() {} },
  })
  const begun: [file: number | null, steps: number, frame: number][] = []
  const rust = { rest() {}, begun: [], frame: 5, prepared: null, loaded: null as Uint8Array | null, steps: 60, isBroken: false, onUnable: null, begin() {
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
  // What this engine has read of it stands here too, and goes on here. Nothing more can be asked of the program behind its fault.
  const heard: unknown[] = []
  Object.assign(rust, { isBroken: true, hasGivenUp: false, onUnable: (error: unknown) => void heard.push(error) })
  load('original', original)
  assert.deepEqual(begun, [[original.length, 30, 600]])
  assert.deepEqual([heard.length, (rust as unknown as { hasGivenUp: boolean }).hasGivenUp], [1, true])
})

test('what smoked and was heard when a game was saved ends behind loading it when Rust says so', t => {
  const { TheParticleSystemManager, TheAudio, TheGameLogic } = G
  t.after(() => { Object.assign(G, { TheParticleSystemManager, TheAudio, TheGameLogic }); forgetGame() })
  const { templates } = ActiveBodyFile
  t.after(() => void (ActiveBodyFile.templates = templates))
  const ended: string[] = [], smoke = { getName: () => 'Smoke' }, fire = { getName: () => 'Fire' }, body = Object.assign(Object.create(ActiveBody.prototype) as ActiveBody, { m_particleSystems: null as { m_particleSystemID: number } | null })
  ActiveBodyFile.templates = { fireSmallTemplate: fire } as never
  const tank = { findUpdateModule: () => null, getPosition: () => new Coord3D(), getBodyModule: () => body }, ofBody = { getTemplate: () => fire, getAttachedObject: () => 7, getSystemID: () => 30 }
  const ofFile = { getTemplate: () => smoke, getAttachedObject: () => 7, getSystemID: () => 31, m_isForever: true }
  let made = 0
  Object.assign(G, {
    TheGameLogic: { findObjectByID: () => tank },
    TheAudio: { removeAudioEvent: (handle: number) => ended.push(`sound ${handle}`) },
    TheParticleSystemManager: {
      getSystems: () => [ofBody, ofFile], findTemplate: () => smoke, findParticleSystem: (id: number) => (id === 31 ? ofFile : null), destroyParticleSystemByID: (id: number) => ended.push(`smoke ${id}`),
      createParticleSystem: () => ({ setPosition() {}, attachToObject() {}, getSystemID: () => 100 + ++made, getTemplate: () => smoke, m_isForever: true }),
    },
  })
  knowLoadedSmokes()
  takeLoops([[7, 'Fire', 55]])
  const words = (...all: (number | string)[]) => ({ get int() { return all.shift() as number }, get real() { return all.shift() as number }, get text() { return all.shift() as string }, coord: () => new Coord3D() }) as never
  const SMOKE = 30, SMOKE_ENDS = 31, LOOP = 13
  // What a hurt body has by itself it ends by itself, when its state is another one.
  assert.equal(body.m_particleSystems?.m_particleSystemID, 30)
  // He smokes already, and of another one the file knows nothing.
  readDying(SMOKE, words(7, 32, 'Smoke'), G.TheGameLogic!)
  readDying(SMOKE, words(7, 32, 'Smoke'), G.TheGameLogic!)
  assert.equal(made, 0)
  readDying(SMOKE, words(8, 32, 'Smoke'), G.TheGameLogic!)
  assert.equal(made, 1)
  readDying(SMOKE_ENDS, words(7, 32, 48), G.TheGameLogic!)
  readDying(SMOKE_ENDS, words(8, 32, 48), G.TheGameLogic!)
  readMore(LOOP, 0, 0, words(7, 0, 'Fire'), G.TheGameLogic!)
  assert.deepEqual(ended, ['smoke 31', 'smoke 101', 'sound 55'])
})
