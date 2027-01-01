/**
 * Whole battles of computer players, each side against each, to see whether two engines or two rates of steps give the same game: who wins, how long it takes, what is built, earned and lost. No battle is like another, so they are compared as a whole, with the doubt that so many leave.
 *
 *   node judge/seconds/battles.ts <folder of Zero Hour, with Generals in ZH_Generals> --games 0-199 --to FILE [--at-once 4]     each game a line of JSON; a file that is there is gone on with
 *   node judge/seconds/battles.ts --compare FILE,FILE
 *   node judge/seconds/battles.ts --table FILE,FILE,FILE,FILE --to docs/seconds.md       the original, Rust by the rules Original, by Optimized, and with 60 steps: each beside the one before it
 *
 * --map NAME       the folder of a map for two. On the very smallest some computers hardly build, by the original's rules too, so it is not the one that is taken without this word
 * --minutes 30     so long a battle goes at most: then whoever has destroyed more has won
 * --level 2        0 easy, 1 medium, 2 hard
 * --optimized      by the rules Optimized, in the engine in TypeScript as far as it has them
 * --generals       the first game: <folder> is that of Generals
 * --engine "PROGRAM WORDS" --rate 60 --rules optimized      another engine: a program that is given `battle NAME SEED SECONDS SETTINGS`, the settings as they stand in the head of a recording, and says behind `battle NAME SEED`, up to `end`, `T over WINNER` (1, 2 or 0) and `T score PLAYER WHAT NUMBER` for each of the words in WHAT
 *
 * Game n is the same pair of sides with the same seed in every engine. The sides change places from one round to the next.
 */
import { execFile } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs, promisify } from 'node:util'
import { G, NAMEKEY, REPAIRS } from '../../src/engine/all.ts'
import { start } from '../start.ts'
import { factions } from './kinds.ts'
import { ask } from './program.ts'
import { openEngine } from './typescript.ts'

const WHAT = ['earned', 'spent', 'units', 'buildings', 'unitsLost', 'buildingsLost'] as const
type Score = Record<(typeof WHAT)[number], number>
interface Battle { game: number; sides: [string, string]; /** 0 and 1, or -1 for nobody */ winner: number; seconds: number; isOver: boolean; scores: [Score, Score] }

const { values, positionals: [folder] } = parseArgs({
  allowPositionals: true,
  options: {
    games: { type: 'string', default: '0-77' }, to: { type: 'string' }, map: { type: 'string', default: 'tournament desert' }, minutes: { type: 'string', default: '30' }, level: { type: 'string', default: '2' }, optimized: { type: 'boolean', default: false }, generals: { type: 'boolean', default: false },
    'at-once': { type: 'string', default: '4' }, one: { type: 'string' }, engine: { type: 'string' }, rate: { type: 'string', default: '30' }, rules: { type: 'string', default: 'original' }, compare: { type: 'string' }, table: { type: 'string' },
  },
})
const read = (path: string): Battle[] => readFileSync(path, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line) as Battle)

if (values.compare) {
  const [here, there] = values.compare.split(',').map(read) as [Battle[], Battle[]]
  compare(inBoth(here, there), inBoth(there, here))
} else if (values.table) {
  writeTable(values.to!, values.table.split(',').map(read))
} else if (!folder) throw new Error('usage: node judge/seconds/battles.ts <folder of Zero Hour> --games 0-199 --to FILE | --compare FILE,FILE')
else if (values.one !== undefined) {
  console.log(JSON.stringify(play(folder, Number(values.one))))
  process.exit()
} else {
  if (!values.to) throw new Error('--to says where the battles are kept')
  const [from = 0, to = from] = values.games.split('-').map(Number), done = new Set(existsSync(values.to) ? read(values.to).map(({ game }) => game) : []), left = Array.from({ length: to - from + 1 }, (_, i) => from + i).filter(game => !done.has(game))
  await Promise.all(Array.from({ length: Number(values['at-once']) }, async () => {
    for (let game = left.shift(); game !== undefined; game = left.shift()) {
      try {
        const { stdout } = await promisify(execFile)(process.execPath, [...process.execArgv, ...process.argv.slice(1), '--one', String(game)], { maxBuffer: 2 ** 28 }), line = stdout.split('\n').find(line => line.startsWith('{"game"'))!
        appendFileSync(values.to!, `${line}\n`)
        const { sides, winner, seconds } = JSON.parse(line) as Battle
        console.log(`${game}: ${sides.join(' against ')}: ${winner < 0 ? 'nobody' : sides[winner]} wins after ${(seconds / 60).toFixed(1)} minutes`)
      } catch (error) {
        console.log(`${game} has broken off: ${String((error as { stderr?: string }).stderr ?? error).split('\n').filter(line => /Error:|panicked/.test(line))[0] ?? String(error)}`)
      }
    }
  }))
}

/** Which two play game n: all pairs in turn, each side also against itself, and in the next round with their places changed. */
function pairOf(game: number, sides: readonly string[]): [string, string] {
  const pairs = sides.flatMap((one, i) => sides.slice(i).map(other => [one, other] as [string, string])), pair = pairs[game % pairs.length]!
  return Math.floor(game / pairs.length) % 2 ? [pair[1], pair[0]] : pair
}

