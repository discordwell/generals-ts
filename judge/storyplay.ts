/**
 * Plays a mission of a pack with a campaign (docs/campaigns.md) without a screen, to its end, as often as one likes: what is too easy and what is too hard shows only after a dozen games, and one takes some seconds here.
 * Says for each game who has won and when, how many of each side were left, and with --loud when each script went off and what stood there every half minute.
 *
 *   node judge/storyplay.ts <folder of Zero Hour, with Generals in ZH_Generals> packs/wolves [--mission KEY] [--who careful,camps] [--seeds 1-8] [--level 1] [--minutes 15] [--loud]
 *
 * --who: players of tools/packs/wolves.ts. For a mission of your own nobody knows yet how to play it: nothing is the one who looks on, and every mission has to be lost by him, or to say why not.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import * as Engine from '../src/engine/all.ts'
import { Coord3D, DebugStrings, G, GameMessageArgumentDataType as A, GlobalDataFile, HeadlessGameEngine, InitRandom, KindOfType, mountFolder, type Player, setStringInRegistry, Version } from '../src/engine/all.ts'
import { readMap, writeMap } from '../src/editor/mapfile.ts'
import { textOf } from '../src/editor/names.ts'
import { nameOf } from '../src/editor/people.ts'
import { clock, endOf, Trace, traced } from '../src/editor/trace.ts'
import { openPack } from '../src/packs/pack.ts'
import { filesOf } from '../tools/pack.ts'
import type { Argument } from '../tools/packs/robots.ts'
import { WOLF_PLAYERS, type WolfPlayer, wolfRobot } from '../tools/packs/wolves.ts'
import { nodeFolder } from './disk.ts'
import { type Argument as Word, messageOf } from './people.ts'
import { start } from './start.ts'

const { values, positionals: [game = '', folder = ''] } = parseArgs({ allowPositionals: true, options: {
  mission: { type: 'string' }, who: { type: 'string', default: 'careful' }, seeds: { type: 'string', default: '1-8' }, level: { type: 'string', default: '1' }, minutes: { type: 'string', default: '15' }, loud: { type: 'boolean', default: false },
} })
if (!game || !folder) throw new Error('usage: node judge/storyplay.ts <folder of Zero Hour> packs/wolves')
const { pack, mistakes } = openPack(filesOf(folder)), mission = pack?.campaign?.missions.get(values.mission ?? pack.campaign.first)
if (!pack || !mission) throw new Error(mistakes.map(({ file, line, text }) => `${file}:${line}: ${text}`).join('\n') || 'there is no such mission')
const who = values.who.split(',').map(name => WOLF_PLAYERS.find(one => one === name) ?? ((): never => { throw new Error(`nobody is called ${name}: ${WOLF_PLAYERS.join(', ')}`) })())

// The map as it is, and each script says when it goes off.
const name = mission.map || mission.name, beside = [...pack.maps].filter(([path]) => path.startsWith(`${name}/`)).map(([path, bytes]) => ({ name: path.slice(name.length + 1), bytes }))
const map = readMap(beside.find(file => file.name === `${name}.map`)!.bytes, beside), made = mkdtempSync(join(tmpdir(), 'storyplay-'))
for (const file of beside) writeFileSync(join(made, file.name), file.bytes)
writeFileSync(join(made, 'story.map'), writeMap(traced(map)))
process.on('exit', () => rmSync(made, { recursive: true }))

GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(resolve(game)))
mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
mountFolder('Maps\\story', nodeFolder(made))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
engine.init_int_char(2, ['story', '-headless'])

const word = (word: Argument): Word => (typeof word === 'number' ? [A.ARGUMENTDATATYPE_INTEGER, word | 0] : typeof word === 'boolean' ? [A.ARGUMENTDATATYPE_BOOLEAN, word]
  : word instanceof Coord3D ? [A.ARGUMENTDATATYPE_LOCATION, word] : 'real' in word ? [A.ARGUMENTDATATYPE_REAL, Math.fround(word.real)] : [A.ARGUMENTDATATYPE_OBJECTID, word.id])
/** How many men and cars each side has */
function stands(): string {
  const count = new Map<Player, number>()
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
    const owner = it.getControllingPlayer()
    if (owner && !it.isEffectivelyDead() && (it.isKindOf(KindOfType.KINDOF_INFANTRY) || it.isKindOf(KindOfType.KINDOF_VEHICLE))) count.set(owner, (count.get(owner) ?? 0) + 1)
  }
  return [...map.sides.values()].filter(side => nameOf(side) !== '').map(side => `${textOf(side.props.playerDisplayName)} ${[...count].find(([player]) => Engine.KEYNAME(player.getPlayerNameKey()) === nameOf(side))?.[1] ?? 0}`).join(', ')
}
function play(who: WolfPlayer, seed: number): boolean {
  const trace = new Trace(), logic = G.TheGameLogic!, begun = performance.now(), log: string[] = []
  DebugStrings.hear = words => trace.hear(words, logic.getFrame() / 30)
  start(`map ${values.level} Maps\\story\\story.map`)
  InitRandom(seed)
  const robot = wolfRobot(Engine, (player, order, words) => void G.TheCommandList!.appendMessage(messageOf(player, order as 0, words.map(word))), who, seed)
  let last = ''
  for (let n = 0; n < Number(values.minutes) * 1800; n++) {
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    logic.UPDATE()
    const frame = logic.getFrame()
    if (!logic.isInGame() || frame < 5) continue
    if (frame % 15 === 0) robot.look(G.ThePlayerList!.getLocalPlayer()!)
    if (frame % 30 === 0) last = stands()
    if (frame % 900 === 0) log.push(`${clock(frame / 30)} ${last}`)
    if (G.TheScriptEngine!.m_endGameTimer >= 0) break
  }
  const played = trace.done(logic.getFrame() / 30), end = endOf(map, played)
  console.log(`${who} ${seed}: ${end ?? 'no end'} after ${clock(played.seconds)}; ${stands()}; ${((performance.now() - begun) / 1000).toFixed(0)} s here`)
  if (values.loud) console.log([...log, ...Object.entries(robot.did).map(([what, at]) => `${clock(at)} he: ${what}`), ...played.scripts.map(({ id, at }) => `${clock(at[0]!)} ${map.scripts.get(id)?.name}`)].map(line => `   ${line}`).join('\n'))
  logic.clearGameData(false)
  return end === 'won'
}
const [from = 1, to = from] = values.seeds.split('-').map(Number), all: string[] = []
for (const one of who) {
  let won = 0
  for (let seed = from; seed <= to; seed++) if (play(one, seed)) won++
  all.push(`${one} wins ${won} of ${to - from + 1}`)
}
console.log(all.join(', '))
process.exit(0)
