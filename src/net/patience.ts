// How long the others bear with a machine that is too slow for the game. The relay asks it (game.ts), and each player's screen, which shows how his time runs down (LANRoom.countDown).

import { type Room, SLOTS, USUAL_SLOTS } from './protocol.ts'

/** Percent of full speed. A machine at just half speed makes the clock swing around 50, and it shall not cost its player anything. */
const BEARABLE = 45
/** Milliseconds over which the speed is taken: in a battle the clock goes up and down. */
const SETTLES = 5000

export class Patience {
  /** Where few play, a slow machine costs its player nothing of his time as long as the game goes on at half speed. Among many one must not hold up all others, and a tournament has to end. */
  readonly isLong: boolean
  private pace = 100

  /** The room as it was at the start of the game. */
  constructor({ seats, wait }: Room) {
    this.isLong = wait.then !== 'lost' && seats.filter(({ kind, place }) => kind === 'player' && place < SLOTS).length <= USUAL_SLOTS
  }
  /** The clock goes at so many percent, and so many milliseconds have passed. */
  see(speed: number, passed: number): void {
    this.pace += (speed - this.pace) * Math.min(1, passed / SETTLES)
  }
  get isBearable(): boolean {
    return this.isLong && this.pace >= BEARABLE
  }
}
