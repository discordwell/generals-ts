/**
 * Whether a game stands still, or is a menu: so many rounds of the engine one after the other had no frame of the logic. Only a game that goes as fast as it can asks: the next round then waits a little, for what stands still gets nowhere
 * sooner by ten thousand of them a second. And each leaves something in the browser that is only cleared away when this thread has time for it: a page had 9 GB after a minute.
 */
export class Still {
  private rounds = 0
  private at = -1

  /** Behind each round, with the frame at which the logic is. */
  behind(frame: number): boolean {
    this.rounds = frame === this.at ? this.rounds + 1 : 0
    this.at = frame
    return this.rounds > 30
  }
}
