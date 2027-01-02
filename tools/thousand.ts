/**
 * Of a thousand matches with others, in how many was anybody out of step, or ended it for a cause of ours? One number, each night.
 *
 *   node tools/thousand.ts FOLDER --night 2027-01-02 --matches 1-40 [--until 07:00] [--side 3] [--memory 12.5]     plays them, as many side by side as this machine bears, and with so many GB at most
 *   node tools/thousand.ts FOLDER --again 2027-01-02/17                                             one of them once more, and what was wrong in it. Or --again FILE: the match.json of a bad one, which also fits when the mixture has changed since
 *   node tools/thousand.ts FOLDER --plant [--only 'one machine']                                     puts faults into matches, and each has to be found and called by its name
 *   node tools/thousand.ts --sum FILE... [--table FILE.tsv]                                         what the nights of several machines come to, in one line
 *   node tools/thousand.ts --list 2027-01-02/1-40                                                   only says what they are
 *
 * FOLDER holds Zero Hour, and Generals in ZH_Generals. Linux alone, with sudo (tools/netns.ts). Everything about a match follows from its night and its number: tools/thousand/mixture.ts.
 * --serve 9400 lets others have players on this machine, and --peer 9401 is the end of a tunnel to one that does (tools/thousand/away.ts, AWAY_KEY): then in some of the matches somebody sits there, at another processor.
 * --program FILE is rust/host, built before. Without it this builds it when the first match comes that one machine plays.
 * --games 5 keeps the game of the first player of each fifth good match, for judge/rustways.ts: other processors have to come to the same sums, one of an ARM too.
 * What somebody has met with in it, and why, says tools/thousand/verdict.ts. In --out, build/thousand, lies a line for each match, and for each bad one what it takes to play it again: all its orders, and the game of
 * each player for `rust/x run line again FILE`.
 */
import { appendFileSync, copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, loadavg } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { askPeer, keyHere, processorHere, serve, TUNNEL } from './thousand/away.ts'
import { haveEngine } from './thousand/engine.ts'
import { type Played, playMatch, useProgram } from './thousand/play.ts'
import { awayMatchOf, describe, type Match, matchOf, megabytesFor } from './thousand/mixture.ts'
import { type Line, oneLine, table } from './thousand/sum.ts'
import { trimOthers } from './thousand/trim.ts'
import { judge } from './thousand/verdict.ts'

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  night: { type: 'string', default: new Date().toISOString().slice(0, 10) }, matches: { type: 'string', default: '1-10' }, until: { type: 'string' }, side: { type: 'string', default: '0' }, again: { type: 'string' }, plant: { type: 'boolean', default: false }, sum: { type: 'boolean', default: false }, table: { type: 'string' },
  list: { type: 'string' }, serve: { type: 'string' }, peer: { type: 'string' }, 'all-away': { type: 'boolean', default: false }, games: { type: 'string', default: '0' }, program: { type: 'string' }, memory: { type: 'string', default: '12.5' }, out: { type: 'string', default: 'build/thousand' }, only: { type: 'string' },
} })
const numbersIn = (text: string): number[] => text.split(',').flatMap(part => {
  const [from, to = from] = part.split('-').map(Number) as [number, number?]
  return Array.from({ length: to! - from + 1 }, (_, i) => from + i)
})
const sleep = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms))

if (values.list) {
  const [night, numbers] = values.list.split('/') as [string, string]
  for (const number of numbersIn(numbers)) console.log(`${number}\t${describe(matchOf(night, number))}`)
  process.exit()
}
if (values.sum) {
  const lines = positionals.flatMap(file => readFileSync(file, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line) as Line))
  if (values.table) writeFileSync(values.table, table(lines))
  console.log(oneLine(lines))
  process.exit()
}
const [given] = positionals
if (!given) throw new Error('usage: node tools/thousand.ts FOLDER --night 2027-01-02 --matches 1-40, see the head of this file')
const folder = resolve(given), out = resolve(values.out), file = join(out, 'lines.jsonl')
mkdirSync(out, { recursive: true })
haveEngine()
if (!trimOthers()) console.warn('Without a compiler for C here each player needs twice the memory.')

/** Plays it, judges it, and keeps what there is of it when it was bad. */
async function play(match: Match, planted: readonly string[] = []): Promise<Line> {
  const peer = values.peer && match.away !== null ? await askPeer(Number(values.peer), keyHere()) : null
  const log = join(out, `${match.number}.log`), { facts: here, kept, seconds, memory }: Played = await playMatch(folder, match, log, peer ? [...planted, '--away', `${match.away}:${values.peer}`] : planted)
  const facts = { ...here, load: Math.max(here.load, peer?.load ?? 0) }, { faults, spoilt } = judge(match, facts), stood = facts.happened.filter(({ what }) => what === TUNNEL)
  const line: Line = { night: match.night, number: match.number, way: match.way, what: [describe(match), ...stood.map(({ frame, seconds }) => `THE TUNNEL STOOD for ${seconds.toFixed(1)} s from second ${Math.round(frame / 30)} on`)].join('; '), faults, spoilt, seconds: Math.round(seconds), memory, load: facts.load, late: facts.hosted?.sent.filter(({ all, counted }) => counted < all), processors: [processorHere(), ...(peer ? [peer.processor] : [])], at: new Date().toISOString() }
  const place = join(out, 'bad', `${match.night}-${match.number}`)
  rmSync(place, { recursive: true, force: true })
  if (faults.length > 0 || spoilt) {
    mkdirSync(place, { recursive: true })
    writeFileSync(join(place, 'match.json'), JSON.stringify({ match, line, facts }, null, 1))
    renameSync(log, join(place, 'log'))
    if (existsSync(kept)) cpSync(kept, place, { recursive: true })
    if (existsSync(`${kept}.json`)) copyFileSync(`${kept}.json`, join(place, 'result.json'))
  } else {
    rmSync(log)
    // Whoever has gone on from the state of another machine has no orders from before, and nobody can play his game again.
    const whole = match.players.findIndex((_, i) => !facts.tookStates.some(({ who }) => who === i)), game = join(kept, `${whole}.game`)
    if (Number(values.games) > 0 && match.number % Number(values.games) === 0 && existsSync(game)) {
      mkdirSync(join(out, 'games'), { recursive: true })
      copyFileSync(game, join(out, 'games', `${match.night}-${match.number}.game`))
    }
  }
  rmSync(kept, { recursive: true, force: true })
  rmSync(`${kept}.json`, { force: true })
  appendFileSync(file, `${JSON.stringify(line)}\n`)
  console.log(`${line.at.slice(11, 19)}Z ${match.night}/${match.number}\t${line.seconds} s\t${faults.length === 0 ? 'good' : `${spoilt ? `NOT COUNTED (${spoilt}): ` : ''}${faults.map(({ cause, name, isHealed, isSeen, text }) => `${cause.toUpperCase()}${cause === 'out of step' ? ` (${isHealed ? 'healed' : 'not healed'}, ${isSeen ? 'seen' : 'seen by nobody'})` : ''}: ${name}: ${text}`).join(' | ')}`}\t${line.what}`)
  return line
}

