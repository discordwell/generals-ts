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
/** The sum over so many seconds from the first on. Each counts for the time until the next one, so it does not matter whether one more comes just before the end. */
function over(events: readonly (readonly [time: number, amount: number])[], span: number): number {
  const until = events[0]![0] + span
  return events.length < 2 ? NaN : sum(events.slice(0, -1).map(([time, amount], i) => amount * Math.min(1, Math.max(0, (until - time) / (events[i + 1]![0] - time))))) * TEN / Math.min(span, events.at(-1)![0] - events[0]![0])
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
      [`${weapon}: shots in 10 s`]: [many.length ? sum(many) : NaN, 'x'],
      ...(shooters.size > 1 && shooters.size < 20 ? { [`${weapon}: shooters`]: [shooters.size, 'n'] as const } : {}),
    }))
  }
  return values
}

/** What the target loses, from the first shot on. `kind` is health, or subdued for what only disables. */
export function harm(log: Log, target: number, order: number, health: number): Values {
  const values: Values = {}, shot = log.first('shot', undefined, ([, , who]) => who !== target, order), times = log.of('shot').filter(([time, , who]) => who !== target && time >= order).map(([time]) => time)
  let now = health
  const hits: [time: number, amount: number][] = []
  for (const [time, , , left] of log.of('health', target)) {
    if ((left as number) < now && time >= order) hits.push([time, now - (left as number)])
    now = left as number
  }
  if (hits.length === 0) return values
  const { span } = rhythm(times.length > 1 ? times : hits.map(([time]) => time)), ten = over(hits, span)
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
  let top = 0
  for (let i = from, j = from; j <= last; j++) {
    while (t[j]! - t[i]! > 1 + 1e-9) i++
    if (t[j]! - t[i]! > 1 - 1e-9) top = Math.max(top, way[j]! - way[i]!)
  }
  const end = gone[last]!, most = Math.max(...turned.slice(from, last + 1))
  let still = last
  while (still > from && way[last]! - way[still - 1]! < 0.05) still--
  return only({
    'sets off': [crossing(t, gone, 0.5, from) - order, 's'], 'is 50 away': [crossing(t, gone, 50, from) - order, 's'], 'is 200 away': [crossing(t, gone, 200, from) - order, 's'], 'greatest speed': [top || NaN, 'x'],
    'way in all': [end > 0.5 ? end : NaN, 'x'], 'stands': [end > 0.5 && still < last ? t[still]! - order : NaN, 's'], 'ends beside its start': [end > 0.5 ? Math.hypot(x[last]! - x[from]!, y[last]! - y[from]!) : NaN, 'x'],
    'a quarter turn': [most > 91 ? crossing(t, turned, 90, from) - order : NaN, 's'], 'nearly a half turn': [most > 170 ? crossing(t, turned, 170, from) - order : NaN, 's'],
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
/** How fast the turret turns, and when it stands on the target. */
export function turret(log: Log, who: number, order: number): Values {
  const turns = log.of('turret', who) as unknown as [number, string, number, number, number][]
  let top = 0, lift = 0
  const turn = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) * DEGREES
  // Over a tenth of a second, so that it does not matter how fine the steps are.
  for (let i = 0, j = 0; j < turns.length; j++) {
    while (turns[j]![0] - turns[i]![0] > 0.1 + 1e-6) i++
    if (turns[i]![0] >= order && turns[j]![0] - turns[i]![0] > 0.1 - 1e-6) [top, lift] = [Math.max(top, turn(turns[j]![3], turns[i]![3]) * 10), Math.max(lift, turn(turns[j]![4], turns[i]![4]) * 10)]
  }
  return only({ 'turret, degrees a second': [top || NaN, 'x'], 'turret, up and down': [lift || NaN, 'x'] })
}
