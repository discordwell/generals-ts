/**
 * One game after the other in the same program, each left in the middle, as somebody plays them in an evening with ?rust: what stays of the games before, in Rust and in the engine in TypeScript?
 *
 *   FAST=1 rust/x wasm web && node --expose-gc judge/again.ts <folder of Zero Hour, with Generals in ZH_Generals> --start "skirmish US=1;M=07maps/...;S=..." [--games 30] [--last 1800] [--threads 4] [--same]
 *
 * --same: always with the same numbers of chance. Otherwise each game has others, and things have other numbers. Each game has to begin with twins that are as Rust has them, and the memory has to stay where it is.
 */
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { G, GameMessage_Type, GlobalDataFile, HeadlessGameEngine, mountFolder, setStringInRegistry, Version } from '../src/engine/all.ts'
import type { Program } from '../src/rust/program.ts'
import { rustLogic } from '../tools/rust/node-logic.ts'
import { nodeFolder } from './disk.ts'
import { mountMaps } from './maps.ts'
import { start } from './start.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  start: { type: 'string', default: '' }, games: { type: 'string', default: '30' }, last: { type: 'string', default: '1800' }, threads: { type: 'string', default: '1' }, same: { type: 'boolean', default: false },
} })
const game = resolve(positionals[0] ?? (() => { throw new Error('usage: node --expose-gc judge/again.ts <folder of Zero Hour> --start "skirmish ..."') })())

GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(game))
mountFolder('ZH_Generals', nodeFolder(join(game, 'ZH_Generals')))
mountMaps(join(import.meta.dirname, '../maps'))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
const rust = await rustLogic([game, join(game, 'ZH_Generals')], Number(values.threads))
engine.m_logicElsewhere = rust
engine.init_int_char(2, ['port', '-headless'])

const { memory } = (rust as unknown as { program: Program }).program, megabytes = (bytes: number): string => (bytes / 1e6).toFixed(0)
const frame = (): void => {
  G.TheGameClient!.updateHeadless()
  G.TheMessageStream!.propagateMessages()
  rust.UPDATE()
}
let isWrong = false
for (let number = 1; number <= Number(values.games); number++) {
  const began = performance.now()
  start(values.same ? values.start : values.start.replace(/SD=\d+/, `SD=${number}`))
  const logic = G.TheGameLogic!
  while (!logic.isInGame() || logic.getFrame() < 2) frame()
  const ready = performance.now()
  for (; logic.isInGame() && logic.getFrame() < Number(values.last); frame()) {
    if (logic.getFrame() % 300 !== 2) continue
    const found = rust.differences()
    if (found.length === 0) continue
    isWrong = true
    console.log(`game ${number}, frame ${logic.getFrame()}: ${found.length} are not the same: ${found.slice(0, 5).join('; ')}`)
  }
  const played = performance.now(), last = logic.getFrame()
  if (logic.isInGame()) G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CLEAR_GAME_DATA)
  while (logic.isInGame()) frame()
  ;(globalThis as { gc?: () => void }).gc?.()
  const { heapUsed, external } = process.memoryUsage()
  console.log(`game ${number}: begun in ${(ready - began).toFixed(0)} ms, ${((played - ready) / 1000).toFixed(1)} s to frame ${last}, Rust has ${megabytes(memory.buffer.byteLength)} MB, this engine ${megabytes(heapUsed)} MB and ${megabytes(external)} MB beside it`)
}
process.exit(isWrong ? 1 : 0)
