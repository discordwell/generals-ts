// What went wrong in a match of the nightly thousand, each fault with its cause and a name. Nobody is believed who says of himself that all is well: whether somebody was out of step is seen in what each machine has written down of its state
// in each frame, and who was healed without a word stands here as well.

import type { Sent } from '../../judge/netplayer.ts'
import type { Match } from './mixture.ts'

export const CAUSES = ['out of step', 'ended', 'thrown out', 'no score'] as const
/** `ended`: for a cause of ours. `no score`: it did not come to its end, or not for everybody. */
export type Cause = (typeof CAUSES)[number]
export interface Fault {
  cause: Cause
  /** The same for the same fault, so that one can count them. */
  name: string
  /** Of those who were out of step: whether they were together with the others again at the end, and whether anybody was told or saw it. */
  isHealed?: boolean
  isSeen?: boolean
  text: string
}
/** From one frame to another the state of `who` was another one. `isTwice`: what came out at first was not what came out when he had played the frame again. */
export interface Apart { who: number; from: number; to: number; isToTheEnd: boolean; isTwice: boolean; parts: string }
/** What is known of a match when it is over, in whichever way it was played. */
export interface Facts {
  apart: readonly Apart[]
  /** Who was told by his own machine that he was out of step and is back. */
  partings: readonly { who: number; frame: number; how: string; differences: string }[]
  /** Who was told that the sums differ. */
  heardDiffers: readonly { who: number; frame: number }[]
  /** Who went on from the state of another machine, also after his page was loaded again. */
  tookStates: readonly { who: number; frame: number; was: number }[]
  otherOrders: readonly { who: number; frame: number }[]
  /** Of the sums that the relay gets: whose were other ones at first, and who played on and gave none. */
  wrongSums: readonly { who: number; frames: readonly number[] }[]
  silent: readonly { who: number; from: number; to: number; isToTheEnd: boolean }[]
  /** Which program each has. */
  engines: readonly (readonly [who: number, engine: string])[]
  /** Programs that ended by themselves, with their last words. */
  ends: readonly string[]
  closedLines: readonly { who: number; reason: string; frame: number }[]
  /** What the frames say of the players: a computer leads somebody's army, he is back. `at` in seconds. */
  changes: readonly { slot: number; change: string; at: number }[]
  players: readonly {
    isWatching: boolean
    /** Nobody expects him at the end. */
    isGone: boolean
    /** He has seen the score. Null: he has not come to any end. */
    hasScore: boolean | null
    /** In which second of the game he was with the others, for the last time that he came. Null: never */
    hereAt: number | null
    /** He saw nothing happen for longer than a second: seconds from the beginning, and milliseconds. */
    stood: readonly { at: number; ms: number; isTold: boolean }[]
  }[]
  /** What else the tool says that was not the same for all. */
  others: readonly string[]
  /** Of a match that a machine plays for all: what the two machines have said of trouble, who had to be told everything anew and why, who has given how many orders and how many of them have counted, and the score that each has seen. */
  hosted: {
    said: readonly string[]
    anew: readonly { who: number; frame: number; why: string }[]
    sent: readonly ({ who: number } & Sent)[]
    scores: readonly (readonly [who: number, score: string])[]
  } | null
  /** The second of the game in which it was over */
  endsAt: number
  /** What was done to whom on purpose, -1: to all, in this frame of the game and for so many seconds */
  happened: readonly { what: string; who: number; frame: number; seconds: number }[]
  /** When the whole worker stood still, in seconds, and how many programs wanted each of its processors. */
  stalls: readonly { at: number; ms: number }[]
  load: number
}

export interface Verdict {
  faults: Fault[]
  /** Not null: the worker had no time or no memory for it, or the match could not end as it was meant. So it says nothing of us, and does not count. */
  spoilt: string | null
}

const FRAMES = 30
const short = (text: string, length = 300): string => text.replace(/\s+/g, ' ').trim().slice(0, length)
const most = <T>(all: readonly T[]): T | undefined => [...all.reduce((count, each) => count.set(each, (count.get(each) ?? 0) + 1), new Map<T, number>())].sort(([, a], [, b]) => b - a)[0]?.[0]
/** What becomes of the army of somebody who is gone. */
const TAKEN = ['computer', 'lost', 'allies', 'stands']
/** So many seconds after his own trouble somebody may still be led by a computer. */
const AFTER = 45
/** Seconds from when he is with the others until his army has to be his again */
const GETS = 30
/** With so many programs for each processor nobody keeps up. */
const TOO_MUCH = 2.5

