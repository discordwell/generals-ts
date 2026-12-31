/**
 * Whole games in which a computer takes somebody's place (src/engine/takeover.ts), to see whether it plays on as a computer would that has played from the start.
 *
 *   node judge/takeover.ts <folder of Zero Hour, with Generals in ZH_Generals> [--games 0-19] [--kinds computer,first,again,person] [--level M] [--last 72000] [--jobs 4] [--large] [--generals] [--minutes] [--out file]
 *
 * A game is a number: map, sides, places and seed follow from it. Two play against each other, or four in two teams in each fourth game. The second is always a computer, and the first is
 *   computer   one from the start, for comparison
 *   first      a player who never came: taken over in the first frame
 *   again      the same, and each 1 to 8 minutes he is back for 5 to 40 seconds and does nothing
 *   person     somebody whose orders follow from the seed, taken over after 1 to 20 minutes for good
 *   back       the same, and he comes back again and again
 * --minutes writes how they stand each minute. The folder can be a world of judge/world.ts.
 */
import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import {
  G, GameDifficulty, GameMessage, HeadlessGameEngine, KindOfType, LOGICFRAMES_PER_SECOND, MSG_HAND_BACK, MSG_TAKE_OVER, NAMEKEY, type Object as GameObject, type Player, PlayerType, setStringInRegistry, mountFolder, playGenerals, Version,
} from '../src/engine/all.ts'
import { Dice } from './dice.ts'
import { nodeFolder } from './disk.ts'
import { messageOf, Person, worldNow } from './people.ts'
import { start } from './start.ts'
import { resolve } from 'node:path'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    games: { type: 'string', default: '0-19' }, kinds: { type: 'string', default: 'computer,first,again,person' }, level: { type: 'string', default: 'M' }, last: { type: 'string', default: '72000' }, jobs: { type: 'string', default: '4' },
    large: { type: 'boolean', default: false }, generals: { type: 'boolean', default: false }, minutes: { type: 'boolean', default: false }, out: { type: 'string' }, one: { type: 'string' }, pace: { type: 'string', default: '0.5' },
  },
})
const [folder] = positionals
if (!folder) throw new Error('usage: node judge/takeover.ts <folder of Zero Hour> [--games 0-19] [--kinds computer,first,again,person,back]')
const MINUTE = 60 * LOGICFRAMES_PER_SECOND

/** How a player stands: buildings, soldiers and vehicles, what the army costs, money that he has and has had, own losses and what he has destroyed. */
interface Standing { buildings: number; units: number; army: number; money: number; earned: number; lost: number; destroyed: number }
interface Result { game: number; kind: string; map: string; sides: string[]; players: number; takes: number[]; end: number; winner: 'first' | 'second' | null; standings: Standing[][]; error?: string }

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

