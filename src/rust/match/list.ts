// The list beside a match of many armies, in the page: who lives, with how much, and whom he has beaten. A click on one flies to his base. A click on its head, or L, makes it small, the next one puts it away, and one more
// brings it back. Whoever watches has the line over the picture that says what goes on (src/warmap), and puts it away with N. Whoever plays has neither that line nor the numbers of the others.

import type { Link } from '../../browser/link.ts'
import { badge, clock, LINE_STYLE, LineView, make } from '../../warmap/lineview.ts'
import { worthOf } from '../../warmap/person.ts'
import type { Fight } from './director.ts'
import type { Standing } from './tally.ts'
import type { FromList, ToList } from './match.ts'

/** The height of a row, in rem */
const ROW = 1.15
const STYLE = `
  .armies { position: absolute; left: 0; top: 0; max-height: 68%; display: flex; flex-direction: column; width: 17rem; background: #131310c0; font-size: .8rem; font-variant-numeric: tabular-nums; user-select: none }
  .armies header { display: flex; flex-wrap: wrap; align-items: baseline; gap: .1rem .7rem; margin: 0; padding: .4rem .7rem; cursor: pointer }
  .armies header strong { font-weight: 600 }
  .armies button { padding: .1rem .5rem; margin: 0; font-size: .75rem }
  .armies .head, .armies li { display: grid; grid-template-columns: 2.1rem 1fr 2.3rem 2.3rem 2.8rem 0; align-items: center; gap: 0; padding: 0 .7rem; height: ${ROW}rem; text-align: right }
  .armies.watches { width: 21.5rem }
  .armies.watches .head, .armies.watches li { grid-template-columns: 2.1rem 1fr 2.3rem 2.3rem 3.1rem 2.5rem }
  .armies .head { color: #aaa; font-size: .7rem; border-bottom: 1px solid #3b3a31 }
  .armies .rows { min-height: 0; overflow: hidden auto; scrollbar-width: thin }
  .armies ul { position: relative }
  .armies li { position: absolute; inset: 0 0 auto; border: 0; cursor: pointer; transition: transform .8s, opacity .8s }
  .armies li:hover { background: #fff2 }
  .armies li b { justify-self: start; width: 1.6rem; border-radius: .15rem; text-align: center; font-weight: 700; line-height: 1rem }
  .armies li span:first-of-type { text-align: left; color: #bbb; font-size: .72rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
  .armies li.seen span:first-of-type { color: #fff; font-weight: 600 }
  .armies li.attacks { background: #c01020a0 }
  .armies .fights { display: flex; flex-wrap: wrap; align-items: center; gap: .15rem .3rem; padding: 0 .7rem .4rem; color: #aaa }
  .armies .fights > span { flex-basis: 100% }
  .armies .fights button { display: flex; align-items: center; gap: .3rem; padding: .1rem .35rem; color: #fff }
  .armies .fights b { min-width: 1.3rem; border-radius: .15rem; text-align: center; font-weight: 700; line-height: 1rem }
  .armies.away .fights, .armies.small .head, .armies.small .rest, .armies.away .head, .armies.away .rows { display: none }
  .armies.away { width: auto }
  .armies.away header span { display: none }
  .armies li.out { opacity: .35; filter: grayscale(1) }
  .won { pointer-events: none; position: absolute; top: 18%; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 1rem; padding: 1rem 2rem; background: #131310e0; font-size: 1.8rem; font-weight: 600; border-radius: .4rem }
  .won.later { top: auto; bottom: 1%; padding: .4rem 1.4rem; font-size: 1.3rem }
  .won b { padding: 0 .8rem; border-radius: .3rem }
  .overPicture { position: absolute; top: .3rem; left: 30%; right: 20%; font-size: 1rem }
${LINE_STYLE}`

