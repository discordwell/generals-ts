// The levels of computer players where the page lets one choose, and what each is given beside what it earns. Counted: docs/levels.md.

import { BRUTAL_CHOICE } from '../../engine/large.ts'
import type { Level } from './manyseats.ts'

export const LEVELS: readonly { readonly level: Level; readonly name: string; readonly given: string }[] = [
  { level: 'easy', name: 'Easy', given: 'Is given about a twentieth on top of what it earns, as in the original.' },
  { level: 'medium', name: 'Medium', given: 'Is given about a tenth on top of what it earns, as in the original.' },
  { level: 'hard', name: 'Hard', given: 'Is given about as much money again as it earns, as in the original.' },
  { level: 'brutal', name: BRUTAL_CHOICE, given: 'Is given nothing, and sees only what its own soldiers see. That needs the engine in Rust and the rules Optimized: anywhere else it plays like Hard.' },
]
export const givenTo = (level: string): string => LEVELS.find(it => it.level === level)?.given ?? ''
/** A line of a list, which says it when the mouse rests on it */
export const optionOf = (level: Level, text: string): HTMLOptionElement => Object.assign(new Option(text, level), { title: givenTo(level) })
