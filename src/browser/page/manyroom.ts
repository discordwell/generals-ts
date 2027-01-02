// The list of a room for more than eight. The game's window has eight rows, so from nine on this lies over them: everybody with his number, color, name and army and whether he is ready, in as many columns as make it easiest to read, as on a
// stream. Each has the place of his number, so nothing moves when somebody comes or goes. The chat and the two buttons below it are the game's own. Names are written by strangers: they are only ever text here.

import { SLOTS, USUAL_SLOTS } from '../../net/protocol.ts'
import { textOn } from '../../warmap/lineview.ts'
import type { Link } from '../link.ts'
import { button } from './fault.ts'
import { givenTo, LEVELS, optionOf } from './levels.ts'
import { columnsFor, some, untilStart, waitedFor } from './manywords.ts'
import type { Armies, Box, Row, Seats, ToManyRoom, Wish } from './manyseats.ts'
import { askClock, relayNow } from './relayclock.ts'

const STYLE = `
  .many { position: absolute; box-sizing: border-box; display: grid; grid-template: auto 1fr / minmax(0, 1fr); gap: .5em; padding: .5em .6em; background: #0c0c12f2; border: 1px solid #6a6ad0; font-size: clamp(min(.68rem, 1.06vw), 1.5vh, 1rem); line-height: 1.25; user-select: none }
  .many header { display: flex; flex-wrap: wrap; align-items: center; gap: .35em 1.2em; margin: 0 }
  .many header > div { display: flex; align-items: center; gap: .5em }
  .many header .state { margin-left: auto }
  .many .until { color: var(--mark); font-size: 1.25em; font-weight: 700; font-variant-numeric: tabular-nums }
  .many .host { flex: 1 0 100%; flex-wrap: wrap }
  .many .host > span:not(:first-child) { margin-left: 1em }
  .many label { display: flex; align-items: center; gap: .4em }
  .many input[type=checkbox] { width: 1.1em; height: 1.1em; padding: 0 }
  .many :disabled { opacity: .8 }
  .many input, .many select { box-sizing: border-box; padding: .15em .4em; border: 1px solid var(--edge); border-radius: .2em; background: #000; color: inherit; font: inherit }
  .many input:not([type=checkbox]) { width: 11em; font-weight: 600 }
  .many button { padding: .15em .7em; border-radius: .2em; font-weight: 400 }
  .many ol { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 0 1em; min-height: 0; margin: 0; padding: 0; list-style: none; line-height: 1 }
  .many li { display: grid; grid-template-columns: 2.1em minmax(0, 1.1fr) minmax(0, 1fr) 1.3em; align-items: center; gap: .5em; min-height: 0; padding: 0 .3em 0 0; border: 0; border-bottom: 1px solid #fff1; overflow: hidden }
  .many b { align-self: center; padding: .12em 0; border-radius: .15em; text-align: center; font-variant-numeric: tabular-nums }
  .many .teams li { grid-template-columns: 2.1em 1em minmax(0, 1.1fr) minmax(0, 1fr) 1.3em }
  .many .teams li :is(select, button) { grid-column: 3 / 5 }
  .many .team { color: #e2a63b; font-weight: 700; text-align: center }
  .many li > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 1.25 }
  .many .name { font-weight: 600 }
  .many .army { color: #b9b5a8 }
  .many .mark { color: #7fd06a; font-weight: 700 }
  .many li.waits .name { color: #c9c4b4; font-weight: 400 }
  .many li.gone { opacity: .5 }
  .many li.called { background: #c9503a }
  .many li.called > span:is(.name, .army) { color: #fff }
  .many .state button.says { padding: 0; border: 0; background: none; text-decoration: underline; text-decoration-color: #87847a; text-underline-offset: .2em }
  .many li.mine { outline: 1px solid var(--mark); outline-offset: -1px; background: #e2a63b30 }
  .many li:is(.open, .closed, .computer) :is(.name, .army) { color: #87847a; font-weight: 400 }
  .many li select, .many li button { grid-column: 2 / 4; justify-self: start; max-width: 100%; padding: 0; border: 0; background: none; color: #87847a; line-height: 1.25; text-align: left }
  .many li button:hover { color: var(--ink) }
`

/** So many can be chosen, by the host. */
export const COUNTS = [USUAL_SLOTS, 12, 16, 24, 32, 48, SLOTS] as const
/** What there is to choose, and how a team is called */
const TEAMS = [0, 2, 4, 8, 16] as const
const LETTERS = 'ABCDEFGHIJKLMNOP'

