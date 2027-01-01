// Who of a match of many armies still lives, with how many units and buildings, and who has beaten whom.

import { G, KindOfType, NAMEKEY, type Object as Thing, ObjectStatusTypes, type Player, Relationship, type ThingTemplate } from '../../engine/all.ts'
import { Harm, Income, type Person, type Row, UNTOLD } from '../../warmap/person.ts'
import type { Stands } from './director.ts'

/** Half of what the picture shows from side to side */
const IN_SIGHT = 260

/** Whoever plays does not know the numbers of the others: then they are -1. */
export interface Standing extends Person {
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
  /** All money that has come in */
  earned: number
}
const isLoaded = (thing: Thing): boolean => !thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) && thing.getBehaviorModules().some(module => module.getSpecialPower()?.isReady() === true)

export class Tally {
  readonly members: Member[] = []
  private readonly byPlayer = new Map<Player | null, Member>()
  private readonly harm = new Harm()
  private readonly income = new Income()
  private readonly rowOf: (player: number) => Row | null

  /** `names`: of people. A computer is called after its army. `rowOf`: what another machine that plays the match says of a player, by his number in the engine, to whoever watches. Not all that he has may be here yet. */
  constructor(count: number, names: ReadonlyMap<number, string> | null = null, rowOf: (player: number) => Row | null = () => null) {
    this.rowOf = rowOf
    for (let at = 0; at < count; at++) {
      const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${at}`))
      if (!player) continue
      const member = { number: at + 1, colour: player.getPlayerColor() & 0xffffff, army: names?.get(at) || player.getPlayerTemplate()!.getDisplayName(), ...UNTOLD, units: 0, buildings: 0, beaten: 0, earned: 0, isAlive: true, isSeen: false, isMine: player.isLocalPlayer(), isAttacking: false, player, x: 0, y: 0, sign: 0, near: 0, sites: 0 }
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
      it.units = it.buildings = it.near = it.sites = it.ready = it.value = 0
      it.sources = { ...UNTOLD.sources }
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
        if (thing.isKindOf(KindOfType.KINDOF_FS_SUPERWEAPON) && isLoaded(thing)) member.ready++
        if (!thing.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION)) {
          member.sources.markets += Number(thing.isKindOf(KindOfType.KINDOF_FS_BLACK_MARKET))
          member.sources.zones += Number(thing.isKindOf(KindOfType.KINDOF_FS_SUPPLY_DROPZONE))
        }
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
        this.unit(member, thing.getTemplate()!)
        this.stands.push({ x, y, owner: member.number, counts: 1 })
      }
    }
    G.TheGameEngine!.m_logicElsewhere?.forEachFar?.(({ x, y, template, player }) => {
      const member = this.byPlayer.get(player)
      if (!member || template.isKindOf(KindOfType.KINDOF_DOZER) || template.isKindOf(KindOfType.KINDOF_HARVESTER)) return
      this.unit(member, template)
      this.stands.push({ x, y, owner: member.number, counts: 1 })
    })
    this.score()
  }
  private unit(member: Member, template: ThingTemplate): void {
    member.units++
    member.value += template.friend_getBuildCost()
    member.sources.hackers += Number(template.isKindOf(KindOfType.KINDOF_MONEY_HACKER))
  }

  /** What stands in the books of each, who is out, and who has beaten him */
  private score(): void {
    const at = G.TheGameLogic!.getFrame() / 30, { members } = this
    this.harm.pass(at)
    for (const it of members) {
      const score = it.player.getScoreKeeper(), row = this.rowOf(it.player.getPlayerIndex())
      let kills = 0
      for (const other of members) {
        const place = other.player.getPlayerIndex(), units = score.m_totalUnitsDestroyed[place] ?? 0, buildings = score.m_totalBuildingsDestroyed[place] ?? 0
        if (other === it) continue
        kills += units + buildings
        this.harm.count(it.number, other.number, 5 * buildings + units)
      }
      Object.assign(it, { kills, earned: score.m_totalMoneyEarned, losses: score.m_totalUnitsLost + score.m_totalBuildingsLost, isSeen: it.near > 0 })
      if (row) Object.assign(it, row, { isAlive: it.isAlive, by: members.find(other => other.player.getPlayerIndex() === row.by)?.number ?? null })
      it.income = this.income.of(it.number, at, it.earned)
    }
    for (const it of members) {
      if (!it.isAlive || it.player.isPlayerActive()) continue
      it.isAlive = false
      it.sign = 0
      if (this.rowOf(it.player.getPlayerIndex())) continue
      it.outAt = at
      it.by = this.harm.victorOver(it.number, members.filter(({ player, isAlive }) => isAlive && player.getRelationship(it.player.getDefaultTeam()) === Relationship.ENEMIES).map(other => other.number))
    }
    for (const it of members) it.beaten = members.filter(({ by }) => by === it.number).length
  }

  /** The one who sits here, as long as he plays */
  get me(): Member | undefined { return this.members.find(it => it.isMine && it.isAlive) }

  standings(): Standing[] {
    const { me } = this
    return this.members.map(({ number, colour, army, units, buildings, beaten, isAlive, isSeen, isMine, isAttacking, ready, value, income, kills, losses, outAt, by, sources }) => {
      const isTold = !me || isMine, always = { number, colour, beaten, isAlive, isMine, isAttacking }
      // What is not told does not even come to the page.
      if (me) return { ...always, ...UNTOLD, army: isTold ? army : '', units: isTold ? units : -1, buildings: isTold ? buildings : -1, isSeen: isTold && isSeen }
      return { ...always, army, units, buildings, isSeen, ready, value, income, kills, losses, outAt, by, sources }
    })
  }
}
