/**
 * Computer players fight, in the engine in TypeScript and in the one in Rust, from the same moment, and a line for each minute says how each of them stands: money, power, buildings, units. Battles are not the same in both,
 * since the Rust engine plays them in its fast order; as a whole they have to be alike.
 *
 *   node judge/rustbattle.ts <folder of Zero Hour, with Generals in ZH_Generals> --map 3 [--levels EE] [--sides 2,3] [--seed 1] [--cash 10000] [--last 54000] [--every 1800] [--long] [--exact] [--only rust|ts] [--scripts WORD] [--balance FILE]
 *   node judge/rustbattle.ts <folder of Zero Hour> --many 1-40 [--jobs 4] [--levels EE] [--last 54000] [--only rust] [--exact] [--steps 60] [--balance FILE]      so many battles on the maps for two, and what both engines have in the middle: who wins, after how long, and
 *                                                                                                                         what stands after 5, 10, 20 minutes and at the end
 *
 *   node judge/rustbattle.ts <folder of Zero Hour> --many 0-399 --among 2,3,4,7,8,11 --maps 4,11,50 --levels HH --exact --keep DIR      every one of these sides against every other on these maps, and all that each of them has done in each minute.
 *                                                                                                                         DIR keeps how each battle begins and what each engine has made of it: what lies there is not played again. judge/hardtable.ts reads it
 *
 * --optimized: both play by the rules Optimized, each in its own order. Without it the battle is one by the rules of the original, which Rust plays with --exact.
 * --exact: Rust plays in the original's order, with the same random numbers: then it is the same battle in both until one of the two makes a mistake.
 * --balance: a balance set (docs/balance.md), as somebody writes it, in both engines.
 * A map is its number in the order of the names. Sides are those of the rules, 2 to 13: USA, China, GLA and their generals.
 */
import { execFile, execFileSync } from 'node:child_process'
import { parseArgs, promisify } from 'node:util'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { G, GlobalDataFile, DozerTask, KindOfType, type Object as Thing, type Player, RandomValue, REPAIRS, SaveCode, SaveFileType, Version, XferDisk } from '../src/engine/all.ts'
import { BESIDE, written } from '../src/rust/beside.ts'
import { listOfFile } from './balances.ts'
import { Facts, sumOfThings } from './battlefacts.ts'
import { rulesOf } from './battles-rules.ts'
import { WATCHER } from './recording.ts'
import { start as begin } from './start.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  map: { type: 'string', default: '1' }, levels: { type: 'string', default: 'EE' }, sides: { type: 'string', default: '2,3' }, seed: { type: 'string', default: '1' }, cash: { type: 'string', default: '10000' },
  last: { type: 'string', default: '54000' }, every: { type: 'string', default: '1800' }, long: { type: 'boolean', default: false }, exact: { type: 'boolean', default: false }, only: { type: 'string' },
  many: { type: 'string' }, jobs: { type: 'string', default: '4' }, steps: { type: 'string', default: '30' }, scripts: { type: 'string' }, balance: { type: 'string' },
  among: { type: 'string' }, maps: { type: 'string' }, keep: { type: 'string' }, facts: { type: 'boolean', default: false }, optimized: { type: 'boolean', default: false }, as: { type: 'string', default: 'rust' }, begin: { type: 'string' }, program: { type: 'string' },
} })
const game = resolve(positionals[0] ?? (() => { throw new Error('usage: node judge/rustbattle.ts <folder of Zero Hour> --map 3') })())
const last = Number(values.last), every = Number(values.every)

