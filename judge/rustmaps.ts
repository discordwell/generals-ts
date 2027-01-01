/**
 * Plays every map of the game in the Rust engine, natively, as people play it: a skirmish of as many computer players as the map has places, in the fast order. Does it stop, how long does a frame take, and what is asked for that nobody has
 * written yet, the most wanted first?
 *
 *   node judge/rustmaps.ts <folder of Zero Hour, with Generals in ZH_Generals> [--maps "NAME,NAME"] [--part 2/4] [--seconds 180] [--steps 30] [--threads 1] [--jobs 3] [--at 2] [--cuts DIR] [--json OUT] [--against]
 *
 * At the end stands what each computer player has: buildings + others, and money. With --against the same of the engine in TypeScript, which plays on from the same start: some minutes for each map.
 *
 * The engine in TypeScript begins each skirmish and saves it in its second frame, or in --at, and keeps the file in ~/.cache/judge-maps. `rust/x run saves play FILE...` goes on from there.
 */
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { G, GlobalDataFile, HeadlessGameEngine, KindOfType, mountFolder, type Player, setStringInRegistry, Version } from '../src/engine/all.ts'
import { BESIDE, written } from '../src/rust/beside.ts'
import { nodeFolder } from './disk.ts'
import { savedGame } from './saved.ts'
import { start } from './start.ts'

const { values, positionals: [game] } = parseArgs({ allowPositionals: true, options: {
  maps: { type: 'string', default: '' }, part: { type: 'string', default: '1/1' }, seconds: { type: 'string', default: '180' }, steps: { type: 'string', default: '30' }, threads: { type: 'string', default: '1' },
  jobs: { type: 'string', default: '3' }, against: { type: 'boolean' }, at: { type: 'string', default: '2' }, cuts: { type: 'string', default: join(homedir(), '.cache/judge-maps') }, json: { type: 'string' },
} })
if (!game) throw new Error('usage: node judge/rustmaps.ts <folder of Zero Hour> [--maps NAME,NAME]')
const SIDES = 12

GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
mountFolder('', nodeFolder(resolve(game)))
mountFolder('ZH_Generals', nodeFolder(resolve(game, 'ZH_Generals')))
setStringInRegistry('HKEY_LOCAL_MACHINE', 'SOFTWARE\\Electronic Arts\\EA Games\\Generals', 'InstallPath', 'ZH_Generals\\')
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
G.TheGameEngine = new HeadlessGameEngine()
G.TheGameEngine.init_int_char(2, ['port', '-headless'])

const wanted = new Set(values.maps.toLowerCase().split(',').filter(Boolean)), [part, parts] = values.part.split('/').map(Number) as [number, number]
const maps = [...G.TheMapCache!].filter(([, about]) => about.m_isMultiplayer && about.m_isOfficial).map(([path, about]) => ({ name: path.split('\\').at(-2)!, players: Math.min(about.m_numPlayers, 8) })).sort((a, b) => (a.name < b.name ? -1 : 1))
  .map((map, number) => ({ ...map, number })).filter(({ name, number }) => (wanted.size ? wanted.has(name.toLowerCase()) : number % parts === part - 1))
