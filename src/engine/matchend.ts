// How a match ended that the computers of the players work out, as this one has seen it. The relay makes its record of what they say (src/net/results.ts), and the host reads it. No name goes with it.

import { G, NAMEKEY, type Player, type VictoryConditions } from './all.ts'
import { FRAMES_PER_SECOND, type Room, SLOTS } from '../net/protocol.ts'
import type { Ending } from '../net/record.ts'

export class MatchEnd {
  readonly game: number
  private isSaid = false
  /** Since which second somebody is out, by his slot */
  private readonly fell = new Map<number, number>()

  constructor(game: number) {
    this.game = game
  }
  /** With each picture as long as it runs. Gives once how it ended, as soon as one side is left. */
  look({ seats }: Room): Ending | null {
    const { m_singleAllianceRemaining: isDecided } = G.TheVictoryConditions as VictoryConditions, second = this.second()
    for (const { place, kind } of seats) {
      if (place >= SLOTS || (kind !== 'player' && kind !== 'computer') || this.fell.has(place)) continue
      const player = playerIn(place)
      if (player && G.TheVictoryConditions!.hasSinglePlayerBeenDefeated(player)) this.fell.set(place, second)
    }
    return isDecided ? this.say(seats, 'won') : null
  }
  /** The host has ended it. Null: it was decided before. */
  ends({ seats }: Room): Ending | null { return this.say(seats, 'ended') }

  private second(): number { return Math.floor(G.TheGameLogic!.getFrame() / FRAMES_PER_SECOND) }
  private say(seats: Room['seats'], how: Ending['how']): Ending | null {
    if (this.isSaid) return null
    this.isSaid = true
    const sum = (list: Int32Array): number => list.reduce((sum, count) => sum + count, 0), least = (count: number): number => Math.max(0, count)
    return {
      how, seconds: this.second(), players: seats.filter(({ place, kind }) => place < SLOTS && (kind === 'player' || kind === 'computer')).flatMap(({ place: slot, kind, isLetGo }) => {
        const player = playerIn(slot), score = player?.getScoreKeeper(), fell = this.fell.get(slot)
        return !player || !score ? [] : [{
          slot, side: player.getPlayerTemplate()?.getSide() ?? '', isLed: kind === 'computer' || isLetGo, hasWon: how === 'won' && G.TheVictoryConditions!.hasAchievedVictory(player), out: fell === undefined ? 0 : fell + 1,
          unitsBuilt: least(score.m_totalUnitsBuilt), unitsLost: least(score.m_totalUnitsLost), unitsDestroyed: sum(score.m_totalUnitsDestroyed), buildingsBuilt: least(score.m_totalBuildingsBuilt), buildingsLost: least(score.m_totalBuildingsLost),
          buildingsDestroyed: sum(score.m_totalBuildingsDestroyed), earned: least(score.m_totalMoneyEarned),
        }]
      }),
    }
  }
}
const playerIn = (slot: number): Player | null => G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`))