/** What a row says of him, to whoever watches and to whoever plays. */
const SAYS = { watches: ['units', 'built', '$ a min', 'kills'], plays: ['units', 'built', 'beaten', ''] } as const
/** 12,345 dollars: "12.3k" */
const thousands = (much: number): string => (much < 0 ? '' : much < 99950 ? `${(much / 1000).toFixed(1)}k` : `${Math.round(much / 1000)}k`)
function numbersOf({ units, buildings, beaten, income, kills, isAlive }: Standing, isWatching: boolean): string[] {
  const now = (value: number): string => (value >= 0 && isAlive ? String(value) : '')
  return [now(units), now(buildings), ...(isWatching ? [isAlive ? thousands(income) : '', kills >= 0 ? String(kills) : ''] : [String(beaten), ''])]
}

/** How much of it is seen: all of it, the first and who is in the picture, or how many are left and nothing else */
const SIZES = ['', 'small', 'away'] as const
/** So many rows a small one has */
const FEW = 5
/** Whom a small one shows, of those in their order: the first, and whom the picture shows or who attacks. */
export function fewOf(ranked: readonly Standing[]): Standing[] {
  return ranked.filter((it, rank) => rank === 0 || (it.isAlive && (it.isSeen || it.isAttacking))).slice(0, FEW)
}

/** Who is ahead: whoever the line says that he leads, and then by what they have. Those who are out come last, and the last of them to go stands highest. Whoever plays has himself at the top, and below him who attacks him. */
export function ranks(standings: Standing[], gone: readonly number[], isWatching: boolean, leader: number | null = null): Standing[] {
  const worth = (it: Standing): number => (isWatching ? worthOf(it) : (it.isMine ? 1e6 : it.isAttacking ? 1e5 : 0) + 10 * it.beaten)
  return standings.toSorted((a, b) => Number(b.isAlive) - Number(a.isAlive) || Number(b.number === leader) - Number(a.number === leader) || (a.isAlive ? worth(b) - worth(a) : gone.indexOf(b.number) - gone.indexOf(a.number)) || a.number - b.number)
}

