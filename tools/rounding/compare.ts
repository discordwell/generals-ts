/** Lays the steps of a C++ function beside those of its translation and says where they differ. See ../rounding.ts. */
import { BITS, EXACT, isInt, sameName, settle, type Int, type Step, type Type } from './steps.ts'

export interface Report {
  at: string
  text: string
  /** A wrong rounding or conversion, another order of the operations, or what only shows with numbers beyond 32 bits, or beyond 24 for an integer that becomes a float. */
  kind: 'rounding' | 'order' | 'beyond'
  /** The same for all that look into the function in which it stands. */
  key?: string
}

/** The operation, and where it stands when that is another function than the one that is compared. */
const said = (h: Step): Pick<Report, 'at' | 'text'> => ({ at: h.call ?? h.at, text: `${h.text}${h.call ? ` (${h.at})` : ''}` })

export const last = (name: string): string => name.replace(/\[\]|\(\)/g, '').split('.').at(-1)!
const isReal = (t: Type | undefined): boolean => t === 'float' || t === 'double'

const LASTS = new WeakMap<Step, string[]>()
/** The names inside a step, each without its path. */
function lasts(s: Step): string[] {
  let names = LASTS.get(s)
  if (!names) LASTS.set(s, (names = s.inside.flat().map(last)))
  return names
}

/** 1 if both results go through the same conversions. */
const alikeAfter = (c: Step, h: Step): number => (settle(c.from, c.to).join() === settle(c.what === 'op' ? 'raw' : c.from, h.to).join() ? 1 : 0)

/** How well two steps go together, or 0 if they cannot be the same. */
function likeness(c: Step, h: Step): number {
  if (c.what === 'op' && h.what === 'op') {
    if (c.name !== h.name || (isReal(c.to[0]) && !c.index && (h.index || (h.spare && !c.spare)))) return 0
    // `x++` is only the same as another `++` or as `x + 1`.
    if (Boolean(c.spare) !== Boolean(h.spare) && c.inside[1]?.[0] !== h.inside[1]?.[0] && c.name !== 'negative') return 0
    const [inside, names] = [lasts(c), new Set(lasts(h))]
    return 10 + alikeAfter(c, h) + (4 * inside.filter(n => names.has(n)).length) / Math.max(1, inside.length)
  }
  if (c.what === 'number' && h.what === 'number') return c.value === h.value ? 4 : Math.fround(c.value!) === Math.fround(h.value!) ? 3 : 0
  if (c.what === 'call' && h.what === 'call') return sameName(c.name, h.name) ? 6 + alikeAfter(c, h) : 0
  if (c.what === 'return' && h.what === 'return') return 1
  if (c.what === 'set' && h.what === 'set') return c.name === h.name ? 5 : last(c.name) === last(h.name) ? 4 : 0
  if ((c.what === 'value' || c.what === 'call') && (h.what === 'value' || h.what === 'call')) return c.name === h.name ? 3 + alikeAfter(c, h) : last(c.name) === last(h.name) ? 2 + alikeAfter(c, h) : 0
  return 0
}

/** Only steps with the same key can be the same, but for a call, whose name may carry the types of its parameters. */
function key(s: Step): string {
  if (s.what === 'op') return `op ${s.name}`
  if (s.what === 'number') return `number ${Math.fround(s.value!)}`
  return `${s.what === 'set' || s.what === 'return' ? s.what : 'name'} ${last(s.name)}`
}

