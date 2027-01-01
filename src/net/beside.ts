// Matches for those who are out of a large one. It goes on for the longer half of an evening when they have lost, so the relay makes rooms beside it: each an ordinary one for eight, where everybody computes, with a code that nobody has to
// know. Whoever goes there keeps his place in the first room, and is back in it for its next match. docs/multiplayer.md, "Beside a large match".

import { PASS, STARTS, type Values } from './protocol.ts'
import type { RelayRoom } from './room.ts'

/** Milliseconds from when two are there until such a room begins by itself. */
export const GATHERS = 60_000
/** At least so long after somebody has come: the page of the host may have to choose a larger map, which all have to look up. */
const SETTLES = 8000
/** From the end of the first room's match to its next one, as all are told. Its host starts when he likes. */
export const NEXT = 120_000
/** So many can sit in one of them, where a machine can play their match for all: beyond eight the pages of some would have too much to do. */
export const MOST_TOGETHER = 32
/** So many rooms at most beside one. */
export const MOST_BESIDE = 24

/** What a room needs of the relay for those who are out. */
export interface Neighbours {
  /** The code of a room beside this one in which whoever has this token can sit down. Null: there is no room for one more now. */
  open(main: RelayRoom, token: string, now: number): string | null
  /** By the code that it has or has had. */
  roomOf(code: string): RelayRoom | null
  /** What the clock on the wall says at this moment of the relay's clock, in milliseconds since 1970. */
  date(now: number): number
}

/** These hold beside the first room as they do there. Its map is too large, a balance set is a file of its host's, and no machine is free for Anti-maphack. */
const SAME = [PASS, 'rules', 'pro', 'reach', 'cash', 'limit'] as const
export const sameIn = (values: Values): Values => new Map(SAME.flatMap(name => values.has(name) ? [[name, values.get(name)!] as const] : []))

/** One who sits in such a room. */
export interface Sitter {
  isReady: boolean
  /** His page has the map and is there. */
  hasMap: boolean
}
/** When a room beside another one begins by itself. */
export class Countdown {
  /** By the relay's clock. Null: it waits for somebody. */
  at: number | null = null
  private count = 0

  /** In each round in which nobody plays there. `coming`: so many have pressed the button and are not there yet. True: now. */
  look(now: number, sitting: readonly Sitter[], coming: number, isOn: boolean): boolean {
    const { count } = this
    // Who has come needs the map, so he counts once more than on his way.
    this.count = 2 * sitting.length + coming
    if (!isOn || sitting.length + coming < 2) {
      this.at = null
      return false
    }
    this.at ??= now + GATHERS
    if (this.count > count) this.at = Math.max(this.at, now + SETTLES)
    const canBegin = sitting.filter(({ hasMap }) => hasMap).length >= 2
    const isNow = canBegin && (now >= this.at || coming === 0 && sitting.every(({ isReady, hasMap }) => isReady && hasMap))
    // Behind that match the time runs anew.
    if (isNow) Object.assign(this, { at: null, count: 0 })
    else if (now >= this.at) this.at = now + SETTLES
    return isNow
  }
}

/** When a room begins, or its host means to, by the clock on the wall. '': nobody has said it. */
export const startsIn = (values: Values): string => values.get(STARTS) ?? ''