const make = <K extends keyof HTMLElementTagNameMap>(name: K, className = '', text = ''): HTMLElementTagNameMap[K] => Object.assign(document.createElement(name), { className, textContent: text })
const choice = (title: string, options: readonly (readonly [value: string, text: string])[]): HTMLSelectElement => {
  const select = make('select')
  select.title = select.ariaLabel = title
  select.append(...options.map(([value, text]) => new Option(text, value)))
  return select
}
/** Writes only what is another text than before. */
const write = (element: HTMLElement, text: string): void => void (element.textContent === text || (element.textContent = text))

/** One place, which stays the same element whoever sits there. */
class Line {
  readonly element = make('li')
  private readonly number = make('b')
  private readonly team = make('span', 'team')
  private readonly name = make('span', 'name')
  private readonly army = make('span', 'army')
  private readonly mark = make('span', 'mark')
  /** For the host, what an empty place is. */
  private readonly select: HTMLSelectElement
  /** For the others, a way to it. */
  private readonly sit: HTMLButtonElement

  constructor(place: number, send: (wish: Wish) => void) {
    this.number.textContent = String(place + 1)
    this.name.dir = 'auto'
    this.select = choice(`Seat ${place + 1}`, [['open', 'Open'], ['closed', 'Closed']])
    this.select.append(...LEVELS.map(({ level, name }) => optionOf(level, `Computer, ${name}`)))
    this.select.addEventListener('change', () => send({ kind: 'slot', place, becomes: this.select.value as 'open' }))
    this.sit = button('Open', () => send({ kind: 'sit', place }))
    this.element.append(this.number, this.team, this.name, this.army, this.select, this.sit, this.mark)
  }
  show({ kind, name, color, army, level, team, isReady, isHost, isHere, isBeside, place }: Row, { me, isHost: amHost, isOpen, teams }: Seats, armies: ReadonlyMap<number, string>): void {
    const isPerson = kind === 'player', isChosen = !isPerson && amHost && isOpen
    this.element.className = [kind, isPerson && !(isReady || isHost || isBeside) && 'waits', isPerson && !isHere && 'gone', place === me && 'mine'].filter(Boolean).join(' ')
    this.number.style.background = color === null || kind === 'open' || kind === 'closed' ? '#2a2922' : `#${color.toString(16).padStart(6, '0')}`
    this.number.style.color = color === null || kind === 'open' || kind === 'closed' ? '#87847a' : textOn(color)
    this.team.hidden = teams === 0
    write(this.team, team < 0 ? '' : LETTERS[team] ?? '')
    this.team.title = team < 0 ? '' : `Team ${LETTERS[team]}`
    this.select.hidden = !isChosen
    this.select.value = kind === 'computer' ? level : kind
    this.sit.hidden = kind !== 'open' || amHost || !isOpen
    this.name.hidden = this.army.hidden = isChosen || !this.sit.hidden
    write(this.name, isPerson ? name : kind === 'computer' ? 'Computer' : kind === 'open' ? 'Open' : 'Closed')
    write(this.army, isPerson && isBeside ? 'In a side match' : isPerson ? armies.get(army) ?? '' : kind === 'computer' ? LEVELS.find(it => it.level === level)?.name ?? '' : '')
    this.name.title = isPerson ? name : ''
    this.army.title = kind === 'computer' ? givenTo(level ?? '') : this.army.textContent ?? ''
    write(this.mark, isPerson && (isReady || isHost) ? '✓' : '')
    this.mark.title = isHost ? 'Host' : isReady ? 'Ready' : ''
  }
}

