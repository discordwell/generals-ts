// The words that src/rust/logic.ts reads, in the form of rust/engine/src/twins.rs, for whoever writes them in TypeScript.

export class Out {
  buffer = new ArrayBuffer(1 << 20)
  length = 0
  private ints = new Int32Array(this.buffer)
  private reals = new Float32Array(this.buffer)

  private room(count: number): number {
    if (this.length + count > this.ints.length) {
      const before = this.ints
      this.buffer = new ArrayBuffer(8 * (this.length + count))
      this.ints = new Int32Array(this.buffer)
      this.reals = new Float32Array(this.buffer)
      this.ints.set(before)
    }
    return (this.length += count) - count
  }
  clear(): void { this.length = 0 }
  /** So many bytes have room from the beginning on. */
  holds(bytes: number): void {
    this.clear()
    this.room(bytes + 3 >> 2)
    this.clear()
  }
  int(value: number): void {
    const at = this.room(1)
    this.ints[at] = value
  }
  all(values: ArrayLike<number>): void {
    const at = this.room(values.length)
    this.ints.set(values, at)
  }
  real(value: number): void {
    const at = this.room(1)
    this.reals[at] = value
  }
  place(x: number, y: number, z: number): void {
    this.real(x)
    this.real(y)
    this.real(z)
  }
  text(text: string): void {
    this.int(text.length)
    const at = this.room(text.length + 3 >> 2)
    this.ints.fill(0, at, this.length)
    const bytes = new Uint8Array(this.buffer, 4 * at)
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i)
  }
  /** For a number that is known later: what comes into this place. */
  later(): (value: number) => void {
    const at = this.room(1)
    return value => { this.ints[at] = value }
  }
}