/** Finds the pairs that together are the most alike, without changing the order of either list. Gives for each step of the C++ the one here, or -1. */
function align(cpp: Step[], here: Step[]): Int32Array {
  const places = new Map<string, number[]>()
  for (const [j, h] of here.entries()) {
    const same = places.get(key(h))
    if (same) same.push(j)
    else places.set(key(h), [j])
  }
  const calls = [...new Set(here.filter(h => h.what === 'call').map(h => h.name))]
  const candidates = new Map<string, number[]>()
  const candidatesOf = (c: Step): number[] => {
    const id = `${key(c)} ${c.what === 'call' ? c.name : ''}`
    let found = candidates.get(id)
    if (!found) {
      const keys = new Set([key(c), ...(c.what === 'call' ? calls.filter(h => sameName(c.name, h)).map(h => `name ${last(h)}`) : [])])
      candidates.set(id, (found = [...keys].flatMap(k => places.get(k) ?? [])))
    }
    return found
  }
  const pair = new Int32Array(cpp.length).fill(-1)
  const width = here.length + 1
  const like = new Float64Array(width)
  let below = new Float64Array(width)
  let now = new Float64Array(width)
  const way = new Uint8Array((cpp.length + 1) * width)
  for (let i = cpp.length - 1; i >= 0; i--) {
    const found = candidatesOf(cpp[i]!)
    for (const j of found) like[j] = likeness(cpp[i]!, here[j]!)
    for (let j = here.length - 1; j >= 0; j--) {
      const both = like[j]! > 0 ? like[j]! + below[j + 1]! : -1
      const down = below[j]!
      const right = now[j + 1]!
      now[j] = Math.max(both, down, right)
      way[i * width + j] = both >= down && both >= right ? 1 : down >= right ? 2 : 3
    }
    for (const j of found) like[j] = 0
    ;[below, now] = [now, below]
    now.fill(0)
  }
  for (let i = 0, j = 0; i < cpp.length && j < here.length;) {
    const w = way[i * width + j]
    if (w === 1) pair[i++] = j++
    else if (w === 2) i++
    else j++
  }
  return pair
}

const TYPE: Partial<Record<Type, string>> = { float: 'float', double: 'double', raw: 'double', i32: 'int', u32: 'unsigned int', i16: 'short', u16: 'unsigned short', i8: 'char', u8: 'unsigned char' }
/** `double to float ` for an operation in double whose result is stored in a float. */
const typeName = (s: Step): string => {
  if (s.what === 'number') return ''
  const types = [...(s.from === 'raw' && s.to.length ? [] : [s.from]), ...s.to].map(t => TYPE[t]).filter(t => t !== undefined)
  return types.length ? `${types.filter((t, i) => t !== types[i - 1]).join(' to ')} ` : ''
}

interface Difference { text: string; beyond?: boolean; order?: boolean }

function numbers(c: number, h: number): Difference[] {
  if (c === h || (Number.isInteger(c) && Number.isInteger(h) && (c | 0) === (h | 0))) return []
  if (Math.fround(c) !== Math.fround(h)) return [{ text: `${h} stands for ${c}`, order: true }]
  return [{ text: c === Math.fround(c) ? 'is not rounded, but the number is a float' : 'is rounded, but the number is a double' }]
}

