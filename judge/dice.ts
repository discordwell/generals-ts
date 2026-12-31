/** Random numbers of the judge's own (mulberry32), so that the engine's stay untouched. */
export class Dice {
  private declare state: number
  constructor(state: number) { this.state = state | 0 }
  real(): number {
    this.state = (this.state + 0x6d2b79f5) | 0
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  below(n: number): number { return Math.floor(this.real() * n) }
  chance(p: number): boolean { return this.real() < p }
  between(lo: number, hi: number): number { return lo + this.real() * (hi - lo) }
  one<T>(list: readonly T[]): T { return list[this.below(list.length)]! }
  some<T>(list: readonly T[], n: number): T[] {
    const rest = list.slice()
    const got: T[] = []
    while (got.length < n && rest.length) got.push(rest.splice(this.below(rest.length), 1)[0]!)
    return got
  }
}