/** The last words of a program that had no memory, or no browser. WebKit says 'e.g. out of memory' where a page may keep no files, and goes on. */
const OF_THE_WORKER = /SIGKILL|(?<!e\.g\. )out of memory|allocation failed|ENOMEM|Cannot allocate|missing dependencies to run browsers|Executable doesn't exist|the line to the other worker is gone/i

/** And of one whose browser had not begun after half a minute, where there was something else to do */
const TOO_SLOW = /Timeout \d+ms exceeded/, BUSY = 1.2

/** The one who gives the orders has stumbled, and no program that a player has: what threw it lies in judge/. */
const isOfTheRobot = (words: string): boolean => /^\s+at .*?\/(judge|src|tools)\/\S+:\d+/m.exec(words)?.[1] === 'judge'

/** In which seconds of the game somebody has a trouble that was put into the match. */
const troublesOf = ({ troubles }: Match, { happened }: Facts, who: number): { from: number; to: number }[] => [
  ...[troubles.slower, troubles.snip].flatMap(text => (text && parseInt(text) === who ? [{ from: 0, to: Infinity }] : [])),
  ...happened.flatMap(({ who: whom, frame, seconds }) => (whom === who || whom === -1 ? [{ from: frame / FRAMES, to: frame / FRAMES + seconds + AFTER }] : [])),
]

