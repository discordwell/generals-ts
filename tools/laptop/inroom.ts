// An old laptop among others in a room: how its page goes, and what the others have of it, minute by minute. For tools/netrobot.ts.

import type { Client } from '../../src/net/client.ts'
import type { Times } from '../../src/browser/page/worker.ts'
import { lookAtFight } from '../armies.ts'
import type { CardCount } from '../cardcount.ts'
import type { IdleCard } from '../idlecard.ts'
import type { Game, GameOptions } from '../play.ts'
import type { Beat } from './relayclock.ts'
import { UHD } from './speed.ts'

declare const Engine: typeof import('../../src/engine/all.ts')
declare const card: IdleCard
declare const count: CardCount
declare const times: Times
declare const ofLine: number[][]
/** What `times` of the worker that draws has beside that of the engine's */
type OfPainter = { takes: number[] }

/** What its page is asked for, as tools/laptop.ts does it. Two processors that count as four: the page goes by that. */
export const LAPTOP_PAGE: GameOptions = { asked: { cores: '4' }, isAsPlayed: true, isCardIdle: true, isCardCounted: true, cardName: UHD, cardTakes: 10, pictures: 60, width: 1366, height: 768 }

/** What the page has done since the last look. */
export interface Look {
  at: number
  frame: number
  /** In a second */
  frames: number
  pictures: number
  /** Milliseconds of a frame of the logic: in the middle, 95 of 100, the longest */
  logic: [number, number, number]
  things: number
  /** Rounds of its engine's worker in a second, and milliseconds of one in the middle; the same of a picture and of taking a tape in the worker that draws */
  rounds: [number, number]
  drawn: [number, number]
  /** What gives way (src/browser/sparing.ts), and whether the rules have a clock of their own at this moment */
  level: string
  /** Megabytes that lie on the card. */
  card: number
  /** His line four times a second: the moment, frames that have come, that he has run, and that were closed as far as he knows; the frame whose time it is; milliseconds of his cushion, and percent of the clock. */
  line: number[][]
}

const at = (list: number[], part: number): number => list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] ?? 0

/** Looks at the page each so many seconds, with the camera where the most of those whom he sees are fighting, as somebody who plays would have it. */
export async function watchPage(game: Game, seconds: number, say: (look: Look) => void): Promise<never> {
  let before: { at: number; frame: number } | null = null
  await game.ask(() => {
    const line: number[][] = [], client = Engine.G.TheLAN!.m_lobby as Client, pace = client['pace']
    Object.assign(globalThis, { ofLine: line })
    setInterval(() => line.push([Date.now(), client['have'], client['hasRun'], pace.closed, pace.time(performance.now()), pace.cushion, pace.speed * 100].map(Math.round)), 250)
  })
  for (;;) {
    await new Promise(done => setTimeout(done, seconds * 1000))
    const screen = game.screen()
    if (!screen) continue
    const [drawn, held, pictures, takes] = await screen.evaluate(() => [card.pictures.splice(0).length, count.look().bytes, times.pictures.splice(0), (times as unknown as OfPainter).takes.splice(0)] as const)
    const now = await game.ask(() => ({ frame: Engine.G.TheGameLogic!.getFrame(), things: Engine.G.TheGameLogic!.getObjectCount(), logic: times.logic.splice(0), frames: times.frames.splice(0), line: ofLine.splice(0), level: `${(globalThis as { spared?: string }).spared?.split(' ')[0] ?? 0}${(globalThis as { rust?: { isFree: boolean } }).rust?.isFree ? '' : ' called'}` }))
    const time = Date.now(), span = before ? (time - before.at) / 1000 : Infinity
    if (before) say({ at: time, frame: now.frame, frames: (now.frame - before.frame) / span, pictures: drawn / span, logic: [at(now.logic, 0.5), at(now.logic, 0.95), at(now.logic, 1)], things: now.things, rounds: [now.frames.length / span, at(now.frames, 0.5)], drawn: [at(pictures, 0.5), at(takes, 0.5)], level: now.level, card: held / 1e6, line: now.line })
    before = { at: time, frame: now.frame }
    await game.evaluate(`void (${lookAtFight})(Engine)`)
  }
}

