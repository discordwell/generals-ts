/**
 * The client of the engine in TypeScript over the one in Rust, as the page has them (src/rust/logic.ts), without a page: computers play, and the twins are held against the things in Rust.
 *
 *   FAST=1 rust/x wasm web && node judge/rusttwins.ts <folder of Zero Hour, with Generals in ZH_Generals> --start "skirmish US=1;M=07maps/...;S=..." [--last 9000] [--every 30] [--threads 2] [--who 8710]
 *
 * --every: in which frames they are compared. --who: says when the thing with this number comes and goes at the page, and from where.
 */
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { G, GlobalDataFile, HeadlessGameEngine, mountFolder, type Object as Thing, setStringInRegistry, Version } from '../src/engine/all.ts'
import { rustLogic } from '../tools/rust/node-logic.ts'
import { nodeFolder } from './disk.ts'
import { mountMaps } from './maps.ts'
import { start } from './start.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  start: { type: 'string', default: '' }, last: { type: 'string', default: '9000' }, every: { type: 'string', default: '30' }, threads: { type: 'string', default: '1' }, who: { type: 'string' },
} })
const game = resolve(positionals[0] ?? (() => { throw new Error('usage: node judge/rusttwins.ts <folder of Zero Hour> --start "skirmish ..."') })())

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
engine.init_int_char(2, ['port', '-headless'])
start(values.start)
G.TheMessageStream!.propagateMessages()

const logic = G.TheGameLogic!
if (values.who) {
  const say = (what: string, it: Thing | null): void => {
    if (it && it.getID() === Number(values.who)) console.log(`frame ${logic.getFrame()}: ${it.getTemplate()!.getName()} ${what}${new Error().stack!.split('\n').slice(3, 9).join('\n')}`)
  }
  for (const name of ['addObjectToLookupTable', 'removeObjectFromLookupTable', 'destroyObject'] as const) {
    const act = logic[name]
    logic[name] = it => {
      say(name, it)
      act.call(logic, it)
    }
  }
}
let different = 0
const began = performance.now()
do {
  G.TheGameClient!.updateHeadless()
  G.TheMessageStream!.propagateMessages()
  rust.UPDATE()
  if (logic.getFrame() % Number(values.every) !== 0) continue
  const found = rust.differences()
  if (found.length > 0 && different++ < 20) console.log(`frame ${logic.getFrame()}: ${found.length} are not the same: ${found.slice(0, 5).join('; ')}`)
} while (logic.getFrame() < Number(values.last) && logic.isInGame())
console.log(`${logic.getFrame()} frames in ${((performance.now() - began) / 1000).toFixed(0)} s: ${different === 0 ? 'the twins are always as Rust has them' : `in ${different} frames somebody is another`}`)
process.exit(different === 0 ? 0 : 1)
