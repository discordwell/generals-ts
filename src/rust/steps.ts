// Whether this machine is quick enough for 60 steps of the game a second. It says so before the game goes slower: then all in the room go on with 30, which costs half, in the same frame (Game.choose in src/net/game.ts, rust/line/src/rate.rs).
// Everything lasts as long as before. Whoever plays alone says it to his own game.

/** Of the 33 milliseconds of a frame the logic may take so many in the mean. The rest is for the pictures, and for a battle that grows. */
const TOO_MUCH = 20
/** Where the rules have a thread of their own (rust/engine/src/desk.rs) nobody else wants its time. What the pictures take from them there goes before the steps do (src/browser/sparing.ts). */
const TOO_MUCH_ALONE = 29
/** So many milliseconds behind its time such a frame began: soon more would be late than is made up for. */
const FAR_BEHIND = 400
/** But not in the first ten seconds, in which the browser still makes the program quick, and the page its first pictures. */
const SETTLES = 300
/** And so many where the machine does not keep up with the others, whatever else it is busy with: then half of this is a help. */
const A_HELP = 8
/** With 30 steps it may take so many, and then 60 are tried again. */
const LITTLE = 7, LITTLE_ALONE = 11
/** So many frames are looked at together, and so many of those have to run well before it is more again. */
const LOOKS = 45
const SETTLED = 20 * LOOKS
/** The first ones are slow on any machine: the browser still makes the program quick. */
const BEGINS = 60

export class Bearing {
  private left = BEGINS + LOOKS
  private frames = 0
  private sum = 0
  private late = 0
  /** Frames for which 30 steps have been easy, and for how many they have to be: twice as many each time. So it does not go up and down for ever. */
  private goesWell = 0
  private needs = SETTLED

  /** Behind each frame: how many milliseconds the logic took, how many steps a second the game has, and whether the others are some frames farther, or, where the rules go by themselves, how many milliseconds late it began. What there is to say: false, that 60 are too many, or true, that they can be tried. Else null. */
  saw(ms: number, steps: number, isLate = false, behind: number | null = null): boolean | null {
    this.left--
    this.frames++
    if (this.left < LOOKS) {
      this.sum += ms
      if (isLate) this.late++
    }
    const isFar = behind !== null && behind > FAR_BEHIND && steps === 60 && this.frames > SETTLES
    if (this.left > 0 && !isFar) return null
    const mean = isFar ? Infinity : this.sum / LOOKS, most = behind !== null ? TOO_MUCH_ALONE : this.late > LOOKS / 2 ? A_HELP : TOO_MUCH
    this.left = LOOKS
    this.sum = this.late = 0
    this.goesWell = steps === 30 && mean <= (behind === null ? LITTLE : LITTLE_ALONE) ? this.goesWell + LOOKS : 0
    if (steps === 60) return mean > most ? false : null
    if (this.goesWell < this.needs) return null
    this.goesWell = 0
    this.needs *= 2
    return true
  }
}
