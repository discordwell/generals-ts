/** What the C++ and its translation are both turned into: the steps in which a function computes. See ../rounding.ts. */

/** 'wide' is an integer of 64 bits, 'cut' is Math.trunc, 'raw' is what an operation of JavaScript gives, 'other' is no number or not known. */
export type Type = 'float' | 'double' | 'bool' | 'enum' | 'wide' | 'other' | 'raw' | 'cut' | Int
export type Int = 'i8' | 'u8' | 'i16' | 'u16' | 'i32' | 'u32'

export interface Step {
  /** An operation of arithmetic, a number that is written there, a variable that is read, a call, a variable that is set, or `return`. */
  what: 'op' | 'number' | 'value' | 'call' | 'set' | 'return'
  name: string
  /** The type before the conversions. For an operation it is 'raw', and its own type is the first conversion. */
  from: Type
  /** What the result is converted to, one after the other. */
  to: Type[]
  /** What it is known to be. */
  value?: number
  /** The operands: where in the list each is finished, or -1 for one that is no single step. */
  args: number[]
  /** All names and numbers inside each operand, to see how the operations are grouped. */
  inside: string[][]
  text: string
  at: string
  /** The same place in the source has the same id, also when a macro repeats it. */
  id: string
  /** `++`, `--` and what an assignment repeats of its target: no counterpart is needed. */
  spare?: boolean
  /** It counts places: inside `[]`, or the step of a `for`. */
  index?: boolean
  /** One operand is a small number that is written there. */
  small?: boolean
  /** Only the bits count here and not the sign. For a shift to the right: what it shifts in is cut off again, or is 0 in any case. */
  signless?: boolean
  /** It is compared, divided or shifted to the right, and there -1 and 4294967295 are not the same. */
  signCounts?: boolean
  /** A sum that goes at once into another integer sum: whether that one is brought back to 32 bits decides. */
  within?: boolean
  /** The function that was looked into and has this step: a number for each time. 0 is the function itself. */
  via: number
  /** Where the function itself calls that one. */
  call?: string
  /** Of a product: Math.imul. */
  imul?: boolean
  /** Of a variable that is set: the width of its bit field. */
  bits?: number
  /** A function of JavaScript's mathematics that gives other bits than the C++, or one of its numbers, as Math.PI. */
  foreign?: boolean
}

export const BITS: Record<Int, number> = { i8: 8, u8: 8, i16: 16, u16: 16, i32: 32, u32: 32 }
export const isInt = (t: Type | undefined): t is Int => t !== undefined && t in BITS
const signed = (t: Int): boolean => t[0] === 'i'
const fits = (a: Int, b: Int): boolean => (signed(a) === signed(b) ? BITS[a] <= BITS[b] : !signed(a) && BITS[a] < BITS[b])

/** Leaves out the conversions that change nothing, so that two ways to write the same are equal. */
export function settle(from: Type, chain: Type[]): Type[] {
  const out: Type[] = []
  let at = from
  for (let to of chain) {
    if (to === at || to === 'double' || to === 'other' || to === 'bool' || to === 'enum') continue
    if (to === 'wide' || to === 'cut') {
      if (at !== 'float' && at !== 'double' && at !== 'raw') continue
      to = 'i32'
    }
    if (isInt(to)) {
      if (at === 'wide' || at === 'enum' || at === 'bool' || (isInt(at) && fits(at, to))) continue
      if (isInt(at) && out.length && BITS[to] <= BITS[at]) out.pop()
    } else if (to === 'float' && (at === 'bool' || at === 'enum' || (isInt(at) && BITS[at] <= 16))) continue
    out.push(to)
    at = to
  }
  return out
}

export function convert(value: number, chain: Type[]): number {
  for (const to of chain) {
    if (to === 'float') value = Math.fround(value)
    else if (to === 'cut' || to === 'wide') value = Math.trunc(value)
    else if (isInt(to)) {
      const bits = BITS[to]
      value = signed(to) ? (value << (32 - bits)) >> (32 - bits) : (value << (32 - bits)) >>> (32 - bits)
    }
  }
  return value
}

/** Their result is a float when the operands are. */
export const EXACT = new Set(['abs', 'floor', 'ceil', 'min', 'max', '%'])
const MATHS = new Set([...EXACT, 'sqrt', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'pow', 'exp', 'log', 'log10', 'sinh', 'cosh', 'tanh'])

/** The functions of mathematics under one name each: sqrtf, gm_sqrtf, WWMath::Sqrt, Math.sqrt. */
export function maths(name: string): string | null {
  const plain = name.replace(/^(gm_|__)/, '').replace(/_(Real|float|double|int)$/, '').toLowerCase()
  const short = plain.replace(/f$/, '')
  for (const n of [plain, short, short.replace(/^[fl]/, '')]) if (MATHS.has(n)) return n
  return plain === 'fmod' || plain === 'fmodf' ? '%' : null
}

