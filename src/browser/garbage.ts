// What a map's files leave behind in the memory of a worker.

/** So long nothing has to have been read. */
const QUIET = 2_000

/**
 * A browser looks for what nobody needs any more when so much has been made since the last time, as a part of what there was then: behind a map that was loaded it lets some hundred megabytes lie until the game is over. So it is asked to look,
 * beside the game and in small steps. Nobody writes into this buffer, so it takes no memory, but it counts.
 */
export const collect = (): void => {
  try {
    new ArrayBuffer(200 << 20)
  } catch {} // Who has no room for so much as a number looks by himself.
}

/** Edge and Opera too */
const isChromium = /Chrome\//.test(navigator.userAgent)
/**
 * The same at once and to the end, and what is free goes back to the system: of 190 MB that the engine's worker had for its objects 80 were free, and stayed its own behind the other way. Chromium cannot give 16 GB, and looks first
 * whether there is garbage, four times. That holds the engine's worker up for a quarter of a second, one with few objects for some milliseconds. Firefox and Safari would give them, and on Windows they count as taken.
 */
export const collectNow = (): void => {
  if (!isChromium) return collect()
  try {
    new ArrayBuffer(2 ** 34)
  } catch {}
}

/**
 * When the engine's worker asks: as soon as a map begins to load, since what stood there before is gone then, and would lie beside the new one while that takes the most; and once more when all that can be read ahead is there, and little is
 * made from then on. In the menu that is done to the end: nobody plays, and the next map finds room. To ask with each 32 MB of files too made it no less, by turns on one machine.
 */
export class Garbage {
  private isDue = false
  private since = 0
  private wasMenu = true
  /** Much was made, and will not be needed any more. */
  made(): void { this.isDue = true }
  /** Between two rounds of the engine. `isReading`: it reads ahead, and there is more to come. */
  look(isReading: boolean, isMenu: boolean, now = performance.now()): void {
    // Who comes back from a game has all of it behind him, also in a room, where no battle stands behind the menu.
    if (isMenu && !this.wasMenu) [this.isDue, this.since] = [true, now]
    this.wasMenu = isMenu
    if (isReading || this.since === 0) this.since = now
    if (!this.isDue || now - this.since < QUIET) return
    this.isDue = false
    ;(isMenu ? collectNow : collect)()
  }
}
