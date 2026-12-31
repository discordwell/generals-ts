/**
 * Whole games in which a computer takes somebody's place (src/engine/takeover.ts), to see whether it plays on as a computer would that has played from the start.
 *
 *   node judge/takeover.ts <folder of Zero Hour, with Generals in ZH_Generals> [--games 0-19] [--kinds computer,first,again,calm] [--level M] [--against M] [--money 10000] [--pace 0.03] [--after 1-20] [--map NAME] [--last 72000] [--jobs 4] [--large] [--generals] [--minutes] [--out file]
 *
 * A game is a number: map, sides, places and seed follow from it. Two play against each other, or four in two teams in each fourth game. The second is always a computer, and the first is
 *   computer   one from the start, for comparison. The money that scripts give to computers for nothing he does not get here, since nobody gets it who is taken over
 *   first      a player who never came: taken over in the first frame
 *   again      the same, and each 1 to 8 minutes he is back for 5 to 40 seconds and does nothing
 *   person     somebody whose orders follow from the seed, --pace so many in a frame, taken over after 1 to 20 minutes for good
 *   back       the same, and he comes back again and again
 *   calm       somebody who only builds, trains and learns, so that there is an odd base and an army when he is taken over
 *   left       the same, but nobody takes over: he does nothing any more
 * --level is his strength and that of his allies, --against that of the others. --minutes writes how they stand each minute, --tell what the first has and wants in the end. --bare takes the areas and paths of computer players off the map. The folder can be a world of judge/world.ts. --keep <folder> writes the recording of each game there, its dump for judge/compare.ts, and a saved game half a minute behind each change.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import {
  BuildAssistant_LocalLegalToBuildOptions, CanMakeType, Coord3D, G, GameDifficulty, GameMessage, GameMessageArgumentDataType, GameMessage_Type, HeadlessGameEngine, KindOfType, LegalBuildCode, LOGICFRAMES_PER_SECOND, MSG_HAND_BACK, MSG_TAKE_OVER, NAMEKEY, type Object as GameObject, type Player, PlayerType, PolygonTrigger, SaveCode, SaveFileType, type ScriptActions, setStringInRegistry, mountFolder, playGenerals, type ThingTemplate, Version, XferDisk,
} from '../src/engine/all.ts'
import { Dice } from './dice.ts'
import { nodeFolder, textFile } from './disk.ts'
import { XferJudge } from './dump.ts'
import { type Argument, buttonsOf, messageOf, Person, worldNow } from './people.ts'
import { start } from './start.ts'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    games: { type: 'string', default: '0-19' }, kinds: { type: 'string', default: 'computer,first,again,calm' }, level: { type: 'string', default: 'M' }, last: { type: 'string', default: '72000' }, jobs: { type: 'string', default: '4' },
    large: { type: 'boolean', default: false }, bare: { type: 'boolean', default: false }, generals: { type: 'boolean', default: false }, minutes: { type: 'boolean', default: false }, tell: { type: 'boolean', default: false }, out: { type: 'string' }, one: { type: 'string' }, keep: { type: 'string' }, pace: { type: 'string', default: '0.03' }, money: { type: 'string', default: '10000' }, against: { type: 'string' }, map: { type: 'string' }, after: { type: 'string', default: '1-20' },
  },
})
const [folder] = positionals
if (!folder) throw new Error('usage: node judge/takeover.ts <folder of Zero Hour> [--games 0-19] [--kinds computer,first,again,person,back]')
const MINUTE = 60 * LOGICFRAMES_PER_SECOND
const CALM = new Set<GameMessage_Type>([
  GameMessage_Type.MSG_CREATE_SELECTED_GROUP, GameMessage_Type.MSG_CREATE_SELECTED_GROUP_NO_SOUND, GameMessage_Type.MSG_DOZER_CONSTRUCT, GameMessage_Type.MSG_QUEUE_UNIT_CREATE, GameMessage_Type.MSG_QUEUE_UPGRADE,
  GameMessage_Type.MSG_PURCHASE_SCIENCE, GameMessage_Type.MSG_SET_RALLY_POINT, GameMessage_Type.MSG_CREATE_TEAM0, GameMessage_Type.MSG_CREATE_TEAM1, GameMessage_Type.MSG_DOCK,
])
const [earliest, latest] = values.after.split('-').map(Number)

/** How a player stands: buildings, soldiers and vehicles, how many of them stand about in no team, what the army costs, money that he has and has had, own losses and what he has destroyed. */
interface Standing { buildings: number; units: number; loose: number; army: number; money: number; earned: number; lost: number; destroyed: number }
interface Result { game: number; kind: string; map: string; sides: string[]; players: number; takes: number[]; end: number; winner: 'first' | 'second' | null; standings: Standing[][]; told?: string; error?: string }

