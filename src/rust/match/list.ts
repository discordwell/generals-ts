// The list beside a match of many armies, in the page: who lives, with how much, and whom he has beaten. A click on one flies to his base.

import type { Link } from '../../browser/link.ts'
import type { Standing } from './tally.ts'
import type { FromList, ToList } from './match.ts'

/** The height of a row, in rem */
const ROW = 1.15
const STYLE = `
  .armies { position: absolute; left: 0; top: 0; max-height: 68%; display: flex; flex-direction: column; width: 17rem; background: #131310c0; font-size: .8rem; font-variant-numeric: tabular-nums; user-select: none }
  .armies header { display: grid; gap: .1rem; margin: 0; padding: .5rem .7rem .4rem }
  .armies header strong { font-size: 1rem; font-weight: 600 }
  .armies button { padding: .2rem .5rem; margin: .3rem 0 0; font-size: .8rem; justify-self: start }
  .armies .head, .armies li { display: grid; grid-template-columns: 2.1rem 1fr 2.3rem 2.3rem 2.8rem; align-items: center; gap: 0; padding: 0 .7rem; height: ${ROW}rem; text-align: right }
  .armies .head { color: #aaa; font-size: .7rem; border-bottom: 1px solid #3b3a31 }
  .armies .rows { min-height: 0; overflow: hidden auto; scrollbar-width: thin }
  .armies ul { position: relative }
  .armies li { position: absolute; inset: 0 0 auto; border: 0; cursor: pointer; transition: transform .8s, opacity .8s }
  .armies li:hover { background: #fff2 }
  .armies li b { justify-self: start; width: 1.6rem; border-radius: .15rem; text-align: center; font-weight: 700; line-height: 1rem }
  .armies li span:first-of-type { text-align: left; color: #bbb; font-size: .72rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
  .armies li.seen span:first-of-type { color: #fff; font-weight: 600 }
  .armies li.attacks { background: #c01020a0 }
  .armies.folded .rows { max-height: ${4 * ROW}rem; overflow: hidden }
  .armies.folded .head { display: none }
  .armies header { cursor: pointer }
  .armies li.out { opacity: .35; filter: grayscale(1) }
  .won { position: absolute; top: 18%; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 1rem; padding: 1rem 2rem; background: #131310e0; font-size: 1.8rem; font-weight: 600; border-radius: .4rem }
  .won b { padding: 0 .8rem; border-radius: .3rem }
`

/** Black or white, for what is written on a colour */
export const textOn = (colour: number): string => (0.299 * (colour >> 16) + 0.587 * (colour >> 8 & 255) + 0.114 * (colour & 255) > 140 ? '#000' : '#fff')

const make = <K extends keyof HTMLElementTagNameMap>(name: K, text = '', className = ''): HTMLElementTagNameMap[K] => Object.assign(document.createElement(name), { textContent: text, className })
function badge({ number, colour }: Standing): HTMLElement {
  const it = make('b', String(number))
  it.style.background = `#${colour.toString(16).padStart(6, '0')}`
  it.style.color = textOn(colour)
  return it
}

/** Who is ahead. Those who are out come last, and the last of them to go stands highest. Whoever plays has himself at the top, and below him who attacks him. */
export function ranks(standings: Standing[], gone: readonly number[], isWatching: boolean): Standing[] {
  const worth = ({ units, buildings, beaten, isMine, isAttacking }: Standing): number => (isWatching ? units + 2 * buildings : isMine ? 1e6 : isAttacking ? 1e5 : 0) + 10 * beaten
  return standings.toSorted((a, b) => Number(b.isAlive) - Number(a.isAlive) || (a.isAlive ? worth(b) - worth(a) : gone.indexOf(b.number) - gone.indexOf(a.number)) || a.number - b.number)
}

export function watchMatch(link: Link, stage: HTMLElement, signal: AbortSignal): void {
  const style = make('style', STYLE), all = make('div', '', 'armies'), head = make('header'), title = make('strong'), time = make('span'), follow = make('button', 'Follow the fight (F)'), names = make('div', '', 'head'), rows = make('div', '', 'rows'), list = make('ul')
  head.append(title, time, follow)
  names.append(make('span'), make('span'), make('span', 'units'), make('span', 'built'), make('span', 'beaten'))
  rows.append(list)
  all.append(head, names, rows)
  all.hidden = true
  stage.append(style, all)
  const won = make('div', '', 'won')
  signal.addEventListener('abort', () => [style, all, won].forEach(it => it.remove()))
  // What is done here is not for the game.
  for (const kind of ['mousedown', 'mouseup', 'wheel', 'contextmenu'] as const) all.addEventListener(kind, event => event.stopPropagation())
  head.addEventListener('click', ({ target }) => void (target === follow || all.classList.toggle('folded')))
  const look = (number: number | null): void => link.send('match', { look: number } satisfies FromList)
  follow.addEventListener('click', () => look(null))
  addEventListener('keydown', event => {
    if (event.code === 'KeyF' && !event.ctrlKey && !event.metaKey && !event.altKey && !follow.hidden) look(null)
  }, { capture: true, signal })

  const entries = new Map<number, { row: HTMLElement; cells: HTMLElement[] }>(), gone: number[] = []
  link.on<ToList>('match', ({ standings, isWatching, isFollowing, frame }) => {
    if (all.hidden) all.classList.toggle('folded', !isWatching) // Whoever plays wants to see the map.
    all.hidden = false
    follow.hidden = isFollowing || !isWatching
    const alive = standings.filter(it => it.isAlive)
    title.textContent = `${alive.length} of ${standings.length} left`
    const seconds = Math.floor(frame / 30)
    time.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}, ${isWatching ? `${standings.reduce((sum, it) => sum + it.units, 0)} units` : `${standings.filter(it => it.isAttacking).length} attack you`}`
    for (const it of standings) if (!it.isAlive && !gone.includes(it.number)) gone.push(it.number)
    for (const [rank, it] of ranks(standings, gone, isWatching).entries()) {
      let entry = entries.get(it.number)
      if (!entry) {
        const row = make('li'), cells = [make('span'), make('span'), make('span')]
        row.append(badge(it), make('span', it.army), ...cells)
        row.title = it.army
        row.addEventListener('click', () => look(it.number))
        list.append(row)
        entries.set(it.number, (entry = { row, cells }))
      }
      const { row, cells } = entry
      row.style.transform = `translateY(${rank * ROW}rem)`
      row.classList.toggle('out', !it.isAlive)
      row.classList.toggle('seen', it.isSeen)
      ;[it.units, it.buildings, it.beaten].forEach((value, at) => (cells[at]!.textContent = value >= 0 && (it.isAlive || at === 2) ? String(value) : ''))
      row.classList.toggle('attacks', it.isAttacking)
    }
    list.style.height = `${standings.length * ROW}rem`
    if (alive.length === 1 && !won.isConnected) {
      won.append(badge(alive[0]!), `${alive[0]!.army} has won`)
      stage.append(won)
    }
  })
}
