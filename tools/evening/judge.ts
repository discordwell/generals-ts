// Whether an evening (tools/evening.ts) was as it should be, out of what all who came have said, and the table. It is as it should be when nobody is thrown out without coming back, no two games part, nobody stands still for more than two seconds,
// and nobody waits who need not. This believes no machine that says of itself that all is well: it compares what they have said with each other.

import { SLOTS } from '../../src/net/protocol.ts'
import type { Saying } from './guest.ts'
import type { Measured } from './measure.ts'
import type { Guest } from './plan.ts'
import type { Engines } from './seen.ts'

export interface Came {
  /** 0 is the host. */
  number: number
  guest: Guest
  measured: Measured | null
  sayings: Saying[]
}
export interface Evening {
  /** Matches that were planned. */
  matches: number
  /** Who was to have the frames, or '' for the usual one. */
  engine?: '' | Engines
  all: Came[]
  /** People without a page (tools/crowd.ts) who were without a letter, while their line was whole: for so many seconds, until this second of their match. */
  crowd?: { name: string; at: number; for: number }[]
  /** Seconds by which those who watch, or have lost, see a match later where a machine plays it. */
  late?: number
  /** Of each machine, every few seconds: percent of the time in which some work waited for a processor. Which guests were on it. And its clock ticks since it started: those that the computer below it gave to others, and all. */
  machines: { name: string; guests: number[]; waits: [at: number, percent: number][]; taken?: [at: number, taken: number, all: number][] }[]
}
export interface Fault {
  kind: 'thrown out' | 'not back' | 'parted' | 'standstill' | 'waited' | 'stopped' | 'no end' | 'taken over' | 'other engine' | 'unchecked'
  who: string
  what: string
}

/** Seconds. */
const LONGEST_STAND = 2
/** Milliseconds: with less play than this between them two standstills are one. */
const PLAYED = 250
/** Fewer players wait for whoever is gone as long as the room says (usualWaiting in src/net/protocol.ts): that is fairer among few. */
const CROWD = 5
const LONGEST_START = 15
/** Milliseconds. Whoever presses a button says so a moment later, and the host may have seen it before that. */
const AT_ONCE = 1000
/** Frames. */
const SAME = 60
const EARLY = 300
/** From one sum to the next: of the engine in TypeScript, and the one in Rust has more. */
const LONGEST_STEP = 100
/** Seconds. */
const SILENT = 15
const HEALED = 300
/** A computer takes nobody's army in his first ten seconds, and for less than five seconds once in ten minutes at most: the lead's word of 1 January 2027. */
const FIRST = 300
const SHORT = 150
/** Seconds after all has gone down until everybody plays again. */
const ALL_BACK = 60
const TEN_MINUTES = 18_000
/** So long after somebody is back his own standstills are those of his return. */
const RETURNS = 20
/** A machine on which work waits for so much of the time says nothing of standstills. */
export const OVERFULL = 40
/** Percent: with more than this taken from a machine no figure of time holds that was measured on it. */
export const TAKEN = 2

type Of<K extends Saying['kind']> = Extract<Saying, { kind: K }>
const of = <K extends Saying['kind']>({ sayings }: Came, kind: K): Of<K>[] => sayings.filter((saying): saying is Of<K> => saying.kind === kind)
const seconds = (ms: number): string => (ms / 1000).toFixed(1)

