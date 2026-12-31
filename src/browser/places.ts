/** Where on a tape the place of each thing stands (OP.PLACE), by the number of the thing. No number is ever given twice: in a long game there are millions of them, and on a tape some thousands. */
export class Places {
  private numbers = new Int32Array(1 << 13)
  private words = new Int32Array(1 << 13)
  private count = 0

  private slot(who: number): number {
    const { numbers } = this, last = numbers.length - 1
    let i = who & last
    while (numbers[i] !== who && numbers[i] !== 0) i = (i + 1) & last
    return i
  }
  /** 0 when it has none. */
  get(who: number): number { return this.words[this.slot(who)]! }
  /** Says whether it is new. */
  add(who: number, word: number): boolean {
    const i = this.slot(who), isNew = this.numbers[i] === 0
    this.numbers[i] = who
    this.words[i] = word
    if (isNew && ++this.count * 2 > this.numbers.length) this.grow()
    return isNew
  }
  clear(): void {
    if (this.count === 0) return
    this.numbers.fill(0)
    this.words.fill(0)
    this.count = 0
  }
  private grow(): void {
    const { numbers, words } = this
    this.numbers = new Int32Array(2 * numbers.length)
    this.words = new Int32Array(2 * numbers.length)
    this.count = 0
    for (let i = 0; i < numbers.length; i++) if (numbers[i] !== 0) this.add(numbers[i]!, words[i]!)
  }
}
