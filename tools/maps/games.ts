// Is a map as fair as it looks? Computer players of the same side and strength play many games on it, each with eight of them who are dealt out to the starts anew, and the starts are counted.
//
//   node tools/maps/games.ts FOLDER --map NAME [--maps maps] [--games 0-99] [--last 36000] [--jobs 4] [--slots 8] [--original] [--results FILE]
//
//   FOLDER     Zero Hour, with Generals in ZH_Generals
//   --last     the frame in which a game ends when nobody has won: then whoever has the most points in the game's own count. 30 frames are a second
//   --original by the original's rules, else those for large battles
//   --results  a line for each game is added there. Without --map the lines in it are only counted
//
// By chance alone each start wins one game in eight. The table says how probable it is that chance gives a spread as large as this one: below 0.01 the map is to blame, or the order of the players.

import { spawn } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { Chance } from './shape.ts'

interface Player { start: number; slot: number; isAlive: boolean; score: number; earned: number; built: number; destroyed: number }
interface Game { map: string; game: number; side: number; frame: number; players: Player[] }

const { values, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: {
    map: { type: 'string' }, maps: { type: 'string', default: 'maps' }, games: { type: 'string', default: '0-99' }, last: { type: 'string', default: '36000' }, jobs: { type: 'string', default: '4' },
    slots: { type: 'string', default: '8' }, original: { type: 'boolean' }, results: { type: 'string' }, one: { type: 'string' },
  },
})
const count = Number(values.slots)

if (values.one !== undefined) console.log(JSON.stringify(await play(Number(values.one))))
else {
  const games: Game[] = values.results && existsSync(values.results) ? readFileSync(values.results, 'utf8').trim().split('\n').map(line => JSON.parse(line) as Game) : []
  if (values.map) {
    const [from = 0, to = from] = values.games.split('-').map(Number), left = Array.from({ length: to - from + 1 }, (_, i) => from + i).filter(game => !games.some(other => other.game === game && other.map === values.map))
    await Promise.all(Array.from({ length: Number(values.jobs) }, async () => {
      for (let game = left.shift(); game !== undefined; game = left.shift()) {
        const line = await new Promise<string>(done => {
          const child = spawn(process.execPath, ['--max-old-space-size=6000', fileURLToPath(import.meta.url), ...process.argv.slice(2), '--one', String(game)], { stdio: ['ignore', 'pipe', 'inherit'] })
          let text = ''
          child.stdout.on('data', part => { text += String(part) })
          child.on('close', () => done(text.split('\n').find(line => line.startsWith('{')) ?? ''))
        })
        if (!line) {
          console.log(`game ${game} has broken off`)
          continue
        }
        games.push(JSON.parse(line) as Game)
        if (values.results) appendFileSync(values.results, `${line}\n`)
        console.log(`game ${game}: ${line.length > 0 ? winnerOf(games.at(-1)!) + 1 : '?'} wins at frame ${games.at(-1)!.frame}`)
      }
    }))
  }
  for (const map of new Set(games.map(game => game.map))) table(map, games.filter(game => game.map === map))
}

/** The start of whoever is left, or has the most points of those who are. */
function winnerOf({ players }: Game): number {
  return [...players].sort((p, q) => Number(q.isAlive) - Number(p.isAlive) || q.score - p.score)[0]!.start
}

