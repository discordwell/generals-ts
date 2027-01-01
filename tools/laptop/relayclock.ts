// What the clock of a room does each second, and how far behind each player is: for tools/netrobot.ts, in the program of the relay. And a war for those who measure machines: computers lead all armies, as they do for
// somebody who is gone, but the relay takes nobody for gone. So each machine is waited for as in a match of people, and eight armies fight.

import { Game } from '../../src/net/game.ts'
import type { Member } from '../../src/net/member.ts'

/** One second of the relay's clock */
export interface Beat {
  /** Milliseconds since 1970, and frames that are closed */
  at: number
  closed: number
  /** Percent of full speed, and whether the game has 30 steps a second and not 60. */
  speed: number
  isHalved: boolean
  /** For whom it stands still, or null. */
  held: string | null
  /** The slots that the others read of: 'slow'. */
  slow: number[]
  /** By the slot: frames that he has not run yet, with those that are on their way to him, and milliseconds there and back. */
  behind: number[]
  delay: number[]
  /** A computer has his army, since the others could not wait any longer. */
  gone: number[]
  /** The clock goes on without them, and their armies are theirs. */
  left: number[]
}

export function tellClock(say: (beat: Beat) => void, isWar: boolean): void {
  const { prototype } = Game, tick = prototype.tick
  const led = new WeakSet<Member>()
  let toldAt = 0
  prototype.tick = function (...how) {
    if (isWar && this.phase === 'playing') {
      for (const player of this.players) {
        // Whoever is back has his army back, and nobody is there to lead it.
        if (player.seat.isLetGo) led.delete(player)
        else if (!led.has(player)) {
          led.add(player)
          this['add']({ slot: player.seat.place, change: 'computer' })
        }
      }
    }
    tick.apply(this, how)
    const at = Date.now()
    if (this.phase !== 'playing' || at - toldAt < 1000) return
    toldAt = at
    const by = <T>(of: (player: Member) => T): T[] => {
      const list: T[] = []
      for (const player of this.players) list[player.seat.place] = of(player)
      return list
    }
    const places = (is: (player: Member) => boolean): number[] => this.players.filter(is).map(({ seat }) => seat.place)
    say({
      at, closed: this.closed, speed: Math.round(this.speed), isHalved: this.isHalved, held: this.held && `${this.held.reason} ${this.held.slots.join(', ')}`, slow: [...this.slow],
      behind: by(({ ran }) => this.closed - ran), delay: by(({ seat }) => seat.delay), gone: places(({ seat }) => seat.isLetGo), left: places(({ isLeftBehind }) => isLeftBehind),
    })
  }
}
