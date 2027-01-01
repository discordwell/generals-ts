// The card that goes with the five minutes (src/editor/lesson.ts): what to do now, and what is done.

import { at, LESSON } from '../../../editor/lesson.ts'
import type { MapDoc } from '../../../editor/doc.ts'
import { make, press, wear } from './look.ts'

const STYLE = `
.edit .lesson { grid-area: 2 / 2; align-self: start; justify-self: start; box-sizing: border-box; width: min(23rem, 100% - 1.6rem); margin: .8rem; padding: .7rem .9rem .8rem; border-radius: .5rem; background: #1b1b16f2; z-index: 1 }
.edit .lesson ol { display: flex; gap: .3rem; margin: 0 0 .5rem; padding: 0; list-style: none }
.edit .lesson li { display: block; flex: 1; height: .28rem; padding: 0; border: 0; border-radius: 1rem; background: #45443a }
.edit .lesson li.done { background: var(--mark) }
.edit .lesson b { display: block; font-size: 1.05rem }
.edit .lesson p { margin: .25rem 0 0; color: var(--dim) }
.edit .lesson button { margin-top: .6rem }
`

export class LessonCard {
  readonly element = make('section', { className: 'lesson', ariaLive: 'polite' })
  private declare readonly doc: MapDoc
  private declare readonly stop: () => void
  private step = 0
  private hasPlayed = false
  /** He wants no more of it. */
  isOver = false

  constructor(doc: MapDoc) {
    wear('lesson', STYLE)
    this.doc = doc
    this.stop = doc.hear(() => this.look())
    this.draw()
  }
  /** He has played it. */
  played(): void {
    this.hasPlayed = true
    this.look()
  }
  end(): void {
    this.isOver = true
    this.stop()
    this.element.remove()
  }
  private look(): void {
    const step = at(this.doc.map, this.hasPlayed, this.step)
    if (step === this.step) return
    this.step = step
    this.draw()
  }
  private draw(): void {
    const now = LESSON[this.step]
    this.element.dataset.step = String(this.step)
    this.element.replaceChildren(make('ol', { ariaLabel: `${this.step} of ${LESSON.length}` }, ...LESSON.map((_, n) => make('li', { className: n < this.step ? 'done' : '' }))),
      make('b', { textContent: now ? now.says : 'That is a mission.' }), make('p', { textContent: now ? now.how : 'Your browser has kept it. Put in a wave, somebody who talks, or a second mission at "Campaign".' }), press(now ? 'I know the rest' : 'Good', () => this.end()))
  }
}
