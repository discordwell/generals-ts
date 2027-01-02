// What a page fetches beside a match that comes over the same line: models of our own, enlarged pictures. Nobody waits for these, and the letters of the match go first. On a line of half a megabit six megabytes of models had the player
// stand still for a tenth of his match (2 January 2027).

/** `free`: no match comes over the line, and it bears more than one at once. `one`: one file after the other. `wait`: no new one. `stop`: and what is on its way is broken off. */
export type Errand = 'free' | 'one' | 'wait' | 'stop'

/** Whoever has told his browser to save data gets nothing that he can play without, and nothing ahead. */
export const savesData = (): boolean => (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true

/** Kilobits a second. A page that came no faster fetches nothing beside a match. */
const THIN = 4000
/** Letters that are so many milliseconds longer on their way than over the line when it is free are late. */
const LATE = 200
/** They may be for so long while a file comes, which is then broken off. */
const PATIENCE = 1000
/** So long nothing is tried again then, */
const RESTS = 15_000
/** and when it has happened so many times, nothing more until the match is over. */
const TRIES = 3

export class Errands {
  is: Errand = 'free'
  private readonly isThin: boolean
  private lateSince = Infinity
  private restsUntil = 0
  private tries = 0

  /** `loads`: kilobits a second in which the page came, or 0 when nobody knows. */
  constructor(loads: number) { this.isThin = loads > 0 && loads < THIN }

  /** In each round. `late`: of the newest letter, in milliseconds, or null when no match comes over a line. True when something else holds now. */
  hear(now: number, late: number | null): boolean {
    const before = this.is
    this.is = late === null ? this.ends() : this.decides(now, late)
    return this.is !== before
  }
  private ends(): Errand {
    this.lateSince = Infinity
    this.restsUntil = this.tries = 0
    return this.isThin ? 'one' : 'free' // In the room somebody chats, and maps come.
  }
  private decides(now: number, late: number): Errand {
    if (this.isThin || this.tries >= TRIES) return 'stop'
    if (late <= LATE) {
      this.lateSince = Infinity
      return now < this.restsUntil ? 'wait' : 'one'
    }
    this.lateSince = Math.min(this.lateSince, now)
    if (now - this.lateSince < PATIENCE) return 'wait'
    if (this.is !== 'stop') this.tries++
    this.restsUntil = now + RESTS
    return 'stop'
  }
}

/** Whoever fetches asks here for his turn. */
export class Turn {
  private errand: Errand = 'free'
  private running = 0
  private readonly waiting: (() => void)[] = []
  private stopping = new AbortController()

  get is(): Errand { return this.errand }
  set is(errand: Errand) {
    this.errand = errand
    if (errand === 'stop') {
      this.stopping.abort()
      this.stopping = new AbortController()
    }
    this.next()
  }
  /** What is broken off begins anew when its turn comes again, if need be behind the match. With `isNow` it fails then. */
  async take<T>(fetches: (stop: AbortSignal) => Promise<T>, isNow = false): Promise<T> {
    for (;;) {
      if (isNow && this.errand === 'stop') throw new Error('The line is needed for the match.')
      if (this.errand === 'free') this.running++
      else await new Promise<void>(begins => {
        this.waiting.push(begins)
        this.next()
      })
      const { signal } = this.stopping
      try {
        return await fetches(signal)
      } catch (error) {
        if (!signal.aborted) throw error
      } finally {
        this.running--
        this.next()
      }
    }
  }
  private next(): void {
    while (this.waiting.length > 0 && (this.errand === 'free' || (this.errand === 'one' && this.running === 0))) {
      this.running++
      this.waiting.shift()!()
    }
  }
}
