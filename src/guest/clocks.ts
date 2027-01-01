// The clocks of superweapons, which everybody sees by the rules: whose, which and how long, and not where. Most of the buildings are not here, so the clocks come from the host and not from them.

import { type ClockElsewhere, G, InGameUI, type ObjectID, type Player, Relationship, type SpecialPowerTemplate } from '../engine/all.ts'
import type { Guest } from '../seen/guest.ts'
import { NOTE } from '../seen/kinds.ts'
import { keyOf } from '../seen/letter.ts'
import { Lists } from './lists.ts'

/** No thing has such a number. */
const FIRST = 0x40000000, EACH = 1024
/** Words of a clock: the frame in which it is ready, and is it halted. Behind those of all of them stand the numbers of their names. */
const WORDS = 2

interface Clock extends ClockElsewhere { ready: number; isHalted: boolean; index: number; power: SpecialPowerTemplate }

export class Clocks {
  private readonly clocks = new Map<number, Clock>()
  private readonly told = new Map<number, Int32Array | null>()

  /** The windows are made anew with each game. */
  begin(): void {
    const ui = G.TheInGameUI!
    this.clocks.clear()
    this.told.clear()
    ui.m_clockOf = info => this.clocks.get(info.m_id) ?? null
    // What a building that is here would say for itself the host has said.
    ui.addSuperweapon = () => {}
  }
  static end(): void {
    const ui = G.TheInGameUI!
    ui.m_clockOf = null
    Reflect.deleteProperty(ui, 'addSuperweapon')
  }

  update(guest: Guest): void {
    for (let index = 0; index < G.ThePlayerList!.getPlayerCount(); index++) {
      const words = guest.notes.get(keyOf({ kind: NOTE.CLOCKS, about: index, isOfThing: false }))?.words ?? null
      if ((this.told.get(index) ?? null) === words) continue
      this.told.set(index, words)
      const count = Math.floor((words?.length ?? 0) / (WORDS + 1))
      this.read(index, words ?? new Int32Array(0), Array.from({ length: count }, (_, n) => Lists.power(guest.text(words![WORDS * count + n]!))))
    }
  }
  private read(index: number, words: Int32Array, powers: readonly (SpecialPowerTemplate | null)[]): void {
    const owner = G.ThePlayerList!.getNthPlayer(index)!, local = G.ThePlayerList!.getLocalPlayer()!, ui = G.TheInGameUI!, count = powers.length
    for (let n = 0; n < count; n++) {
      const id = FIRST + EACH * index + n, power = powers[n], before = this.clocks.get(id)
      if (before && before.power !== power) this.remove(id, before)
      if (!power) continue
      const now = { ready: words[WORDS * n]! >>> 0, isHalted: words[WORDS * n + 1] !== 0 }, clock = this.clocks.get(id)
      if (clock) Object.assign(clock, now)
      else {
        this.clocks.set(id, clockOf(owner, index, power, now, isEnemy(local, owner)))
        InGameUI.prototype.addSuperweapon.call(ui, index, power.getName(), id as ObjectID, power)
      }
    }
    for (const [id, clock] of this.clocks) if (clock.index === index && id - FIRST - EACH * index >= count) this.remove(id, clock)
  }
  private remove(id: number, { index, power }: Clock): void {
    this.clocks.delete(id)
    G.TheInGameUI!.removeSuperweapon(index, power.getName(), id as ObjectID, power)
  }
}

const isEnemy = (local: Player, owner: Player): boolean => owner !== local && local.getRelationship(owner.getDefaultTeam()) === Relationship.ENEMIES
function clockOf(owner: Player, index: number, power: SpecialPowerTemplate, now: { ready: number; isHalted: boolean }, isEnemy: boolean): Clock {
  return {
    owner, index, power, isEnemy, ...now,
    isReady(this: Clock) { return !this.isHalted && G.TheGameLogic!.getFrame() >= this.ready },
    getReadyFrame(this: Clock) { return this.ready },
    getSpecialPowerTemplate: () => power,
  }
}
