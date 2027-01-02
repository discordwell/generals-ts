// A battle of half a minute, which shows how large a one this computer bears: ready.ts asks for it and says in words what has come of it. It runs in the worker of the engine, with the player's own files and settings.

import * as Engine from '../../engine/all.ts'
import { G, RULES_LARGE_BATTLES } from '../../engine/all.ts'
import { ownFiles } from '../../engine/roomfiles.ts'
import { middleOfMap, placeArmies } from '../../../tools/armies.ts'
import type { Link } from '../link.ts'
import type { Pairing } from './dice.ts'
import type { Skirmish } from './skirmish.ts'

export interface Trial {
  /** Of each of the two sides. */
  units: number
  /** So long it is measured. */
  seconds: number
}
export interface Tried {
  /** The checksums that a room compares. */
  files: string
  /** Steps of the game a second, as they came and as they should. */
  ran: number
  wanted: number
  /** Milliseconds of a step of the logic: the middle one, and the one that 5 of 100 are longer than. */
  middle: number
  late: number
}

/** The smallest map of the game itself for so many. */
function smallestMap(players: number): string {
  const maps = [...G.TheMapCache!].filter(([, map]) => map.m_isOfficial && map.m_isMultiplayer && map.m_numPlayers === players).sort(([a, x], [b, y]) => x.m_filesize - y.m_filesize || (a < b ? -1 : 1))
  return maps[0]![0].split('\\').at(-2)!
}
export const trialSkirmish = (): Skirmish => ({ map: smallestMap(2), seed: 1, slots: 'HPlayer,0,0,TT,-1,-1,-1,-1,1:CE,-1,-1,-1,-1', cash: 10000, speed: 30, rules: RULES_LARGE_BATTLES })
/** Of the blind trial (blind.ts) */
export function pairedSkirmish({ seed, army, foes }: Pairing): Skirmish {
  const side = G.ThePlayerTemplateStore!.m_playerTemplates.findIndex(side => side.getName() === `Faction${army}`)
  return { ...trialSkirmish(), map: smallestMap(1 + foes), seed, slots: `HPlayer,0,0,TT,-1,${side},-1,-1,1${':CM,-1,-1,-1,-1'.repeat(foes)}` }
}

/** Milliseconds between the first shots and the first measurement. */
const SETTLES = 3000
const LOOK = 100

/** `times` are those of the logic, one behind the other. `again`: what stands in the engine in TypeScript goes over to the one in Rust anew. */
export function watchTrial(link: Link, { units, seconds }: Trial, times: number[], run: (work: () => void) => void, again: () => void): void {
  let begun = 0, from = 0
  let placed = 0
  const timer = setInterval(() => run(() => {
    const logic = G.TheGameLogic!, now = performance.now()
    if (!logic.isInSkirmishGame() || logic.isLoadingMap() || logic.getFrame() < 30) return
    if (placed === 0) {
      const middle = middleOfMap(Engine)
      G.TheGameEngine!.m_logicElsewhere?.rest?.()
      placeArmies(Engine, units, middle)
      G.ThePartitionManager!.revealMapForPlayerPermanently(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
      G.TheTacticalView!.lookAt(middle)
      again()
      placed = now
    } else if (begun === 0 && now - placed > SETTLES) {
      begun = now
      from = logic.getFrame()
      times.length = 0
      link.send('trial begins', seconds)
    } else if (begun > 0 && now - begun > seconds * 1000) {
      clearInterval(timer)
      const sorted = times.toSorted((a, b) => a - b), at = (part: number): number => sorted[Math.floor(part * (sorted.length - 1))] ?? 0
      link.send('tried', { files: ownFiles(), ran: (logic.getFrame() - from) / (now - begun) * 1000, wanted: G.TheGameEngine!.getFramesPerSecondLimit(), middle: at(0.5), late: at(0.95) } satisfies Tried)
    }
  }), LOOK)
}