/** Seconds of the game that somebody is behind, without the way of his line. */
const late = ({ behind, delay, speed }: Beat, who: number): number => Math.max(0, (behind[who] ?? 0) * 1000 / (30 * Math.max(speed, 1) / 100) - (delay[who] ?? 0)) / 1000
const round = (value: number, digits = 0): string => (Number.isFinite(value) ? value.toFixed(digits) : '-')
const sum = (list: number[]): number => list.reduce((all, one) => all + one, 0)

/** His browser from outside: its megabytes, how fast a processor here is beside a quiet one, which part of one each of his threads may have, and how much the busiest has had and all together. */
export interface Weight { at: number; megabytes: number; speed: number; may: number; busiest: number; all: number; /** Percent of the machine's time that somebody else had */ taken: number }
export interface Course { beats: Beat[]; looks: Look[]; laptop: number; began: number; weights: Weight[] }

/** A row for each minute of the clock on the wall. */
export function describeCourse({ beats, looks, laptop, began, weights }: Course): string {
  const others = [...new Set(beats.flatMap(({ behind }) => behind.flatMap((_, who) => (who === laptop ? [] : [who]))))], minutes = Math.ceil(((beats.at(-1)?.at ?? began) - began) / 60_000)
  const rows = Array.from({ length: minutes }, (_, minute) => {
    const isIn = ({ at }: { at: number }): boolean => at >= began + minute * 60_000 && at < began + (minute + 1) * 60_000
    const clock = beats.filter(isIn), page = looks.filter(isIn), weight = weights.filter(isIn), his = clock.map(beat => late(beat, laptop)), theirs = clock.flatMap(beat => others.map(who => late(beat, who)))
    const held = clock.filter(({ held }) => held)
    return [
      minute + 1, round(at(page.map(({ things }) => things), 0.5)), `${round(sum(clock.map(({ speed, held }) => (held ? 0 : speed))) / clock.length)}, ${round(Math.min(...clock.map(({ speed }) => speed)))}`, held.length, round(100 * clock.filter(({ isHalved }) => !isHalved).length / clock.length),
      [0.5, 0.95, 1].map(part => round(at(his, part), 1)).join(', '), [0.5, 0.95, 1].map(part => round(at(theirs, part), 1)).join(', '), `${clock.filter(({ left }) => left.includes(laptop)).length}, ${clock.filter(({ gone }) => gone.includes(laptop)).length}`, round(at(page.map(({ frames }) => frames), 0.5), 1),
      `${round(at(page.map(({ pictures }) => pictures), 0.5))}, ${round(Math.min(...page.map(({ pictures }) => pictures)))}`, [0, 1, 2].map(part => round(part === 2 ? Math.max(...page.map(({ logic }) => logic[2])) : at(page.map(({ logic }) => logic[part]!), 0.5))).join(', '), `${round(at(weight.map(({ megabytes }) => megabytes), 0.5))} + ${round(at(page.map(({ card }) => card), 0.5))}`, (['busiest', 'may', 'all', 'speed'] as const).map(what => round(at(weight.map(it => it[what]), 0.5), 2)).join(', '),
      round(at(weight.map(({ taken }) => taken), 0.5), 1),
      `${[0, 1].map(i => round(at(page.map(({ rounds }) => rounds[i]!), 0.5), 1)).join(', ')}; ${[0, 1].map(i => round(at(page.map(({ drawn }) => drawn[i]!), 0.5), 1)).join(', ')}`, page.map(({ level }) => level).join(' '),
    ].join(' | ')
  })
  return ['| Minute | Things on the laptop | Clock: percent of full speed, the least | Seconds it stood still | Percent of the time with 60 steps | Laptop behind, s: middle, 95 of 100, most | The others | Seconds left behind, without his army | Its frames a second | Pictures: middle, least | A frame of its logic, ms: middle, 95 of 100, most | MB and on the card | Processors: his busiest thread, as much as each may have, all of them; one here beside a quiet one | Percent of the worker that was taken from it | Its rounds a second, ms of one; ms of a picture, of taking a tape | What gives way |', `|${'---|'.repeat(16)}`, ...rows.map(row => `| ${row} |`)].join('\n')
}
