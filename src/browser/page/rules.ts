// The rules of a game are chosen where the rest of it is, in the menu of a skirmish or in a room. The game's own window has no place for them, so the page has a box beside it.

import { RULES_LARGE_BATTLES, RULES_ORIGINAL } from '../../engine/large.ts'
import type { Link } from '../link.ts'
import { button } from './fault.ts'

/** What the worker says of the menu that is open: the rules of its game, and whether this player may choose them. */
export interface RulesNow {
  rules: number
  isMine: boolean
  /** In a room: whether they stay as they are for all its games. */
  isFixed: boolean | null
}

const LOCK = '<svg viewBox="0 0 12 15"><path d="M2.75 8V4a3.25 3.25 0 0 1 6.5 0v4" fill="none" stroke="currentcolor" stroke-width="1.5"/><rect y="7" width="12" height="8" rx="1.5"/></svg>'

export function watchRules(link: Link, canvas: HTMLElement, corner: HTMLElement): void {
  const box = document.createElement('input')
  box.type = 'checkbox'
  const label = document.createElement('label')
  label.append(box, 'Large battles')
  const lock = button('', () => {
    link.send('fix rules')
    canvas.focus()
  })
  lock.className = 'lock'
  lock.innerHTML = LOCK
  label.hidden = lock.hidden = true
  corner.append(label, lock)
  box.addEventListener('change', () => {
    link.send('rules', box.checked ? RULES_LARGE_BATTLES : RULES_ORIGINAL)
    canvas.focus()
  })
  link.on<RulesNow | null>('rules', now => {
    label.hidden = now === null
    // Whoever cannot turn it sees it only when it is shut.
    lock.hidden = !now?.isFixed && !(now?.isMine && now.isFixed === false)
    if (now === null) return
    box.checked = now.rules === RULES_LARGE_BATTLES
    box.disabled = !now.isMine || now.isFixed === true
    lock.disabled = now.isFixed === true
    lock.ariaLabel = lock.title = now.isFixed ? 'Fixed' : 'Fix'
  })
}