/** How a computer player stands. The Rust engine writes the same line: rust/saves/src/battle.rs. */
function stands(player: Player): string {
  const all: Thing[] = [], energy = player.getEnergy()!, score = player.getScoreKeeper()!
  player.iterateObjects(it => { if (!it.isEffectivelyDead()) all.push(it) }, null)
  const count = (kind: KindOfType): number => all.filter(it => it.isKindOf(kind)).length
  return `${player.getSide()} $${player.getMoney()!.countMoney()} power ${energy.m_energyProduction}/${energy.m_energyConsumption} houses ${count(KindOfType.KINDOF_STRUCTURE)} dozers ${count(KindOfType.KINDOF_DOZER)} trucks ${count(KindOfType.KINDOF_HARVESTER)} all ${all.length}` +
    ` (built ${score.m_totalBuildingsBuilt} lost ${score.m_totalBuildingsLost}, units ${score.m_totalUnitsBuilt} lost ${score.m_totalUnitsLost}) at ${G.TheGameLogic!.getFrame()}`
}
function has(player: Player): string {
  const all = new Map<string, number>()
  player.iterateObjects(it => {
    const name = it.getTemplate()!.getName()
    all.set(name, (all.get(name) ?? 0) + 1)
  }, null)
  const lines = [`    ${[...all].sort(([a], [b]) => a < b ? -1 : 1).map(([name, count]) => `${count} ${name}`).join(', ')}`]
  player.iterateObjects(it => {
    const ai = it.getAI(), dozer = ai?.getDozerAIInterface(), truck = ai?.getSupplyTruckAIInterface()
    if (!ai || !dozer && !truck) return
    const { x, y, z } = it.getPosition()!, works = dozer ? [DozerTask.DOZER_TASK_BUILD, DozerTask.DOZER_TASK_REPAIR, DozerTask.DOZER_TASK_FORTIFY].map(task => dozer.getTaskTarget(task)) : []
    const gathers = truck ? `, supplies ${truck.isCurrentlyFerryingSupplies()} ${truck.isForcedIntoWantingState()} ${truck.getPreferredDockID()}` : ''
    lines.push(`    ${it.getTemplate()!.getName()} at ${x.toFixed(0)} ${y.toFixed(0)} ${z.toFixed(0)}: state ${ai.getAIStateType()}, works [${works.join(', ')}]${gathers}`)
  }, null)
  return lines.join('\n')
}

