// Draws the panels of the editor anew while somebody is at work in them: his click arrives, and the field in which he writes stays under his hands.

import type { Child } from './look.ts'

/** What lies under the button of the mouse or the finger that is down now, but for the map, which is never drawn anew */
let pressed: Element | null = null
const waiting = new Set<() => void>()
let timer: ReturnType<typeof setTimeout> | null = null
function drawWaiting(): void {
  timer = null
  if (pressed) return
  for (const draw of waiting) {
    waiting.delete(draw)
    draw()
  }
}
function letGo(): void {
  pressed = null
  if (waiting.size > 0) timer ??= setTimeout(drawWaiting) // Behind the click, which comes with it.
}
/** Draws in a moment, once for all who ask for it. The change of a field comes in the middle of the click, or of the Tab, that leaves it: that has to arrive first, on what it was meant for. */
export function soon(draw: () => void): void {
  waiting.add(draw)
  if (!pressed) letGo()
}
/** On what of the panels somebody has his finger now, or null */
export const underHand = (): Element | null => pressed
let isWatching = false
/** For the whole page, also when the editor is opened once more */
export function watchHand(): void {
  if (isWatching) return
  isWatching = true
  addEventListener('pointerdown', ({ target }) => { pressed = target instanceof Element && !target.closest('.edit .map') ? target : null }, true)
  for (const kind of ['pointerup', 'pointercancel', 'blur', 'keydown'] as const) addEventListener(kind, event => { if (event.target === window || kind !== 'blur') letGo() }, true)
  // The list of a choice may keep to itself that the button has come up.
  addEventListener('pointermove', ({ buttons }) => { if (buttons === 0 && pressed) letGo() }, true)
  addEventListener('change', ({ target }) => { if (target === pressed) letGo() }, true)
}

const ACTS = ['onclick', 'onchange', 'oninput', 'onkeydown', 'ontoggle'] as const
/** By what a field or button is known again: what it is called, and what it lies in. `data-key` and `data-of` say it where it is not to be seen, or may change. */
const nameOf = (place: Element, one: HTMLElement): string => `${one.matches('details, summary') ? '' : one.dataset.key || one.ariaLabel || one.getAttribute('placeholder') || one.textContent}${wayTo(place, one)}`
function wayTo(place: Element, one: HTMLElement): string {
  let way = ''
  for (let at: HTMLElement | null = one; at && at !== place; at = at.parentElement) way += ` < ${at.localName} ${at.dataset.of ?? ''}`
  return way
}
/** As the new one is, but for what somebody is writing */
function refresh(held: HTMLElement, twin: HTMLElement): void {
  if (held.matches('button, summary')) held.replaceChildren(...twin.childNodes)
  else if (held instanceof HTMLSelectElement && twin instanceof HTMLSelectElement) {
    const { value } = twin
    if (held.innerHTML !== twin.innerHTML) held.replaceChildren(...twin.childNodes)
    if (held.value !== value) held.value = value
  } else if (held instanceof HTMLInputElement && twin instanceof HTMLInputElement || held instanceof HTMLTextAreaElement && twin instanceof HTMLTextAreaElement) {
    const isWriting = held.value !== held.defaultValue
    if (!isWriting && held.value !== twin.value) held.value = twin.value
    held.defaultValue = twin.value
    if (held instanceof HTMLInputElement && twin instanceof HTMLInputElement) Object.assign(held, { checked: twin.checked, indeterminate: twin.indeterminate })
  }
}
/** The old one gets what the new one has, and only what is held stays. */
function putAround(old: Element, fresh: Element, held: HTMLElement, twin: HTMLElement): void {
  const isIn = (one: Node): ((child: Node) => boolean) => child => child.contains(one), all = [...fresh.childNodes], at = all.findIndex(isIn(twin)), kept = [...old.childNodes].find(isIn(held)) as HTMLElement, place = all[at] as HTMLElement
  for (const child of [...old.childNodes]) if (child !== kept) child.remove()
  kept.before(...all.slice(0, at))
  kept.after(...all.slice(at + 1))
  for (const act of ACTS) Object.assign(kept, { [act]: place[act] })
  for (const { name, value } of place.attributes) if (name !== 'value' && kept.getAttribute(name) !== value) kept.setAttribute(name, value)
  if (kept instanceof HTMLDetailsElement && place instanceof HTMLDetailsElement) kept.open = place.open
  if (kept !== held) return putAround(kept, place, held, twin)
  held.toggleAttribute('disabled', twin.hasAttribute('disabled'))
  refresh(held, twin)
}
/** What somebody has opened or closed by himself stays so, until it is drawn the other way than it was. */
function keepOpen(place: Element, fresh: Element, isSame: boolean): void {
  const old = new Map(isSame ? [...place.querySelectorAll('details')].map(one => [nameOf(place, one), one]) : [])
  for (const one of fresh.querySelectorAll('details')) {
    const was = old.get(nameOf(fresh, one)), drawn = String(one.open)
    one.dataset.drawn = drawn
    if (was?.dataset.drawn === drawn) one.open = was.open
  }
}
/** Who stands in the new one where this one stood in the old one. A button that is called otherwise now is the one in its place: there is nothing in it that could get to the wrong one. */
function twinOf(place: Element, held: HTMLElement, fresh: Element): HTMLElement | undefined {
  for (const by of held.localName === 'button' ? [nameOf, wayTo] : [nameOf]) {
    const name = by(place, held), alike = (all: Element): HTMLElement[] => [...all.querySelectorAll<HTMLElement>(held.localName)].filter(one => by(all, one) === name), twin = alike(fresh)[alike(place).indexOf(held)]
    if (twin) return twin
  }
  return undefined
}
/** Draws a place anew. The field or button in which somebody is stays there, with his caret and what he has not finished, if there is such a one again; `of` says whose the fields are, since the name of one thing is not the name of another. */
export function renew(place: HTMLElement, of: string, ...inside: Child[]): void {
  const { activeElement: held } = document, { scrollTop } = place, fresh = document.createElement('div'), isSame = place.dataset.of === of
  fresh.append(...inside.filter(child => child !== null))
  place.dataset.of = of
  keepOpen(place, fresh, isSame)
  if (isSame && held instanceof HTMLElement && held !== place && place.contains(held)) {
    const twin = twinOf(place, held, fresh)
    if (twin) {
      const { top } = held.getBoundingClientRect()
      putAround(place, fresh, held, twin)
      if ('defaultValue' in held && 'value' in held && held.value !== held.defaultValue) held.dispatchEvent(new Event('input')) // What a search has found stands beside it, and is new.
      place.scrollTop = scrollTop
      place.scrollTop += held.getBoundingClientRect().top - top // What comes or goes above it does not push it away.
      return
    }
  }
  if (held instanceof HTMLElement && held !== place && place.contains(held)) held.blur() // What he has written in it counts.
  place.replaceChildren(...fresh.childNodes)
  place.scrollTop = isSame ? scrollTop : 0
}