/** He has won, or the host has ended the match and nobody has. Not who has lost or given up, and not who watched. */
function hadArmy(came: Came, game: number): boolean {
  const begun = of(came, 'match').filter(match => match.game === game), over = of(came, 'over').find(over => over.game === game)
  return over !== undefined && over.how !== 'lost' && begun.some(({ place }) => place < SLOTS) && !of(came, 'did').some(({ at, what }) => at > begun[0]!.at && at < over.at && /^(gives up|has lost)/.test(what))
}
/** From which frame on he has played without a sum of his game for SILENT seconds or more, though he kept up with the others: nobody knows then whether he was in step. Where a machine plays for all there are none. */
export function uncheckedOf(came: Came): { game: number; frame: number; seconds: number }[] {
  const found: { game: number; frame: number; seconds: number }[] = [], served = new Set(of(came, 'match').filter(({ engine }) => engine === 'server').map(({ game }) => game))
  for (const game of new Set(of(came, 'now').map(({ game }) => game))) {
    const frames = of(came, 'sums').flatMap(({ sums }) => sums).filter(([match, , sum, by]) => match === game && by === 'engine' && sum !== 0).map(([, frame]) => frame)
    if (served.has(game) || frames.length === 0) continue
    let since: { at: number; frame: number; seen: number } | null = null, until = 0
    const close = (): void => {
      if (since && until - since.at >= SILENT * 1000) found.push({ game, frame: since.frame, seconds: (until - since.at) / 1000 })
      since = null
    }
    for (const { at, place, frame, closed } of of(came, 'now').filter(now => now.game === game)) {
      if (place !== 'match' || closed - frame > SAME || frames.some(one => one <= frame && one > frame - 2 * LONGEST_STEP)) close()
      else {
        since ??= { at, seen: frame, frame: Math.max(0, ...frames.filter(one => one <= frame)) }
        if (frame > since.seen) until = at // Else the game stands.
      }
    }
    close()
  }
  return found
}
type Stand = Of<'stand'>['stand']
/** Each once: one that lasts is told again and again. */
function standsOf(came: Came): Stand[] {
  const stands = new Map<number, Stand>()
  for (const { stand } of of(came, 'stand')) if ((stands.get(stand.from)?.ms ?? 0) <= stand.ms) stands.set(stand.from, stand)
  return [...stands.values()].sort((a, b) => a.from - b.from)
}
/** Where a clock creeps, a frame in three seconds, each of them is told by itself. Whoever sits there sees one. */
function joined(stands: Stand[]): Stand[] {
  const all: Stand[] = []
  for (const stand of stands) {
    const last = all.at(-1)
    if (last && last.game === stand.game && stand.from - last.from - last.ms < PLAYED) all[all.length - 1] = { ...last, ms: stand.from + stand.ms - last.from, why: [...new Set([...last.why, ...stand.why])] }
    else all.push(stand)
  }
  return all
}
/** When he was away by the plan, or on his way back. Whoever comes late into a running match is on his way too: he takes the state of another machine and runs after the others, who play on. */
function absences(came: Came): [from: number, until: number][] {
  const [first] = of(came, 'match'), late: [number, number][] = came.guest.comes === null && first ? [[first.at - 5000, first.at + RETURNS * 1000]] : []
  return late.concat(of(came, 'away').map(({ at, seconds, why }) => {
    // Loading the page again lasts until his game runs again.
    const back = why === 'reload' || why === 'tab' || why === 'moves' ? of(came, 'match').find(match => match.at > at)?.at ?? Infinity : seconds === null ? Infinity : at + seconds * 1000
    return [at - 1000, back + RETURNS * 1000] as [number, number]
  }))
}
/** Who sat in a place at a moment: each says his place when a match begins for him. */
function nameAt(all: readonly Came[], place: number, game: number): string {
  return all.find(came => of(came, 'match').some(match => match.game === game && match.place === place))?.guest.name ?? `place ${place}`
}

/** As the room counts them: those who had a place when this match began. Whoever comes later looks on. */
const playersIn = (all: readonly Came[], game: number): number => all.filter(came => of(came, 'match').some(match => match.game === game && match.place < SLOTS)).length

/** Who has said other sums than most of the others, from which frame to which. Whoever is back within HEALED frames was healed, and nobody has noticed. */
export function partings({ all }: Evening): { who: string; game: number; from: number; until: number; isHealed: boolean }[] {
  const said = new Map<string, Map<number, Came[]>>()
  for (const came of all) for (const { sums } of of(came, 'sums')) for (const [game, frame, sum, of] of sums) {
    const at = `${game} ${frame} ${of}`, frames = said.get(at) ?? said.set(at, new Map()).get(at)!
    const who = frames.get(sum) ?? frames.set(sum, []).get(sum)!
    if (!who.includes(came)) who.push(came)
  }
  const wrong = new Map<string, { who: string; game: number; from: number; until: number }>()
  for (const [at, sums] of said) {
    const [game, frame] = at.split(' ').map(Number) as [number, number]
    for (const came of [...sums.values()].sort((a, b) => b.length - a.length).slice(1).flat()) {
      const key = `${came.number} ${game}`, known = wrong.get(key) ?? wrong.set(key, { who: came.guest.name, game, from: frame, until: frame }).get(key)!
      known.from = Math.min(known.from, frame)
      known.until = Math.max(known.until, frame)
    }
  }
  const last = (game: number): number => Math.max(...[...said.keys()].map(at => at.split(' ').map(Number)).filter(([of]) => of === game).map(([, frame]) => frame!))
  // Who shows from some moment on what one machine says has the right game by that, and no sums any more.
  const isServed = ({ who, game }: { who: string; game: number }): boolean => all.some(came => came.guest.name === who && of(came, 'match').some(match => match.game === game && match.engine === SERVED))
  return [...wrong.values()].map(one => ({ ...one, isHealed: isServed(one) || (one.until - one.from <= HEALED && last(one.game) > one.until) }))
}

