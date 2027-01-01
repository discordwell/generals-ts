/**
 * Plays a pack without a screen, to its end: a robot (tools/packs/robots.ts) in the place of each person, and computers where the pack wants some. Says every so often how each of them stands, and at the end who has won and when.
 *
 *   node judge/packplay.ts <folder of Zero Hour, with Generals in ZH_Generals> packs/towers [--robot towers] [--people 1] [--computers E] [--map NAME] [--seed 1] [--skill 1] [--last 54000] [--every 1800] [--rust 1]
 *
 * --skill 1: he looks twice a second and weighs 300 places, 0.03: once in 17 seconds and 67. Games differ much by luck with places: a dozen seeds say something, four do not.
 * --robot is the folder's name if it is not said, and nobody: nobody does anything, which every defence has to lose. --people 0-4. --computers EH: one easy and one hard. --seed 1-8 plays eight of them, one after the other.
 * --where Radish: also where all of these are, and what the first of them does.
 * --rust N: the engine in Rust on N threads, after `rust/x wasm web`, with the robot of the person who sits here alone.
 */
import { basename, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { Coord3D, G, GameMessageArgumentDataType as A, GlobalDataFile, HeadlessGameEngine, MapUtilFile, mountFolder, NAMEKEY, ObjectStatusTypes, type Player, REPAIRS, setStringInRegistry, Version } from '../src/engine/all.ts'
import { compile } from '../src/packs/compile.ts'
import { openPack, sumOf, whereIs } from '../src/packs/pack.ts'
import { filesOf } from '../tools/pack.ts'
import { type Argument, robotFor } from '../tools/packs/robots.ts'
import { nodeFolder } from './disk.ts'
import { type Argument as Word, messageOf } from './people.ts'
import { start as begin } from './start.ts'

const { values, positionals: [game, folder] } = parseArgs({ allowPositionals: true, options: {
  robot: { type: 'string' }, people: { type: 'string', default: '1' }, computers: { type: 'string', default: '' }, map: { type: 'string' }, seed: { type: 'string', default: '1' }, skill: { type: 'string', default: '1' },
  last: { type: 'string', default: '54000' }, every: { type: 'string', default: '1800' }, rust: { type: 'string' }, where: { type: 'string' },
} })
if (!game || !folder) throw new Error('usage: node judge/packplay.ts <folder of Zero Hour> packs/towers')

const files = filesOf(folder), { pack, mistakes } = openPack(files)
const wrong = (all: readonly { file: string; line: number; text: string }[]): never => { throw new Error(all.map(({ file, line, text }) => `${file}:${line}: ${text}`).join('\n')) }
if (!pack) throw wrong(mistakes)

GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(resolve(game)))
mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
const own = [...new Set([...pack.maps.keys()].map(path => path.split('/')[0]!))]
for (const name of own) mountFolder(`Maps\\${name}`, nodeFolder(resolve(folder, 'maps', name)))
MapUtilFile.m_ownMaps = own
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
const engine = new HeadlessGameEngine()
G.TheGameEngine = engine
if (values.rust) {
  const { rustLogic } = await import('../tools/rust/node-logic.ts')
  engine.m_logicElsewhere = await rustLogic([resolve(game), resolve(game, 'ZH_Generals')], Number(values.rust))
}
engine.init_int_char(2, ['port', '-headless'])

const { list, mistakes: inSet, notes } = compile(pack.set, { mark: { address: `examples/${basename(resolve(folder))}`, version: pack.version, sum: sumOf(files) }, files: new Set(pack.assets.keys()), names: pack.names })
if (inSet.length > 0) wrong(inSet.map(({ line, text }) => ({ ...whereIs(pack.set, line), text })))
for (const { line, text } of notes) console.log(`note: ${whereIs(pack.set, line).file}:${whereIs(pack.set, line).line}: ${text}`)
console.log(`${pack.name}: ${list.length} letters`)

let said = ''
for (const [name, word] of [['doVictory', 'won'], ['doQuickVictory', 'won'], ['doDefeat', 'lost'], ['doLocalDefeat', 'lost']] as const) {
  const actions = G.TheScriptActions as unknown as Record<string, () => void>, act = actions[name]!
  actions[name] = function (this: unknown) {
    said ||= word
    act.call(this)
  }
}
const robot = values.robot ?? basename(resolve(folder)), people = Number(values.people), [from, to = from] = values.seed.split('-').map(Number) as [number, number?]
const argument = (word: Argument): Word => (typeof word === 'number' ? [A.ARGUMENTDATATYPE_INTEGER, word | 0] : typeof word === 'boolean' ? [A.ARGUMENTDATATYPE_BOOLEAN, word]
  : word instanceof Coord3D ? [A.ARGUMENTDATATYPE_LOCATION, word] : 'real' in word ? [A.ARGUMENTDATATYPE_REAL, Math.fround(word.real)] : [A.ARGUMENTDATATYPE_OBJECTID, word.id])
