/** From what an engine has said of a scene to numbers. It knows of no engine, so all columns are measured with one and the same. */
import type { Line, Word } from './scene.ts'

/**
 * s: a time or a time between two things, in seconds. x: something that adds up or goes on, a rate, a length, harm. n: how many.
 * What counts as the same follows from that: compare.ts.
 */
export type Unit = 's' | 'x' | 'n'
export type Values = Record<string, readonly [number, Unit]>
type Event = Line

/** What happened in one cell of a scene, with the numbers of the cell itself; whoever came later has the number he was given. */
export class Log {
  readonly events: readonly Event[]
  readonly end: number

  constructor(events: readonly Event[], end: number) {
    this.events = events
    this.end = end
  }

  /** Its health and how it changes: losses are below 0. */
  changes(who: number, from: number): (readonly [time: number, by: number])[] {
    const changes: (readonly [number, number])[] = []
    let now = NaN
    for (const [time, verb, whom, health] of this.events) if (whom === who && (verb === 'whole' || verb === 'health')) {
      if (verb === 'health' && time >= from && Number.isFinite(now)) changes.push([time, (health as number) - now])
      now = health as number
    }
    return changes
  }
  /** Only what happened from one second to another. */
  between(from: number, to: number): Log { return new Log(this.events.filter(([time]) => time >= from - 1e-9 && time < to - 1e-9), Math.min(to, this.end)) }

  of(verb: string, who?: Word): Event[] { return this.events.filter(event => event[1] === verb && (who === undefined || event[2] === who)) }
  /** When something is first so, from `after` on. */
  first(verb: string, who: Word | undefined, is: (event: Event) => boolean = () => true, after = 0): number { return this.of(verb, who).find(event => event[0] >= after && is(event))?.[0] ?? NaN }
}

const median = (list: readonly number[]): number => (list.length ? [...list].sort((a, b) => a - b)[(list.length - 1) >> 1]! : NaN)
const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0)
const gaps = (times: readonly number[]): number[] => times.slice(1).map((time, i) => time - times[i]!)
/** Without what did not happen. */
export const only = (values: Record<string, readonly [number, Unit]>): Values => Object.fromEntries(Object.entries(values).filter(([, [value]]) => Number.isFinite(value)))

interface Rhythm {
  first: number
  between: number
  loading: number
  /** Until the shots come as fast as they will, for what has to get going. */
  going: number
  /** Whole rounds, from a first shot of a full weapon to another, or ten seconds. */
  span: number
}
const TEN = 10
/** Shots of one: how they follow each other. What is much longer than most gaps is loading, unless all before it were as long. */
function rhythm(times: readonly number[]): Rhythm {
  const all = gaps(times), between = median(all), isLong = (gap: number): boolean => gap > 1.5 * between + 0.02
  const going = isLong(all[0]!) ? all.findIndex(gap => !isLong(gap)) : 0, long = all.flatMap((gap, i) => (i > going && isLong(gap) ? [i + 1] : []))
  return { first: times[0]!, between, loading: median(long.map(i => times[i]! - times[i - 1]!)), going: going > 1 ? times[going]! - times[0]! : NaN, span: long.length ? times[long.at(-1)!]! - times[0]! : TEN }
}
/** The sum over so many seconds from the first on. Each counts for the time until the next one, so it does not matter whether one more comes just before the end. Whoever has fired all that he has in a moment has no rate. */
function over(events: readonly (readonly [time: number, amount: number])[], span: number): number {
  const until = events[0]![0] + span
  return events.length < 2 || events.at(-1)![0] - events[0]![0] < Math.min(span, TEN / 2) - 1e-6 ? NaN : sum(events.slice(0, -1).map(([time, amount], i) => (time >= until ? 0 : amount * Math.min(1, (until - time) / (events[i + 1]![0] - time))))) * TEN / Math.min(span, events.at(-1)![0] - events[0]![0])
}

