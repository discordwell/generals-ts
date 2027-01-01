// Choosing one of many by writing a few letters of it.

import { make, text } from './look.ts'

export interface Option { readonly value: string; readonly says: string; readonly more?: string }
/** So many are shown at a time. Who looks for another one writes more letters. */
const SHOWN = 80

/** A search with what it finds below it. `isFree`: what he writes counts too, when nothing is called so. */
export function pick(options: readonly Option[], now: string, act: (value: string) => void, isFree = false): HTMLElement {
  const list = make('div', { className: 'list' }), search = text('', () => {}, { type: 'search', placeholder: isFree ? 'Find, or write a new name' : 'Find' })
  let found: readonly Option[] = []
  const draw = (): void => {
    const wish = search.value.trim(), words = wish.toLowerCase().split(/\s+/)
    found = options.filter(({ value, says, more }) => words.every(word => `${says} ${more ?? ''} ${value}`.toLowerCase().includes(word))).slice(0, SHOWN)
    const isNew = isFree && wish !== '' && !options.some(({ value }) => value === wish)
    list.replaceChildren(
      ...found.map(({ value, says, more }) => make('button', { type: 'button', ariaPressed: String(value === now), onclick: () => act(value) }, says, more ? make('small', { textContent: more }) : null)),
      ...isNew ? [make('button', { type: 'button', onclick: () => act(wish) }, `"${wish}"`, make('small', { textContent: 'new' }))] : [],
      ...found.length === 0 && !isNew ? [make('p', { textContent: options.length === 0 && wish === '' ? 'There is none yet.' : 'Nothing is called so.' })] : [])
  }
  search.oninput = draw
  search.onkeydown = event => {
    const wish = search.value.trim(), exact = options.find(({ value, says }) => value === wish || says === wish), value = exact?.value ?? (isFree && wish !== '' ? wish : found[0]?.value)
    if (event.key === 'Enter' && value !== undefined) act(value)
  }
  draw()
  return make('div', { className: 'pick' }, search, list)
}
