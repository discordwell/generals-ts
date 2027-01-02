// What somebody reads who is out of a large match: when it was, what his army has done, and two buttons. He plays another match beside this one, with the others who are out, or watches. In such a room beside the first one: when it begins,
// and when the first one is over (docs/multiplayer.md, "Beside a large match").

import type { Beside, Offer, Out, Spare } from '../../engine/room.ts'
import type { Link } from '../link.ts'
import { button } from './fault.ts'
import { givenTo, LEVELS, optionOf } from './levels.ts'
import { askClock, secondsUntil } from './relayclock.ts'
import { firstWords, nextWords, offerWords, playWords, scoreLine, sideWords, titleOf } from './outwords.ts'

/** What the worker says, when something of it has changed. Null: in no room. */
export interface BesideNow {
  out: Out | null
  beside: Beside | null
  /** He has come in the middle of a match, and can take one of these. Null: he cannot, or has chosen. */
  offers: readonly Offer[] | null
  /** Whether whoever comes late can. Null: never, since the engine in TypeScript cannot go on from the state of another one. */
  latecomers: boolean | null
  isHost: boolean
  isPlaying: boolean
  /** When the next match of a room for up to eight begins, by the clock of the relay's machine. Those for more have it in their list. */
  starts: number | null
}

const STYLE = `
  .asks { position: absolute; top: 16%; left: 50%; transform: translateX(-50%); box-sizing: border-box; width: max-content; max-width: min(44rem, 94%); padding: 1rem 1.6rem 1.2rem; border-radius: .5rem; background: #131310ea; text-align: center }
  .asks h2 { margin: 0 0 .6rem; font-size: 1.5rem }
  .asks p { margin: -.3rem 0 .9rem; color: #c9c4b4; font-variant-numeric: tabular-nums }
  .asks div { display: flex; flex-wrap: wrap; justify-content: center; gap: .6rem 1rem }
  .asks button { padding: .45rem 1.1rem }
  .aside { position: absolute; bottom: .4rem; left: 50%; transform: translateX(-50%); display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: .2rem 1.6rem; width: max-content; max-width: 94%; padding: .35rem 1.1rem; border-radius: .4rem; background: #131310ea; font-variant-numeric: tabular-nums }
  .aside span { font-weight: 600 }
  .aside label { display: flex; align-items: center; gap: .5rem; color: #c9c4b4 }
  .aside select { padding: .1rem .3rem; border: 1px solid var(--edge); border-radius: .2rem; background: #000; color: inherit; font: inherit }
  .aside button { padding: .15rem .8rem }
  .first { position: absolute; inset: 0 0 auto; width: fit-content; max-width: 92%; margin: 0 auto; padding: .5rem 1rem; border-radius: 0 0 .5rem .5rem; background: #131310e0; font-variant-numeric: tabular-nums }
  #stage:has(.slow:not([hidden]), .own:not([hidden])) .first { top: 5rem; border-radius: .5rem }
  .first button { margin-left: .8rem; padding: 0; border: 0; text-decoration: underline; text-underline-offset: .2em }
`
/** So many seconds somebody who only waits reads that the large match is over, before his page goes back by itself. */
const RETURNS = 6