export function judge(match: Match, facts: Facts): Verdict {
  const faults: Fault[] = [], usual = most(facts.engines.map(([, engine]) => engine))
  const engines = new Map(facts.engines), people = match.players.length

  // Who was out of step. Of two alone both are named by their states, and who has healed himself was the one.
  const named = new Set(facts.apart.map(({ who }) => who)), said = new Set(facts.partings.map(({ who }) => who))
  const guilty = [...named].filter(who => !(said.size > 0 && !said.has(who) && named.size === 2 && people + facts.players.filter(({ isWatching }) => isWatching).length === 2))
  for (const who of new Set([...guilty, ...said])) {
    const spans = facts.apart.filter(each => each.who === who), parting = facts.partings.find(each => each.who === who), from = Math.min(...spans.map(({ from }) => from), ...(parting ? [parting.frame] : []))
    const isHealed = !spans.some(({ isToTheEnd }) => isToTheEnd), stood = facts.players[who]?.stood.some(({ at, ms }) => ms > 1000 && at * FRAMES > from - 60 && at * FRAMES < from + 900) ?? false
    const isSeen = parting !== undefined || stood || !isHealed, its = facts.wrongSums.find(each => each.who === who)
    const other = facts.otherOrders.find(each => each.who === who), engine = engines.get(who), isOther = engine !== undefined && new Set(engines.values()).size > 1 && (engine !== usual || people === 2)
    const why = isOther ? 'another version of the engine' : other && other.frame <= from + 1 ? 'an order was lost, or is another one' : 'the same orders, and something else has come out'
    faults.push({
      cause: 'out of step', name: `${why}${isHealed && !parting ? ', healed without a word' : ''}`, isHealed, isSeen,
      text: short(`player ${who} from frame ${from} on${spans.length > 0 ? `, in the frames ${spans.slice(0, 6).map(({ from, to, isTwice }) => `${from} to ${to}${isTwice ? ' (played twice)' : ''}`).join(', ')}` : its ? `, other sums behind the frames ${its.frames.slice(0, 8).join(', ')}` : ', by his own word alone'}; ${isOther ? `engine ${engine}, the others ${[...new Set([...engines.values()].filter(each => each !== engine))].join(' ')}; ` : ''}${other ? `other orders from frame ${other.frame} on; ` : ''}${parting ? `back ${parting.how}: ${parting.differences}` : spans[0]?.parts ?? ''}`, 900),
    })
  }
  // Where the rules go by themselves nobody writes down each frame, and the relay's word is all there is.
  if (faults.length === 0) for (const { who, frames } of facts.wrongSums) {
    faults.push({ cause: 'out of step', name: 'other sums than the most, healed without a word', isHealed: true, isSeen: false, text: `player ${who} in the frames ${frames.slice(0, 8).join(', ')}` })
  }
  if (faults.length === 0) for (const who of new Set(facts.heardDiffers.map(({ who }) => who))) {
    faults.push({ cause: 'out of step', name: 'the relay has found other sums, healed without a word', isHealed: true, isSeen: false, text: `player ${who} has heard it of the frames ${facts.heardDiffers.filter(each => each.who === who).map(({ frame }) => frame).slice(0, 8).join(', ')}` })
  }
  for (const { who, from, to, isToTheEnd } of facts.silent) {
    faults.push({ cause: 'out of step', name: 'he played on and gave no sums, so nobody could know', isHealed: !isToTheEnd, isSeen: false, text: `player ${who} from frame ${from} to ${to}${isToTheEnd ? ', the end' : ''}` })
  }
  // Orders that did nothing leave no trace in the state.
  for (const { who, frame } of facts.otherOrders) if (!faults.some(({ cause, text }) => cause === 'out of step' && text.startsWith(`player ${who} `)) && !(people === 2 && faults.some(({ cause }) => cause === 'out of step'))) {
    faults.push({ cause: 'out of step', name: 'an order was lost, or is another one, and nothing came of it', isHealed: true, isSeen: false, text: `player ${who} has other orders than the others from frame ${frame} on` })
  }
  if (new Set(engines.values()).size > 1 && !faults.some(({ name }) => name.startsWith('another version'))) faults.push({ cause: 'out of step', name: 'another version of the engine, and nothing came of it', isHealed: true, isSeen: false, text: [...engines].map(([who, engine]) => `${who}: ${engine}`).join(', ') })
  for (const text of facts.others) faults.push({ cause: 'out of step', name: 'not the same for all', isHealed: false, isSeen: false, text: short(text, 900) })

  if (facts.hosted) faults.push(...ofMachines(facts.hosted, match.way === 'page' && facts.happened.some(({ what, who }) => ['reload', 'cut', 'sleep', 'tired', 'crash'].includes(what) && who < PLAYING)))

  // Programs that ended
  const killed = facts.ends.filter(text => OF_THE_WORKER.test(text) || isOfTheRobot(text) || (facts.load > BUSY && TOO_SLOW.test(text)))
  for (const text of facts.ends) if (!killed.includes(text)) faults.push({ cause: 'ended', name: `a program ended: ${nameOf(text)}`, text: short(text, 900) })

  // Who was thrown out, by a closed line or by a computer that plays for somebody who was there
  for (const { who, reason, frame } of facts.closedLines) if (!facts.players[who]?.isGone) faults.push({ cause: 'thrown out', name: `his line was closed: ${reason}`, text: `player ${who} in frame ${frame}: ${reason}` })
  for (const [who, player] of facts.players.entries()) {
    if (player.isWatching || who >= people) continue
    // How many steps a second all make stands there too.
    const own = facts.changes.filter(({ slot, change }) => slot === who && (change === 'back' || TAKEN.includes(change))), troubles = troublesOf(match, facts, who), taken = own.filter(({ change }) => TAKEN.includes(change))
    const without = taken.find(({ at }) => !troubles.some(({ from, to }) => at >= from - 2 && at <= to))
    if (without) faults.push({ cause: 'thrown out', name: 'his army was taken from him though he was there', text: `player ${who} at ${Math.round(without.at)} s: ${own.map(({ change, at }) => `${change} at ${Math.round(at)}`).join(', ')}` })
    // Whoever comes back in the last seconds gets it no more: the clock goes on, and his page has to load.
    else if (taken.length > 0 && own.at(-1)!.change !== 'back' && !player.isGone && player.hereAt !== null && facts.endsAt - Math.max(player.hereAt, taken.at(-1)!.at) > GETS) faults.push({ cause: 'thrown out', name: 'he was back and did not get his army', text: `player ${who}: ${own.map(({ change, at }) => `${change} at ${Math.round(at)}`).join(', ')}` })
  }

  // The score
  const without = [...facts.players.entries()].filter(([, { isGone, isWatching, hasScore }]) => !isGone && (isWatching ? hasScore === null : !hasScore)).map(([who]) => who)
  if (without.length > 0 && killed.length === 0) faults.push({ cause: 'no score', name: without.length === facts.players.length ? 'for nobody' : 'not for all', text: `no score for ${without.join(', ')}` })

  // Who has not got his army back cannot give up, and so it goes on and on: a match of this mixture, and not of people.
  const isStuck = without.length > 0 && match.givesUp.some(who => TAKEN.includes(facts.changes.filter(({ slot, change }) => slot === who && (change === 'back' || TAKEN.includes(change))).at(-1)?.change ?? ''))
  const worst = Math.max(0, ...facts.stalls.map(({ ms }) => ms))
  const spoilt = killed.length > 0 ? `a program could not run there: ${short(killed[0]!.slice(Math.max(0, killed[0]!.search(OF_THE_WORKER), killed[0]!.search(TOO_SLOW))))}` : isStuck && faults.every(({ cause }) => cause === 'no score') ? 'somebody was to give up and was not back in time for it' : faults.length > 0 && faults.every(({ cause }) => cause === 'thrown out' || cause === 'no score') && (facts.load > TOO_MUCH || worst > 5000) ? `${facts.load.toFixed(1)} programs for each processor, and ${(worst / 1000).toFixed(0)} s in which the worker stood still` : null
  return { faults, spoilt }
}