if (values.one) {
  const [number, kind] = values.one.split(':')
  console.log(`RESULT ${JSON.stringify(await play(Number(number), kind!))}`)
} else await playAll()

async function playAll(): Promise<void> {
  const [from, to = from] = values.games.split('-').map(Number), kinds = values.kinds.split(',')
  const games = Array.from({ length: to! - from! + 1 }, (_, i) => kinds.map(kind => `${from! + i}:${kind}`)).flat()
  const results: Result[] = []
  const worker = async (): Promise<void> => {
    for (let one = games.shift(); one; one = games.shift()) {
      const text = await new Promise<string>(done => {
        const child = spawn(process.execPath, [...process.execArgv, import.meta.filename, ...process.argv.slice(2), '--one', one!], { stdio: ['ignore', 'pipe', 'pipe'] })
        let said = ''
        child.stdout.on('data', data => (said += data))
        child.stderr.on('data', data => (said += data))
        child.on('close', () => done(said))
      })
      const line = text.split('\n').find(l => l.startsWith('RESULT '))
      const [number, kind] = one.split(':')
      const result: Result = line ? JSON.parse(line.slice(7)) : { game: Number(number), kind: kind!, map: '', sides: [], players: 0, takes: [], end: 0, winner: null, standings: [], error: text.slice(-1500) }
      results.push(result)
      console.log(say(result))
    }
  }
  await Promise.all(Array.from({ length: Number(values.jobs) }, worker))
  if (values.out) writeFileSync(values.out, results.map(r => JSON.stringify(r)).join('\n') + '\n')
  for (const kind of kinds) {
    const all = results.filter(r => r.kind === kind && !r.error)
    const count = (winner: Result['winner']): number => all.filter(r => r.winner === winner).length
    console.log(`${kind}: ${all.length} games, won ${count('first')}, lost ${count('second')}, open ${count(null)}, stopped by an error ${results.filter(r => r.kind === kind && r.error).length}`)
  }
}

function say({ game, kind, map, sides, takes, end, winner, standings, told, error }: Result): string {
  if (error) return `${game} ${kind}: ERROR ${error}`
  const at = (frame: number): string => (frame / MINUTE).toFixed(1)
  const one = (s: Standing | undefined): string => (s ? `${s.buildings}b ${s.units}u(${s.loose}) ${s.army}$ ${s.money}m ${s.earned}e -${s.lost} +${s.destroyed}` : '')
  const line = `${game} ${kind} (${map}, ${sides.join(' ')}): ${winner ? `${winner} wins` : 'open'} after ${at(end)} min, taken over at ${takes.slice(0, 12).map(at).join(' ')}: ${standings.at(-1)!.map(one).join(' | ')}`
  return [line, ...(values.minutes ? standings.map((s, i) => `   ${String(i).padStart(3)} min  ${s.map(x => one(x).padEnd(52)).join('| ')}`) : []), ...(told ? [told] : [])].join('\n')
}