/** How fast each match went, in percent of its own clock: in the middle, and what nine of ten spans of five seconds reached. Taken from all who were there, so a machine that could not carry the evening shows here. */
export function speedOf({ all, matches }: Evening): { match: number; middle: number; most: number }[] {
  return Array.from({ length: matches }, (_, i) => i + 1).map(match => {
    const spans = all.flatMap(came => {
      const now = of(came, 'now').filter(one => one.game === match && one.place === 'match' && one.closed > 0)
      return now.slice(1).map((one, i) => ({ seconds: (one.at - now[i]!.at) / 1000, frames: one.closed - now[i]!.closed }))
    }).filter(({ seconds }) => seconds > 3 && seconds < 8).map(({ seconds, frames }) => (100 * frames) / seconds / 30)
    return { match, middle: Math.round(middle(spans)), most: Math.round(middle(spans, 0.1)) }
  }).filter(({ middle }) => Number.isFinite(middle))
}

/** How the word of enginesOf ends for a match that one machine plays, from its beginning or from some moment on (src/net/goesover.ts) */
const SERVED = 'server'
/** What had the frames of each match, as the games said it themselves. */
export function enginesOf({ all }: Evening): { match: number; engine: string }[] {
  const played = new Map<number, Set<string>>()
  for (const { game, engine } of all.flatMap(came => of(came, 'match'))) (played.get(game) ?? played.set(game, new Set()).get(game)!).add(engine)
  return [...played].sort(([a], [b]) => a - b).map(([match, engines]) => ({ match, engine: [...engines].join(' and ') }))
}

