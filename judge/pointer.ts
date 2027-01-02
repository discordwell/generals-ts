/**
 * What the bar and the pointer say in both engines: whether each button of each thing can be pressed, and what a click with it on each other thing would order. One of everything that can be built is there for two players (judge/zoo.ts), one of each
 * kind is asked, and with ?rust they are asked of twins, which know only what Rust has told (src/rust/twins.ts).
 *
 *   FAST=1 rust/x wasm web && node judge/pointer.ts <folder of Zero Hour, with Generals in ZH_Generals> --start "skirmish US=1;M=07maps/...;S=..." [--at 300,900,1500] [--kinds "SupW_|AirF_|Lazr_"]
 *
 * --kinds: how the names of those begin that are in the zoo. Without it the three armies without their generals.
 * The battles are no longer quite the same after a while. Then somebody sits in a house in one of them alone, or sees it: behind each answer that is another stands how the two are there.
 */
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import {
  CommandAvailability, CommandTranslator, CommandTranslator_CommandEvaluateType, G, GameMessage_Type, GlobalDataFile, HeadlessGameEngine, KindOfType, MAX_COMMANDS_PER_SET, mountFolder, type Object as Thing, setStringInRegistry, Version,
} from '../src/engine/all.ts'
import { rustLogic } from '../tools/rust/node-logic.ts'
import { nodeFolder } from './disk.ts'
import { mountMaps } from './maps.ts'
import { start } from './start.ts'
import { Zoo } from './zoo.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: { start: { type: 'string', default: '' }, at: { type: 'string', default: '300,900,1500' }, kinds: { type: 'string' } } })
const game = resolve(positionals[0] ?? (() => { throw new Error('usage: node judge/pointer.ts <folder of Zero Hour> --start "skirmish ..."') })())

GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(game))
mountFolder('ZH_Generals', nodeFolder(join(game, 'ZH_Generals')))
mountMaps(join(import.meta.dirname, '../maps'))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
const rust = await rustLogic([game, join(game, 'ZH_Generals')], 1)
engine.init_int_char(2, ['port', '-headless'])
const logic = G.TheGameLogic!, frames = values.at.split(',').map(Number)

const nameOf = (names: object, number: number): string => Object.entries(names).find(([, it]) => it === number)?.[0] ?? String(number)
interface Answers { said: Map<string, string>; stands: Map<string, string> }
function ask(): Answers {
  const me = G.ThePlayerList!.getLocalPlayer()!, ui = G.TheInGameUI!, pointer = new CommandTranslator(), one = new Map<string, Thing>(), said = new Map<string, string>(), stands = new Map<string, string>()
  for (let it: Thing | null = logic.getFirstObject(); it; it = it.getNextObject()) {
    if (!it.getDrawable() || it.isKindOf(KindOfType.KINDOF_PROJECTILE) || it.getContainedBy()) continue
    const player = it.getControllingPlayer(), name = `${player === me ? 'my' : player?.isPlayableSide() ? "the enemy's" : "nobody's"} ${it.getTemplate()!.getName()}`
    if (!one.has(name)) one.set(name, it)
  }
  for (const [name, it] of one) {
    stands.set(name, `${it.getID()}, ${it.getContain()?.getContainCount() ?? 0} in it, shroud ${it.getShroudedStatus(me.getPlayerIndex())}, health ${Math.round(it.getBodyModule()?.getHealth() ?? 0)}`)
    if (it.getControllingPlayer() !== me) continue
    const set = G.TheControlBar!.findCommandSet(it.getCommandSetString())
    for (let at = 0; set && at < MAX_COMMANDS_PER_SET; at++) {
      const button = set.getCommandButton(at)
      if (button) said.set(`${name}: ${button.getName()}`, nameOf(CommandAvailability, G.TheControlBar!.getCommandAvailability(button, it, null)))
    }
    ui.deselectAllDrawables(false)
    ui.selectDrawable(it.getDrawable())
    for (const [whom, other] of one) if (other !== it) said.set(`${name} -> ${whom}`, nameOf(GameMessage_Type, pointer.evaluateContextCommand(other.getDrawable(), other.getPosition(), CommandTranslator_CommandEvaluateType.EVALUATE_ONLY)))
  }
  ui.deselectAllDrawables(false)
  return { said, stands }
}
function play(isRust: boolean): Answers[] {
  engine.m_logicElsewhere = isRust ? rust : null
  start(values.start)
  const taken: Answers[] = [], zoo = new Zoo(isRust ? rust : null, values.kinds)
  do {
    zoo.visit(logic.getFrame())
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    ;(engine.m_logicElsewhere ?? logic).UPDATE()
    if (frames.includes(logic.getFrame())) taken.push(ask())
  } while (logic.getFrame() < Math.max(...frames) && logic.isInGame())
  logic.clearGameData(false)
  return taken
}
const there = play(false), here = play(true)
for (const [at, { said, stands }] of there.entries()) {
  const twins = here[at]!, others = [...said].filter(([asked, answer]) => (twins.said.get(asked) ?? answer) !== answer)
  console.log(`frame ${frames[at]}: ${said.size} asked, ${others.length} answers are others with Rust`)
  for (const [asked, answer] of others.slice(0, 40)) {
    const whom = asked.split(' -> ')[1] ?? asked.split(':')[0]!
    console.log(`  ${asked}: ${answer}, with Rust ${twins.said.get(asked)}   (${stands.get(whom)} | ${twins.stands.get(whom)})`)
  }
}
process.exit()