/** The first three players have a program beside them that can play for all (tools/netrobot.ts). */
const PLAYING = 3
/** `mayChange`: the computer of a player plays, and he was gone for a while, so another one has to go on. Where one machine plays nobody can fall out of step. What can be is that the second machine comes to something else than the first, that what somebody is told does not fit, and that an order does not arrive. */
function ofMachines({ said, anew, sent, scores }: NonNullable<Facts['hosted']>, mayChange: boolean): Fault[] {
  const faults: Fault[] = [], unseen = { cause: 'out of step', isHealed: true, isSeen: false } as const, line = (is: RegExp): string | undefined => said.find(text => is.test(text))
  const differs = line(/differ|sees another match/), fell = line(/panicked|broken off/), took = line(/goes on with the match/), letters = line(/break off|begin anew/), cannot = line(/cannot|no longer/)
  if (differs) faults.push({ ...unseen, name: 'the second machine has come to something else than the first', text: short(differs) })
  for (const { who, frame, why } of anew) faults.push({ ...unseen, name: `all had to be told him anew: ${why}`, text: `player ${who} in frame ${frame}` })
  for (const { who, given, counted, met } of sent) if (counted < given) faults.push({ ...unseen, isHealed: false, name: 'an order has not arrived at the machine', text: `player ${who} gave ${given}, and ${counted} counted; all had arrived for the last time ${(met / 1000).toFixed(1)} s before the end` })
  if (new Set(scores.map(([, score]) => score)).size > 1) faults.push({ ...unseen, isHealed: false, name: 'not the same score for all', text: short(scores.map(([who, score]) => `${who}: ${score}`).join(' | '), 900) })
  if (fell) faults.push({ cause: 'ended', name: `the machine ended: ${nameOf(fell)}`, text: short(said.join(' | '), 900) })
  else if (took && !mayChange) faults.push({ cause: 'ended', name: 'the second machine took over though nobody had ended the first', text: short(took) })
  if (letters) faults.push({ cause: 'ended', name: 'the letters of somebody broke off', text: short(letters) })
  if (cannot && !fell) faults.push({ cause: 'ended', name: `the machine says that it cannot: ${nameOf(cannot)}`, text: short(cannot) })
  return faults
}

/** The line that says what it was, without numbers that are others each time. */
function nameOf(words: string): string {
  if (words.includes('Target crashed')) return 'the process of the browser itself has ended'
  const lines = words.split('\n'), line = lines.find(line => /panicked at/.test(line)) ?? lines.findLast(line => /[A-Z]\w*Error: .|: Timeout \d/.test(line)) ?? lines.findLast(line => /error|cannot|failed/i.test(line)) ?? words
  const at = lines[lines.indexOf(line) + 1] ?? ''
  return short(`${line.replace(/^.*?(panicked at|[A-Z]\w*Error)/, '$1')}${/panicked/.test(line) ? ` ${at}` : ''}`.replace(/\d{3,}/g, 'N').replace(/file:\S*\//g, ''), 160)
}
