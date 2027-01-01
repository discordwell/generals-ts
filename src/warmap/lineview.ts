// The line that says what goes on in a match of many (story.ts), as it stands over the picture of whoever watches and in the window of a stream.

import type { Person } from './person.ts'
import type { Line, Words } from './story.ts'

/** Sizes are of the letters around it, so that a stream can have it larger. */
export const LINE_STYLE = `
  .story { display: flex; flex-direction: column; align-items: center; gap: .25em; text-align: center; line-height: 1.35; font-variant-numeric: tabular-nums; text-shadow: 0 0 .25em #000, 0 0 .1em #000; pointer-events: none }
  .story .facts { display: flex; flex-wrap: wrap; justify-content: center; gap: .1em 1.4em; padding: .2em .9em; background: #131310c0; border-radius: .25em; color: #ccc }
  .story strong { color: #fff; font-weight: 600 }
  .story b { display: inline-block; min-width: 1.5em; padding: 0 .2em; border-radius: .2em; text-align: center; font-weight: 700; line-height: 1.3; text-shadow: none }
  .story .says { padding: .15em .9em; background: #131310e0; border-radius: .25em; font-size: 1.2em; color: #fff; animation: says .5s }
  .story .says:empty { display: none }
  @keyframes says { from { opacity: 0; transform: translateY(-.4em) } }
`
/** Black or white, for what is written on a colour */
export const textOn = (colour: number): string => (0.299 * (colour >> 16) + 0.587 * (colour >> 8 & 255) + 0.114 * (colour & 255) > 140 ? '#000' : '#fff')
export const make = <K extends keyof HTMLElementTagNameMap>(name: K, text = '', className = ''): HTMLElementTagNameMap[K] => Object.assign(document.createElement(name), { textContent: text, className })
export function badge({ number, colour }: Pick<Person, 'number' | 'colour'>): HTMLElement {
  const it = make('b', String(number))
  it.style.background = `#${colour.toString(16).padStart(6, '0')}`
  it.style.color = textOn(colour)
  return it
}
/** 754: "12:34", 7265: "2:01:05" */
export function clock(seconds: number): string {
  const all = Math.max(0, Math.floor(seconds)), two = (part: number): string => String(part).padStart(2, '0')
  return all < 3600 ? `${Math.floor(all / 60)}:${two(all % 60)}` : `${Math.floor(all / 3600)}:${two(Math.floor(all / 60) % 60)}:${two(all % 60)}`
}

export class LineView {
  readonly element = make('div', '', 'story')
  private readonly facts = make('div', '', 'facts')
  private says = make('div', '', 'says')
  private told = ''

  constructor() { this.element.append(this.facts, this.says) }

  show({ leader, left, of, fallen, says }: Line, persons: readonly Person[]): void {
    const nodes = (words: Words): (string | HTMLElement)[] => words.flatMap(it => {
      const person = typeof it === 'string' ? null : persons.find(({ number }) => number === it.who)
      return typeof it === 'string' ? [it] : [make('strong', person?.army ?? ''), ' ', badge(person ?? { number: it.who, colour: 0 })]
    })
    const fact = (...words: Words): HTMLElement => {
      const it = make('span')
      it.append(...nodes(words))
      return it
    }
    if (left === 1 && of > 1 && leader !== null) {
      this.facts.replaceChildren(fact({ who: leader }, ' has won'))
      return void this.says.replaceChildren()
    }
    const ago = fallen && `, ${clock(fallen.ago)} ago`
    const many = fact(`${left} of ${of} left`)
    many.className = 'left'
    this.facts.replaceChildren(
      ...(leader === null ? [] : [fact({ who: leader }, ' leads')]), many,
      ...(fallen ? [fallen.by === null ? fact({ who: fallen.who }, ` is out${ago}`) : fact({ who: fallen.who }, ' fell to ', { who: fallen.by }, ago!)] : []),
    )
    const now = JSON.stringify(says)
    if (now === this.told) return
    this.told = now
    // A new one, so that it comes in as one.
    const next = make('div', '', 'says')
    if (says) next.append(...nodes(says))
    this.says.replaceWith(next)
    this.says = next
  }
}
