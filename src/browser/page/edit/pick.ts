// Choosing one of many by writing a few letters of it.

import { make, said, text } from './look.ts'
import { underHand } from './renew.ts'

export interface Option { readonly value: string; readonly says: string; readonly more?: string }
/** So many are shown at a time. Who looks for another one writes more letters. */
const SHOWN = 80

/** A search with what it finds below it. `isFree`: what he writes counts too, when nothing is called so. */
export function pick(options: readonly Option[], now: string, act: (value: string) => void, isFree = false): HTMLElement {
  const list = make('div', { className: 'list' })
  let found: readonly Option[] = [], isTaken = false
  const take = (value: string): void => {
    if (!isTaken) act(value)
    isTaken = true
  }
  const exactly = (wish: string): string | undefined => options.find(({ value, says }) => value === wish || says === wish)?.value
  const draw = (text: string): void => {
    const wish = text.trim(), words = wish.toLowerCase().split(/\s+/)
    found = options.filter(({ value, says, more }) => words.every(word => `${says} ${more ?? ''} ${value}`.toLowerCase().includes(word))).slice(0, SHOWN)
    const isNew = isFree && wish !== '' && !options.some(({ value }) => value === wish)
    list.replaceChildren(
      ...found.map(({ value, says, more }) => make('button', { type: 'button', ariaPressed: String(value === now), onclick: () => take(value) }, says, more ? make('small', { textContent: more }) : null)),
      ...isNew ? [make('button', { type: 'button', onclick: () => take(wish) }, `"${wish}"`, make('small', { textContent: 'new' }))] : [],
      ...found.length === 0 && !isNew ? [make('p', { textContent: options.length === 0 && wish === '' ? 'There is none yet.' : 'Nothing is called so.' })] : [])
  }
  // Who has written a whole name and goes elsewhere means it. Letters with which he looks for one do not count, nor does a click on what they have found.
  const leave = said(text => {
    const wish = text.trim(), value = exactly(wish) ?? (isFree && found.length === 0 ? wish : '')
    if (value !== '' && value !== now && !list.contains(underHand())) take(value)
  })
  const search = text('', () => {}, { type: 'search', placeholder: isFree ? 'Find, or write a new name' : 'Find', onchange: leave, oninput: event => draw((event.currentTarget as HTMLInputElement).value), onkeydown: event => {
    const wish = (event.currentTarget as HTMLInputElement).value.trim(), value = exactly(wish) ?? (isFree && wish !== '' ? wish : found[0]?.value)
    if (event.key === 'Enter' && value !== undefined) take(value)
  } })
  draw('')
  return make('div', { className: 'pick' }, search, list)
}
