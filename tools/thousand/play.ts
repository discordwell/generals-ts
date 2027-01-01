// How a match of the nightly thousand is played: by tools/netrobot.ts, in a program of its own. Here it is read what came of it.

import { execFile, spawn } from 'node:child_process'
import { existsSync, mkdirSync, openSync, readFileSync, renameSync } from 'node:fs'
import { availableParallelism, loadavg } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import type { Result } from '../netrobot.ts'
import type { Match } from './mixture.ts'
import type { Apart, Facts } from './verdict.ts'

const root = resolve(import.meta.dirname, '../..')
/** Seconds of the game after which it is over at the latest, when those who were to give up have done so. */
const MOST_LATE = 40
const FRAMES = 30
/** Seconds beyond the end that was meant, after which nobody waits any more. */
const LONGEST = 400
/** Frames between two looks at the whole state. Whoever parts stays so for twenty at least, until the relay has the sums. The engine in TypeScript stops a moment for it. */
const EVERY = { rust: 5, typescript: 150 }

export const nameOf = ({ night, number }: Match): string => `thousand-${night}-${number}`.replace(/\W+/g, '-')
/** The words behind tools/netrobot.ts and the folder of the game. `planted`: more of them, for a fault that has to be found. */
export function wordsFor(match: Match, planted: readonly string[] = []): string[] {
  const { players, computers, map, teams, sides, cash, pro, set, seed, endsAt, givesUp, troubles, isOptimized, isTypeScript } = match
  return [
    '--name', nameOf(match), '--lines', players.map(({ line }) => line).join(','), '--in', [...players.map(({ place }) => place), 'node'].join(','), '--rust', isTypeScript ? '0' : [...players.map(({ threads }) => threads), 1].join(','), '--chips', players.map(({ chips }) => chips).join(','),
    '--computers', String(computers), '--map', String(map), '--sides', sides, '--cash', String(cash), '--seed', String(seed), '--seconds', String(endsAt + MOST_LATE), '--ends', givesUp.map((who, i) => `${who}:${endsAt + i}`).join(','), '--patience', '600',
    '--every', String(isTypeScript ? EVERY.typescript : EVERY.rust), '--keep', ...(teams ? ['--team', teams] : []), ...(pro ? ['--pro', pro] : []), ...(set ? ['--set', String(set)] : []), ...(isOptimized ? ['--large'] : []), ...(isTypeScript || match.way !== 'each' ? [] : ['--free', `--called=${players.flatMap(({ isCalled }, i) => (isCalled ? [i] : [])).join(',')}`]), ...Object.entries(troubles).flatMap(([name, text]) => [`--${name}`, text]), ...planted,
  ]
}

export interface Played {
  facts: Facts
  /** What is there of it: the orders, the game of each player as `rust/x run line again` plays it once more, and what was said. */
  kept: string
  seconds: number
  /** Megabytes of each player in the worst minute */
  memory: number[]
}

/** `log`: a file for all that is said. */
export async function playMatch(folder: string, match: Match, log: string, planted: readonly string[] = []): Promise<Played> {
  const words = [...wordsFor(match, planted), ...(match.way === 'machine' ? ['--hosted', await (program ??= build(folder, 'run', 'host', 'where'))] : match.way === 'page' ? ['--hosted', 'pages'] : [])]
  if (match.way === 'page') await (hostPage ??= buildHostPage(folder))
  const out = openSync(log, 'w'), began = performance.now(), kept = join(root, 'build/netrobot', nameOf(match)), file = `${kept}.json`
  const child = spawn(process.execPath, [join(root, 'tools/netrobot.ts'), folder, ...words], { cwd: root, stdio: ['ignore', out, out] })
  const loads: number[] = [], look = setInterval(() => loads.push(loadavg()[0]! / availableParallelism()), 5000), limit = setTimeout(() => child.kill('SIGTERM'), 1000 * (match.endsAt + LONGEST))
  const code = await new Promise<number | null>(done => child.on('exit', done))
  clearTimeout(limit)
  clearInterval(look)
  const seconds = (performance.now() - began) / 1000, result = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) as Result : null
  return { facts: result ? factsOf(result, match) : neverJudged(match, code, readFileSync(log, 'utf8'), loads.reduce((sum, load) => sum + load, 0) / loads.length || 0), kept, seconds, memory: result ? result.players.map((_, i) => Math.max(0, ...(result.minutes ?? []).map(({ memory }) => memory[i] ?? 0))) : [] }
}

