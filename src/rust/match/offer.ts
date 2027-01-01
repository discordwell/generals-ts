// In the menu of a skirmish, under "More": a match of sixty-four, to watch or to be one of them.

import { button } from '../../browser/page/fault.ts'
import type { Rules } from '../../browser/page/rules.ts'
import { type Asked, usualMatch } from './asked.ts'

const COUNT = 64
/** On a Mac such a match took up to 8.4 GB of memory, so it is offered only where there may be as much: a browser says 8 for all that a machine has above it, or nothing. And 64 armies want processors. */
const isOffered = (): boolean => ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) >= 8 && navigator.hardwareConcurrency >= 8
/** The place of whoever plays. All are worth the same. */
const SEAT = 1

/** `begin`: it takes the place of the game that runs. */
export function offerMatch(plate: HTMLElement, rules: Rules, begin: (asked: Asked) => void): void {
  if (!isOffered()) return
  const row = document.createElement('div')
  row.append(`${COUNT} armies`, button('Watch', () => begin(usualMatch(COUNT))), button('Play', () => begin(usualMatch(COUNT, SEAT))))
  row.hidden = true
  plate.append(row)
  const { onChange } = rules
  rules.onChange = () => {
    onChange.call(rules)
    row.hidden = rules.now === null || rules.now.isFixed !== null // Only a room has rules that can be fixed.
  }
}
