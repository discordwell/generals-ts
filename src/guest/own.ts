// What a player knows of himself beside money and power: his rank and points, what he has researched, his radar. His windows ask TheLocalPlayer for it.

import { type BitFlags, G, KindOfPercentProductionChange, type Player, type ScienceType } from '../engine/all.ts'
import { shownInBar } from '../rust/twins.ts'
import type { Guest } from '../seen/guest.ts'
import { NOTE } from '../seen/kinds.ts'
import { keyOf } from '../seen/letter.ts'

/** Places in NOTE.PLAYER */
const AT = { RANK: 0, SKILL: 1, POINTS: 2, UP: 3, DOWN: 4, RADARS: 5, PROOF_RADARS: 6, RADAR_OFF: 7, SABOTAGED: 8, HAS: 9, MAKES: 13, PRICES: 17 } as const

function take(flags: BitFlags, words: Int32Array, from: number): void {
  flags.clear()
  for (let at = 0; at < 128; at += 32) for (let word = words[from + at / 32] ?? 0, bit = at; word !== 0; word >>>= 1, bit++) if (word & 1) flags.set(bit)
}

export class Own {
  private words: Int32Array | null = null
  private sciences: Int32Array | null = null

  update(guest: Guest, player: Player): void {
    const about = player.getPlayerIndex(), note = (kind: number): Int32Array | null => guest.notes.get(keyOf({ kind, about, isOfThing: false }))?.words ?? null
    const words = note(NOTE.PLAYER), sciences = note(NOTE.SCIENCES)
    if (words === this.words && sciences === this.sciences) return
    const before = shownInBar(player)
    if (words) {
      Object.assign(player, { m_rankLevel: words[AT.RANK], m_skillPoints: words[AT.SKILL], m_sciencePurchasePoints: words[AT.POINTS], m_levelUp: words[AT.UP], m_levelDown: words[AT.DOWN], m_radarCount: words[AT.RADARS], m_disableProofRadarCount: words[AT.PROOF_RADARS], m_radarDisabled: words[AT.RADAR_OFF] !== 0 })
      player.getEnergy()!.m_powerSabotagedTillFrame = words[AT.SABOTAGED]! >>> 0
      take(player.m_upgradesCompleted, words, AT.HAS)
      take(player.m_upgradesInProgress, words, AT.MAKES)
      player.m_kindOfPercentProductionChangeList.length = 0
      for (let at: number = AT.PRICES; at + 6 <= words.length; at += 6) {
        const change = new KindOfPercentProductionChange()
        take(change.m_kindOf, words, at)
        player.m_kindOfPercentProductionChangeList.push(Object.assign(change, { m_percent: new Float32Array(words.slice(at + 4, at + 5).buffer)[0]!, m_ref: words[at + 5]! }))
      }
    }
    if (sciences) {
      // First how many there are in each of the three lists.
      let at = 3
      const list = (n: number): ScienceType[] => Array.from(sciences.subarray(at, at += Math.max(0, sciences[n] ?? 0)), name => G.TheNameKeyGenerator!.nameToKey(guest.text(name)) as unknown as ScienceType)
      player.m_sciences = list(0)
      player.m_sciencesDisabled = list(1)
      player.m_sciencesHidden = list(2)
    }
    this.words = words
    this.sciences = sciences
    if (shownInBar(player) !== before) G.TheControlBar!.markUIDirty()
  }
}