/** What is wrong with the conversions of two steps that are the same. */
function judge(c: Step, h: Step): Difference[] {
  if (c.what === 'number' && h.what === 'number') return numbers(c.value!, h.value!)
  if ((c.what !== 'op' && c.what !== 'value' && c.what !== 'call') || h.what === 'number') return []
  // Not a number, or in a template that nothing has given its type.
  if (c.what === 'op' && c.from === 'raw' ? c.to[0] === 'other' : c.from === 'other') return []
  const out: Difference[] = []
  if (c.what === 'op' && h.what === 'op') {
    const [theirs, ours] = [c.to[0], h.to[0]]
    if (c.name === '>>' && isInt(theirs) && theirs !== ours && !c.signless && !h.signless && !h.index)
      return [theirs === 'i32' ? { text: 'shifts in zeros, but the sign in the C++' } : { text: 'shifts in the sign, but zeros in the C++ (beyond 2147483647)', beyond: true }]
    // The root of a float is the same from both, once it is rounded. The others are not.
    if (/^[a-z]/.test(c.name) && c.name !== 'negative' && c.name !== 'sqrt' && !EXACT.has(c.name) && isReal(theirs) && isReal(ours) && theirs !== ours)
      return [{ text: `is the ${c.name} for ${ours}, but the C++ has the one for ${theirs}` }]
    if (c.name === '*' && isInt(theirs) && !h.imul && !c.small && !h.small && !h.index && h.value === undefined) out.push({ text: 'is not Math.imul (beyond 9007199254740991)', beyond: true })
  }
  // GameLogicRandomValue gives an int also for 1.0f, and GameLogicRandomValueReal a float.
  if (c.what === 'call' && h.what === 'call' && (isInt(c.from) || c.from === 'wide') && c.to[0] === 'float' && !h.to.length && !sameName(c.name, h.name))
    return [{ text: 'is another function than in the C++, where it gives an integer that becomes a float', order: true }]
  const known = h.value
  if (known !== undefined && known === c.value) return out
  const want = settle(c.from, c.to)
  const have = settle(c.from, h.to[0] === 'other' ? [...c.to.slice(0, 1), ...h.to.slice(1)] : h.to)

  // An integer operation that is not brought back to 32 bits.
  const natural = c.to[0]
  if (c.what === 'op' && c.from === 'raw' && isInt(natural) && isInt(want[0]) && !isInt(have[0])) {
    const exact = known !== undefined && Number.isInteger(known)
    if (c.name === '/' && !exact) return [{ text: 'is a division of integers, and is not cut off' }]
    // The rest of a division is never too large, and a sum may leave it to the sum that it goes into.
    if (c.name !== '/' && c.name !== '%' && !exact && !h.index && !(c.within && h.within && c.name !== '*')) {
      if (BITS[want[0]] < 32) out.push({ text: `is not cut to ${TYPE[want[0]]}${c.spare ? ' (beyond its bounds)' : ''}`, beyond: c.spare })
      else if (natural === 'u32' && (c.name === '-' || c.name === 'negative')) {
        const little = c.spare || c.small
        out.push({ text: `is unsigned: a result below 0 is not brought to 32 bits${little ? ' (beyond 0)' : ''}`, beyond: little })
      } else if (natural === 'i32' && want[0] === 'u32' && [c.name, ...c.inside.flat()].some(n => n === '-' || n === 'negative')) out.push({ text: 'is made unsigned int in the C++, and here a result below 0 is not (beyond 0)', beyond: true })
      else if (!h.spare && !((c.small || c.spare) && natural === 'i32')) out.push({ text: `is not brought to ${BITS[want[0]]} bits (beyond them)`, beyond: true })
    }
    have.unshift(want[0])
  }

  let at = want.findIndex((t, k) => have[k] !== t)
  if (at < 0) at = want.length
  const a = want[at]
  const b = have[at]
  if (a === undefined && b === undefined) {
    if (h.to[h.to.indexOf('cut') + 1] === 'float' && h.to.includes('cut')) out.push({ text: 'is -0 for -0.5, and an int is never -0 (beyond that no difference)', beyond: true })
    return out
  }
  const value: Type = at > 0 ? want[at - 1]! : c.from
  const whole = isInt(value) || value === 'wide'
  if (a === 'float' || b === 'float') {
    if (known !== undefined && Math.fround(known) === known && !isInt(a) && !isInt(b)) return out
    const text = a === 'float' ? 'is not rounded to float' : `is rounded to float, but ${whole ? 'an integer' : 'a double'} in the C++`
    out.push({ text: whole ? `${text} (beyond 16777216)` : text, beyond: whole })
  } else if (isInt(a) && isInt(b)) {
    if (h.imul && c.within && h.within) return out
    const own = c.what === 'op' && isInt(c.to[0]) && BITS[a] === 32 && ((h.to.length === 1 && ['&', '|', '^', '~', '<<', '>>'].includes(h.name)) || (BITS[a] === BITS[b] && ['/', '%'].includes(h.name)))
    if (!own || !(h.signless || c.small || c.within)) out.push({ text: `is ${TYPE[b]}, but ${TYPE[a]} in the C++${own ? ' (beyond 2147483647)' : ''}`, beyond: own })
  } else if (isInt(a)) {
    if (!whole) out.push({ text: `is not cut to ${TYPE[a]}` })
    else if ((c.signCounts ? !h.signless && !c.small : BITS[a] < 32 && known === undefined) && !h.index) out.push({ text: `is not made ${TYPE[a]} (beyond its bounds)`, beyond: true })
  } else out.push({ text: `is ${whole ? 'made' : 'cut to'} ${TYPE[b as Int]}, but not in the C++${whole ? ' (beyond its bounds)' : ''}`, beyond: whole })
  return out
}

