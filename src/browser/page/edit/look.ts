// How the editor looks, and the few parts it is put together from.

const STYLE = `
.edit { position: absolute; inset: 0; display: grid; grid-template: auto 1fr auto / 15rem 1fr 18rem; font-size: .88rem; pointer-events: none; z-index: 2 }
.edit > * { pointer-events: auto; background: var(--plate); min-height: 0 }
.edit button { padding: .3rem .7rem; font-weight: 500; white-space: nowrap }
.edit { user-select: none }
.edit input, .edit textarea { user-select: text }
.edit input[type=color] { height: 1.8rem; padding: .1rem }
.edit button:disabled { opacity: .35; cursor: default }
.edit input:not([type=checkbox]), .edit select { box-sizing: border-box; width: 100%; padding: .25rem .45rem; border: 1px solid var(--edge); border-radius: .25rem; background: #131310; color: inherit; font: inherit }
.edit .top { grid-column: 1 / -1; display: flex; align-items: center; gap: .5rem; padding: .45rem .8rem; border-bottom: 1px solid #3b3a31 }
.edit .top b { font-size: 1.05rem; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
.edit .top small { color: var(--dim); margin-right: auto; white-space: nowrap }
.edit .left { grid-area: 2 / 1; display: flex; flex-direction: column; overflow: hidden auto; gap: .6rem; padding: .7rem; border-right: 1px solid #3b3a31 }
.edit .right { grid-area: 2 / 3; overflow: auto; padding: .8rem; border-left: 1px solid #3b3a31 }
.edit .right:empty { display: none }
.edit .map { grid-area: 2 / 2; background: none; touch-action: none; outline: none; cursor: default }
.edit .map[data-tool]:not([data-tool=choose]) { cursor: crosshair }
.edit .over { grid-area: 2 / 2; align-self: end; z-index: 1; border-top: 1px solid #3b3a31 }
.edit .over:empty { display: none }
.edit .below { grid-column: 1 / -1; display: flex; gap: 1.5rem; padding: .25rem .8rem; color: var(--dim); border-top: 1px solid #3b3a31; font-variant-numeric: tabular-nums; min-height: 1.4em }
.edit .below .wrong { color: #ff9c7a }
.edit .tools { display: grid; grid-template-columns: 1fr 1fr; gap: .35rem }
.edit .tools button { padding: .4rem .3rem }
.edit [aria-pressed=true] { background: var(--mark); border-color: var(--mark); color: #1a1508 }
.edit .kinds { flex: 1 0 10rem; overflow: auto; margin: 0 -.7rem -.7rem; padding: 0 0 .5rem; border-top: 1px solid #3b3a31 }
.edit .strokes { display: grid; gap: .35rem }
.edit dialog.newmap { width: 24rem; font-size: 1rem }
.edit dialog.give { width: 32rem; font-size: 1rem }
.edit dialog.give .link { display: flex; align-items: center; gap: .6rem }
.edit dialog.give output { flex: 1; min-width: 0; padding: .35rem .6rem; border: 1px solid var(--edge); border-radius: .25rem; background: #131310; overflow-wrap: anywhere; user-select: all }
.edit .tools.head { padding-bottom: .6rem; border-bottom: 1px solid #3b3a31 }
.edit input[type=range] { padding: 0; accent-color: var(--mark) }
.edit .swatches { flex: 1 0 10rem; overflow: auto; margin: 0 -.7rem -.7rem; padding: 0 .7rem .7rem; border-top: 1px solid #3b3a31 }
.edit .swatches h3 { margin: .5rem 0 .2rem; color: var(--dim); font-size: .75rem; font-weight: 600 }
.edit .swatches div { display: grid; grid-template-columns: repeat(auto-fill, minmax(2.3rem, 1fr)); gap: .2rem }
.edit .swatches button { position: relative; aspect-ratio: 1; padding: 0; border: 2px solid transparent; border-radius: .2rem; background: #2b2a22; overflow: hidden }
.edit .swatches canvas { width: 100%; height: 100%; object-fit: fill }
.edit .swatches button[aria-pressed=true] { border-color: var(--mark) }
.edit .kinds button { display: block; width: 100%; padding: .18rem .7rem; border: 0; border-radius: 0; text-align: left; font-weight: 400; overflow: hidden; text-overflow: ellipsis }
.edit .kinds small { color: var(--dim); display: block; font-size: .72rem; line-height: 1.1; overflow: hidden; text-overflow: ellipsis }
.edit .kinds button[aria-pressed=true] small { color: inherit }
.edit .kinds button:hover:not([aria-pressed=true]) { background: #2b2a22 }
.edit .kinds h3 { position: sticky; top: 0; margin: 0; padding: .3rem .7rem; background: var(--plate); color: var(--dim); font-size: .75rem; font-weight: 600 }
.edit .right h2 { margin: 0 0 .2rem; font-size: 1.05rem }
.edit .right h2 + small { display: block; margin-bottom: .8rem; color: var(--dim); overflow-wrap: anywhere }
.edit .field { display: grid; grid-template-columns: 7rem 1fr; align-items: center; gap: .5rem; min-height: 1.9rem }
.edit .field > :first-child { color: var(--dim) }
.edit .check { display: flex; align-items: center; gap: .5rem; min-height: 1.7rem; margin: 0 }
.edit .row { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .9rem }
.edit .open { grid-row: 2 / -1; grid-column: 1 / -1; display: grid; grid-template: auto 1fr / 1fr 1fr; gap: 1rem 2rem; padding: 1.2rem max(1.2rem, 50% - 32rem); overflow: auto }
.edit .open h2 { margin: 0 }
.edit .open > .row { grid-column: 1 / -1; margin: 0 }
.edit .open section { display: flex; flex-direction: column; gap: .5rem; min-height: 0 }
.edit .open ul { overflow: auto; min-height: 6rem; margin: 0; padding: 0; border-top: 1px solid #3b3a31 }
.edit .open li { grid-template-columns: 1fr auto; padding: 0 }
.edit .open li button { border: 0; text-align: left; padding: .4rem .3rem; white-space: normal; font-weight: 400 }
.edit .open li button:hover { background: #2b2a22 }
.edit .open li small { grid-area: auto; margin-left: .6rem }
.edit.playing { display: block }
.edit.playing > :not(.return) { display: none }
.edit .return { position: absolute; top: 2.4rem; right: 0; display: flex; gap: .8rem; align-items: center; padding: .3rem .7rem; border-radius: .5rem 0 0 .5rem; background: #1f1f1ae0 }
.edit:not(.playing) .return { display: none }
`
export function dress(): void {
  if (document.querySelector('#edit-look')) return
  const style = document.createElement('style')
  style.id = 'edit-look'
  style.textContent = STYLE
  document.head.append(style)
}