/** What JavaScript's own mathematics must not be used for: the bits differ from the C++, and Math.round takes halves upwards. */
export const FOREIGN = new Set([...[...MATHS].filter(n => !EXACT.has(n) && n !== 'sqrt'), 'round', 'hypot', 'cbrt', 'log2', 'log1p', 'expm1', 'asinh', 'acosh', 'atanh', 'random'])

export const OPERATORS: Record<string, string[]> = {
  plus: ['operator+'], minus: ['operator-'], negated: ['operator-'], times: ['operator*'], dividedBy: ['operator/'], set: ['operator='], equals: ['operator=='],
  plusEquals: ['operator+='], minusEquals: ['operator-='], timesEquals: ['operator*='], dividedByEquals: ['operator/='], at: ['operator[]', 'operator()'],
}

/** Does a TypeScript name stand for this C++ name? It may carry the types of the parameters behind it, but not a macro: REAL_TO_INT_FLOOR is another one than REAL_TO_INT. */
export const sameName = (cpp: string, here: string): boolean =>
  cpp === here || (here.startsWith(`${cpp}_`) && /[a-z]/.test(here)) || (cpp.startsWith('operator') && Object.hasOwn(OPERATORS, here.split('_')[0]!) && OPERATORS[here.split('_')[0]!]!.includes(cpp))

/** A function is only looked into when it is no longer than so many characters, and so many deep. */
export const LONGEST = 4000
export const DEEPEST = 4

/** The names that one side has: those that it calls, and all. */
export interface Names { called: Set<string>; all: Set<string> }

type New = Partial<Omit<Step, 'via' | 'call'>> & Pick<Step, 'what' | 'name' | 'text' | 'at' | 'id'>
export interface Operand { arg: number; inside: string[] }

/** The steps of one function, while they are collected. */
export class Steps {
  readonly list: Step[] = []
  /** Above 0 while an index is walked. */
  index = 0
  /** How long the list was when a value was finished that is one of several, as after `a ? b : c`. */
  private choice = -1
  private via = [0]
  private call: string | undefined
  private looks = 0

  add(step: New): string[] {
    this.list.push({ from: 'raw', to: [], args: [], inside: [], index: this.index > 0, via: this.via.at(-1)!, call: this.call, ...step })
    return [step.what === 'number' ? String(step.value) : step.name, ...(step.inside ?? []).flat()]
  }

  /** Runs `walk` for the inside of a function that is looked into. */
  look<T>(at: string, walk: () => T): T {
    this.via.push(++this.looks)
    this.call ??= at
    const result = walk()
    if (this.via.pop() && this.via.length === 1) this.call = undefined
    return result
  }

  /** Says that the last step is not the whole value. */
  oneOfSeveral(): void {
    this.choice = this.list.length
  }

  /** Runs `walk` for one operand. */
  operand(walk: () => string[]): Operand {
    const start = this.list.length
    const inside = walk()
    return { arg: this.list.length > start && this.choice !== this.list.length ? this.list.length - 1 : -1, inside }
  }

  /** Adds an operation with two operands. One of two written integers is computed at once: `6 * 4`. */
  binary(step: New & { to: Type[] }, a: Operand, b: Operand): string[] {
    const [x, y] = [this.list[a.arg], this.list[b.arg]]
    let value: number | undefined
    step.small = [x, y].some(s => Math.abs(s?.value ?? Infinity) <= 65536)
    if (x?.value !== undefined && y?.value !== undefined && !step.spare) {
      const [p, q] = [x.value, y.value]
      value = { '+': p + q, '-': p - q, '*': p * q, '/': p / q, '<<': p << q, '|': p | q }[step.name]
      const whole = Number.isInteger(p) && Number.isInteger(q) && step.name !== '/'
      if (value !== undefined && whole && x.what === 'number' && y.what === 'number' && b.arg === a.arg + 1) {
        this.list.length = a.arg
        return this.add({ ...step, what: 'number', name: '', value: convert(value, step.to) })
      }
      if (value !== undefined) value = convert(value, step.to)
    }
    if (step.name === '+' || step.name === '-') {
      // `a + b * -c` is `a - b * c`, to the last bit.
      const minus = [y, ...(y?.name === '*' || y?.name === '/' ? y.args.map(i => this.list[i]) : [])].filter(s => s?.what === 'op' && s.name === 'negative' && !s.to.length)
      if (minus.length === 1) {
        minus[0]!.spare = true
        step.name = step.name === '+' ? '-' : '+'
      }
    }
    for (const s of [x, y]) {
      if (s?.what === 'op' && ['+', '-', '&', '|', '^', '<<'].includes(step.name)) s.within = true
      if (s && ['/', '%', '>>'].includes(step.name)) s.signCounts = true
    }
    return this.add({ ...step, value, args: [a.arg, b.arg], inside: [a.inside, b.inside] })
  }
}