function play(folder: string, game: number): Battle {
  openEngine(folder, values.generals, [])
  const sides = pairOf(game, factions().map(({ name }) => name)), seed = game * 7919 + 13, last = Number(values.minutes) * 60
  const scores: [Score, Score] = [0, 1].map(() => Object.fromEntries(WHAT.map(what => [what, 0]))) as [Score, Score]
  const level = ['CE', 'CM', 'CH'][Number(values.level)]!, slots = sides.map((side, i) => `${level},${i},${G.ThePlayerTemplateStore!.getTemplateNumByName(side)},${i},-1`)
  const settings = `${values.generals ? '' : 'US=1;SR=0;SC=10000;O=N;'}M=07maps/${values.map};MC=0;MS=0;SD=${seed};C=100;S=${slots.join(':')}:X:X:X:X:X:X:${values.optimized || values.rules === 'optimized' ? `R1:F${REPAIRS}:` : ''};`
  if (values.engine) {
    const { answers, ended } = ask(values.engine, `battle ${game} ${seed} ${last} ${settings}\n`, { rate: Number(values.rate), rules: values.rules, isGenerals: values.generals, game: folder })
    const [lines] = answers.values()
    if (!lines) throw new Error(ended)
    for (const [, verb, player, what, number] of lines) if (verb === 'score') scores[(player as number) - 1]![what as 'units'] = number as number
    const over = lines.find(([, verb]) => verb === 'over')
    return { game, sides, scores, winner: over ? (over[2] as number) - 1 : byHarm(scores), seconds: over?.[0] ?? last, isOver: over !== undefined }
  }
  start(`skirmish ${settings}`)
  const step = (): void => {
    G.TheGameClient!.updateHeadless()
    G.TheMessageStream!.propagateMessages()
    G.TheGameLogic!.UPDATE()
  }
  do step(); while (!G.TheGameLogic!.isInGame() || G.TheGameLogic!.getFrame() < 10)
  const players = [0, 1].map(i => G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${i}`))!)
  let lost = [false, false]
  const count = (): void => players.forEach((player, i) => {
    const score = player.getScoreKeeper()!
    Object.assign(scores[i]!, { earned: score.getTotalMoneyEarned(), spent: score.m_totalMoneySpent, units: score.getTotalUnitsBuilt(), buildings: score.getTotalBuildingsBuilt(), unitsLost: score.getTotalUnitsLost(), buildingsLost: score.getTotalBuildingsLost() } satisfies Score)
  })
  while (G.TheGameLogic!.isInGame() && G.TheGameLogic!.getFrame() < last * 30 && !lost.some(Boolean)) {
    step()
    if (!G.TheGameLogic!.isInGame()) break
    lost = players.map(player => G.TheVictoryConditions!.hasSinglePlayerBeenDefeated(player))
    if (G.TheGameLogic!.getFrame() % 300 === 0 || lost.some(Boolean)) count()
  }
  const isOver = lost.some(Boolean)
  return { game, sides, scores, winner: lost[0] && lost[1] ? -1 : isOver ? lost.indexOf(false) : byHarm(scores), seconds: G.TheGameLogic!.getFrame() / 30, isOver }
}
/** Of a battle that does not end: who has lost less. */
function byHarm([a, b]: [Score, Score]): number {
  const of = ({ unitsLost, buildingsLost }: Score): number => unitsLost + 3 * buildingsLost
  return of(a) === of(b) ? -1 : of(a) < of(b) ? 0 : 1
}

/** So many standard errors lie between two means, by how much the numbers of both lists spread together: a few battles that all end the same say little of how they spread. Beyond 3 it is hardly chance. */
function between(a: readonly number[], b: readonly number[]): { a: number; b: number; sigma: number; doubt: number } {
  const mean = (list: readonly number[]): number => list.reduce((sum, n) => sum + n, 0) / Math.max(1, list.length), [x, y] = [mean(a), mean(b)]
  const squares = (list: readonly number[], middle: number): number => list.reduce((sum, n) => sum + (n - middle) ** 2, 0)
  const spread = (squares(a, x) + squares(b, y)) / Math.max(1, a.length + b.length - 2), error = Math.sqrt(spread * (1 / Math.max(1, a.length) + 1 / Math.max(1, b.length)))
  return { a: x, b: y, sigma: error ? (y - x) / error : x === y ? 0 : Infinity, doubt: 2 * error }
}
interface Row { name: string; /** Which side, for how often it wins */ side?: string; a: number; b: number; sigma: number; doubt: number }
function rowsOf(here: readonly Battle[], there: readonly Battle[]): Row[] {
  const sides = [...new Set(here.flatMap(({ sides }) => sides))], minute = (what: keyof Score) => ({ scores, seconds }: Battle): number[] => scores.map(score => 60 * score[what] / seconds)
  const firstWins = (all: readonly Battle[]): number[] => all.filter(({ winner }) => winner >= 0).map(({ winner }) => 100 * Number(winner === 0))
  const wins = (all: readonly Battle[], side: string): number[] => all.filter(({ sides: [a, b], winner }) => a !== b && winner >= 0 && (a === side || b === side)).map(({ sides, winner }) => 100 * Number(sides[winner] === side))
  const row = (name: string, of: (all: readonly Battle[]) => number[], side?: string): Row => ({ name, ...(side ? { side } : {}), ...between(of(here), of(there)) })
  return [
    row('ends within the time, of 100', all => all.map(({ isOver }) => 100 * Number(isOver))), row('minutes', all => all.map(({ seconds }) => seconds / 60)), row('the first one wins, of 100', firstWins),
    ...WHAT.map(what => row(what, all => all.flatMap(({ scores }) => scores.map(score => score[what])))),
    // What goes by the minute says more than what there is at the end, which goes with how long it was.
    ...WHAT.map(what => row(`${what} a minute`, all => all.flatMap(minute(what)))), ...sides.map(side => row(`${side} wins, of 100`, all => wins(all, side), side)),
  ]
}
/** Those that both have played: then the sides are the same. */
function inBoth(one: readonly Battle[], other: readonly Battle[]): Battle[] { return one.filter(({ game }) => other.some(battle => battle.game === game)) }

function compare(here: readonly Battle[], there: readonly Battle[]): void {
  const results = rowsOf(here, there), far = results.filter(({ sigma }) => Math.abs(sigma) > 3)
  console.log(`${here.length} battles here, ${there.length} there. ${far.length === 0 ? 'Nothing differs by more than chance' : `${far.length} of ${results.length} differ by more than chance`}: ${results.filter(({ sigma }) => Math.abs(sigma) > 2).length} of ${results.length} lie beyond two standard errors, where chance alone puts ${(0.046 * results.length).toFixed(1)}`)
  console.log(`${'here'.padStart(44)}${'there'.padStart(10)}${'doubt'.padStart(10)}`)
  for (const { name, a, b, sigma, doubt } of results) console.log(`${name.padEnd(34)}${a.toFixed(1).padStart(10)}${b.toFixed(1).padStart(10)}${`± ${doubt.toFixed(1)}`.padStart(10)}${Math.abs(sigma) > 3 ? '  DIFFERENT' : Math.abs(sigma) > 2 ? '  ?' : ''}`)
}

/** The table of the document, which names nobody: each list of battles beside the one before it, since one thing is changed from each to the next. */
function writeTable(path: string, lists: readonly Battle[][]): void {
  const COLUMNS = ['Original in TypeScript', 'Original in Rust', 'Optimized in Rust', 'the same with 60 steps'], BEGIN = '<!-- judge/seconds/battles.ts --table writes from here -->', END = '<!-- battles to here -->'
  const SHARES = ['ends within the time, of 100', 'minutes', 'the first one wins, of 100'], SAYS = ['Of 100 battles end within 30 minutes', 'Minutes', 'Of 100 the one in the first place wins']
  const MINUTES = WHAT.map(what => `${what} a minute`), ALSO = ['Earned a minute', 'Spent a minute', 'Units built a minute', 'Buildings built a minute', 'Units lost a minute', 'Buildings lost a minute']
  const pairs = lists.slice(1).map((list, i) => rowsOf(inBoth(lists[i]!, list), inBoth(list, lists[i]!))), own = rowsOf(lists[0]!, lists[0]!), rowOf = (rows: readonly Row[], name: string): Row => rows.find(row => row.name === name)!
  const show = ({ b, doubt, sigma }: Row, part: number): string => `${(b * part).toFixed(0)} ± ${(doubt * part).toFixed(0)}${Math.abs(sigma) > 3 ? ' **differs**' : ''}`
  const lines = [
    `| | ${COLUMNS.slice(0, lists.length).join(' | ')} |`, `|---|${lists.map(() => '---:|').join('')}`, `| Battles | ${lists.map(({ length }) => length).join(' | ')} |`,
    ...SHARES.map((name, i) => `| ${SAYS[i]} | ${[rowOf(own, name).a.toFixed(0), ...pairs.map(rows => show(rowOf(rows, name), 1))].join(' | ')} |`),
    // No amounts of the game: each as a share of the first column.
    ...MINUTES.map((name, i) => `| ${ALSO[i]} | ${['100 of 100', ...pairs.map(rows => show(rowOf(rows, name), 100 / rowOf(own, name).a))].join(' | ')} |`),
    `| The side whose share of wins changes most, in standard errors | | ${pairs.map(rows => Math.max(...rows.filter(({ side }) => side).map(({ sigma }) => Math.abs(sigma))).toFixed(1)).join(' | ')} |`,
  ]
  const [before, rest] = readFileSync(path, 'utf8').split(BEGIN)
  if (rest === undefined) throw new Error(`${path} has no place for the table: ${BEGIN}`)
  writeFileSync(path, `${before}${BEGIN}\n\n${lines.join('\n')}\n\n${END}${rest.split(END)[1]}`)
}