/** What a panel looks like besides, once */
export function wear(name: string, rules: string): void {
  if (document.querySelector(`#edit-look-${name}`)) return
  document.head.append(make('style', { id: `edit-look-${name}`, textContent: rules }))
}

export type Child = Node | string | null
/** An element with its words and what lies in it */
export function make<K extends keyof HTMLElementTagNameMap>(tag: K, words: Partial<HTMLElementTagNameMap[K]> & { data?: Record<string, string> } = {}, ...inside: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag), { data, ...rest } = words
  Object.assign(element, rest)
  Object.assign(element.dataset, data)
  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) element.defaultValue = element.value // So one sees whether somebody is writing in it.
  element.append(...inside.filter(child => child !== null))
  return element
}
export const press = (text: string, act: () => void, title = ''): HTMLButtonElement => make('button', { type: 'button', textContent: text, title, onclick: act })
/** A line with its name on the left */
export function field(name: string, input: HTMLElement): HTMLLabelElement {
  input.dataset.key ??= name
  return make('label', { className: 'field' }, make('span', { textContent: name }), input)
}
// What is done asks the event for its field and not the variable: a field in which somebody is at work outlives the drawing that made it (renew.ts).
export const check = (name: string, isOn: boolean, act: (is: boolean) => void): HTMLLabelElement => make('label', { className: 'check' }, make('input', { type: 'checkbox', checked: isOn, data: { key: name }, onchange: event => act((event.currentTarget as HTMLInputElement).checked) }), name)
/** Who has written something and goes elsewhere has said it. */
export function said(act: (text: string) => void): (event: Event) => void {
  return ({ currentTarget }) => {
    const input = currentTarget as HTMLInputElement | HTMLTextAreaElement, { value } = input
    input.defaultValue = value
    act(value)
  }
}
/** Enter is the end of it, and the next key is one for the map. In a search he goes on. */
const ends = (event: KeyboardEvent): void => { if (event.key === 'Enter') (event.currentTarget as HTMLElement).blur() }
export const text = (value: string, act: (text: string) => void, more: Partial<HTMLInputElement> = {}): HTMLInputElement => make('input', { value, spellcheck: false, autocomplete: 'off', onchange: said(act), onkeydown: more.type === 'search' ? null : ends, ...more })
export function choice(all: readonly (readonly [value: string, text: string])[], value: string, act: (value: string) => void): HTMLSelectElement {
  const select = make('select', { onchange: event => act((event.currentTarget as HTMLSelectElement).value) }, ...all.map(([value, text]) => make('option', { value, textContent: text })))
  select.value = value
  return select
}