function say({ game, kind, map, sides, takes, end, winner, standings, error }: Result): string {
  if (error) return `${game} ${kind}: ERROR ${error}`
  const at = (frame: number): string => (frame / MINUTE).toFixed(1)
  const one = (s: Standing | undefined): string => (s ? `${s.buildings}b ${s.units}u ${s.army}$ ${s.money}m ${s.earned}e -${s.lost} +${s.destroyed}` : '')
  const line = `${game} ${kind} (${map}, ${sides.join(' ')}): ${winner ? `${winner} wins` : 'open'} after ${at(end)} min, taken over at ${takes.slice(0, 12).map(at).join(' ')}: ${standings.at(-1)!.map(one).join(' | ')}`
  return values.minutes ? [line, ...standings.map((s, i) => `   ${String(i).padStart(3)} min  ${s.map(x => one(x).padEnd(52)).join('| ')}`)].join('\n') : line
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
  const map = dice.one(maps), sides = G.ThePlayerTemplateStore!.getPlayerTemplateCount() - (values.generals ? 2 : 3)
  const own = Array.from({ length: count }, (_, i) => (i === 0 ? number % sides : dice.below(sides)))
  const turned = dice.below(count)
  const slot = (i: number): string => {
    const rest = `${i},${own[i]! + 2},${(i + turned) % count},${count > 2 ? i % 2 : -1}`
    return i === 0 && kind !== 'computer' ? `HA,0,0,TT,${rest},1` : `C${values.level},${rest}`
  }
  const slots = Array.from({ length: 8 }, (_, i) => (i < count ? slot(i) : kind === 'computer' && i === count ? 'HW,0,0,TT,0,1,-1,-1,1' : 'X')) // Without a person nobody would see the game.
  if (kind === 'computer') slots.unshift(slots.splice(count, 1)[0]!)
  start(`skirmish ${values.generals ? '' : 'US=1;'}M=07maps/${map};MC=0;MS=0;SD=${100 + number};C=100;${values.generals ? '' : 'SR=0;SC=10000;O=N;'}S=${slots.join(':')}:${values.large ? 'R1:' : ''};`)
  const shift = kind === 'computer' ? 1 : 0
  const level = ({ E: GameDifficulty.DIFFICULTY_EASY, M: GameDifficulty.DIFFICULTY_NORMAL, H: GameDifficulty.DIFFICULTY_HARD } as Record<string, GameDifficulty>)[values.level]!

  const result: Result = { game: number, kind, map, sides: [], players: count, takes: [], end: 0, winner: null, standings: [] }
  const logic = G.TheGameLogic!, last = Number(values.last)
  let players: Player[] = [], person: Person | null = null
  let next = kind === 'first' || kind === 'again' ? 2 : kind === 'person' || kind === 'back' ? Math.floor(dice.between(1, 20) * MINUTE) : Infinity
  while (logic.getFrame() <= last) {
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    const frame = logic.getFrame()
    if (logic.isInGame() && frame >= 1) {
      if (!players.length) {
        players = Array.from({ length: count }, (_, i) => G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${i + shift}`))!)
        result.sides = players.map(p => p.getSide())
        if (kind === 'person' || kind === 'back') person = new Person(players[0]!, new Dice(number), { pace: Number(values.pace), wild: 0.05, leaves: Infinity }, (player, type, args) => G.TheCommandList!.appendMessage(messageOf(player, type, args)))
      }
      const me = players[0]!
      const say = (msg: GameMessage): void => {
        msg.friend_setPlayerIndex(me.getPlayerIndex())
        G.TheCommandList!.appendMessage(msg)
      }
      if (frame === next) {
        if (me.getPlayerType() === PlayerType.PLAYER_HUMAN) {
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
      if (person && me.getPlayerType() === PlayerType.PLAYER_HUMAN && frame > 1) person.frame(worldNow())
      if (frame % MINUTE === 0 && result.standings.length < frame / MINUTE) result.standings.push(standingsOf(players))
      const lives = players.map(p => !G.TheVictoryConditions!.hasSinglePlayerBeenDefeated(p))
      const isIn = (team: number): boolean => lives.some((l, i) => l && i % 2 === team)
      if (frame > 30 && !(isIn(0) && isIn(1))) {
        result.winner = isIn(0) ? 'first' : 'second'
        break
      }
    }
    logic.UPDATE()
    if (frame > 10 && !logic.isInGame()) break
  }
  result.end = logic.getFrame()
  result.standings.push(standingsOf(players))
  return result
}

function standingsOf(players: Player[]): Standing[] {
  const all: Standing[] = players.map(p => {
    const score = p.getScoreKeeper()
    return { buildings: 0, units: 0, army: 0, money: p.getMoney().countMoney(), earned: score.getTotalMoneyEarned(), lost: score.getTotalUnitsLost() + score.getTotalBuildingsLost(), destroyed: score.getTotalUnitsDestroyed() + score.getTotalBuildingsDestroyed() }
  })
  for (let obj: GameObject | null = G.TheGameLogic!.getFirstObject(); obj; obj = obj.getNextObject()) {
    const standing = all[players.indexOf(obj.getControllingPlayer()!)]
    if (!standing || obj.isEffectivelyDead()) continue
    if (obj.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
      if (obj.isKindOf(KindOfType.KINDOF_MP_COUNT_FOR_VICTORY)) standing.buildings++
    } else if ((obj.isKindOf(KindOfType.KINDOF_INFANTRY) || obj.isKindOf(KindOfType.KINDOF_VEHICLE)) && !obj.isKindOf(KindOfType.KINDOF_DOZER) && !obj.isKindOf(KindOfType.KINDOF_HARVESTER)) {
      standing.units++
      standing.army += obj.getTemplate()!.calcCostToBuild(null)
    }
  }
  return all
}
