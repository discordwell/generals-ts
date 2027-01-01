// What stays of a match that is over: who played it with which army, on which map, by which rules, how it ended, when each fell, and how long it was. It has one form, whoever has worked the match out: a machine that plays it for all
// (rust/host), or the computers of the players. docs/hosted.md says what it looks like as a file.
//
// Nobody who works a match out says a name here. Places are enough, and the relay knows who sat where. It tells the host alone, and forgets it with the room.

import { exactly, flag, list, oneOf, record, text, toHex, uint, upTo, type ValueOf } from './bytes.ts'

/** As in protocol.ts, which has these forms in its letters: so this file cannot ask that one. */
const SLOTS = 64, MOST = { name: 60, value: 500 } as const

/** One side was left, the host has ended it, or nobody was there any more. */
export const HOW = ['won', 'ended', 'left'] as const
const score = { unitsBuilt: uint, unitsLost: uint, unitsDestroyed: uint, buildingsBuilt: uint, buildingsLost: uint, buildingsDestroyed: uint, earned: uint } as const
const row = {
  slot: upTo(SLOTS - 1),
  /** His army, as the game's files call it. Chance may have chosen it. */
  side: text(MOST.name),
  /** At the end a computer led it. */
  isLed: flag,
  /** Or his allies have */
  hasWon: flag,
  /** One more than the second in which he was out, or 0 */
  out: uint,
  ...score,
} as const
/** What is known to whoever has worked the match out. rust/host/src/ours.rs has the same. */
export const ending = { seconds: uint, how: oneOf(...HOW), players: list(record(row), SLOTS) } as const
const endingField = record(ending)
export type Ending = ValueOf<typeof endingField>
/** What was ordered in it, on the machine that has played it: the name of its folder there, and the checksum (SHA-256) and the size of the file `match` in it */
const recorded = record({ name: text(MOST.name), sum: exactly(32), size: uint })
export const recording = list(recorded, 1)
export type Recording = ValueOf<typeof recorded>

/** How strong a computer is, each by its letter in the line of settings */
export const COMPUTERS = { E: 'easy', M: 'medium', H: 'hard', B: 'brutal' } as const
export const LEVELS = ['person', ...Object.values(COMPUTERS)] as const
/** A machine that has played it for all, or the computer of one of the players that has; a referee that has worked it out too; or the computers of all players */
export const SAYS = ['machine', 'page', 'referee', 'players'] as const
export const result = record({
  /** Seconds since 1970, by the clock of the relay, and the how manieth match of its room it was. By these two a host knows a match again. */
  began: uint, number: uint,
  seconds: uint,
  /** 'unclear': the computers of the players have come to different ends. */
  how: oneOf(...HOW, 'unclear'),
  /** It did not stay so: the host had the match go on from an earlier moment, and that one has a record of its own. */
  isTakenBack: flag,
  map: text(MOST.value),
  rules: record({ isOptimized: flag, cash: uint, superweapons: uint, changes: text(MOST.value), reach: text(MOST.value), balance: text(MOST.value), pack: text(MOST.value) }),
  players: list(record({ ...row, name: text(MOST.name), level: oneOf(...LEVELS), team: uint }), SLOTS),
  /** Who says so, and how many of them say the same and something else */
  by: oneOf(...SAYS), same: uint, otherwise: uint,
  recording,
})
export type Result = ValueOf<typeof result>

/** The numbers of a balance set are long, and its name is enough. */
export const withoutSet = (settings: string): string => settings.replace(/(:B\d+\*[^*:;]*\*)[^:;]*/, '$1')

/** What stands in the line of settings of a match (settingsOf in machines.ts) about the rules and about who plays. */
function readSettings(settings: string): { map: string; rules: Omit<Result['rules'], 'pack'>; slots: Map<number, { level: (typeof LEVELS)[number]; team: number }> } {
  const words = new Map(settings.split(';').map(pair => [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)])), all = (words.get('S') ?? '').split(':')
  const number = (text: string | undefined): number => Math.max(0, Math.trunc(Number(text)) || 0)
  const slots = new Map<number, { level: (typeof LEVELS)[number]; team: number }>(), behind = new Map<string, string>()
  for (const [i, slot] of all.entries()) {
    const values = slot.split(',')
    // A slot has commas or is one letter, and what the rooms here have more of stands behind the slots, each with its letter.
    if (/^H[^,]*(,[^,]*){8}$/.test(slot)) slots.set(i, { level: 'person', team: number(values[7]) + (values[7] === '-1' ? 0 : 1) })
    else if (/^C\w(,-?\d+){4}$/.test(slot) && slot[1]! in COMPUTERS) slots.set(i, { level: COMPUTERS[slot[1] as keyof typeof COMPUTERS], team: number(values[4]) + (values[4] === '-1' ? 0 : 1) })
    else if (/^[BPRZ]/.test(slot)) behind.set(slot[0]!, slot.slice(1))
  }
  const cut = (text = ''): string => text.slice(0, MOST.value)
  return {
    map: cut(words.get('M')?.replace(/^\d\d/, '')), slots,
    rules: { isOptimized: behind.get('R') === '1', cash: number(words.get('SC')), superweapons: number(words.get('SR')), changes: cut(behind.get('P')), reach: cut(behind.get('Z')), balance: cut(/^\d+\*([^*]*)/.exec(behind.get('B') ?? '')?.[1]) },
  }
}

