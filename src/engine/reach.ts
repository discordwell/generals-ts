// Ours and not translated: how much farther out than usual the camera may go. Who sees farther knows more, so in a room all see as far as its host has said (GameInfo carries it, GameLogic::startNewGame puts it into force).
// Games by the original's rules, with pro rules, and missions stay as they are.

import { RULES_LARGE_BATTLES } from './large.ts'

/** So many hundredths of its usual height may the camera stand. */
export const USUAL_REACH = 100
/** Asked for so on 2027-01-01: the end is where one still sees plainly that a tank is one, with its turret and the colour of its army, in a picture of 1440 by 900. At twice the height turret and hull of the smallest run together. */
export const MOST_REACH = 150
/** What a host can choose. */
export const REACHES = [USUAL_REACH, 125, MOST_REACH] as const

/** Whether the host of a game by these rules has a choice */
export const hasReach = (rules: number, proRules: string): boolean => rules === RULES_LARGE_BATTLES && proRules === ''
export const withinReach = (asked: number): number => Math.min(MOST_REACH, Math.max(USUAL_REACH, asked || USUAL_REACH))

/** Of the game that runs: how many times the usual height, and whether that is the end for each who sits in this room, whatever he has chosen for himself. */
export const Reach = { times: 1, isForAll: false }
export function enforceReach(rules: number, proRules: string, asked: number, isRoom: boolean): void {
  Reach.times = hasReach(rules, proRules) ? withinReach(asked) / 100 : 1
  Reach.isForAll = isRoom && rules === RULES_LARGE_BATTLES
}