async function play(number: number, kind: string): Promise<Result> {
  mountFolder('', nodeFolder(resolve(folder!)))
  if (values.generals) playGenerals()
  else {
    mountFolder('ZH_Generals', nodeFolder(resolve(folder!, 'ZH_Generals')))
    setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
  }
  G.TheVersion = new Version()
  G.TheVersion.setVersion(1, values.generals ? 8 : 4, 0, 0, '', '', '', '')
  const engine = G.TheGameEngine = new HeadlessGameEngine()
  engine.init_int_char(2, ['port', '-headless'])

  const dice = new Dice(7000 + number), count = number % 4 === 3 ? 4 : 2
  const maps = [...G.TheMapCache!.entries()].filter(([, m]) => m.m_isMultiplayer && m.m_isOfficial && m.m_numPlayers >= count && m.m_numPlayers <= count + 2).map(([file]) => file.split('\\').at(-2)!).sort()
  const map = values.map ?? dice.one(maps), sides = G.ThePlayerTemplateStore!.getPlayerTemplateCount() - (values.generals ? 2 : 3)
  const own = Array.from({ length: count }, (_, i) => (i === 0 ? number % sides : dice.below(sides)))
  const turned = dice.below(count)
  const slot = (i: number): string => {
    const rest = `${i},${own[i]! + 2},${(i + turned) % count},${count > 2 ? i % 2 : -1}`
    return i === 0 && kind !== 'computer' ? `HA,0,0,TT,${rest},1` : `C${(i % 2 ? values.against : undefined) ?? values.level},${rest}`
  }
  const slots = Array.from({ length: 8 }, (_, i) => (i < count ? slot(i) : kind === 'computer' && i === count ? 'HW,0,0,TT,0,1,-1,-1,1' : 'X')) // Without a person nobody would see the game.
  if (kind === 'computer') slots.unshift(slots.splice(count, 1)[0]!)
  start(`skirmish ${values.generals ? '' : 'US=1;'}M=07maps/${map};MC=0;MS=0;SD=${100 + number};C=100;${values.generals ? '' : `SR=0;SC=${values.money};O=N;`}S=${slots.join(':')}:${values.large ? 'R1:' : ''};`)
  const shift = kind === 'computer' ? 1 : 0
  const level = ({ E: GameDifficulty.DIFFICULTY_EASY, M: GameDifficulty.DIFFICULTY_NORMAL, H: GameDifficulty.DIFFICULTY_HARD } as Record<string, GameDifficulty>)[values.level]!

  const result: Result = { game: number, kind, map, sides: [], players: count, takes: [], end: 0, winner: null, standings: [] }
  const logic = G.TheGameLogic!, last = Number(values.last)
  let players: Player[] = [], person: Person | null = null
  const isCalm = kind === 'calm' || kind === 'left'
  const hasPerson = kind === 'person' || kind === 'back' || kind === 'calm' || kind === 'left'
  let next = kind === 'first' || kind === 'again' ? 2 : hasPerson ? Math.floor(dice.between(earliest!, latest!) * MINUTE) : Infinity
  if (values.bare) strip()
  const actions = G.TheScriptActions as ScriptActions, { doGiveMoney } = actions
  actions.doGiveMoney = (name, money) => {
    if (kind !== 'computer' || G.TheScriptEngine!.getPlayerFromAsciiString(name) !== G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${shift}`))) doGiveMoney.call(actions, name, money)
  }
  if (values.keep) mkdirSync(values.keep, { recursive: true })
  const kept = join(values.keep ?? '', `${number}-${kind}`), dump = values.keep ? new XferJudge(textFile(`${kept}.txt`), undefined, 30) : null
  let changed = Infinity
  while (logic.getFrame() <= last) {
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    const frame = logic.getFrame()
    if (logic.isInGame() && frame >= 1) {
      if (!players.length) {
        players = Array.from({ length: count }, (_, i) => G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${i + shift}`))!)
        result.sides = players.map(p => p.getSide())
        if (hasPerson) {
          person = new Person(players[0]!, new Dice(number), { pace: Number(values.pace), wild: isCalm ? 0 : 0.05, leaves: Infinity }, (player, type, args) => {
            if (!isCalm || CALM.has(type)) G.TheCommandList!.appendMessage(messageOf(player, type, args))
          })
        }
      }
      const me = players[0]!
      const say = (msg: GameMessage): void => {
        msg.friend_setPlayerIndex(me.getPlayerIndex())
        G.TheCommandList!.appendMessage(msg)
      }
      if (dump && frame === Math.ceil((changed + MINUTE / 2) / 30) * 30) { // The dump has all of the state there, too.
        const name = `${number}-${kind}-${frame}.sav`
        if (G.TheGameState!.saveGame(name, name, SaveFileType.SAVE_FILE_TYPE_NORMAL) !== SaveCode.SC_OK) throw new Error(`frame ${frame} cannot be saved`)
        writeFileSync(join(values.keep!, name), XferDisk.files.get(G.TheGameState!.getFilePathInSaveDirectory(name))!)
      }
      if (frame === next) {
        changed = frame
        if (kind === 'left') {
          next = Infinity
          person = null
        } else if (me.getPlayerType() === PlayerType.PLAYER_HUMAN) {
          const msg = new GameMessage(MSG_TAKE_OVER)
          msg.appendIntegerArgument(level)
          say(msg)
          result.takes.push(frame)
          next = kind === 'again' || kind === 'back' ? frame + Math.floor(dice.between(1, 8) * MINUTE) : Infinity
        } else {
          say(new GameMessage(MSG_HAND_BACK))
          next = frame + Math.floor(dice.between(5, kind === 'back' ? 120 : 40) * LOGICFRAMES_PER_SECOND)
        }
      }
      if (person && me.getPlayerType() === PlayerType.PLAYER_HUMAN && frame > 1) {
        if (!isCalm || !(frame < 1800 || frame % 300 === 0) || frame % 30 > 0 || !buildAtSupplies(me)) person.frame(worldNow())
      }
      if (frame % MINUTE === 0 && result.standings.length < frame / MINUTE) result.standings.push(standingsOf(players))
      const lives = players.map(p => !G.TheVictoryConditions!.hasSinglePlayerBeenDefeated(p))
      const isIn = (team: number): boolean => lives.some((l, i) => l && i % 2 === team)
      if (frame > 30 && !(isIn(0) && isIn(1))) {
        result.winner = isIn(0) ? 'first' : 'second'
        break
      }
    }
    logic.UPDATE()
    dump?.frame()
    if (frame > 10 && !logic.isInGame()) break
  }
  result.end = logic.getFrame()
  if (dump) {
    dump.finish()
    const recorder = G.TheRecorder!
    recorder.stopRecording()
    writeFileSync(`${kept}.rep`, XferDisk.files.get(`${recorder.getReplayDir()}${recorder.getLastReplayFileName()}${recorder.getReplayExtention()}`)!)
  }
  result.standings.push(standingsOf(players))
  if (values.tell) result.told = toldOf(players[0]!)
  return result
}

