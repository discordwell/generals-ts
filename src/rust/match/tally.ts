// Who of a match of many armies still lives, with how many units and buildings, and how many of the others he has beaten.

import { G, KindOfType, NAMEKEY, ObjectStatusTypes, type Player } from '../../engine/all.ts'
import type { Stands } from './director.ts'

/** Half of what the picture shows from side to side */
const IN_SIGHT = 260

export interface Standing {
  /** His second sign beside the colour: 1 to 64 */
  number: number
  /** 0xrrggbb */
  colour: number
  /** What he plays, as the game names it. */
  army: string
  /** Who fights, without dozers, workers and trucks. -1: whoever plays does not know it of the others. */
  units: number
  buildings: number
  /** Of how many others he has destroyed the most, when they went. */
  beaten: number
  isAlive: boolean
  /** Somebody of his is near the middle of the picture. */
  isSeen: boolean
  /** It is the one who sits here. */
  isMine: boolean
  /** He has just hit something of his. */
  isAttacking: boolean
}
/** One of them, with what the picture needs of him */
export interface Member extends Standing {
  readonly player: Player
  /** Where his base is: where he began, and later where what he has left of it stands. */
  x: number
  y: number
  /** The building that bears his number: its ObjectID */
  sign: number
  /** How many things of his are near the middle of the picture */
  near: number
  /** How many buildings he is building */
  sites: number
}

export class Tally {
  readonly members: Member[] = []
  private readonly byPlayer = new Map<Player | null, Member>()

  /** `names`: of people. A computer is called after its army. */
  constructor(count: number, names: ReadonlyMap<number, string> | null = null) {
    for (let at = 0; at < count; at++) {
      const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${at}`))
      if (!player) continue
      const member = { number: at + 1, colour: player.getPlayerColor() & 0xffffff, army: names?.get(at) || player.getPlayerTemplate()!.getDisplayName(), units: 0, buildings: 0, beaten: 0, isAlive: true, isSeen: false, isMine: player.isLocalPlayer(), isAttacking: false, player, x: 0, y: 0, sign: 0, near: 0, sites: 0 }
      this.members.push(member)
      this.byPlayer.set(player, member)
    }
    this.count()
  }

  of(player: Player | null): Member | undefined { return this.byPlayer.get(player) }
  get alive(): Member[] { return this.members.filter(it => it.isAlive) }

  /** Everybody of theirs who stands somewhere, as they were counted last: for the camera */
  readonly stands: Stands[] = []

  count(): void {
    this.stands.length = 0
    const best = new Map<Member, number>()
    const middle = G.TheTacticalView!.getPosition_void()
    for (const it of this.members) {
      it.units = it.buildings = it.near = it.sites = 0
      // All computers are named alike, and whoever reads that one of them is out wants to know which. A game that was loaded has their own names again.
      if (!it.isMine) it.player.m_playerDisplayName = `${it.number}, ${it.army}`
    }
    for (let thing = G.TheGameLogic!.getFirstObject(); thing; thing = thing.getNextObject()) {
      const member = this.byPlayer.get(thing.getControllingPlayer())
      if (!member || thing.isEffectivelyDead()) continue
      const { x, y } = thing.getPosition()!
      if (Math.hypot(x - middle.x, y - middle.y) < IN_SIGHT) member.near++
      if (thing.isKindOf(KindOfType.KINDOF_STRUCTURE)) {
        this.stands.push({ x, y, owner: member.number, counts: 0.5 })
        if (!thing.isKindOf(KindOfType.KINDOF_MP_COUNT_FOR_VICTORY)) continue
        member.buildings++
        if (thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) member.sites++
        // The command center bears the number, or else the building that stands longest.
        const worth = (thing.isKindOf(KindOfType.KINDOF_COMMANDCENTER) ? 1e9 : 0) + (thing.getID() === member.sign ? 1e8 : 0) - thing.getID()
        if (worth <= (best.get(member) ?? -Infinity)) continue
        best.set(member, worth)
        member.sign = thing.getID()
        Object.assign(member, { x, y })
      } else if ((thing.isKindOf(KindOfType.KINDOF_VEHICLE) || thing.isKindOf(KindOfType.KINDOF_INFANTRY)) && !thing.isKindOf(KindOfType.KINDOF_DOZER) && !thing.isKindOf(KindOfType.KINDOF_HARVESTER)) {
        member.units++
        this.stands.push({ x, y, owner: member.number, counts: 1 })
      }
    }
    G.TheGameEngine!.m_logicElsewhere?.forEachFar?.(({ x, y, template, player }) => {
      const member = this.byPlayer.get(player)
      if (!member || template.isKindOf(KindOfType.KINDOF_DOZER) || template.isKindOf(KindOfType.KINDOF_HARVESTER)) return
      member.units++
      this.stands.push({ x, y, owner: member.number, counts: 1 })
    })
    for (const it of this.members) {
      it.isSeen = it.near > 0
      if (!it.isAlive || it.player.isPlayerActive()) continue
      it.isAlive = false
      it.sign = 0
      const place = it.player.getPlayerIndex(), harm = (other: Member): number => {
        const score = other.player.getScoreKeeper()
        return 5 * score.m_totalBuildingsDestroyed[place]! + score.m_totalUnitsDestroyed[place]!
      }
      const victor = this.members.filter(other => other !== it).reduce((most, other) => (harm(other) > harm(most) ? other : most))
      if (harm(victor) > 0) victor.beaten++
    }
  }

  /** The one who sits here, as long as he plays */
  get me(): Member | undefined { return this.members.find(it => it.isMine && it.isAlive) }

  standings(): Standing[] {
    const { me } = this
    return this.members.map(({ number, colour, army, units, buildings, beaten, isAlive, isSeen, isMine, isAttacking }) => {
      const isTold = !me || isMine
      return { number, colour, army: isTold ? army : '', units: isTold ? units : -1, buildings: isTold ? buildings : -1, beaten, isAlive, isSeen: isTold && isSeen, isMine, isAttacking }
    })
  }
}
