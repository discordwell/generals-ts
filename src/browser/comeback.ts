// When something comes back that has gone since there was too much to do: pictures, parts of the better graphics, what the processors had no time for (sparing.ts, stepdown.ts). One sees a change more than a picture that is a little worse for a while.

/** So long there has to be room for it: longer each time that it had to go again before it had stayed for STAYED. It is the first again in a new game, and when there is truly less to do. */
const WAITS = [10_000, 30_000, 120_000, 300_000] as const
const STAYED = 120_000
/** The scene is another one when there has been less to do than this part of the most since it went, for so long. */
const LIGHTER = 0.6, LIGHTER_FOR = 30_000
/** A moment without room takes so many times its length from what has been waited: something that is seen for the first time takes long once, and is no reason to begin anew. */
const LOSES = 4
/** Where it could just do it, it is tried after so many times as long. */
const SELDOM = 12
/** No more than this counts as the time from one look to the next. */
const LOOKS = 1000

export type Room = 'enough' | 'hardly' | 'none'

export class Comeback {
  private tries = 0
  private cameBack = -Infinity
  private before = Infinity
  /** So long there has been enough room, and some */
  private enough = 0
  private some = 0
  /** What there is to do now, smoothed, the most of it since it went, and for how long it has been less */
  private load = 0
  private heavy = 0
  private lighter = 0

  /** A new game: what was before says nothing. */
  begin(): void {
    this.tries = 0
    this.cameBack = -Infinity
    this.rest()
  }
  /** It is there again, and not for long. */
  isNew(now: number): boolean { return now - this.cameBack < STAYED }
  went(now: number): void {
    this.tries = this.isNew(now) ? Math.min(this.tries + 1, WAITS.length - 1) : 0
    this.cameBack = -Infinity
    this.rest()
  }
  came(now: number): void {
    this.cameBack = now
    this.rest()
  }
  /** Something else has changed: what was waited up to now does not count. */
  rest(): void {
    this.enough = this.some = this.load = this.heavy = this.lighter = 0
    this.before = Infinity
  }

  /** To be asked all the time while it is gone, with what there is to do without it. Is it time? It is until somebody says that it came. */
  isTime(room: Room, load: number, now: number): boolean {
    const passed = Math.max(0, Math.min(now - this.before, LOOKS)), sum = (time: number, isSo: boolean): number => isSo ? time + passed : Math.max(0, time - LOSES * passed)
    this.before = now
    this.load += (load - this.load) / (this.load > 0 ? 30 : 1)
    this.heavy = Math.max(this.heavy, this.load)
    this.lighter = sum(this.lighter, this.load < LIGHTER * this.heavy)
    if (this.lighter > LIGHTER_FOR) this.tries = 0
    this.enough = sum(this.enough, room === 'enough')
    this.some = sum(this.some, room !== 'none')
    return (room === 'enough' && this.enough > WAITS[this.tries]!) || (room !== 'none' && this.some > SELDOM * WAITS[this.tries]!)
  }
}