/** `before`: what stands in the corner behind it. `plate`: where the choices of a room lie. */
export function watchOut(link: Link, canvas: HTMLElement, before: Element, plate: HTMLElement, signal: AbortSignal): void {
  const make = <K extends keyof HTMLElementTagNameMap>(name: K, className = ''): HTMLElementTagNameMap[K] => Object.assign(document.createElement(name), { className })
  const write = (element: Element, text: string): void => void (element.textContent === text || (element.textContent = text))
  const back = (): void => canvas.focus()
  const style = Object.assign(make('style'), { textContent: STYLE })
  let isWaiting = false
  const play = (): void => {
    if (isWaiting) return
    isWaiting = true // The page is another one when the answer is there, or the chat says that there is no room.
    setTimeout(() => (isWaiting = false), 3000)
    link.send('go beside')
    back()
  }
  const returns = (): void => {
    link.send('go back')
    back()
  }

  const panel = make('div', 'asks lasted'), title = make('h2'), score = make('p'), buttons = make('div'), plays = button('', play)
  let hasChosen = false
  panel.role = 'status'
  plays.className = 'main'
  buttons.append(plays, button('Watch', () => {
    hasChosen = true
    link.send('watch fights')
    show()
    back()
  }))
  panel.append(title, score, buttons)
  const again = button('', play)
  const side = make('div', 'aside'), words = make('span'), spare = make('label'), computers = make('select'), home = button('Go back', returns), given = make('small')
  computers.append(new Option('None', ''), ...LEVELS.map(({ level, name }) => optionOf(level, name)))
  computers.addEventListener('change', () => {
    link.send('spare', computers.value as Spare)
    back()
  })
  spare.append('Computers in free places', computers)
  side.append(words, spare, given, home)
  const first = make('div', 'first'), firstSays = make('span')
  first.append(firstSays, button('Go back', returns))
  first.role = 'status'
  for (const element of [panel, first, side]) for (const kind of ['mousedown', 'mouseup', 'wheel', 'contextmenu'] as const) element.addEventListener(kind, event => event.stopPropagation())
  const come = make('div', 'asks come'), armies = make('div'), onlyWatch = button('Watch', () => {
    link.send('take army', null)
    back()
  })
  come.role = 'status'
  come.append(Object.assign(make('h2'), { textContent: 'A match is on.' }), Object.assign(make('p'), { textContent: 'Take over the army of a computer, or watch.' }), armies)
  const late = make('label'), lates = make('input')
  lates.type = 'checkbox'
  late.append(lates, 'Latecomers take over a computer\'s army')
  lates.addEventListener('change', () => {
    link.send('latecomers', lates.checked)
    back()
  })
  plate.append(late)
  come.addEventListener('mousedown', event => event.stopPropagation())
  before.before(again)
  canvas.after(style, panel, first, come, side)

  let now: BesideNow | null = null
  let overSince = 0
  function show(): void {
    const out = now?.out ?? null, beside = now?.beside ?? null
    if (!out) hasChosen = false
    panel.hidden = !out?.hasLost || hasChosen
    again.hidden = !out || !panel.hidden
    const starts = now?.starts ?? null
    side.hidden = beside ? beside.isPlaying : starts === null || secondsUntil(starts) === 0
    spare.hidden = !beside?.main.isPlaying
    home.hidden = !beside
    if (!beside && starts !== null) write(words, nextWords(starts))
    first.hidden = !beside || (!beside.isNeeded && (!beside.isPlaying || beside.main.isPlaying))
    const offers = now?.offers ?? []
    come.hidden = offers.length === 0
    // What he is about to press stays where it is.
    const slots = offers.map(({ slot }) => slot).join()
    if (armies.dataset.slots !== slots) armies.replaceChildren(...offers.map(({ slot }) => Object.assign(button('', () => {
      link.send('take army', slot)
      back()
    }), { className: 'main' })), onlyWatch)
    armies.dataset.slots = slots
    for (const [i, offer] of offers.entries()) write(armies.children[i]!, offerWords(offer))
    late.hidden = !now || now.latecomers === null || beside !== null || now.isPlaying
    lates.checked = now?.latecomers ?? false
    lates.disabled = !now?.isHost
    if (out) {
      write(title, titleOf(out))
      write(score, scoreLine(out))
      score.hidden = !out.score
      write(plays, playWords(out.others))
      write(again, out.others > 0 ? `Play another one (${out.others})` : 'Play another one')
    }
    if (!beside) return
    write(words, sideWords(beside))
    write(firstSays, firstWords(beside))
    computers.value = beside.computers
    given.textContent = givenTo(beside.computers)
    computers.disabled = !beside.isHost
    // Whoever only waits there has nothing to lose.
    if (beside.isPlaying || beside.main.isPlaying) overSince = 0
    else if (performance.now() - (overSince ||= performance.now()) > RETURNS * 1000) {
      overSince = Infinity
      returns()
    }
  }
  link.on<BesideNow | null>('beside', said => {
    now = said
    if (now?.beside || now?.starts) askClock()
    show()
  })
  show()
  const tick = setInterval(() => void ((now?.beside || now?.starts) && show()), 250)
  signal.addEventListener('abort', () => {
    clearInterval(tick)
    for (const element of [style, panel, first, come, late, side, again]) element.remove()
  })
}