export function watchMatch(link: Link, stage: HTMLElement, signal: AbortSignal): void {
  const style = make('style', STYLE), all = make('div', '', 'armies'), head = make('header'), title = make('strong'), time = make('span'), follow = make('button', 'Follow the fight (F)'), names = make('div', '', 'head'), fights = make('div', '', 'fights'), rows = make('div', '', 'rows'), list = make('ul')
  head.append(title, time, follow)
  const line = new LineView()
  line.element.classList.add('overPicture')
  line.element.hidden = true
  rows.append(list)
  all.append(head, fights, names, rows)
  all.hidden = true
  stage.append(style, all, line.element)
  // The game goes on to its own numbers some seconds later, so it stays there until somebody clicks.
  const won = make('div', '', 'won')
  stage.addEventListener('mousedown', () => won.remove(), { capture: true, signal })
  signal.addEventListener('abort', () => [style, all, line.element, won].forEach(it => it.remove()))
  // What is done here is not for the game.
  for (const kind of ['mousedown', 'mouseup', 'wheel', 'contextmenu'] as const) all.addEventListener(kind, event => event.stopPropagation())
  let size: (typeof SIZES)[number] = ''
  let show = (): void => {}
  const nextSize = (): void => {
    size = SIZES[(SIZES.indexOf(size) + 1) % SIZES.length]!
    show()
  }
  head.title = 'Smaller, away, and back: L'
  head.addEventListener('click', ({ target }) => void (target === follow || nextSize()))
  const look = (to: FromList['look']): void => link.send('match', { look: to } satisfies FromList)
  let meant: readonly Fight[] = []
  /** The three largest fights, each a button that stays where it is as long as its fight goes on. */
  const spots = [0, 1, 2].map(at => {
    const it = make('button')
    it.title = 'Go there'
    it.addEventListener('click', () => look(meant[at] ?? null))
    return it
  })
  fights.append(make('span', 'Largest fights'), ...spots)
  follow.addEventListener('click', () => look(null))
  addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || all.hidden || isTypingNow) return
    if (event.code === 'KeyF' && !follow.hidden) look(null)
    // Whoever plays has keys of his own for his buttons.
    if (event.code === 'KeyL' && isWatchingNow && !event.repeat) nextSize()
    if (event.code === 'KeyN' && isWatchingNow && !event.repeat) line.element.hidden = isLineAway = !isLineAway
  }, { capture: true, signal })

  let isWatchingNow = false, isTypingNow = false, isDecided = false, isLineAway = false
  const entries = new Map<number, { row: HTMLElement; cells: HTMLElement[] }>(), gone: number[] = []
  link.on<ToList>('match', ({ standings, isWatching, isFollowing, isCovered, isTyping, frame, fights: now, line: told }) => {
    isTypingNow = isTyping
    if (standings.length === 0) {
      // It is over, and the next one has others.
      all.hidden = line.element.hidden = true
      won.classList.add('later') // Between the buttons below the game's numbers
      list.replaceChildren()
      entries.clear()
      gone.length = 0
      return
    }
    // Whoever plays wants to see the map, and so does whoever watches on a small screen.
    if (all.hidden) size = isWatching && innerWidth >= 1600 ? '' : 'small'
    all.hidden = false
    all.style.visibility = line.element.style.visibility = isCovered ? 'hidden' : ''
    line.element.hidden = isLineAway || told === null
    if (told) line.show(told, standings)
    if (isWatching !== isWatchingNow || names.childElementCount === 0) names.replaceChildren(make('span'), make('span'), ...SAYS[isWatching ? 'watches' : 'plays'].map(it => make('span', it)))
    isWatchingNow = isWatching
    if (gone.length === 0) {
      // Another match
      won.remove()
      isDecided = false
    }
    follow.hidden = isFollowing || !isWatching
    meant = now
    fights.hidden = now.length === 0
    for (const [at, spot] of spots.entries()) {
      const fight = now[at]
      spot.hidden = !fight
      if (!fight) continue
      const [one, other] = fight.between.map(number => badge(standings.find(it => it.number === number) ?? { number, colour: 0 }))
      spot.replaceChildren(one!, other!, String(fight.count))
    }
    const alive = standings.filter(it => it.isAlive)
    title.textContent = `${alive.length} of ${standings.length} left`
    time.textContent = `${clock(frame / 30)}, ${isWatching ? `${standings.reduce((sum, it) => sum + it.units, 0)} units` : `${standings.filter(it => it.isAttacking).length} attack you`}`
    for (const it of standings) if (!it.isAlive && !gone.includes(it.number)) gone.push(it.number)
    const ranked = ranks(standings, gone, isWatching, told?.leader), few = fewOf(ranked)
    for (const [rank, it] of ranked.entries()) {
      let entry = entries.get(it.number)
      if (!entry) {
        const row = make('li'), cells = [make('span'), make('span'), make('span'), make('span')]
        row.append(badge(it), make('span'), ...cells)
        row.addEventListener('click', () => look(it.number))
        list.append(row)
        entries.set(it.number, (entry = { row, cells }))
      }
      const { row, cells } = entry
      row.title = row.children[1]!.textContent = it.army // Whoever plays does not know it of the others.
      row.dataset.rank = String(rank)
      row.dataset.few = String(few.indexOf(it))
      row.classList.toggle('out', !it.isAlive)
      row.classList.toggle('seen', it.isSeen)
      numbersOf(it, isWatching).forEach((text, at) => (cells[at]!.textContent = text))
      row.classList.toggle('attacks', it.isAttacking)
    }
    show = () => {
      all.className = `armies ${size} ${isWatching ? 'watches' : ''}`
      for (const { row } of entries.values()) {
        const place = Number(size === '' ? row.dataset.rank : row.dataset.few)
        row.classList.toggle('rest', place < 0)
        if (place >= 0) row.style.transform = `translateY(${place * ROW}rem)`
      }
      list.style.height = `${(size === '' ? standings.length : few.length) * ROW}rem`
    }
    show()
    // To whoever has won himself the game says it.
    if (alive.length === 1 && isWatching && !isDecided) {
      isDecided = true
      won.className = 'won'
      won.replaceChildren(badge(alive[0]!), `${alive[0]!.army} has won`)
      stage.append(won)
    }
  })
}
