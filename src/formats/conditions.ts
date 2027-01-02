// What a trait may wait for (docs/own-models.md, "Only while something is so"). Its lot is drawn once for life like all others, and it is seen while its condition holds. This is the one list of them, for whatever has a model.
//
// `by`: who says whether it holds. 'match': the engine, which looks at the thing (src/engine/conditions.ts), and a bit in its row has the answer. 'drawing': the crate, which has it anyway (`When` of rust/draw/src/waits.rs), so no
// machine hears of it. `form`: what stands behind it in the table, if anything does.

interface Kind { by: 'match' | 'drawing'; form?: RegExp; says: string }
const NAMES = /^!?[\w.]{1,40}(, !?[\w.]{1,40}){0,15}$/
export const CONDITIONS = {
  /** It rests in its place on an airfield or a carrier, for five seconds by now. */
  parked: { by: 'match', says: 'it stands in its place on an airfield or a carrier and has no order' },
  /** One of these parts of the game's model is shown, or with a ! before it is not shown. */
  part: { by: 'drawing', form: NAMES, says: 'names parts of the model of the game: "BURNERFX01" while it is shown, "!BURNERFX01" while it is not, and of several with commas one is enough' },
  /** So many seconds since it did something, as whoever looks has seen it: who comes to see it does not learn how long it stood there before. */
  stood: { by: 'drawing', form: /^([1-9]|[1-9]\d|[1-5]\d\d)$/, says: 'is a number of seconds from 1 to 599: so long it has stood still, as you have seen it' },
  snow: { by: 'drawing', says: 'it is winter on the map' },
  /** As near as the game's own camera comes. Everybody has his own. */
  near: { by: 'drawing', says: 'the camera is near' },
} as const satisfies Record<string, Kind>

export type ConditionName = keyof typeof CONDITIONS
export type ByMatch = { [Name in ConditionName]: (typeof CONDITIONS)[Name]['by'] extends 'match' ? Name : never }[ConditionName]
export interface Condition { name: ConditionName; value: string }

export const kindOf = (name: string): Kind | null => (Object.hasOwn(CONDITIONS, name) ? CONDITIONS[name as ConditionName] : null)
const isByMatch = (one: Condition): one is Condition & { name: ByMatch } => CONDITIONS[one.name].by === 'match'
export const wordOf = ({ name, value }: Condition): string => (value === '' ? name : `${name} ${value}`)
/** The names of parts behind `part`. `isShown`: it waits until this one is shown, or else until it is not. */
export const partsOf = (when: readonly Condition[]): { name: string; isShown: boolean }[] =>
  when.filter(({ name }) => name === 'part').flatMap(({ value }) => value.split(', ')).map(name => ({ name: name.replace('!', ''), isShown: !name.startsWith('!') }))
const isSame = (a: Condition, b: Condition): boolean => a.name === b.name && a.value === b.value

/** What the engine is asked of the things with this model: the first is bit 0 of `Unit::answers` (rust/draw/src/format.rs). */
export function asksOf(lines: readonly { when: readonly Condition[] }[]): (Condition & { name: ByMatch })[] {
  const all = lines.flatMap(({ when }) => when.filter(isByMatch))
  return all.filter((one, at) => all.findIndex(other => isSame(one, other)) === at)
}
/** The bits of these among `asks` */
export const bitsOfAsks = (when: readonly Condition[], asks: readonly Condition[]): number => when.filter(isByMatch).reduce((bits, one) => bits | (1 << asks.findIndex(other => isSame(one, other))), 0) >>> 0