/** What nobody forgets, and does first: a building for supplies beside the nearest source that has none, and the power that it asks for. Says whether he has ordered one. */
function buildAtSupplies(player: Player): boolean {
  const all = worldNow().all, own = all.filter(o => o.getControllingPlayer() === player), home = own.find(o => o.isKindOf(KindOfType.KINDOF_COMMANDCENTER))?.getPosition()
  const builder = own.find(o => o.isKindOf(KindOfType.KINDOF_DOZER) && !o.getAI()?.getDozerAIInterface()?.isAnyTaskPending())
  if (!builder || !home) return false
  const things = buttonsOf(builder.getCommandSetString()).map(b => b.getThingTemplate()!).filter(t => t?.isKindOf(KindOfType.KINDOF_STRUCTURE))
  const center = things.find(t => t.isKindOf(KindOfType.KINDOF_CASH_GENERATOR)), power = things.find(t => t.isKindOf(KindOfType.KINDOF_FS_POWER)), centers = own.filter(o => o.getTemplate() === center)
  if (!center || centers.length > 1) return false
  const can = (thing: ThingTemplate): boolean => G.TheBuildAssistant!.canMakeUnit(builder, thing) === CanMakeType.CANMAKE_OK
  const far = (a: Coord3D, b: Coord3D): number => Math.hypot(a.x - b.x, a.y - b.y)
  if (can(center)) {
    const sources = all.filter(o => o.isKindOf(KindOfType.KINDOF_SUPPLY_SOURCE) && o.isKindOf(KindOfType.KINDOF_STRUCTURE) && !centers.some(c => far(c.getPosition()!, o.getPosition()!) < 400)).sort((a, b) => far(a.getPosition()!, home) - far(b.getPosition()!, home))
    return sources[0] !== undefined && build(player, builder, center, sources[0].getPosition()!)
  }
  return power !== undefined && !own.some(o => o.getTemplate() === power) && can(power) && build(player, builder, power, home)
}