/** What is written beside a saved game changes with these: then each is made anew. */
const ours = resolve(import.meta.dirname, '../src/rust'), sum = createHash('sha256')
for (const name of readdirSync(ours).sort()) sum.update(readFileSync(join(ours, name)))
const cuts = join(values.cuts, sum.digest('hex').slice(0, 12))
mkdirSync(cuts, { recursive: true })
const files = new Map<string, string>()
const step = (): void => {
  G.TheGameClient!.updateHeadless()
  G.TheMessageStream!.propagateMessages()
  G.TheGameLogic!.UPDATE()
}
/** As whoHasWhat in rust/saves/src/main.rs */
function whoHasWhat(): string {
  const counts = new Map<Player, [buildings: number, others: number]>()
  for (let it = G.TheGameLogic!.getFirstObject(); it; it = it.getNextObject()) {
    const player = it.getControllingPlayer()
    if (!player?.m_ai || it.isEffectivelyDead()) continue
    const count = counts.get(player) ?? [0, 0]
    count[it.isKindOf(KindOfType.KINDOF_STRUCTURE) ? 0 : 1]++
    counts.set(player, count)
  }
  return Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!).filter(player => player.m_ai).map(player => `${(counts.get(player) ?? [0, 0]).join('+')} $${player.getMoney()!.countMoney()}`).join(', ')
}
const theirs = new Map<string, string>()
for (const { name, players, number } of maps) {
  const file = join(cuts, `${name.replace(/\W/g, '_')}-${values.at}`)
  files.set(`${file}.sav`, `${name}, ${players} players`)
  if (existsSync(`${file}.beside`) && !values.against) continue
  if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData(false)
  const slots = Array.from({ length: 8 }, (_, i) => (i < players ? `CE,-1,${2 + (number + i * 5) % SIDES},-1,-1` : 'X'))
  start(`skirmish US=1;SR=0;SC=10000;O=N;M=07maps/${name};MC=0;MS=0;SD=${1000 + number};C=100;S=${slots.join(':')}:;`)
  do step(); while (!G.TheGameLogic!.isInGame() || G.TheGameLogic!.getFrame() < Number(values.at))
  writeFileSync(`${file}.sav`, savedGame(`${number}.sav`))
  writeFileSync(`${file}.beside`, written(BESIDE))
  if (!values.against) continue
  for (const last = G.TheGameLogic!.getFrame() + Number(values.seconds) * 30; G.TheGameLogic!.isInGame() && G.TheGameLogic!.getFrame() < last;) step()
  theirs.set(`${file}.sav`, whoHasWhat())
}

const generals = resolve(game, 'ZH_Generals'), env = { ...process.env, FAST: '1', ZEROHOUR: resolve(game), GENERALS: existsSync(generals) ? generals : '' }
const waiting = [...files.keys()], missing = new Map<string, { times: number; maps: Set<string> }>(), ends: string[] = []
/** One after the other, so that a map that ends the program itself is known. */
async function work(): Promise<void> {
  for (let file = waiting.shift(); file; file = waiting.shift()) {
    const program = spawn(resolve(import.meta.dirname, '../rust/x'), ['run', 'saves', 'play', file, `seconds=${values.seconds}`, `steps=${values.steps}`, `threads=${values.threads}`], { env, stdio: ['ignore', 'pipe', 'pipe'] })
    let said = '', cried = ''
    program.stdout.on('data', (text: Buffer) => { said += text.toString() })
    program.stderr.on('data', (text: Buffer) => { cried += text.toString() })
    const code = await new Promise(done => program.on('close', done)), name = files.get(file)!
    const lines = said.split('\n'), end = lines.find(line => line.startsWith(file))?.slice(file.length + 2) ?? `the program ended with ${code as number}`
    ends.push(`${name}: ${end}`)
    console.log(`${name}: ${end}${theirs.has(file) ? `\n${' '.repeat(name.length)}  in TypeScript ${theirs.get(file)!}` : ''}${end.includes('STOPPED') || code !== 0 ? `\n${cried.split('\n').filter(line => !/^\s*(Compiling|Finished|Running)/.test(line)).slice(0, 16).join('\n')}` : ''}`)
    for (const [, times, what] of lines.map(line => line.split('\t')).filter(words => words.length === 3) as [string, string, string][]) {
      const it = missing.get(what) ?? { times: 0, maps: new Set() }
      it.times += Number(times)
      it.maps.add(name)
      missing.set(what, it)
    }
  }
}
// The first one builds it.
await Promise.all(Array.from({ length: Number(values.jobs) }, work))
const rows = [...missing].sort(([, a], [, b]) => b.maps.size - a.maps.size || b.times - a.times)
console.log(`\nAsked for and not there yet (on how many of ${files.size} maps, how often):`)
for (const [what, { times, maps }] of rows) console.log(`${maps.size}\t${times}\t${what}${maps.size < 4 ? `\t${[...maps].join('; ')}` : ''}`)
if (values.json) writeFileSync(values.json, JSON.stringify({ ends, missing: rows.map(([what, { times, maps }]) => ({ what, times, maps: [...maps] })) }, null, 1))
process.exit()