const sorted = (list: string[]): string => [...list].sort().join('|')

/** Are the same numbers added or multiplied in another grouping? */
function grouping(c: Step, h: Step): string | null {
  if (c.what !== 'op' || c.args.length !== 2 || h.args.length !== 2 || !['+', '-', '*', '/', '%'].includes(c.name)) return null
  const theirs = c.inside.flat()
  // The names as the C++ has them, without the types of the parameters.
  const ours = h.inside.map(l => l.map(n => (theirs.includes(n) ? n : (theirs.find(t => sameName(t, n)) ?? n))))
  const same = (name: (n: string) => string): boolean => sorted(theirs.map(name)) === sorted(ours.flat().map(name))
  for (const name of [(n: string): string => n, last]) {
    const [cl, cr, hl, hr] = [c.inside[0]!, c.inside[1]!, ours[0]!, ours[1]!].map(l => sorted(l.map(name))) as [string, string, string, string]
    if (!same(name)) {
      // `a.x - b.x` in a method is `this.x - b.x`: one side is enough to see that they are exchanged.
      if (/[-/%]/.test(c.name) && same(last) && (cl === hr || cr === hl) && cl !== hl && cr !== hr) return 'has its operands exchanged'
      continue
    }
    if (cl === hl && cr === hr) return null
    const swapped = cl === hr && cr === hl
    if (swapped && (c.name === '+' || c.name === '*')) return null
    if (isInt(c.to[0]) && c.name !== '/' && c.name !== '%' && !swapped) return null
    return swapped ? 'has its operands exchanged' : 'is grouped differently'
  }
  return null
}

export interface Result { reports: Report[]; operations: number; likeness: number; pairs: [Step, Step][] }

