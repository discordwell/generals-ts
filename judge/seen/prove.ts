// Over whole games: nothing hidden is in what a player's machine gets. Two witnesses that do not know each other.
// 1. A second host with another world (hidden.ts) writes the same letters to the last bit.
// 2. The engine itself says of each thing that arrives whether the original would show it to this player.

import { ObjectShroudStatus, Relationship, StealthLookType } from '../../src/engine/all.ts'
import type { Guest } from '../../src/seen/guest.ts'
import { type Settings, type View, Viewer } from '../../src/seen/host.ts'
import type { Letter } from '../../src/seen/letter.ts'
import { F, FIELDS, rowOf } from '../../src/seen/row.ts'
import { M, type World } from '../../src/seen/world.ts'
import type { Capture } from './capture.ts'
import { Numbers, otherWorld, type Random } from './hidden.ts'

export class Proof {
  readonly other: Viewer
  /** parted: letters that were different. forbidden: rows of things that the engine would not show him. unlike: rows that say otherwise than the thing is. unseen: things that the engine would show and the host does not. */
  readonly counts: Record<string, number> = { letters: 0, parted: 0, rows: 0, forbidden: 0, unlike: 0, unseen: 0, things: 0, hidden: 0 }
  private readonly player: number
  private readonly numbers: Numbers
  private readonly random: Random
  private mayKnow: Uint8Array = new Uint8Array(0)
  private now: World | null = null

  constructor(player: number, settings: Settings, random: Random) {
    this.player = player
    this.other = new Viewer(player, settings)
    this.numbers = new Numbers(random)
    this.random = random
  }
  look(world: World, capture: Capture | null): void {
    const { player } = this
    this.mayKnow = new Uint8Array(world.count)
    for (let i = 0; i < world.count; i++) this.mayKnow[i] = (capture ? isShownByEngine(capture, i, player) : world.isSeen(i, player)) ? 1 : 0
    if (capture) for (let i = 0; i < world.count; i++) {
      this.counts['things']!++
      if (!this.mayKnow[i]) this.counts['hidden']!++
      if (this.mayKnow[i] && !world.isSeen(i, player)) {
        this.counts['unseen']!++
        if (this.counts['unseen']! < 4) console.log(`frame ${world.frame}, player ${player}: the engine shows a ${capture.things[i]!.getTemplate()!.getName()}, marks ${world.marks[i]}, and the host does not`)
      }
    }
    this.now = otherWorld(world, player, i => this.mayKnow[i] === 1, this.numbers, this.random)
    this.other.look(this.now)
  }
  letter(bytes: Uint8Array, view: View): void {
    this.counts['letters']!++
    const other = this.other.letter(this.now!, view)
    if (Buffer.compare(bytes, other) !== 0 && this.counts['parted']!++ < 3) console.log(`frame ${this.now!.frame}, player ${this.player}: ${bytes.length} and ${other.length} bytes, not the same`)
  }
  /** Each row that comes is a thing that the engine shows him now, and says of it what is true. */
  arrived(guest: Guest, letter: Letter, world: World): void {
    const rows = new Map<string, number>(), row = new Int32Array(FIELDS), key = (row: Int32Array): string => `${row[F.X]} ${row[F.Y]} ${row[F.LOOK]} ${row[F.OWNER]} ${row[F.ANGLE]}`
    if (letter.listed.length === 0) return
    for (let i = 0; i < world.count; i++) {
      if (!this.mayKnow[i]) continue
      rowOf(world, i, this.player, 0, row)
      rows.set(key(row), i)
    }
    for (const listed of letter.listed) {
      if (!listed.row) continue
      this.counts['rows']!++
      const i = rows.get(key(listed.row))
      if (i === undefined) {
        this.counts['forbidden']!++
        continue
      }
      rowOf(world, i, this.player, listed.row[F.HOLDER]!, row)
      if (row.some((value, field) => value !== listed.row![field]) && (row[F.MARKS]! & M.RIDES) === 0) this.counts['unlike']!++
    }
    void guest
  }
}

/** What the original's client asks before it draws a thing: W3DView, W3DScene and StealthUpdate, for this player instead of the one at the machine. */
function isShownByEngine(capture: Capture, i: number, player: number): boolean {
  const thing = capture.things[i]!, who = capture.players[player]!, owner = thing.getControllingPlayer()
  if (owner === who || owner?.getRelationship(who.getDefaultTeam()) === Relationship.ALLIES) return true
  const holder = thing.getContainedBy()
  if (holder?.getContain()!.isEnclosingContainerFor(thing)) return false
  if ((thing.getDrawable() as unknown as { m_hidden: boolean }).m_hidden) return false
  if (thing.getStealth()?.calcStealthedStatusForPlayer(thing, who) === StealthLookType.STEALTHLOOK_INVISIBLE) return false
  const at = holder ? capture.rowOf.get(holder.getID()) : undefined
  if (at !== undefined) return isShownByEngine(capture, at, player)
  return thing.getShroudedStatus(who.getPlayerIndex()) <= ObjectShroudStatus.OBJECTSHROUD_PARTIAL_CLEAR && thing.getShroudedStatus(who.getPlayerIndex()) !== ObjectShroudStatus.OBJECTSHROUD_INVALID
}
