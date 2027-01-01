// Not in the C++: "Simple player colors" of the settings. Whoever plays sees himself in one colour, his allies in a second and all enemies in a third, and who has just hit him in a fourth. With many players that says more than
// who each of them is. Only his own screen is another; names, lists and the score keep the true colours, and so does all of it for whoever watches.

import { Clock, G, type Player, Relationship } from './all.ts'

/** Blue and red for who sees red and green alike: to him green would be one with red. */
const MINE = 0x2a6cff, ALLY = 0x35e6c8, ENEMY = 0xe81414, ATTACKER = 0xffa200
/** So many milliseconds somebody stands out who has hit one of mine. */
const STANDS_OUT = 15000

let isOn = false, frame = -1
const hits = new Map<Player, number>(), shown = new Map<number, number | null>()

export function setSimpleColors(wanted: boolean): void {
  isOn = wanted
  frame = -1
}
/** One of this player's has been hit by one of that one's. */
export function noteAttack(on: Player | null | undefined, by: Player | null | undefined): void {
  if (isOn && by && on === G.ThePlayerList!.getLocalPlayer()) hits.set(by, Clock.timeGetTime())
}

function colorFor(player: Player, me: Player): number | null {
  if (player === me) return MINE
  const relation = me.getRelationship(player.getDefaultTeam())
  if (relation === Relationship.ALLIES) return ALLY
  if (relation !== Relationship.ENEMIES) return null
  return Clock.timeGetTime() - (hits.get(player) ?? -Infinity) < STANDS_OUT ? ATTACKER : ENEMY
}

/** In which colour the units of the player are seen whose colour this is. By what one sees and not by who it is: whoever has disguised himself as another is not given away. */
export function shownColor(color: number): number {
  if (!isOn) return color
  const now = G.TheGameLogic!.getFrame()
  if (now !== frame) {
    frame = now
    shown.clear()
    const players = G.ThePlayerList!, me = players.getLocalPlayer()
    if (me?.isPlayerActive()) for (let i = 0; i < players.getPlayerCount(); i++) {
      const player = players.getNthPlayer(i)!, its = colorFor(player, me)
      if (player.isPlayerObserver()) continue // He has nothing, and his color is the first of those to choose from.
      for (const own of new Set([player.getPlayerColor() & 0xffffff, player.getPlayerNightColor() & 0xffffff])) {
        // In a mission two can have one colour. If they are not both friends or both enemies it stays as it is.
        shown.set(own, shown.has(own) && shown.get(own) !== its ? null : its)
      }
    }
  }
  const other = shown.get(color & 0xffffff) ?? null
  return other === null ? color : (color & 0xff000000) | other
}
