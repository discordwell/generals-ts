// What a map's files leave behind in the memory of the engine's worker.

/** So long nothing has to have been read. */
const QUIET = 2_000

/**
 * A browser looks for what nobody needs any more when so much has been made since the last time, as a part of what there was then, and by how fast that goes: behind a map that was loaded it lets some hundred megabytes lie until the game is
 * over. So when all that can be read ahead is there, and little is made from then on, it is asked to look once, beside the game and in small steps. Nobody writes into this buffer, so it takes no memory, but it counts.
 */
const collect = (): void => {
  try {
    new ArrayBuffer(200 << 20)
  } catch {} // Who has no room for so much as a number looks by himself.
}

export class Garbage {
  private isDue = false
  private since = 0

  /** Much was made, and will not be needed any more. */
  made(): void { this.isDue = true }
  /** Between two rounds of the engine. `isReading`: it reads ahead, and there is more to come. */
  look(isReading: boolean, now = performance.now()): void {
    if (isReading || this.since === 0) this.since = now
    if (!this.isDue || now - this.since < QUIET) return
    this.isDue = false
    collect()
  }
}