/** `canvas` has the game's picture, and what is chosen here gives the keys back to it. */
/** `corner`: the bar above, which has a line more for each thing that the room has to say. */
export function watchManyRoom(link: Link, canvas: HTMLCanvasElement, corner: HTMLElement, signal: AbortSignal): void {
  const style = make('style', '', STYLE), all = make('section', 'many'), header = make('header'), list = make('ol')
  const send = (wish: Wish): void => {
    link.send('many room', wish)
    canvas.focus()
  }
  // The player himself
  const mine = make('div'), own = make('b'), name = make('input'), army = choice('Army', []), watch = button('Watch', () => send({ kind: 'sit', place: seats!.me < SLOTS ? null : seats!.rows.find(({ kind }) => kind === 'open')?.place ?? null }))
  name.maxLength = 12
  name.title = name.ariaLabel = 'Your name'
  name.spellcheck = false
  own.style.cssText = 'min-width: 2.1em; padding: .15em .3em'
  army.addEventListener('change', () => send({ kind: 'army', army: Number(army.value) }))
  let isGivenUp = false
  name.addEventListener('change', () => void (!isGivenUp && name.value.trim() !== '' && link.send('many room', { kind: 'name', name: name.value.trim() } satisfies Wish)))
  name.addEventListener('keydown', ({ key }) => {
    if (key !== 'Enter' && key !== 'Escape') return
    isGivenUp = key === 'Escape'
    if (isGivenUp) name.value = ownRow()?.name ?? ''
    canvas.focus()
    isGivenUp = false
  })
  mine.append(own, name, army, watch)
  // For all
  const state = make('div', 'state'), says = make('span'), missing = button('', () => {
    isCalling = !isCalling
    show()
    canvas.focus()
  }), without = button('Start without them', () => send({ kind: 'start without' }))
  missing.className = 'says'
  missing.title = 'Mark them in the list'
  const until = make('strong', 'until')
  state.append(until, says, missing, without)
  /** Those for whom the host waits stand out in the list, so that he can read them out. */
  let isCalling = false
  // For the host
  const host = make('div', 'host'), count = choice('Players', COUNTS.map(it => [String(it), String(it)] as const)), map = button('', () => send({ kind: 'map' }))
  const startsIn = choice('Starts in', [['', 'Not said'], ...[5, 10, 15, 20, 30, 45, 60].map(it => [String(it), `${it} min`] as const)])
  startsIn.addEventListener('change', () => send({ kind: 'starts', at: startsIn.value === '' ? null : relayNow() + Number(startsIn.value) * 60_000 }))
  const teams = choice('Teams', TEAMS.map(it => [String(it), it === 0 ? 'None' : String(it)] as const))
  count.addEventListener('change', () => send({ kind: 'count', count: Number(count.value) }))
  teams.addEventListener('change', () => send({ kind: 'teams', teams: Number(teams.value) }))
  host.append(make('span', '', 'Players'), count, make('span', '', 'Map'), map, make('span', '', 'Teams'), teams, make('span', '', 'Starts in'), startsIn, make('span', '', 'Fill with computers'), ...LEVELS.slice(1).map(({ level, name, given }) => Object.assign(button(name, () => send({ kind: 'fill', level })), { title: given })), button('None', () => send({ kind: 'fill', level: null })))
  // What the game's window has between its rows and the chat. All see it, and the host changes it.
  const goods = make('div'), cash = choice('Starting cash', []), limits = make('label'), limit = make('input')
  limit.type = 'checkbox'
  limits.append(limit, 'Limit superweapons')
  cash.addEventListener('change', () => send({ kind: 'cash', cash: Number(cash.value) }))
  limit.addEventListener('change', () => send({ kind: 'limit', is: limit.checked }))
  goods.append(make('span', '', 'Cash'), cash, limits)
  header.append(mine, goods, state, host)
  all.append(header, list)
  all.hidden = true
  canvas.after(style, all)
  for (const kind of ['keydown', 'keyup', 'mousedown', 'mouseup', 'mousemove', 'wheel', 'contextmenu'] as const) all.addEventListener(kind, event => event.stopPropagation())

  const tick = setInterval(() => void (seats?.startsAt && write(until, seats.isOpen ? untilStart(seats.startsAt, relayNow()) : '')), 250)
  let seats: Seats | null = null, box: Box = null
  const names = new Map<number, string>(), lines: Line[] = []
  const ownRow = (): Row | undefined => seats?.rows[seats.me]

  /** Over the rows of the game's window, which is somewhere in the picture, and that somewhere in the page. */
  const lay = (): void => {
    all.hidden = seats === null || box === null
    if (!seats || !box) return
    const { clientWidth, clientHeight, width, height } = canvas, scale = Math.min(clientWidth / width, clientHeight / height)
    const wide = width * scale, high = height * scale, left = (clientWidth - wide) / 2, top = (clientHeight - high) / 2
    // The bar never lies over the first row, in which the host has his own place, and the button that begins. On a small screen that costs the list a little of its height.
    const end = top + box.bottom * high, from = Math.min(Math.max(top + box.top * high, corner.offsetTop + corner.offsetHeight), top + (box.top + (box.bottom - box.top) / 3) * high)
    Object.assign(all.style, { left: `${left + box.left * wide}px`, top: `${from}px`, width: `${(box.right - box.left) * wide}px`, height: `${end - from}px` })
    const { columns, size } = columnsFor(seats.rows.length, list.clientWidth, list.clientHeight)
    list.style.gridTemplateRows = `repeat(${Math.ceil(seats.rows.length / columns)}, minmax(0, 1fr))`
    list.style.fontSize = `min(1.15rem, ${size}px)`
  }
  const show = (): void => {
    if (!seats) return
    const { rows, me, isHost, isOpen, watching, starts } = seats, row = ownRow()
    while (lines.length < rows.length) lines.push(new Line(lines.length, send))
    for (const [i, row] of rows.entries()) lines[i]!.show(row, seats, names)
    if (list.children.length !== rows.length) list.replaceChildren(...lines.slice(0, rows.length).map(({ element }) => element))

    own.textContent = row ? String(me + 1) : ''
    own.style.background = row?.color == null ? '#2a2922' : `#${row.color.toString(16).padStart(6, '0')}`
    own.style.color = textOn(row?.color ?? 0)
    if (document.activeElement !== name) name.value = row?.name ?? ''
    name.hidden = own.hidden = army.hidden = !row
    name.disabled = !isOpen
    army.disabled = !isOpen || (row?.isReady ?? false)
    if (row && document.activeElement !== army) army.value = String(row.army)
    watch.textContent = row ? 'Watch' : 'Play'
    watch.hidden = !isOpen || (!row && !rows.some(({ kind }) => kind === 'open'))

    const people = rows.filter(({ kind }) => kind === 'player'), waits = waitedFor(seats)
    const here = `${people.length} of ${rows.length}${watching.length > 0 ? `, ${watching.length} watching` : ''}`
    const isWaiting = isOpen && waits.length > 0
    write(until, isOpen ? untilStart(seats.startsAt, relayNow()) : '')
    if (seats.startsAt === null) startsIn.value = ''
    write(says, `${here}. ${!isOpen ? 'They are playing.' : waits.length === 0 && people.length > 1 ? 'All are ready.' : ''}`)
    says.title = watching.length > 0 ? `Watching: ${watching.join(', ')}` : ''
    write(missing, `Waiting for ${waits.length}: ${some(waits.map(({ name }) => name))}`)
    missing.hidden = !isWaiting
    isCalling &&= isWaiting
    for (const [i, row] of rows.entries()) lines[i]!.element.classList.toggle('called', isCalling && waits.includes(row))
    without.hidden = !isHost || !isOpen || waits.length === 0
    host.hidden = !isHost || !isOpen
    const cashes = [...new Set([...seats.cashes, seats.cash])].sort((a, b) => a - b)
    if (cashes.join() !== [...cash.options].map(({ value }) => value).join()) cash.replaceChildren(...cashes.map(it => new Option(`$${it.toLocaleString('en-US')}`, String(it))))
    cash.value = String(seats.cash)
    limit.checked = seats.isLimited
    cash.disabled = limit.disabled = !isHost || !isOpen
    if (![...count.options].some(({ value }) => value === String(rows.length))) count.add(new Option(String(rows.length), String(rows.length)))
    count.value = String(rows.length)
    teams.value = String(seats.teams)
    for (const option of teams.options) option.hidden = option.disabled = Number(option.value) * 2 > rows.length
    list.className = seats.teams > 0 ? 'teams' : ''
    write(map, seats.map)
    map.title = `Select map. This one has room for ${starts}.`
  }
  link.on<Armies>('many armies', armies => {
    for (const [number, name] of armies) names.set(number, name)
    army.replaceChildren(...armies.map(([number, name]) => new Option(name, String(number))))
  })
  link.on<ToManyRoom>('many seats', now => {
    const isFirst = seats === null && now !== null
    if (isFirst) askClock()
    seats = now
    show()
    lay()
    if (isFirst && now.asksName && ownRow() && !all.hidden) askName()
    else isAsked ||= isFirst && now.asksName
  })
  /** His name is not there yet, and the first letter that he types begins it. */
  let isAsked = false
  const askName = (): void => {
    isAsked = false
    name.focus()
    name.select()
  }
  link.on<Box>('many box', now => {
    box = now
    lay()
    if (isAsked && !all.hidden && ownRow()) askName()
  })
  const resized = new ResizeObserver(lay)
  resized.observe(canvas)
  resized.observe(corner)
  signal.addEventListener('abort', () => {
    clearInterval(tick)
    resized.disconnect()
    style.remove()
    all.remove()
  })
}