/** Megabytes that nobody has. */
const freeMemory = (): number => Number(/MemAvailable:\s+(\d+)/.exec(readFileSync('/proc/meminfo', 'utf8'))![1]) / 1024
/** So long a match needs until it has all of its memory, in milliseconds. So much stays free. */
const GROWS = 90_000, SPARE = 1500
/** Seconds from the command until the first frame, and from the last one until it is judged. */
const AROUND = 120
/** So long the first one that waits lets smaller ones go before it, in milliseconds. Else those of eight would be left over, and the night would be one of small rooms. */
const PATIENCE = 60_000
/** Without --until somebody waits for the end: when for so long nothing runs and nothing has room, those that are left are not played. */
const STARVED = 5 * 60_000
/** Whoever serves others as well has their players here in the place of his own. */
const needs = (match: Match): number => megabytesFor(match, values.peer !== undefined && values.serve === undefined)
async function playAll(numbers: readonly number[]): Promise<Line[]> {
  const waiting = numbers.map(number => (values['all-away'] ? awayMatchOf : matchOf)(values.night, number)), running = new Map<Match, number>(), lines: Line[] = [], most = Number(values.side) || Infinity, limit = 1000 * Number(values.memory)
  const end = values.until ? endsAt(values.until) : Infinity
  let firstSince = Date.now(), busyAt = firstSince
  for (;;) {
    const now = Date.now()
    for (let i = waiting.length - 1; i >= 0; i--) if (now + 1000 * (waiting[i]!.endsAt + AROUND) > end) waiting.splice(i, 1)
    if (waiting.length === 0 && running.size === 0) return lines
    if (running.size > 0) busyAt = now
    if (end === Infinity && now - busyAt > STARVED) {
      for (const match of waiting.splice(0)) console.log(`${match.night}/${match.number}\tNOT PLAYED: it needs ${needs(match) + SPARE} MB here, and ${Math.round(freeMemory())} are free\t${describe(match)}`)
      continue
    }
    const growing = [...running].reduce((sum, [match, since]) => sum + needs(match) * Math.max(0, 1 - (now - since) / GROWS), 0), own = [...running.keys()].reduce((sum, match) => sum + needs(match), 0)
    const fits = (match: Match): boolean => needs(match) < freeMemory() - growing - SPARE && (running.size === 0 || own + needs(match) < limit)
    // Only when it would have room as soon as ours are over: what others need on this machine nobody can wait for.
    const isHeld = now - firstSince > PATIENCE && waiting[0] !== undefined && needs(waiting[0]) < freeMemory() + own - SPARE
    const isCalm = running.size === 0 || (running.size < most && loadavg()[0]! < availableParallelism() * 1.25), next = isCalm ? (isHeld ? waiting.slice(0, 1) : waiting).findIndex(fits) : -1
    if (next >= 0) {
      const [match] = waiting.splice(next, 1) as [Match]
      if (next === 0) firstSince = now
      running.set(match, now)
      void play(match).then(line => lines.push(line), error => console.error(`${match.night}/${match.number}: ${String(error)}`)).finally(() => running.delete(match))
    }
    await sleep(next >= 0 ? 4000 : 1000)
  }
}
/** "07:00", today or tomorrow */
function endsAt(time: string): number {
  const at = new Date()
  at.setUTCHours(...time.split(':').map(Number) as [number, number], 0, 0)
  return at.getTime() + (at.getTime() < Date.now() ? 86_400_000 : 0)
}

if (values.program) useProgram(values.program)
const others = values.serve ? serve(Number(values.serve), folder, keyHere()) : null
if (values.again) {
  const [night, number] = values.again.split('/') as [string, string], match = existsSync(values.again) ? (JSON.parse(readFileSync(values.again, 'utf8')) as { match: Match }).match : matchOf(night, Number(number))
  process.exitCode = Number((await play(match)).faults.length > 0)
} else if (values.plant) {
  const { plants } = await import('./thousand/plants.ts')
  process.exitCode = Number(!(await plants(play, values.only)))
} else {
  const lines = await playAll(numbersIn(values.matches))
  await others?.last()
  console.log(oneLine(lines))
  process.exitCode = Number(lines.some(({ faults, spoilt }) => faults.length > 0 && !spoilt))
}
process.exit()