function build(player: Player, builder: GameObject, thing: ThingTemplate, { x, y }: Coord3D): boolean {
  const L = BuildAssistant_LocalLegalToBuildOptions, A = GameMessageArgumentDataType, angle = thing.getPlacementViewAngle()
  for (let i = 0; i < 100; i++) {
    const away = 100 + i * 2, place = new Coord3D(Math.fround(x + away * Math.cos(i * 2.4)), Math.fround(y + away * Math.sin(i * 2.4)), 0)
    if (G.TheBuildAssistant!.isLocationLegalToBuild(place, thing, angle, L.TERRAIN_RESTRICTIONS | L.CLEAR_PATH | L.NO_OBJECT_OVERLAP, builder, player) !== LegalBuildCode.LBC_OK) continue
    const say = (type: GameMessage_Type, args: Argument[]): void => G.TheCommandList!.appendMessage(messageOf(player, type, args))
    say(GameMessage_Type.MSG_CREATE_SELECTED_GROUP, [[A.ARGUMENTDATATYPE_BOOLEAN, true], [A.ARGUMENTDATATYPE_OBJECTID, builder.getID()]])
    say(GameMessage_Type.MSG_DOZER_CONSTRUCT, [[A.ARGUMENTDATATYPE_INTEGER, thing.getTemplateID()], [A.ARGUMENTDATATYPE_LOCATION, place], [A.ARGUMENTDATATYPE_REAL, angle]])
    return true
  }
  return false
}

/** Every map that is loaded from now on is as somebody makes one who does not think of computer players. */
function strip(): void {
  const terrain = G.TheTerrainLogic!, { loadMap } = terrain
  terrain.loadMap = (...args) => {
    const isLoaded = loadMap.apply(terrain, args)
    let last: PolygonTrigger | null = null
    for (let area = PolygonTrigger.getFirstPolygonTrigger(); area; area = area.getNext()) {
      if (area.isWaterArea()) last = area
      else if (last) last.setNextPoly(area.getNext())
      else PolygonTrigger.ThePolygonTriggerListPtr = area.getNext()
    }
    for (let way = terrain.getFirstWaypoint(); way; way = way.getNext()) way.m_pathLabel1 = way.m_pathLabel2 = way.m_pathLabel3 = ''
    return isLoaded
  }
}

/** What he has in the end, and the list of what he wants to build: ! was asked for, a number stands there, - does not. */
function toldOf(player: Player): string {
  const has = new Map<string, number>(), list: string[] = []
  for (const obj of worldNow().all) {
    if (obj.getControllingPlayer() !== player) continue
    const name = `${obj.getTemplate()!.getName()}${obj.getAI()?.isIdle() ? '' : '*'}`
    has.set(name, (has.get(name) ?? 0) + 1)
  }
  for (let info = player.getBuildList(); info; info = info.getNext()) list.push(`${info.getTemplateName()}${info.isPriorityBuild() ? '!' : ''}${G.TheGameLogic!.findObjectByID(info.getObjectID()) ? info.getObjectID() : '-'}`)
  return `   has ${[...has].map(([name, n]) => `${name} ${n}`).join(', ')}\n   list ${list.join(' ')}`
}

function standingsOf(players: Player[]): Standing[] {
  const all: Standing[] = players.map(p => {
    const score = p.getScoreKeeper()
    return { buildings: 0, units: 0, loose: 0, army: 0, money: p.getMoney().countMoney(), earned: score.getTotalMoneyEarned(), lost: score.getTotalUnitsLost() + score.getTotalBuildingsLost(), destroyed: score.getTotalUnitsDestroyed() + score.getTotalBuildingsDestroyed() }
  })
  for (let obj: GameObject | null = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
    const standing = all[players.indexOf(obj.getControllingPlayer()!)]
    if (!standing || obj.isEffectivelyDead()) continue
    if (obj.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
      if (obj.isKindOf(KindOfType.KINDOF_MP_COUNT_FOR_VICTORY)) standing.buildings++
    } else if ((obj.isKindOf(KindOfType.KINDOF_INFANTRY) || obj.isKindOf(KindOfType.KINDOF_VEHICLE)) && !obj.isKindOf(KindOfType.KINDOF_DOZER) && !obj.isKindOf(KindOfType.KINDOF_HARVESTER)) {
      standing.units++
      if (obj.getTeam() === obj.getControllingPlayer()!.getDefaultTeam() && obj.getAI()?.isIdle()) standing.loose++
      standing.army += obj.getTemplate()!.calcCostToBuild(obj.getControllingPlayer())
    }
  }
  return all
}