/** How probable a sum of squares as large as this one is by chance, with so many degrees of freedom (Wilson and Hilferty). */
function probability(chi: number, freedom: number): number {
  const z = ((chi / freedom) ** (1 / 3) - (1 - 2 / (9 * freedom))) / Math.sqrt(2 / (9 * freedom)), t = 1 / (1 + 0.2316419 * Math.abs(z))
  const tail = (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return z > 0 ? tail : 1 - tail
}

function table(map: string, games: readonly Game[]): void {
  const mean = (list: readonly number[]): number => list.reduce((sum, value) => sum + value, 0) / Math.max(1, list.length)
  const wins = (key: 'start' | 'slot'): number[] => Array.from({ length: count }, (_, n) => games.filter(game => game.players.find(player => player.start === winnerOf(game))![key] === n).length)
  const spread = (list: readonly number[]): number => probability(list.reduce((sum, value) => sum + (value - games.length / count) ** 2 / (games.length / count), 0), count - 1)
  // A place in each game, 1 for the best, says more than who has won.
  const places = Array.from({ length: count }, (_, start) => games.map(game => [...game.players].sort((p, q) => Number(q.isAlive) - Number(p.isAlive) || q.score - p.score).findIndex(player => player.start === start) + 1))
  const chi = (12 / (games.length * count * (count + 1))) * places.reduce((sum, list) => sum + list.reduce((all, place) => all + place, 0) ** 2, 0) - 3 * games.length * (count + 1)
  console.log(`\n${map}, ${games.length} games, ${Math.round(mean(games.map(({ frame }) => frame)) / 1800)} minutes long in the middle, ${mean(games.map(({ players }) => players.filter(({ isAlive }) => isAlive).length)).toFixed(1)} of ${count} left`)
  console.log('  start    wins   place    left  earned   built destroyed')
  for (let start = 0; start < count; start++) {
    const all = games.map(game => game.players.find(player => player.start === start)!), of = (key: 'earned' | 'built' | 'destroyed'): string => String(Math.round(mean(all.map(player => player[key]))))
    console.log(`${String(start + 1).padStart(7)}${String(wins('start')[start]).padStart(8)}${mean(places[start]!).toFixed(2).padStart(8)}${String(all.filter(({ isAlive }) => isAlive).length).padStart(8)}${of('earned').padStart(8)}${of('built').padStart(8)}${of('destroyed').padStart(10)}`)
  }
  console.log(`by chance alone: wins ${spread(wins('start')).toFixed(3)}, places ${probability(chi, count - 1).toFixed(3)}; by the order of the players: wins ${wins('slot').join(' ')}, ${spread(wins('slot')).toFixed(3)}`)
}

async function play(game: number): Promise<Game> {
  const { G, GlobalDataFile, HeadlessGameEngine, NAMEKEY, Version, mountFolder, setStringInRegistry } = await import('../../src/engine/all.ts')
  const { nodeFolder } = await import('../../judge/disk.ts'), { mountMaps } = await import('../../judge/maps.ts'), { start } = await import('../../judge/start.ts')
  GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
  mountFolder('', nodeFolder(resolve(folder!)))
  mountFolder('ZH_Generals', nodeFolder(resolve(folder!, 'ZH_Generals')))
  setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
  mountMaps(resolve(values.maps))
  G.TheVersion = new Version()
  G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
  const engine = new HeadlessGameEngine()
  G.TheGameEngine = engine
  engine.init_int_char(2, ['port', '-headless'])

  // Three sides in turn. The strongest computer players do the most with what they have.
  const chance = new Chance(game + 1), side = 2 + (game % 3), starts = Array.from({ length: count }, (_, n) => n)
  for (let n = starts.length - 1; n > 0; n--) {
    const other = Math.floor(chance.next() * (n + 1))
    ;[starts[n], starts[other]] = [starts[other]!, starts[n]!]
  }
  const slots = [...starts.map((place, n) => `CH,${n},${side},${place},-1`), ...Array<string>(8 - count).fill('X')].join(':')
  start(`skirmish US=1;M=07maps/${values.map!.toLowerCase()};MC=0;MS=0;SD=${game * 7919 + 13};C=100;SR=0;SC=10000;O=N;S=${slots}:${values.original ? '' : 'R1:'};`)
  G.TheMessageStream!.propagateMessages()
  const players = (): Player[] => starts.map((place, slot) => {
    const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`))!, score = player.getScoreKeeper()!
    return {
      start: place, slot, isAlive: !G.TheVictoryConditions!.hasSinglePlayerBeenDefeated(player), score: score.calculateScore(), earned: score.getTotalMoneyEarned(), built: score.getTotalUnitsBuilt(),
      destroyed: score.getTotalUnitsDestroyed() + score.getTotalBuildingsDestroyed(),
    }
  })
  for (let frame = 0; frame < Number(values.last); frame++) {
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    G.TheGameLogic!.UPDATE()
    if (frame > 300 && frame % 300 === 0 && players().filter(({ isAlive }) => isAlive).length < 2) break
  }
  return { map: values.map!, game, side, frame: G.TheGameLogic!.getFrame(), players: players() }
}