/** How those of player 1 shoot, by weapons, after an order at second `order`. */
export function shots(log: Log, order: number, isMine: (who: number) => boolean = who => who !== 2): Values {
  const values: Values = {}, weapons = new Map<string, Map<number, number[]>>()
  for (const [time, , who, weapon] of log.of('shot')) {
    if (time < order || !isMine(who as number)) continue
    const shooters = weapons.get(weapon as string) ?? weapons.set(weapon as string, new Map()).get(weapon as string)!
    ;(shooters.get(who as number) ?? shooters.set(who as number, []).get(who as number)!).push(time)
  }
  for (const [weapon, shooters] of weapons) {
    const lists = [...shooters.values()], all = lists.map(rhythm), many = lists.filter(list => list.length > 1).map(list => over(list.map(time => [time, 1]), rhythm(list).span))
    Object.assign(values, only({
      [`${weapon}: first shot`]: [Math.min(...all.map(({ first }) => first)) - order, 's'], [`${weapon}: between shots`]: [median(all.map(({ between }) => between).filter(Number.isFinite)), 's'],
      [`${weapon}: loading`]: [median(all.map(({ loading }) => loading).filter(Number.isFinite)), 's'], [`${weapon}: gets going in`]: [median(all.map(({ going }) => going).filter(Number.isFinite)), 's'],
      [`${weapon}: shots in 10 s`]: [many.length ? sum(many) : NaN, 'x'], ...(many.length && !many.some(Number.isFinite) ? { [`${weapon}: shots in all`]: [sum(lists.map(list => list.length)), 'n'] as const } : {}),
      ...(shooters.size > 1 && shooters.size < 20 ? { [`${weapon}: shooters`]: [shooters.size, 'n'] as const } : {}),
    }))
  }
  return values
}

/** What the target loses, from the first shot on. */
export function harm(log: Log, target: number, order: number): Values {
  const values: Values = {}, shot = log.first('shot', undefined, ([, , who]) => who !== target, order), times = log.of('shot').filter(([time, , who]) => who !== target && time >= order).map(([time]) => time)
  const hits = log.changes(target, order).filter(([, by]) => by < 0).map(([time, by]) => [time, -by] as const)
  if (hits.length === 0) return values
  // Shots of several weapons have no rounds in common, so there it is plain ten seconds.
  const weapons = new Set(log.of('shot').filter(([time, , who]) => who !== target && time >= order).map(([, , who, weapon]) => `${who} ${weapon}`)), span = weapons.size > 1 ? TEN : rhythm(times.length > 1 ? times : hits.map(([time]) => time)).span, ten = over(hits, span)
  return only({
    'first harm after the shot': [hits[0]![0] - shot, 's'], 'harm each time': [median(hits.map(([, amount]) => amount)), 'x'], 'harm in 10 s': [ten, 'x'], ...(Number.isFinite(ten) ? {} : { 'harm in all': [sum(hits.map(([, amount]) => amount)), 'x'] as const }),
  })
}

/** The first disabling amounts on the target. */
export function subdual(log: Log, target: number, order: number): Values {
  const some = log.of('subdued', target).filter(([time]) => time >= order).map(([time, , , amount]) => [time, amount as number] as const)
  const most = Math.max(0, ...some.map(([, amount]) => amount)), falls = some.filter(([, amount], i) => i > 0 && amount < some[i - 1]![1])
  if (!some.length) return {}
  return only({ 'disabling, first': [some[0]![1], 'x'], 'disabling, most': [most, 'x'], 'disabling, wears off each': [median(gaps(falls.map(([time]) => time))), 's'] })
}

/** What somebody is and for how long, by the names of its states. */
export function states(log: Log, who: number, order: number, words: RegExp): Values {
  const values: Values = {}, since = new Map<string, number>(), done = new Set<string>()
  for (const [time, , , ...now] of log.of('state', who)) {
    for (const word of now as string[]) if (words.test(word) && !since.has(word)) since.set(word, time)
    for (const [word, from] of since) if (!now.includes(word)) {
      since.delete(word)
      if (time < order) continue
      if (!done.has(word)) {
        if (from >= order) values[`${word} after`] = [from - order, 's']
        values[from >= order ? `${word} lasts` : `${word} ends after`] = [time - Math.max(from, order), 's']
      }
      done.add(word)
    }
  }
  for (const [word, from] of since) if (from >= order && !done.has(word)) values[`${word} after`] = [from - order, 's']
  return values
}

