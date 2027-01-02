// What the host has chosen and the relay has not confirmed yet. Until it has, the room still says what was before, and who showed that would put it back into the fields: the next choice beside it would then take the first one back.

/** Milliseconds: what is not confirmed by then the relay has refused, or never heard. */
const PATIENCE = 3000

export class Unanswered<T> {
  private choice: { value: T; at: number } | null = null
  private readonly isSame: (a: T, b: T) => boolean

  constructor(isSame: (a: T, b: T) => boolean) { this.isSame = isSame }
  choose(value: T, now: number): void { this.choice = { value, at: now } }
  /** What the fields show when the room says this. */
  shown(said: T, now: number): T {
    if (!this.choice || this.isSame(said, this.choice.value) || now - this.choice.at > PATIENCE) this.choice = null
    return this.choice?.value ?? said
  }
}
