// In the menu of a skirmish, under "More": a match of sixty-four, to watch or to be one of them.

import { button } from '../../browser/page/fault.ts'
import type { Rules } from '../../browser/page/rules.ts'
import { type Asked, usualMatch } from './asked.ts'

const COUNT = 64
/** Only with &offer in the address, until such a match has been seen on a Mac with its graphics card: once it took all of the memory there. Then this line goes. */
const isOffered = (): boolean => new URLSearchParams(location.search).has('offer')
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
