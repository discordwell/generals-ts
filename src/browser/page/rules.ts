// The rules of a game are chosen where the rest of it is, in the menu of a skirmish or in a room. The game's own window has no place for them, so the page has a box beside it.

import { RULES_LARGE_BATTLES, RULES_ORIGINAL } from '../../engine/large.ts'
import type { Link } from '../link.ts'

/** What the worker says of the menu that is open: the rules of its game, and whether this player may choose them. */
export interface RulesNow {
  rules: number
  isMine: boolean
}

export function watchRules(link: Link, canvas: HTMLElement): { end(): void } {
  const box = document.createElement('input')
  box.type = 'checkbox'
  const label = document.createElement('label')
  label.className = 'rules'
  label.hidden = true
  label.append(box, 'Large battles')
  canvas.after(label)
  // What is done here is not for the game.
  for (const kind of ['mousedown', 'wheel'] as const) label.addEventListener(kind, event => event.stopPropagation())
  box.addEventListener('change', () => {
    link.send('rules', box.checked ? RULES_LARGE_BATTLES : RULES_ORIGINAL)
    canvas.focus()
  })
  link.on<RulesNow | null>('rules', now => {
    label.hidden = now === null
    if (now === null) return
    box.checked = now.rules === RULES_LARGE_BATTLES
    box.disabled = !now.isMine
  })
  return { end: () => label.remove() }
}
