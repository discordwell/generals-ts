// No two of a kind are quite alike (docs/own-models.md): a face, an ace on a helmet, another nose of a truck. Each of them is a trait, and each thing has an outfit, a number out of its own (src/engine/outfit.ts), by which its traits are
// drawn, each for itself. The crate does the same with them (rust/draw/src/traits.rs).

import type { Condition } from './conditions.ts'

export interface Trait {
  /** As whoever lists them calls it. By the mesh alone it is its key, `c:1`. */
  name: string
  /** Of one letter each thing has one at most. With the number it stands before the names of its meshes: `c:1 ace` */
  letter: string
  number: number
  /** How many have it, as a part of 1: one number, or one for each rank (recruit, veteran, elite, heroic), and then it never falls. Empty: a usual one, which takes turns with the other usual ones of its letter for all that the rest leave. */
  shares: readonly number[]
  /** Names of others. Who does not wear all of the first, or wears one of the second, does not get it. They bind the one that says them and not those that they name. Of one letter nobody has two, so of several needs with one letter any does. */
  needs: readonly string[]
  excludes: readonly string[]
  /** The way to do things, the first half of the names of movements, that is asked before the usual one. Empty: it brings none. */
  movements: string
  /** It is seen only while all of these hold, and is his all the same while they do not. */
  when: readonly Condition[]
  /** Several of one letter with the same word here are steps of one thing, as one mark at a barrel, two and three: they have one lot together, and of what each waits for only one is so at a time. Empty: it is none. */
  steps: string
  /** Of a kind that goes in step: so many steps he is behind the others. 0: he is with them. */
  behind: number
}
/** In the place of the letter: a trait that changes what somebody does and nothing that one sees of him, so it has no mesh, and no file knows of it. */
export const BARE = '-'
/** What a trait says of which nobody has said more than its name */
export const PLAIN = { shares: [], needs: [], excludes: [], movements: '', when: [], steps: '', behind: 0 } as const satisfies Partial<Trait>

/** In the order in which they are drawn. In a letter each has a place of its own, as wide as its share for the highest rank, and fills it from its beginning as the rank rises: so nobody exchanges one for another.
 * `from`: where it begins, and `ends`: how far it goes at each rank */
export interface Drawn extends Trait { from: number; ends: readonly number[] }

export const RANKS = 4
/** A machine that plays a match for all says it for each thing: enough that two rare ones meet as often as they should. */
export const OUTFIT_BITS = 20
export const OUTFITS = 2 ** OUTFIT_BITS
/** What fewer have nobody would ever see. */
const RAREST = 0.01
/** A bit for each of them in the crate */
const MOST = 64

export const keyOf = ({ letter, number }: Pick<Trait, 'letter' | 'number'>): string => `${letter}:${number}`
/** A lot is a whole number below this. */
const WHOLE = 2 ** 31
const NAME = /^([a-z]):(\d+)(?:\/(\d+))?(?![\d/:])\s*/i
/** What is left of the name of a mesh is that of the part in whose place it stands. */
export const withoutLetter = (name: string): string => name.replace(NAME, '')
/** The trait to which a mesh of this name belongs, by its key, or null: everybody has it. */
export function traitOf(name: string): string | null {
  const [, letter, number] = NAME.exec(name) ?? []
  return letter ? keyOf({ letter: letter.toLowerCase(), number: Number(number) }) : null
}

/** What these names of meshes say: of `a:1 head` and `a:2 head` each has one, `b:1/12 card` is on one in twelve, and with `a:3/4 head` beside the first two one in four has that. A name that makes no sense is an error in words. */
export function traitsIn(names: readonly string[]): Drawn[] {
  const all = new Map<string, Trait>()
  for (const name of names) {
    const key = traitOf(name), [, , , rare] = NAME.exec(name) ?? [], shares = rare === undefined ? [] : [1 / Number(rare)]
    if (key === null) {
      if (/^\s*\w{1,2}\s*:/.test(name)) throw new Error(`'${name}' begins like a letter and is none: a:1, or b:1/12 for one in twelve.`)
      continue
    }
    if (shares[0]! > 1) throw new Error(`'${name}': one in ${rare} there cannot be.`)
    if ((all.get(key) ?? { shares }).shares[0] !== shares[0]) throw new Error(`'${name}': others with ${key} say something else. All of them have to say how rare it is, and the same.`)
    all.set(key, { ...PLAIN, name: key, letter: key[0]!, number: Number(key.slice(2)), shares })
  }
  return settle([...all.values()])
}