const nameOf = (player: Player): string => player.getPlayerDisplayName() || player.getSide()
function stands(player: Player): string {
  const kinds = new Map<string, number>()
  player.iterateObjects(it => {
    // What is not finished yet does nothing, and is no tower.
    const title = `${it.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) ? 'unfinished ' : ''}${it.getTemplate()!.getDisplayName() || it.getTemplate()!.getName()}`
    if (!it.isEffectivelyDead()) kinds.set(title, (kinds.get(title) ?? 0) + 1)
  }, null)
  return `$${player.getMoney()!.countMoney()} ${[...kinds].sort().map(([title, count]) => (count > 1 ? `${count} ${title}` : title)).join(', ') || 'nothing'}`
}
/** What stands on the screen beside the map: counters and clocks */
const shown = (): string => [...G.TheInGameUI!.m_namedTimers].map(([name, { timerText }]) => `${timerText} ${G.TheScriptEngine!.getCounter(name)?.value ?? '?'}`).join(', ')
function where(title: string): string {
  const all: string[] = []
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) if (it.getTemplate()!.getDisplayName() === title) all.push(`${it.getPosition()!.x.toFixed()},${it.getPosition()!.y.toFixed()}`)
  return `${all.length} ${title} at ${all.join(' ')}`
}
for (let seed = from; seed <= to!; seed++) {
  const team = (i: number): number => (pack.play.allied ? (i < people ? 0 : 1) : -1)
  // USA, China, GLA by turns
  const slots = Array.from({ length: 8 }, (_, i) => (i < people ? `H${i === 0 ? 'Player' : `Player${i + 1}`},0,0,TT,-1,${2 + (i + seed) % 3},-1,${team(i)},1` : i < people + values.computers.length ? `C${values.computers[i - people]},-1,${2 + (i + seed) % 3},-1,${team(i)}` : 'X'))
  const behind = `R1:F${REPAIRS}:${list === '' ? '' : `${list}:`}`, begun = performance.now()
  begin(`skirmish US=1;SR=0;SC=${pack.play.money ?? 10000};O=N;M=07maps/${values.map ?? pack.play.map ?? 'Tournament Desert'};MC=0;MS=0;SD=${seed};C=100;S=${slots.join(':')}:${behind};`)
  G.TheMessageStream!.propagateMessages()
  const robots = new Map<Player, ReturnType<typeof robotFor>>(), logic = G.TheGameLogic!, out = new Set<Player>(), last = Number(values.last), every = Number(values.every)
  const everybody = (): Player[] => Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!)
  let frame = 0
  const time = (): string => `${Math.floor(frame / 1800)}:${String(Math.floor(frame / 30) % 60).padStart(2, '0')}`
  for (; frame < last; frame++) {
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    ;(engine.m_logicElsewhere ?? logic).UPDATE()
    if (!logic.isInGame()) break
    if (frame === 5 && robot !== 'nobody') {
      const mine = everybody().filter(it => it.isPlayableSide() && !it.isPlayerObserver()).slice(0, values.rust ? 1 : people)
      for (const [i, player] of mine.entries()) robots.set(player, robotFor(await import('../src/engine/all.ts'), robot, (who, order, words) => void G.TheCommandList!.appendMessage(messageOf(who, order as 0, words.map(argument))), Number(values.skill), seed * 10 + i))
    }
    if (frame > 5) for (const [i, [player, it]] of [...robots].entries()) if ((frame + i * 7) % Math.round(15 / Math.max(0.01, Number(values.skill))) === 0) it.look(player)
    // The scripts say that it is over, and a few seconds later the score comes.
    const isOver = frame % 30 === 0 && G.TheScriptEngine!.m_endGameTimer >= 0
    if (frame % 30 === 0) for (const player of everybody()) if (player.isPlayableSide() && !out.has(player) && G.TheVictoryConditions!.hasBeenDefeated(player)) {
      out.add(player)
      console.log(`${time()} ${nameOf(player)} has lost`)
    }
    if (frame % every === 0 || isOver) for (const player of everybody()) if (player.isPlayableSide() && !player.isPlayerObserver() || player.getPlayerNameKey() === NAMEKEY('PackArmy')) console.log(`${time()} ${nameOf(player).padEnd(12)} ${stands(player).slice(0, 220)}`)
    if (frame % every === 0 && shown() !== '') console.log(`${time()} on the screen: ${shown()}`)
    if (values.where && frame % every === 0) console.log(`${time()} ${where(values.where).slice(0, 700)}`)
    if (isOver) break
  }
  console.log(`SEED ${seed}: ${said === '' ? 'nobody has won yet' : `the first player has ${said}`} after ${time()}; ${shown()}; ${((performance.now() - begun) / 1000).toFixed(0)} s here. ${[...robots.values()].map(({ did }) => JSON.stringify(did)).join(' ')}`)
  said = ''
  logic.clearGameData(false)
}
process.exit(0)