export interface Track { t: number[]; x: number[]; y: number[]; z: number[]; a: number[]; way: number[] }
export function track(log: Log, who: number): Track {
  const places = log.of('place', who) as unknown as [number, string, number, number, number, number, number][]
  const way = [0]
  for (let i = 1; i < places.length; i++) way.push(way[i - 1]! + Math.hypot(places[i]![3] - places[i - 1]![3], places[i]![4] - places[i - 1]![4]))
  return { t: places.map(p => p[0]), x: places.map(p => p[3]), y: places.map(p => p[4]), z: places.map(p => p[5]), a: places.map(p => p[6]), way }
}
/** Between two steps, by a straight line. */
function crossing(t: readonly number[], v: readonly number[], goal: number, from = 0): number {
  for (let i = Math.max(1, from); i < v.length; i++) if (v[i]! >= goal) return v[i] === v[i - 1] ? t[i]! : t[i - 1]! + ((goal - v[i - 1]!) / (v[i]! - v[i - 1]!)) * (t[i]! - t[i - 1]!)
  return NaN
}
const DEGREES = 180 / Math.PI

/** How it drives from an order on until `until`. */
export function drive(log: Log, who: number, order: number, until = log.end): Values {
  const { t, x, y, way, a } = track(log, who), from = t.findIndex(time => time >= order - 1e-9)
  if (from < 0) return {}
  const last = t.findLastIndex(time => time <= until + 1e-9), base = way[from]!, gone = way.map(w => w - base), a0 = a[from]!
  const turned = a.map(angle => Math.abs(Math.atan2(Math.sin(angle - a0), Math.cos(angle - a0))) * DEGREES)
  const end = gone[last]!, most = Math.max(...turned.slice(from, last + 1)), [early, late] = [0.25, 0.75].map(part => crossing(t, gone, part * end, from)) as [number, number]
  let still = last
  while (still > from && way[last]! - way[still - 1]! < 0.05) still--
  return only({
    'sets off': [crossing(t, gone, 0.5, from) - order, 's'], 'is 50 away': [crossing(t, gone, 50, from) - order, 's'], 'is 200 away': [crossing(t, gone, 200, from) - order, 's'], 'speed on the way': [end > 20 ? end / 2 / (late - early) : NaN, 'x'],
    // Where somebody is who still moves at the end of the game says nothing.
    ...(end > 0.5 && still < last ? { 'way in all': [end, 'x'], 'stands': [t[still]! - order, 's'], 'ends beside its start': [Math.hypot(x[last]! - x[from]!, y[last]! - y[from]!), 'x'] } as const : {}),
    'nearly a quarter turn': [most > 80 ? crossing(t, turned, 75, from) - order : NaN, 's'], 'nearly a half turn': [most > 172 ? crossing(t, turned, 165, from) - order : NaN, 's'],
  })
}
/** From an order to stop until it stands. */
export function stop(log: Log, who: number, order: number): Values {
  const { t, way } = track(log, who), from = t.findIndex(time => time >= order - 1e-9)
  if (from < 1) return {}
  let still = way.length - 1
  while (still > from && way.at(-1)! - way[still - 1]! < 0.05) still--
  return { 'rolls on': [way.at(-1)! - way[from - 1]!, 'x'], 'stands after': [t[still]! - order, 's'] }
}
/** How fast the turret turns in the middle half of its first turn, if that is one that can be seen: the last step of it is as long as it has to be. */
export function turret(log: Log, who: number, order: number): Values {
  const turns = log.of('turret', who) as unknown as [number, string, number, number, number][], from = Math.max(0, turns.findLastIndex(([time]) => time < order))
  const speed = (at: 3 | 4): number => {
    const t = [turns[from]?.[0] ?? 0], way = [0]
    for (let i = from + 1; i < turns.length; i++) {
      const [a, b] = [turns[i - 1]![at], turns[i]![at]], by = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) * DEGREES
      if (by > 0) {
        t.push(turns[i]![0])
        way.push(way.at(-1)! + by)
      } else if (way.length === 1) t[0] = turns[i]![0]
      else if (turns[i]![0] - t.at(-1)! > 0.1) break
    }
    const all = way.at(-1)!
    return all > 20 ? all / 2 / (crossing(t, way, 0.75 * all) - crossing(t, way, 0.25 * all)) : NaN
  }
  return only({ 'turret, degrees a second': [speed(3), 'x'], 'turret, up and down': [speed(4), 'x'] })
}
/** What came into the world, by kinds: when the first one, how many, and how long they stay. */
export function newcomers(log: Log, order: number): Values {
  const values: Values = {}, kinds = new Map<string, { who: number; born: number; gone: number }[]>()
  for (const [time, , who, kind] of log.of('born')) if (time >= order) (kinds.get(kind as string) ?? kinds.set(kind as string, []).get(kind as string)!).push({ who: who as number, born: time, gone: log.first('gone', who) })
  for (const [kind, list] of kinds) {
    // Who was in a plane or a house and gets out of it, one after the other.
    const outs = list.flatMap(({ who }) => log.of('in', who).filter(([, , , holder]) => holder === 0).slice(0, 1).map(([time]) => time)).sort((a, b) => a - b), flights = list.map(({ who }) => thrown(log, who, 0))
    const middle = (what: string): readonly [number, Unit] => [median(flights.flatMap(flight => (flight[what] ? [flight[what][0]] : []))), 'x']
    Object.assign(values, only({
      [`${kind}: gets out after`]: [(outs[0] ?? NaN) - order, 's'], [`${kind}: one after the other`]: [median(gaps(outs)), 's'], [`${kind}: flies so far`]: middle('is thrown so far'), [`${kind}: flies so high`]: middle('so high'),
    }))
    Object.assign(values, only({ [`${kind}: comes after`]: [list[0]!.born - order, 's'], [`${kind}: how many`]: [list.length, 'n'], [`${kind}: stays`]: [median(list.map(({ born, gone }) => gone - born).filter(Number.isFinite)), 's'] }))
  }
  return values
}

