// The texts of INI files, as far as somebody has to know them who wants to say what a mod has changed: a block is a list of lines, each under the names of the blocks in which it stands.

/** Of one block in the files, such as `Object Tank` */
export interface Block { kind: string; name: string; lines: readonly string[] }
/** `path` is `Behavior AutoHealBehavior.HealingAmount`, or the word alone for a line of the block itself. */
export interface Line { path: string; value: string }

/** Words of an Object behind which lines of their own follow, up to an End */
const OPENS = /^(Body|Behavior|Draw|ClientUpdate|ClientBehavior|InheritableModule|OverrideableByLikeKind|AddModule|ReplaceModule|ArmorSet|WeaponSet|UnitSpecificSounds|UnitSpecificFX|Prerequisites|DefaultConditionState|ConditionState|TransitionState|Turret|AltTurret)$/i
/** Those that are called by what stands behind them: each class of modules is a thing of its own. */
const BY_CLASS = /^(Body|Behavior|Draw|ClientUpdate|ClientBehavior)$/i
/** All looks of a model count as one: they are as many as its states. */
const BY_KIND = /^(DefaultConditionState|ConditionState|TransitionState)$/i

const plain = (text: string): string => text.replaceAll('\t', ' ').replace(/\s+/g, ' ').trim()
/** `Word = value`, or `Word value` */
function halves(text: string): [word: string, value: string] {
  const line = plain(text), at = line.search(/[ =]/)
  return at < 0 ? [line, ''] : [line.slice(0, at), line.slice(at).replace(/^ ?= ?/, '').trim()]
}

/** What stands in an Object, without the names of its modules, which mean nothing */
export function linesOf({ lines }: Block): Line[] {
  const all: Line[] = [], inside: string[] = []
  for (const text of lines) {
    const [word, value] = halves(text)
    if (word === '') continue
    if (/^end$/i.test(word)) {
      inside.pop()
      continue
    }
    const path = [...inside.slice(-1), word].join('.')
    if (!OPENS.test(word)) {
      all.push({ path, value })
      continue
    }
    const [first = ''] = value.split(' ')
    inside.push(BY_CLASS.test(word) ? first : BY_KIND.test(word) ? 'ConditionState' : word)
    if (BY_CLASS.test(word)) all.push({ path: word, value: first })
  }
  return all
}

/** The first line with this word, as the later ones of a state */
export const valueIn = (lines: readonly Line[], path: string): string => lines.find(line => line.path.toLowerCase() === path.toLowerCase())?.value ?? ''

const keyOf = ({ path, value }: Line): string => `${path}=${value}`.toLowerCase()
/** What one has and the other has not, each as often as it is missing */
export function beyond(mine: readonly Line[], other: readonly Line[]): Line[] {
  const left = new Map<string, number>()
  for (const line of other) left.set(keyOf(line), (left.get(keyOf(line)) ?? 0) + 1)
  return mine.filter(line => {
    const count = left.get(keyOf(line)) ?? 0
    if (count > 0) left.set(keyOf(line), count - 1)
    return count === 0
  })
}

/** For each of `things` the one of `others` that is most like it: whose lines are the same, and those most that few have. `fits` is 0 for who cannot be it, and more for who is likely. */
export function nearest(things: ReadonlyMap<string, readonly Line[]>, others: ReadonlyMap<string, readonly Line[]>, fits: (thing: string, other: string) => number): Map<string, string> {
  const having = new Map<string, Set<string>>(), sizes = new Map<string, number>()
  for (const [name, lines] of others) for (const key of new Set(lines.map(keyOf))) having.set(key, (having.get(key) ?? new Set()).add(name))
  const worth = (key: string): number => 0.02 + 1 / (having.get(key)?.size ?? 1)
  for (const [name, lines] of others) sizes.set(name, [...new Set(lines.map(keyOf))].reduce((sum, key) => sum + worth(key), 0))
  return new Map([...things].flatMap(([thing, lines]) => {
    const same = new Map<string, number>()
    for (const key of new Set(lines.map(keyOf))) for (const name of having.get(key) ?? []) same.set(name, (same.get(name) ?? 0) + worth(key))
    let best = '', most = 0
    for (const [name, sum] of same) {
      const score = (sum / Math.sqrt(1 + sizes.get(name)!)) * fits(thing, name)
      if (score > most) [best, most] = [name, score]
    }
    return best === '' ? [] : [[thing, best] as const]
  }))
}