export function compare(cpp: Step[], here: Step[]): Result {
  const reports: Report[] = []
  const pairs: [Step, Step][] = []
  const pair = align(cpp, here)
  // What stands in the source once goes with one step only, also when a macro or a function that is looked into repeats it.
  const place = (s: Step): string => `${s.via} ${s.name} ${s.id}`
  const partner = new Map<string, number>()
  for (const [i, c] of cpp.entries()) {
    if (pair[i]! < 0 || c.what !== 'op') continue
    const h = here[pair[i]!]!
    const had = partner.get(place(h))
    if (had !== undefined && place(cpp[had]!) !== place(c)) {
      const worse = likeness(c, h) > likeness(cpp[had]!, h) ? had : i
      pair[worse] = -1
      if (worse === i) continue
    }
    partner.set(place(h), i)
  }
  const taken = new Set(pair)
  let total = 0
  const match = (c: Step, h: Step): void => {
    pairs.push([c, h])
    total += likeness(c, h)
    for (const { text, beyond, order } of judge(c, h)) reports.push({ at: said(h).at, text: `${said(h).text}  ${text}. C++: ${typeName(c)}${c.text}  ${c.at}`, kind: beyond ? 'beyond' : order ? 'order' : 'rounding', key: `${h.at} ${text}` })
    if (c.what === 'set' && c.bits) {
      const [value, mask] = [here[h.args[0]!], 2 ** c.bits - 1]
      const cut = value?.name === '&' && here[value.args[1]!]?.value === mask
      if (cut) taken.add(h.args[0]!)
      else if (!(value?.value! >= 0 && value?.value! <= mask)) reports.push({ at: said(h).at, text: `${said(h).text}  is not cut to the ${c.bits} bits of its field (beyond ${mask}). C++: ${c.text}  ${c.at}`, kind: 'beyond' })
    }
    const group = grouping(c, h)
    if (group) reports.push({ at: said(h).at, text: `${said(h).text}  ${group}. C++: ${c.text}  ${c.at}`, kind: 'order' })
  }
  for (const [i, c] of cpp.entries()) if (pair[i]! >= 0) match(c, here[pair[i]!]!)

  // Operands with other names on the two sides still belong together when their operation does.
  for (const [i, c] of cpp.entries()) {
    const h = here[pair[i]!]
    if (!h || c.args.length !== h.args.length) continue
    const free = h.args.filter(b => b >= 0 && !taken.has(b))
    for (const a of c.args) {
      if (a < 0 || pair[a]! >= 0) continue
      const x = cpp[a]!
      const fits = free.filter(b => here[b]!.what === x.what && (x.what !== 'op' || here[b]!.name === x.name))
      const b = fits.find(b => last(here[b]!.name) === last(x.name)) ?? fits[0]
      if (b === undefined) continue
      free.splice(free.indexOf(b), 1)
      pair[a] = b
      taken.add(b)
      match(x, here[b]!)
    }
  }

  // The same operation at another place: moved, or computed once for several uses.
  const alike = (s: Step): string => `${s.name} ${sorted(lasts(s))}`
  for (const [j, h] of here.entries()) {
    if (h.what !== 'op' || h.spare || taken.has(j)) continue
    for (const [i, c] of cpp.entries()) {
      if (c.what !== 'op' || pair[i]! >= 0 || alike(c) !== alike(h)) continue
      if (!taken.has(j)) match(c, h)
      pair[i] = j
      taken.add(j)
    }
  }

  // What is left over. A smaller or larger of two is a comparison, and nothing is lost in an index or in the size of something. When all of a function that was
  // looked into is left over, then the other side has another function for it, one of the C library or of JavaScript.
  const viaC = new Set([0, ...cpp.filter((s, i) => s.what === 'op' && !s.spare && !s.index && pair[i]! >= 0).map(s => s.via)])
  const viaH = new Set([0, ...here.filter((s, j) => s.what === 'op' && !s.spare && !s.index && taken.has(j)).map(s => s.via)])
  const missing = (s: Step, done: Set<string>, via: Set<number>): boolean => {
    if (s.what !== 'op' || s.spare || s.index || s.from === 'wide' || s.name === 'min' || s.name === 'max' || !via.has(s.via) || done.has(s.id)) return false
    done.add(s.id)
    return true
  }
  const doneC = new Set(cpp.filter((_, i) => pair[i]! >= 0).map(s => s.id))
  const doneH = new Set(here.filter((_, j) => taken.has(j)).map(s => s.id))
  let near = here[0]?.at ?? ''
  for (const [i, c] of cpp.entries()) {
    if (pair[i]! >= 0) near = said(here[pair[i]!]!).at
    else if (missing(c, doneC, viaC)) reports.push({ at: near, text: `near here ${c.name} is missing. C++: ${typeName(c)}${c.text}  ${c.at}`, kind: 'order' })
  }
  for (const [j, h] of here.entries()) {
    if (h.what === 'number' && h.foreign) {
      if (!taken.has(j) && Math.fround(h.value!) !== h.value) reports.push({ at: said(h).at, text: `${said(h).text}  is a double, and the C++ has no such number`, kind: 'rounding' })
    } else if (h.foreign) reports.push({ at: said(h).at, text: `${said(h).text}  is JavaScript's own ${h.name}: its bits differ from the C++`, kind: 'rounding' })
    else if (!taken.has(j) && missing(h, doneH, viaH)) reports.push({ at: said(h).at, text: `${said(h).text}  has ${h.name} where the C++ has none`, kind: 'order' })
  }
  return { reports, operations: cpp.filter(s => s.what === 'op').length, likeness: total, pairs }
}