/** All that becomes of somebody. */
export function fate(log: Log, who: number, order: number, name = ''): Values {
  const say = name ? `${name}: ` : '', changes = log.changes(who, order), losses = changes.filter(([, by]) => by < 0).map(([time, by]) => [time, -by] as const), gains = changes.filter(([, by]) => by > 0)
  const ends = (verb: string): readonly [number, Unit] => [log.first(verb, who, undefined, order) - order, 's']
  return only({
    [`${say}first harm`]: [(losses[0]?.[0] ?? NaN) - order, 's'], [`${say}harm in all`]: [losses.length ? sum(losses.map(([, amount]) => amount)) : NaN, 'x'], [`${say}last harm`]: [losses.length > 1 ? losses.at(-1)![0] - order : NaN, 's'],
    [`${say}first healing`]: [(gains[0]?.[0] ?? NaN) - order, 's'], [`${say}healed in all`]: [gains.length ? sum(gains.map(([, amount]) => amount)) : NaN, 'x'], [`${say}last healing`]: [gains.length > 1 ? gains.at(-1)![0] - order : NaN, 's'],
    [`${say}dead after`]: ends('dead'), [`${say}gone after`]: ends('gone'), [`${say}another's after`]: ends('owner'),
    ...Object.fromEntries(Object.entries(states(log, who, order, /./)).filter(([word, [value]]) => !(value === 0 && /PARALYZED|^CAN_/.test(word))).map(([word, value]) => [`${say}${word}`, value])),
  })
}
/** Each rank that somebody reaches. */
export const ranks = (log: Log, who: number, order: number): Values => Object.fromEntries(log.of('rank', who).filter(([time]) => time >= order).map(([time, , , rank]) => [`rank ${rank} after`, [time - order, 's'] as const]))
/** How far, how high and how long somebody is moved who has not asked for it. */
export function thrown(log: Log, who: number, order: number, name = ''): Values {
  const { t, x, y, z } = track(log, who), say = name ? `${name}: ` : '', from = t.findIndex(time => time >= order - 1e-9)
  if (from < 0) return {}
  const far = Math.hypot(x.at(-1)! - x[from]!, y.at(-1)! - y[from]!), high = Math.max(...z.slice(from)) - z.at(-1)!
  let still = t.length - 1
  while (still > from && Math.hypot(x.at(-1)! - x[still - 1]!, y.at(-1)! - y[still - 1]!, z.at(-1)! - z[still - 1]!) < 0.05) still--
  return far < 0.5 && high < 0.5 ? {} : only({ [`${say}is thrown so far`]: [far, 'x'], [`${say}so high`]: [high, 'x'], [`${say}lies still after`]: [still < t.length - 1 ? t[still]! - order : NaN, 's'] })
}
/** Money of player 1: what each payment brings, how often one comes, and what comes in ten seconds. */
export function money(log: Log, order: number): Values {
  const got: [number, number][] = []
  let has = NaN
  for (const [time, , , now] of log.of('money', 1)) {
    if (time > order && (now as number) > has) got.push([time, (now as number) - has])
    has = now as number
  }
  const { between, span } = got.length > 1 ? rhythm(got.map(([time]) => time)) : { between: NaN, span: TEN }
  return only({
    'first money': [(got[0]?.[0] ?? NaN) - order, 's'], 'money each time': [median(got.map(([, amount]) => amount)), 'x'], 'between payments': [between, 's'],
    'money in 10 s': [got.length > 1 ? over(got, Math.max(span, got.at(-1)![0] - got[0]![0])) : NaN, 'x'],
  })
}
/** When a power is ready again after the first time that it waits. */
export function returns(log: Log, who: number, order: number): Values {
  const values: Values = {}
  for (const [used, , , power, now] of log.of('power', who)) {
    if (used < order || now !== 'waiting' || `${power}: is ready again after` in values) continue
    const ready = log.of('power', who).find(([time, , , other, state]) => time > used && other === power && state === 'ready')
    Object.assign(values, only({ [`${power}: is used after`]: [used - order, 's'], [`${power}: is ready again after`]: [(ready?.[0] ?? NaN) - used, 's'] }))
  }
  return values
}
/** How often each weapon was fired in all, and when first. */
export function volleys(log: Log, order: number): Values {
  const values: Values = {}, weapons = new Map<string, number[]>()
  for (const [time, , , weapon] of log.of('shot')) if (time >= order) (weapons.get(weapon as string) ?? weapons.set(weapon as string, []).get(weapon as string)!).push(time)
  for (const [weapon, times] of weapons) Object.assign(values, only({ [`${weapon}: first shot`]: [times[0]! - order, 's'], [`${weapon}: shots in all`]: [times.length, 'x'], [`${weapon}: last shot`]: [times.length > 1 ? times.at(-1)! - order : NaN, 's'] }))
  return values
}
/** The same, said of something: 'later: first shot'. */
export const named = (name: string, values: Values): Values => Object.fromEntries(Object.entries(values).map(([what, value]) => [`${name}: ${what}`, value]))
/** How long the enemy's power is another one. */
export function energy(log: Log, order: number): Values {
  const all = log.of('energy', 2), before = all.findLast(([time]) => time < order), changed = all.find(([time, , , made]) => time >= order && made !== before?.[3]), back = changed && all.find(([time, , , made]) => time > changed[0] && made === before?.[3])
  return only({ 'his power changes after': [(changed?.[0] ?? NaN) - order, 's'], 'his power is back after': [changed && back ? back[0] - changed[0] : NaN, 's'] })
}