let program: Promise<string> | null = null, hostPage: Promise<void> | null = null
/** rust/host, built before, which plays for all. */
export const useProgram = (file: string): void => void (program = Promise.resolve(resolve(file)))
/** What is built once, and the last line of it. Meanwhile players of others go on here (away.ts), so nobody waits for it in this program. */
const build = async (folder: string, ...words: string[]): Promise<string> =>
  (await promisify(execFile)(join(root, 'rust/x'), words, { env: { ...process.env, FAST: '1', ZEROHOUR: folder, GENERALS: join(folder, 'ZH_Generals') } })).stdout.trim().split('\n').at(-1)!

/** rust/hostpage for tools/netrobot.ts. It may not lie where rust/x puts it: whole pages would take it for their engine, and have another one than the rest of the room. */
async function buildHostPage(folder: string): Promise<void> {
  const files = ['hostpage.wasm', 'hostpage-threads.wasm'], place = join(root, 'build/rust-host')
  if (files.every(file => existsSync(join(place, file)))) return
  await build(folder, 'wasm', 'hostpage')
  mkdirSync(place, { recursive: true })
  for (const file of files) renameSync(join(root, 'build/rust', file), join(place, file))
}

const nothing: Omit<Facts, 'players' | 'ends'> = { apart: [], partings: [], heardDiffers: [], tookStates: [], otherOrders: [], wrongSums: [], silent: [], engines: [], closedLines: [], changes: [], others: [], hosted: null, endsAt: 0, happened: [], stalls: [], load: 0 }
/** The robots themselves have given up, or the match was not over after all that time. */
const neverJudged = (match: Match, code: number | null, said: string, load: number): Facts => ({
  ...nothing, load, ends: code === null ? [] : [`the match has not begun, or its tool has ended with ${code}: ${said.slice(-3000)}`], players: match.players.map(() => ({ isWatching: false, isGone: false, hasScore: null, hereAt: null, stood: [] })),
})

export function factsOf(result: Result, match: Match): Facts {
  const { players, different, partings = [], ends = [], apart = [], otherOrders = [], wrongSums = [], silent = [], tookStates = [], heardDiffers = [], closedLines = [], engines = [], happened = [], machineSaid, anew = [], sent = [], scores = [], stalls = [], load = 0 } = result
  const reports = players.map(({ report }) => report), since = reports.find(report => report)?.since ?? 0
  // The engine in TypeScript writes down each field, and the first that is another one stands there as a text.
  const byText = different.flatMap((text): Apart[] => {
    const [, who, frame] = /^(\d+) from \d+ in frame (\d+)/.exec(text) ?? []
    return who ? [{ who: Number(who), from: Number(frame), to: Infinity, isToTheEnd: true, isTwice: false, parts: text }] : []
  })
  // Rules that go by themselves are some frames farther when the page hears of the end.
  const isKnown = (text: string): boolean => /^\d+ (is another one than|from) \d+ |^in the second game|^the relay has told|^no end|^the program of/.test(text) || (text.startsWith('the game is over for them') && (match.players.some(({ isCalled }) => !isCalled) || reports.some(report => !report || report.over === null)))
  const whole = reports.find((report, i) => report && !tookStates.some(({ who }) => who === i)) ?? reports.find(report => report)
  return {
    apart: [...apart, ...byText], partings, heardDiffers, tookStates, otherOrders, wrongSums, silent, engines, ends, closedLines, happened, load, others: different.filter(text => !isKnown(text)), hosted: machineSaid ? { said: machineSaid, anew, sent, scores } : null,
    changes: (whole?.changes ?? []).map(({ frame, slot, change }) => ({ slot, change: String(change), at: frame / FRAMES })), endsAt: Math.max(0, ...reports.map(report => report?.over ?? 0)) / FRAMES, stalls: stalls.map(({ at, ms }) => ({ at: (at - since) / 1000, ms })),
    players: players.map(({ report, isWatching, isClosed }, i) => ({
      isWatching, isGone: isClosed === true || report?.hasLeft === true, hasScore: !report ? null : isWatching || report.over !== null, hereAt: report?.caughtUp ? report.caughtUp.frames / FRAMES : null, stood: (report?.stood ?? []).map(({ at, ms, isTold }) => ({ at: at / 1000, ms, isTold })),
    })).filter((_, i) => i < match.players.length || players[i]!.isWatching),
  }
}