/** Letter by letter, those first that others ask for. What makes no sense is an error in words. */
export function settle(traits: readonly Trait[]): Drawn[] {
  const byName = new Map(traits.map(one => [one.name, one])), letters = [...new Set(traits.map(({ letter }) => letter))].sort()
  const twice = traits.find((one, at) => byName.get(one.name) !== one || traits.findIndex(other => keyOf(other) === keyOf(one)) !== at)
  if (twice) throw new Error(`There are two traits ${twice.name} or ${keyOf(twice)}.`)
  if (traits.length > MOST) throw new Error(`There are ${traits.length} traits, and ${MOST} are the most.`)
  const asked = new Map(letters.map(letter => [letter, new Set<string>()]))
  for (const { name, letter, shares, needs, excludes } of traits) {
    if (!/^[a-z]$/.test(letter) && letter !== BARE) throw new Error(`${name}: '${letter}' is no letter from a to z.`)
    if (![0, 1, RANKS].includes(shares.length)) throw new Error(`${name}: one share for all, or one for each of the ${RANKS} ranks.`)
    if (!shares.every(share => share === 0 || (share >= RAREST && share <= 1)) || shares.at(-1) === 0) throw new Error(`${name}: a share goes from one in ${1 / RAREST} to 1.`)
    if (shares.some((share, rank) => share < (shares[rank - 1] ?? 0))) throw new Error(`${name}: whoever rises keeps what he has, so the shares may not fall from rank to rank.`)
    for (const other of [...needs, ...excludes]) {
      const there = byName.get(other)
      if (!there) throw new Error(`${name} asks for ${other}, and there is no such trait.`)
      if (there.letter === letter) throw new Error(`${name} asks for ${other}, which has its own letter: of one letter nobody has two.`)
      asked.get(letter)!.add(there.letter)
    }
    if (needs.some(need => excludes.includes(need))) throw new Error(`${name} needs what nobody has together.`)
  }
  const ordered: Drawn[] = [], done = new Set<string>()
  while (done.size < letters.length) {
    const next = letters.find(letter => !done.has(letter) && [...asked.get(letter)!].every(other => done.has(other)))
    if (next === undefined) throw new Error(`The letters ${letters.filter(letter => !done.has(letter)).join(', ')} ask for each other in a ring.`)
    done.add(next)
    const own = traits.filter(({ letter }) => letter === next).sort((a, b) => a.number - b.number), usual = own.filter(({ shares }) => shares.length === 0), rare = own.filter(({ shares }) => shares.length > 0)
    if (usual.length > 0 && rare.some(({ shares }) => shares.some(share => share !== shares[0]))) throw new Error(`Of the letter ${next} everybody has one from the beginning, and nobody gets another one with his rank: give what comes with a rank a letter of its own.`)
    let end = 0
    const places = rare.map(({ shares, steps }, at) => {
      const from = steps !== '' && rare[at - 1]?.steps === steps ? end - shares.at(-1)! : end
      end = from + shares.at(-1)!
      return { from: Math.round(from * WHOLE), ends: Array.from({ length: RANKS }, (_, rank) => Math.round((from + (shares[rank] ?? shares[0]!)) * WHOLE)) }
    })
    if (end > 1 + 1e-9 || (usual.length > 0 && (1 - end) / usual.length < RAREST)) throw new Error(`Of the letter ${next} there is more than one for each: ${rare.map(({ name, shares }) => `${name} ${shares.map(share => +share.toFixed(3)).join(', ')}`).join('; ')}${usual.length > 0 ? ` leave nothing for ${usual.map(({ name }) => name).join(', ')}` : ''}.`)
    ordered.push(...rare.map((one, i) => ({ ...one, ...places[i]! })), ...usual.map(one => ({ ...one, from: 0, ends: [0, 0, 0, 0] })))
  }
  return ordered
}

/** The end of MurmurHash3: each bit of the number turns half of those that come out. */
export function mixed(h: number): number {
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}
/** Drawn once for life, apart for each letter. `round`: whether one of the rare ones has its turn, or which of the usual ones */
const lot = (outfit: number, letter: string, round: 0 | 1): number => mixed(mixed(2 * letter.charCodeAt(0) + round) ^ outfit) >>> 1

/** Those that somebody with this outfit has at this rank. What came first stays: nothing comes that does not go with it. */
export function wornBy(outfit: number, traits: readonly Drawn[], rank = 0): Drawn[] {
  const worn: Drawn[] = [], has = (name: string): boolean => worn.some(one => one.name === name)
  const lettersOf = (names: readonly string[]): number => new Set(names.map(name => traits.find(one => one.name === name)!.letter)).size
  const may = ({ name, letter, needs, excludes }: Drawn): boolean => (needs.length === 0 || needs.filter(has).length === lettersOf(needs)) && !excludes.some(has) && !worn.some(other => other.letter === letter || other.excludes.includes(name))
  for (let now = 0; now <= rank; now++) for (let from = 0, to = 0; from < traits.length; from = to) {
    const { letter } = traits[from]!
    while (traits[to]?.letter === letter) to++
    const own = traits.slice(from, to), first = lot(outfit, letter, 0)
    const rare = own.filter(one => first >= one.from && first < one.ends[now]! && may(one)), usual = own.filter(one => one.shares.length === 0 && may(one)), one = usual[Math.floor((lot(outfit, letter, 1) * usual.length) / WHOLE)]
    worn.push(...(rare.length > 0 ? rare : one ? [one] : []))
  }
  return worn
}
/** The first outfit with all of these, by their names, or null: nobody has them together. */
export function outfitWith(traits: readonly Drawn[], names: readonly string[], rank = 0): number | null {
  for (let outfit = 0; outfit < OUTFITS; outfit++) {
    const worn = wornBy(outfit, traits, rank)
    if (names.every(name => worn.some(one => one.name === name))) return outfit
  }
  return null
}