/** In which two who have worked out the same match have to agree. They see a fall some frames apart, and who leads an army is no matter of the rules. */
const wordOf = ({ how, players }: Ending): string => JSON.stringify([how, ...players.map(({ slot, side, hasWon, out }) => [slot, side, hasWon, out > 0])])
const winnersOf = ({ players }: Ending): string => players.filter(({ hasWon }) => hasWon).map(({ slot }) => slot).join()

/** What counts when several say how it ended: what most of them do, and what the referee says before all others. */
export function agreed(all: readonly Ending[], winners: readonly number[] | null): Pick<Result, 'how' | 'seconds' | 'by' | 'same' | 'otherwise'> & { players: Ending['players'] } | null {
  const groups = new Map<string, Ending[]>()
  for (const one of all) groups.set(wordOf(one), [...groups.get(wordOf(one)) ?? [], one])
  const sorted = [...groups.values()].toSorted((a, b) => b.length - a.length)
  const right = winners && sorted.find(([one]) => winnersOf(one!) === winners.join()), most = right ?? sorted[0], [first] = most ?? []
  if (!most || !first) return null
  // Whoever has loaded his page again meanwhile finds the fallen as they lie there, and has not seen when they fell.
  const fellAt = (slot: number): number => Math.min(...most.map(({ players }) => players.find(each => each.slot === slot)!.out)), one = { ...first, players: first.players.map(each => ({ ...each, out: fellAt(each.slot) })) }
  const counts = { same: most.length, otherwise: all.length - most.length }
  // It has seen the whole match and belongs to nobody. What the armies have done it does not say.
  if (winners) return { ...one, ...counts, ...(!right && { same: 0, otherwise: all.length }), how: winners.length > 0 ? 'won' : one.how === 'won' ? 'unclear' : one.how, by: 'referee', players: one.players.map(each => ({ ...each, hasWon: winners.includes(each.slot) })) }
  return counts.same > counts.otherwise ? { ...one, ...counts, by: 'players' } : { ...one, ...counts, how: 'unclear', by: 'players', players: one.players.map(each => ({ ...each, hasWon: false })) }
}

/** A match that has begun */
export interface Begun { began: number; number: number; settings: string; pack: string; names: ReadonlyMap<number, string> }
export function resultOf({ began, number, settings, pack, names }: Begun, said: NonNullable<ReturnType<typeof agreed>>, recording: Recording[] = []): Result {
  const { map, rules, slots } = readSettings(settings), { how, seconds, by, same, otherwise, players } = said
  return {
    began, number, seconds, how, isTakenBack: false, map, rules: { ...rules, pack: pack.slice(0, MOST.value) }, by, same, otherwise, recording,
    players: players.map(each => {
      const name = names.get(each.slot), { level = 'person', team = 0 } = slots.get(each.slot) ?? {}
      // Somebody who has come late has the army of a computer.
      return { ...each, name: name ?? '', level: name === undefined ? level : 'person', team }
    }),
  }
}

/** The form of the file goes up with each change of what stands in it. docs/hosted.md describes it. */
export const FORM = 1
/** One match as it stands in a file. Times are seconds since it began. */
export interface MatchFile {
  /** When it began, in UTC by the relay's clock, and the how manieth match of its room it was */
  began: string
  number: number
  seconds: number
  ended: Result['how']
  map: string
  rules: { version: 'original' | 'optimized'; cash: number; superweapons: 'all' | number; changes?: string; reach?: string; balance?: string; pack?: string }
  players: ({ place: number; name?: string; computer?: string; army: string; team: number | null; won: boolean; out: number | null; ledByComputer?: true } & { [K in keyof typeof score]: number })[]
  saidBy: { who: Result['by']; same: number; otherwise: number }
  recording: { name: string; sha256: string; bytes: number } | null
}
export function toFile({ began, number, seconds, how, map, rules, players, by, same, otherwise, recording: [recording] }: Result): MatchFile {
  return {
    began: new Date(began * 1000).toISOString().replace('.000', ''), number, seconds, ended: how, map: map.replaceAll('\\', '/'),
    rules: { version: rules.isOptimized ? 'optimized' : 'original', cash: rules.cash, superweapons: rules.superweapons === 0 ? 'all' : rules.superweapons, ...(rules.changes && { changes: rules.changes }), ...(rules.reach && { reach: rules.reach }), ...(rules.balance && { balance: rules.balance }), ...(rules.pack && { pack: rules.pack }) },
    players: players.map(({ slot, name, level, side, team, hasWon, out, isLed, ...score }) => ({
      place: slot + 1, ...(level === 'person' ? { name } : { computer: level }), army: side, team: team || null, won: hasWon, out: out > 0 ? out - 1 : null, ...(level === 'person' && isLed && { ledByComputer: true as const }), ...score,
    })),
    saidBy: { who: by, same, otherwise },
    recording: recording ? { name: recording.name, sha256: toHex(recording.sum), bytes: recording.size } : null,
  }
}