export interface TakeOver { who: string; game: number; from: number; until: number | null }
/** When a computer led somebody's army, by the frames. Everybody has the same frames, but for those that he was not there for. */
export function takeOvers({ all }: Evening): TakeOver[] {
  const said = new Map(all.flatMap(came => of(came, 'changes')).flatMap(({ changes }) => changes).map(change => [change.join(' '), change]))
  const open = new Map<string, TakeOver>(), list: TakeOver[] = []
  for (const [game, frame, place, change] of [...said.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    const key = `${game} ${place}`, last = open.get(key)
    if (change === 'computer' && !last) {
      const one: TakeOver = { who: nameAt(all, place, game), game, from: frame, until: null }
      open.set(key, one)
      list.push(one)
    } else if (change !== 'computer' && last) {
      last.until = frame
      open.delete(key)
    }
  }
  return list
}

/** On the fullest machine, in the middle of this span. */
function waitsAt({ machines }: Evening, from: number, until: number): number {
  return Math.max(0, ...machines.map(({ waits }) => middle(waits.filter(([at]) => at > from - 5000 && at < until + 5000).map(([, percent]) => percent)) || 0))
}
/** What a machine was like while matches were played: in the middle, and at its worst. */
export function loadOf({ all }: Evening, { waits }: Evening['machines'][number]): { middle: number; worst: number } {
  const playing = all.flatMap(came => of(came, 'now').filter(({ place }) => place === 'match').map(({ at }) => at)), first = Math.min(...playing), last = Math.max(...playing)
  const during = waits.filter(([at]) => at >= first && at <= last).map(([, percent]) => percent)
  return { middle: Math.round(middle(during)), worst: Math.round(Math.max(0, ...during)) }
}

/** Percent of its time that the computer below it gave to others while matches were played. Null: it has not been measured. Nothing that runs on it can see that, and any figure of time is wrong by it. */
export function takenFrom({ all }: Evening, { taken = [] }: Evening['machines'][number]): number | null {
  const playing = all.flatMap(came => of(came, 'now').filter(({ place }) => place === 'match').map(({ at }) => at)), first = Math.min(...playing), last = Math.max(...playing)
  const during = taken.filter(([at]) => at >= first && at <= last), from = during[0], to = during.at(-1)
  return from && to && to[2] > from[2] ? 100 * (to[1] - from[1]) / (to[2] - from[2]) : null
}

/** When the host's computer has gone down with all that was on it (--fall), and how long it took from then until the game of each of the others, and his, ran again. Null: it has not. */
export function fallOf({ all }: Evening): { at: number; back: { who: string; seconds: number }[] } | null {
  const fall = of(all[0]!, 'away').find(({ why }) => why === 'close')
  if (!fall) return null
  const { at } = fall
  return { at, back: all.filter(came => of(came, 'now').some(now => now.at < at && now.place === 'match')).map(came => {
    // He says every five seconds how far he is. It counts from when he has gone on at half the speed or more until he says it again.
    const after = of(came, 'now').filter(now => now.at > at && now.place === 'match' && now.closed - now.frame < 90)
    const again = after.find((now, i) => after[i + 1] && after[i + 1]!.frame - now.frame > (after[i + 1]!.at - now.at) * 0.015)
    return { who: came.guest.name, seconds: again ? (again.at - at) / 1000 : Infinity }
  }) }
}

export function faultsOf(evening: Evening): Fault[] {
  const { all, matches, late = 0 } = evening, faults: Fault[] = partings(evening).filter(({ isHealed }) => !isHealed).map(({ who, game, from }): Fault => ({ kind: 'parted', who, what: `has another game than the others from match ${game}, frame ${from} on` }))
  const standing: { game: number; frame: number; ms: number; from: number; who: string[]; reasons: string }[] = []
  const fall = fallOf(evening)
  for (const { who, seconds } of fall?.back ?? []) if (seconds > ALL_BACK) faults.push({ kind: 'not back', who, what: seconds === Infinity ? 'does not play again after all has gone down' : `plays again ${seconds.toFixed(0)} s after all has gone down` })
  const end = Math.max(...of(all[0]!, 'over').map(({ at }) => at), ...of(all[0]!, 'now').map(({ at }) => at), 0)
  for (const came of all) {
    const { guest: { name, deeds } } = came, away = absences(came)
    if (fall) away.push([fall.at - 1000, fall.at + (ALL_BACK + RETURNS) * 1000])
    const isGone = deeds.some(deed => deed.kind === 'leave' || deed.kind === 'close' && deed.seconds === null)
    const fault = (kind: Fault['kind'], what: string): void => void faults.push({ kind, who: name, what })

    // He does not come back, or stands before something that goes no further.
    const last = [...of(came, 'now'), ...of(came, 'did')].map(({ at }) => at).reduce((a, b) => Math.max(a, b), 0), left = of(came, 'left')[0]
    if (!isGone && (last < end - 60_000 || (left && left.at < end - 10_000))) fault('thrown out', `is gone and does not come back, ${seconds(end - last)} s before the end`)
    for (const { game, frame, seconds } of uncheckedOf(came)) fault('unchecked', `plays without a sum from frame ${frame} of match ${game} on, for ${seconds.toFixed(0)} s: nobody knows whether he was in step`)
    for (const { what } of of(came, 'trouble')) if (/thrown out/.test(what)) fault('thrown out', what)
    for (let game = 1; game <= matches && !isGone; game++) if (!of(came, 'over').some(over => over.game === game)) fault('no end', `has not seen the score of match ${game}`)
    // Whoever has lost looks on until the end, so all leave a match at the same frame. Where a machine plays for all each page counts frames of its own, and none while it was away: there the clock says it.
    for (const { game, frame, at } of of(came, 'over')) {
      if (enginesOf(evening).some(({ match, engine }) => match === game && engine.endsWith(SERVED))) {
        const overs = all.flatMap(other => of(other, 'over')).filter(over => over.game === game), stayed = all.filter(other => hadArmy(other, game)), ends = stayed.flatMap(other => of(other, 'over')).filter(over => over.game === game).map(over => over.at)
        // Who still has an army when it ends is the first at the score then, and the others come there together.
        const isLate = late > 0 && ends.length > 0
        if (isLate && stayed.includes(came)) continue
        const after = (at - Math.min(...ends)) / 1000
        if (isLate && after > late + EARLY / 30) fault('waited', `comes to the score of match ${game} ${after.toFixed(0)} s after its end, and sees it ${late} s late`)
        const early = (middle(overs.map(over => over.at).filter(at => !isLate || !ends.includes(at))) - at) / 1000
        if (early > EARLY / 30) fault('thrown out', `has left match ${game} ${early.toFixed(0)} s before the others`)
        continue
      }
      const last = Math.max(...all.flatMap(other => of(other, 'over')).filter(over => over.game === game).map(({ frame }) => frame))
      if (frame < last - EARLY) fault('thrown out', `has left match ${game} at frame ${frame}, and it went on until ${last}`)
    }

    const texts = of(came, 'text')
    const parted = texts.find(({ text }) => text.text.startsWith('Your game went another way'))
    if (parted) fault('parted', `reads "${parted.text.text}"`)
    if (texts.some(({ text }) => text.text.includes('The match goes on without this page'))) fault('thrown out', 'looks at a dead picture: "The match goes on without this page."')
    for (const { text } of texts) if (text.where === 'one click') fault('thrown out', `would have been out by one click: ${text.text}`)
    const stopped = texts.find(({ text }) => /stopped with an error|does not start|Cannot read/.test(text.text))
    if (stopped) fault('stopped', `reads "${stopped.text.text}"`)

    const counted = standsOf(came).filter(({ from, ms, why, game }) => !away.some(([a, b]) => from + ms > a && from < b) && !(playersIn(all, game) < CROWD && why.some(reason => /^(gone|behind)/.test(reason))))
    for (const { from, ms, why, game, frame } of joined(counted)) {
      if (ms <= LONGEST_STAND * 1000) continue
      const reasons = why.map(reason => reason.replace(/#(\d+)/g, (_, place: string) => nameAt(all, Number(place), game))).join('; ')
      // Who stands for the same reason at the same moment is told of in one line.
      const same = standing.find(other => other.game === game && Math.abs(other.frame - frame) < SAME)
      if (same) {
        if (!same.who.includes(name)) same.who.push(name)
        same.ms = Math.max(same.ms, ms)
      } else standing.push({ game, frame, ms, from, who: [name], reasons })
    }
  }
  // At one moment many of them: one line for all whose silence ends within the same ten seconds.
  const silent = (evening.crowd ?? []).filter(one => one.for > LONGEST_STAND), moments = new Map<number, typeof silent>()
  for (const one of silent) moments.set(Math.floor(one.at / 10), [...moments.get(Math.floor(one.at / 10)) ?? [], one])
  for (const all of moments.values()) {
    const longest = all.reduce((a, b) => (b.for > a.for ? b : a))
    faults.push({ kind: 'standstill', who: all.length > 3 ? `${all.length} people without a page` : all.map(({ name }) => name).join(', '), what: `without a letter for ${longest.for.toFixed(1)} s, until second ${longest.at.toFixed(0)} of the match` })
  }
  for (const { game, frame, ms, from, who, reasons } of standing) {
    const waits = waitsAt(evening, from, from + ms)
    faults.push({ kind: 'standstill', who: who.length > 3 ? `${who.length} players` : who.join(', '), what: `${who.length > 1 ? 'stand' : 'stands'} still for ${seconds(ms)} s in match ${game} at frame ${frame}${reasons && `: ${reasons}`}${waits > OVERFULL ? `. WORK WAITED ${waits} % OF THAT TIME ON THE MACHINE: this may be its fault and not the game's` : ''}` })
  }
  for (const { match, engine } of enginesOf(evening)) if (evening.engine && engine !== evening.engine && engine !== `${evening.engine} and ${SERVED}`) faults.push({ kind: 'other engine', who: 'all', what: `match ${match} was played by ${engine}, and ${evening.engine} was asked for` })
  for (const { guest: { name } } of all.filter(came => of(came, 'did').some(({ what }) => what.startsWith('has to press')))) faults.push({ kind: 'waited', who: name, what: 'pressed PLAY GAME, and nothing came of it until he pressed once more' })
  const taken = takeOvers(evening)
  for (const { who, game, from } of taken) if (from < FIRST) faults.push({ kind: 'taken over', who, what: `loses his army to a computer at frame ${from} of match ${game}, before he has played for ten seconds` })
  for (const { guest: { name } } of all) for (let game = 1; game <= matches; game++) {
    const short = taken.filter(one => one.who === name && one.game === game && one.until !== null && one.until - one.from < SHORT)
    const length = Math.max(0, ...all.flatMap(came => of(came, 'over')).filter(over => over.game === game).map(({ frame }) => frame))
    if (short.length > Math.max(1, length / TEN_MINUTES)) faults.push({ kind: 'taken over', who: name, what: `loses his army for less than five seconds ${short.length} times in match ${game}: at frames ${short.map(({ from }) => from).join(', ')}` })
  }
  // From the last one who is ready to the start.
  const ready = all.flatMap(came => of(came, 'did')).filter(({ what }) => what.startsWith('is ready')).map(({ at }) => at)
  for (const { at, what } of of(all[0]!, 'did')) {
    if (!what.startsWith('starts match')) continue
    const since = (at - Math.max(...ready.filter(time => time < at + AT_ONCE))) / 1000
    if (since > LONGEST_START) faults.push({ kind: 'waited', who: 'all', what: `${what}, ${since.toFixed(0)} s after the last one was ready` })
  }
  return faults
}

const middle = (list: readonly number[], part = 0.5): number => list.toSorted((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] ?? NaN
const round = (n: number, digits = 0): string => (Number.isFinite(n) ? n.toFixed(digits) : '-')

export const HEAD = ['| Who | Line: as told, as measured | What was planned for him | What happened | Longest standstill, s: his own doing, other | Pictures a second | MB | Processors | Texts |', '|---|---|---|---|---|---|---|---|---|']
export function rowOf(came: Came): string {
  const { guest: { name, about, line, browser, draws }, measured } = came, away = absences(came)
  const stands = standsOf(came), isOwn = ({ from, ms }: (typeof stands)[number]): boolean => away.some(([a, b]) => from + ms > a && from < b)
  const longest = (list: typeof stands): string => round(Math.max(0, ...list.map(({ ms }) => ms)) / 1000, 1)
  const now = of(came, 'now'), playing = now.filter(({ place }) => place === 'match')
  const spans = playing.slice(1).map((one, i) => ({ seconds: (one.at - playing[i]!.at) / 1000, pictures: one.pictures, work: one.processor - playing[i]!.processor })).filter(({ seconds, work }) => seconds < 8 && work >= 0)
  const told = `${line.delay} ms${line.loss ? `, ${line.loss} % lost` : ''}${line.uneven ? `, uneven by ${line.uneven} ms` : ''}${line.rate ? `, ${line.rate} kbit/s` : ''}`
  return `| ${[
    `${name}${browser === 'chromium' ? '' : `, ${browser}`}`, `${told}; ${measured ? `${measured.delay} ms, ${measured.loss} % lost there and back, ${measured.rate > 20_000 ? 'more than 20,000' : measured.rate} kbit/s` : 'not measured'}`, about,
    of(came, 'did').filter(({ what }) => !/^(chooses|presses|opens|sees|is ready)/.test(what)).map(({ what }) => what).join(', '), `${longest(joined(stands.filter(isOwn)))}, ${longest(joined(stands.filter(stand => !isOwn(stand))))}`,
    draws ? round(middle(spans.map(({ pictures, seconds }) => pictures / seconds)), 1) : 'blind', round(Math.max(...now.map(({ memory }) => memory))), round(middle(spans.map(({ work, seconds }) => work / seconds)), 1), of(came, 'text').length,
  ].join(' | ')} |`
}

/** Every text once, as strangers read it: where it stood, who read it first, and the picture of it. */
export function textsOf({ all }: Evening): { where: string; text: string; who: string[]; picture: string }[] {
  const texts = new Map<string, { where: string; text: string; who: string[]; picture: string }>()
  for (const came of all) for (const { text: { where, text }, picture = '' } of of(came, 'text')) {
    const key = `${where} ${text.replace(/\d+/g, '0')}`, known = texts.get(key) ?? texts.set(key, { where, text, who: [], picture }).get(key)!
    if (!known.who.includes(came.guest.name)) known.who.push(came.guest.name)
    known.picture ||= picture
  }
  return [...texts.values()]
}

/** What is planted has to be found. A bit may be healed before anybody notices, and then it is found all the same. */
export const PLANTS = {
  thrown: (evening: Evening): boolean => faultsOf(evening).some(({ kind }) => kind === 'thrown out'),
  stop: (evening: Evening): boolean => faultsOf(evening).some(({ kind, who, what }) => kind === 'standstill' && /player|,/.test(who) && !/gone|behind/.test(what)),
  bit: (evening: Evening): boolean => partings(evening).length > 0,
  over: (evening: Evening): boolean => evening.all.every(came => new Set(of(came, 'match').filter(({ game }) => game === 1).map(({ engine }) => engine)).size === 2),
}