/** Begins a battle and leaves its second frame in `folder`, from where both engines go on. */
function beginIn(folder: string, start: string): void {
  begin(start)
  for (const logic = G.TheGameLogic!; logic.getFrame() < 2;) {
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    logic.UPDATE()
  }
  if (G.TheGameState!.saveGame('begin.sav', 'begin', SaveFileType.SAVE_FILE_TYPE_NORMAL) !== SaveCode.SC_OK) throw new Error('this battle cannot be saved')
  writeFileSync(join(folder, 'begin.sav'), XferDisk.files.get(G.TheGameState!.getFilePathInSaveDirectory('begin.sav'))!)
}
/** What a saved game does not say: what the engine in TypeScript knows when it has loaded it, and with which random numbers it goes on */
function loadIn(folder: string): void {
  begin(`load ${join(folder, 'begin.sav')}`)
  writeFileSync(join(folder, 'beside'), written(BESIDE))
  writeFileSync(join(folder, 'seed'), [RandomValue.TheJudgeLogicDraws, ...Array.from(RandomValue.theGameLogicSeed, word => word.toString(16))].join(' '))
}
/** The battle in TypeScript, from where `folder` has it */
function play(folder: string): string[] {
  loadIn(folder)
  const lines: string[] = [], logic = G.TheGameLogic!, facts = values.facts ? new Facts() : null
  const computers = Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => G.ThePlayerList!.getNthPlayer(i)!).filter(player => player.isSkirmishAIPlayer())
  for (;;) {
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    logic.UPDATE()
    const frame = logic.getFrame(), alive = computers.filter(player => !G.TheVictoryConditions!.hasSinglePlayerBeenDefeated(player)), isOver = alive.length < 2
    if (facts && frame % 30 === 0) {
      facts.look(computers)
      lines.push(`x ${frame} ${RandomValue.TheJudgeLogicDraws} ${sumOfThings().toString(16)}`)
    }
    if (facts && (frame % every === 0 || isOver)) lines.push(facts.say(computers))
    if (frame % every === 0 || isOver || frame >= last) for (const player of computers) lines.push(stands(player), ...values.long ? [has(player)] : [])
    if (isOver || frame >= last) return [...lines, `over ${JSON.stringify({ frame, alive: alive.map(player => player.getPlayerIndex()) })}`, `frame ${frame}: left ${alive.map(player => player.getSide()).join(' ')}.`]
  }
}
const env = { ...process.env, ZEROHOUR: game, GENERALS: join(game, 'ZH_Generals') }
/** Where the Rust engine's program lies. It is built once for all battles. */
let program = values.program
const theProgram = (): string => {
  const ask = (): string => execFileSync(join(import.meta.dirname, '../rust/x'), ['run', 'saves', 'where'], { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()
  return program ??= (ask(), ask())
}
const wordsFor = (folder: string, seed: string): string[] => [
  'battle', join(folder, 'begin.sav'), `beside=${join(folder, 'beside')}`, `seed=${readFileSync(join(folder, 'seed'), 'utf8')}`, `number=${seed}`, `last=${last}`, `every=${every}`, `steps=${values.steps}`,
  ...values.long ? ['long=yes'] : [], ...values.exact ? ['order=exact'] : [], ...values.facts ? ['facts=yes'] : [], ...values.scripts ? [`scripts=${values.scripts}`] : [],
]
const rust = (folder: string): string[] =>
  execFileSync(theProgram(), wordsFor(folder, values.seed), { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 28 }).trimEnd().split('\n')

GlobalDataFile.SHGetSpecialFolderPath = () => 'C:\\Documents'
G.TheVersion = new Version()
G.TheVersion.setVersion(1, 4, 0, 0, '', '', '', '')
/** Not read where nobody asks for them: that takes longer than a battle in Rust */
let maps: ReturnType<typeof rulesOf>['maps'] = []
const loads = (): void => { maps = rulesOf(game, false).maps }
/** Behind the slots, as in the settings of every game. A set is read with the rules. */
const behind = (): string => (values.optimized ? `R1:F${REPAIRS}:` : '') + (values.balance === undefined ? '' : listOfFile(values.balance))

const startOf = (map: number, sides: string[], levels: string, seed: number): string => {
  loads()
  const slots = [WATCHER, ...sides.map((side, i) => `C${levels[i % levels.length]},-1,${side},-1,-1`)]
  return `skirmish US=1;SR=0;SC=${values.cash};O=N;M=07maps/${maps[map]!.name};MC=0;MS=0;SD=${seed};C=100;S=${Array.from({ length: 8 }, (_, i) => slots[i] ?? 'X').join(':')}:${behind()};`
}

/** What a line says, by its words */
interface Line { side: string; numbers: Record<string, number> }
function parse(line: string): Line | null {
  const m = /^(\S+) \$(\d+) power (-?\d+)\/(-?\d+) houses (\d+) dozers (\d+) trucks (\d+) all (\d+) \(built (\d+) lost (\d+), units (\d+) lost (\d+)\) at (\d+)/.exec(line)
  if (!m) return null
  const names = ['money', 'power', 'used', 'houses', 'dozers', 'trucks', 'all', 'built', 'houses lost', 'trained', 'units lost', 'frame']
  return { side: m[1]!, numbers: Object.fromEntries(names.map((name, i) => [name, Number(m[i + 2])])) }
}
interface Battle { lines: Line[]; frame: number; left: string[] }
function battleOf(text: string): Battle {
  const all = text.split('\n'), end = /^frame (\d+): left ([^.]*)\./.exec(all.findLast(line => line.startsWith('frame ')) ?? '')
  if (!end) throw new Error(`a battle without an end:\n${text.slice(-2000)}`)
  return { lines: all.flatMap(line => parse(line) ?? []), frame: Number(end[1]), left: end[2]!.split(' ').filter(Boolean) }
}
/** How many minutes at most somebody has made and built nothing, though he was there and had the money for it. */
function longestPause({ lines }: Battle, side: number): number {
  const his = lines.filter((_, i) => i % 2 === side)
  let longest = 0, since = 0
  for (const [i, { numbers: now }] of his.entries()) {
    const before = his[since]!.numbers
    if (now.trained !== before.trained || now.built !== before.built || now.money! < 1000) since = i
    longest = Math.max(longest, now.frame! - his[since]!.numbers.frame!)
  }
  return longest / 1800
}
const average = (numbers: number[]): number => numbers.reduce((sum, n) => sum + n, 0) / Math.max(1, numbers.length)
/** Each battle is a process of its own. */
async function playMany(): Promise<void> {
  const [from, to = from] = values.many!.split('-').map(Number) as [number, number?]
  if (values.keep) return keepMany(from, to)
  loads()
  const small = maps.map((map, i) => ({ ...map, i })).filter(map => map.players === 2)
  const waiting = Array.from({ length: to! - from + 1 }, (_, i) => from + i), done: Record<string, Battle[]> = { TypeScript: [], Rust: [] }
  const one = async (number: number): Promise<void> => {
    const sides = `${2 + number % 3},${2 + Math.floor(number / 3) % 3}`, map = small[number % small.length]!.i
    const words = [import.meta.filename, game, '--map', `${map}`, '--sides', sides, '--levels', values.levels, '--seed', `${number}`, '--cash', values.cash, '--last', `${last}`, '--every', `${every}`, '--steps', values.steps, ...values.exact ? ['--exact'] : [], ...values.balance ? ['--balance', values.balance] : [], ...values.only ? ['--only', values.only] : []]
    const stopped = (error: { stderr?: string, message: string }): null => {
      const said = (error.stderr || error.message).split('\n'), at = said.findIndex(line => line.includes('panicked at'))
      console.log(`${number}: map ${map}, sides ${sides}, STOPPED: ${said.slice(Math.max(0, at), Math.max(0, at) + 3).join(' ').slice(0, 500)}`)
      return null
    }
    const answer = await promisify(execFile)(process.execPath, words, { maxBuffer: 1 << 28 }).catch(stopped)
    if (!answer) return
    const { stdout } = answer
    const [, ts, rs] = stdout.split(/^== .*\n/m)
    for (const [name, text] of [['TypeScript', ts], ['Rust', rs]] as const) {
      if (!text?.trim()) continue
      const battle = battleOf(text)
      done[name]!.push(battle)
      console.log(`${number}: map ${map}, sides ${sides}, ${name}: ${battle.left.length === 1 ? `${battle.left[0]} wins` : `nobody wins (${battle.left.join(' ')})`} at ${battle.frame}${[0, 1].map(side => longestPause(battle, side)).map((pause, side) => pause > 10 ? `, ${battle.lines[side]!.side} made nothing for ${pause} min` : '').join('')}`)
    }
  }
  await Promise.all(Array.from({ length: Number(values.jobs) }, async () => { for (let next = waiting.shift(); next !== undefined; next = waiting.shift()) await one(next) }))
  for (const [name, battles] of Object.entries(done)) {
    if (!battles.length) continue
    const won = battles.filter(battle => battle.left.length === 1), wins = new Map<string, number>()
    for (const { left } of won) wins.set(left[0]!, (wins.get(left[0]!) ?? 0) + 1)
    console.log(`\n${name}: ${battles.length} battles, ${won.length} won, after ${average(won.map(battle => battle.frame)).toFixed(0)} frames in the middle. ${[...wins].map(([side, n]) => `${side} ${n}`).join(', ')}`)
    const pauses = battles.flatMap(battle => [0, 1].map(side => longestPause(battle, side)))
    console.log(`  the longest time in which somebody with money made nothing: ${average(pauses).toFixed(1)} min in the middle, at most ${Math.max(...pauses)}, above 10 min for ${pauses.filter(it => it > 10).length} of ${pauses.length}`)
    const homeless = battles.filter(battle => battle.left.length > 1).map(battle => battle.lines.slice(-2).filter(line => line.numbers.houses === 0)).filter(lines => lines.length)
    console.log(`  not over though somebody had no building any more: ${homeless.length}, ${homeless.flat().map(line => `${line.side} with ${line.numbers.all} (${line.numbers.trucks} trucks)`).join(', ')}`)
    for (const minutes of [5, 10, 20, 30]) {
      const at = battles.flatMap(battle => battle.lines.filter(line => line.numbers.frame === minutes * 1800))
      if (at.length) console.log(`  after ${minutes} min (${at.length}): ${Object.keys(at[0]!.numbers).filter(key => key !== 'frame').map(key => `${key} ${average(at.map(line => line.numbers[key]!)).toFixed(1)}`).join(', ')}`)
      const sides = [...new Set(at.map(line => line.side))].sort().map(side => `${side} $${average(at.filter(line => line.side === side).map(line => line.numbers.money!)).toFixed(0)}`)
      if (at.length) console.log(`    by sides: ${sides.join(', ')}`)
    }
  }
}

/** Which map and which sides a battle has: in K * K battles every side meets every other one and itself once from both places, and on another map in the next K * K. */
function dealt(number: number): { map: string, sides: string } {
  const among = (values.among ?? '2,3,4').split(','), on = (values.maps ?? values.map).split(','), [k, a, round] = [among.length, number % among.length, Math.floor(number / among.length)]
  return { map: on[(number + round + Math.floor(round / k)) % on.length]!, sides: `${among[a]},${among[(a + 1 + round) % k]}` }
}
/** All battles with what each has done, in files. Each is a process of its own. */
async function keepMany(from: number, to: number): Promise<void> {
  const keep = resolve(values.keep!), names = { ts: 'ts', rust: values.as }, engines = (['ts', 'rust'] as const).filter(it => !values.only || values.only === it)
  for (const name of ['begin', ...engines.map(it => names[it])]) mkdirSync(join(keep, name), { recursive: true })
  if (engines.includes('rust')) theProgram()
  const waiting = Array.from({ length: to - from + 1 }, (_, i) => from + i)
  const one = async (number: number): Promise<void> => {
    const { map, sides } = dealt(number), begin = join(keep, 'begin', `${number}`), began = performance.now()
    const wanted = engines.filter(it => !existsSync(join(keep, names[it], `${number}.txt`)))
    const write = (engine: 'ts' | 'rust', text: string): void => {
      const path = join(keep, names[engine], `${number}.txt`)
      writeFileSync(`${path}.new`, `# ${number}: map ${map}, sides ${sides}, levels ${values.levels}\n${text}`)
      renameSync(`${path}.new`, path)
      console.log(`${number}: ${engine}, map ${map}, sides ${sides}: ${/^frame .*?\./m.exec(text)?.[0]} ${((performance.now() - began) / 1000).toFixed(0)} s`)
    }
    if (!wanted.length) return
    const again = async (...more: string[]): Promise<string> => {
      const words = [import.meta.filename, game, '--map', map, '--sides', sides, '--levels', values.levels, '--seed', `${number}`, '--cash', values.cash, '--last', `${last}`, '--every', `${every}`, '--facts', '--begin', begin, ...values.optimized ? ['--optimized'] : [], ...values.balance ? ['--balance', values.balance] : [], ...more]
      return (await promisify(execFile)(process.execPath, words, { maxBuffer: 1 << 28 })).stdout
    }
    if (!existsSync(join(begin, 'seed'))) {
      mkdirSync(begin, { recursive: true })
      await again('--only', 'begin')
      await again('--only', 'load')
    }
    if (wanted.includes('ts')) write('ts', await again('--only', 'ts'))
    if (wanted.includes('rust')) write('rust', (await promisify(execFile)(theProgram(), [...wordsFor(begin, `${number}`), 'facts=yes'], { env, maxBuffer: 1 << 28 })).stdout)
  }
  const safe = (number: number): Promise<void> => one(number).catch((error: { stderr?: string, message: string }) => { console.log(`${number}: STOPPED ${(error.stderr || error.message).slice(0, 800)}`) })
  await Promise.all(Array.from({ length: Number(values.jobs) }, async () => { for (let next = waiting.shift(); next !== undefined; next = waiting.shift()) await safe(next) }))
}

const folder = values.begin ?? mkdtempSync(join(tmpdir(), 'rustbattle-'))
try {
  if (values.many) await playMany()
  else if (values.begin) {
    if (values.only !== 'begin') loads()
    if (values.only === 'begin') beginIn(folder, startOf(Number(values.map), values.sides.split(','), values.levels, Number(values.seed)))
    else if (values.only === 'load') loadIn(folder)
    else console.log(play(folder).join('\n'))
  } else {
    beginIn(folder, startOf(Number(values.map), values.sides.split(','), values.levels, Number(values.seed)))
    const ts = execFileSync(process.execPath, [import.meta.filename, ...process.argv.slice(2), '--begin', folder, '--only', values.only === 'rust' ? 'load' : 'ts'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 1 << 28 })
    console.log(`== TypeScript\n${ts}== Rust\n${values.only === 'ts' ? '' : rust(folder).join('\n')}`)
  }
} finally {
  if (!values.begin) rmSync(folder, { recursive: true })
}
