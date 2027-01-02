// "Campaign together" in the page: which mission, how hard, and who does what. It lies over the rows of the room's window, as the list of a room for many does (manyroom.ts), and the chat and the buttons below it are the game's own.
// The names are written by strangers, and so are the words for what each does: they are only ever text here.

import { MOST } from '../../net/protocol.ts'
import type { Link } from '../link.ts'
import type { Campaigns, CrewNow, CrewRow, CrewWish, General, ToCrewRoom } from './crewseat.ts'
import { button } from './fault.ts'
import type { Box } from './manyseats.ts'

const STYLE = `
  .crew { position: absolute; box-sizing: border-box; display: flex; flex-direction: column; gap: 1em; padding: 1em 1.4em; background: #0c0c12f2; border: 1px solid #6a6ad0; font-size: clamp(.8rem, 1.9vh, 1.25rem); line-height: 1.35; user-select: none; overflow: auto }
  .crew h2 { margin: 0; font-size: 1.25em }
  .crew p { margin: 0; color: #b9b5a8 }
  .crew p.about { max-height: 9em; overflow-y: auto; color: inherit; white-space: pre-line }
  .crew p.about:empty { display: none }
  .crew .what { display: flex; flex-wrap: wrap; align-items: center; gap: .6em 1.2em }
  .crew label { display: flex; align-items: center; gap: .5em }
  .crew input, .crew select { box-sizing: border-box; padding: .2em .5em; border: 1px solid var(--edge); border-radius: .2em; background: #000; color: inherit; font: inherit }
  .crew :disabled { opacity: 1; border-color: transparent; background: none; appearance: none }
  .crew button { padding: .2em .8em; border-radius: .2em; font-weight: 400 }
  .crew .what button { margin-left: auto }
  .crew ol { display: grid; gap: .45em; margin: 0; padding: 0; list-style: none }
  .crew li { display: grid; grid-template-columns: 1.2em minmax(0, 1fr) minmax(0, 1.4fr) 7em; align-items: center; gap: .8em; margin: 0; padding: .35em .5em; border: 0; border-bottom: 1px solid #fff1 }
  .crew.each li { grid-template-columns: 1.2em minmax(0, 1fr) minmax(0, 1fr) 12.5em }
  .crew li.mine { outline: 1px solid var(--mark); outline-offset: -1px; background: #e2a63b20 }
  .crew li.gone { opacity: .5 }
  .crew b { width: 1.2em; height: 1.2em; border-radius: .2em }
  .crew input.name { padding: .1em .4em }
  .crew .name { overflow: hidden; font-weight: 600; text-overflow: ellipsis; white-space: nowrap }
  .crew .mark { color: #7fd06a }
  .crew .mark.waits { color: #b9b5a8 }
`
/** What one can share out with a click. Anything else can be written. */
const PARTS = ['Army', 'Base', 'Aircraft', 'Scouts', 'Everything'] as const
const LEVELS = ['Easy', 'Normal', 'Hard'] as const
/** In the list of the armies. How many that makes the engine says, by the mission and by who is there. */
const FOR_ALL = '1', ONE_EACH = '2'
const NTH = ['first', 'second', 'third', 'fourth'] as const
const COUNTS = ['', '', 'two', 'three', 'four'] as const

const make = <K extends keyof HTMLElementTagNameMap>(name: K, className = '', text = ''): HTMLElementTagNameMap[K] => Object.assign(document.createElement(name), { className, textContent: text })
const write = (element: HTMLElement, text: string): void => void (element.textContent === text || (element.textContent = text))
const choice = (title: string): HTMLSelectElement => Object.assign(make('select'), { title, ariaLabel: title })
const fill = (select: HTMLSelectElement, options: readonly (readonly [value: string, text: string])[]): void => {
  if (options.map(it => it.join()).join('\n') !== [...select.options].map(({ value, text }) => `${value},${text}`).join('\n')) select.replaceChildren(...options.map(([value, text]) => new Option(text, value)))
}

class Line {
  readonly element = make('li')
  private readonly color = make('b')
  private readonly name = make('span', 'name')
  /** In his own line, until the mission begins */
  readonly own = make('input', 'name')
  private readonly part = make('input')
  private readonly mark = make('span', 'mark')
  private readonly sit: HTMLButtonElement
  private place = 0

  /** `leave`: the keys go to the game again. */
  constructor(send: (wish: CrewWish) => void, leave: () => void, list: string) {
    this.name.dir = this.own.dir = 'auto'
    this.own.maxLength = MOST.player
    this.own.title = this.own.ariaLabel = 'Your name'
    this.own.spellcheck = false
    this.own.addEventListener('change', () => void (this.own.value.trim() !== '' && send({ kind: 'name', name: this.own.value.trim() })))
    this.own.addEventListener('keydown', ({ key }) => {
      if (key === 'Escape') this.own.value = this.name.textContent ?? ''
      if (key === 'Enter' || key === 'Escape') leave()
    })
    this.part.maxLength = 24
    this.part.setAttribute('list', list)
    this.part.addEventListener('change', () => send({ kind: 'part', place: this.place, words: this.part.value }))
    this.part.addEventListener('keydown', ({ key }) => void (key === 'Enter' && this.part.blur()))
    this.sit = button('Sit here', () => send({ kind: 'sit', place: this.place }))
    this.element.append(this.color, this.name, this.own, this.part, this.mark, this.sit)
  }
  show(row: CrewRow, { me, isHost, isOpen }: CrewNow): void {
    this.place = row.place
    this.element.className = [row.place === me && 'mine', !row.isOpen && !row.isHere && 'gone'].filter(Boolean).join(' ')
    this.color.style.background = row.isOpen || row.color === null ? '#2a2922' : `#${row.color.toString(16).padStart(6, '0')}`
    write(this.name, row.isOpen ? 'Free' : row.name)
    this.name.title = this.name.textContent ?? ''
    this.name.hidden = row.place === me && isOpen
    this.own.hidden = !this.name.hidden
    if (document.activeElement !== this.own) this.own.value = row.name
    if (document.activeElement !== this.part) this.part.value = row.part
    this.part.disabled = !isHost
    this.part.hidden = row.isOpen || (!isHost && row.part === '')
    this.part.placeholder = isHost ? 'Does what?' : ''
    this.part.title = this.part.ariaLabel = `What ${row.name} does`
    this.mark.hidden = row.isOpen
    this.mark.className = row.isReady || row.isHost ? 'mark' : 'mark waits'
    write(this.mark, `${row.isHost ? 'Host' : row.isReady ? 'Ready' : 'Not ready'}${row.army === null ? '' : `, ${NTH[row.army]} army`}`)
    this.sit.hidden = !row.isOpen || row.place === me || !isOpen
  }
}

/** `corner`: beside the window, where the host finds the way to it. */
export function watchCrewRoom(link: Link, canvas: HTMLCanvasElement, corner: HTMLElement, signal: AbortSignal): void {
  const send = (wish: CrewWish): void => {
    link.send('crew wish', wish)
    canvas.focus()
  }
  const style = make('style', '', STYLE), all = make('section', 'crew'), what = make('div', 'what'), list = make('ol'), parts = make('datalist')
  parts.id = 'crew-parts'
  parts.append(...PARTS.map(part => new Option(part)))
  const campaign = choice('Campaign'), mission = choice('Mission'), level = choice('Difficulty'), armies = choice('Armies'), general = choice('Second general'), rules = choice('Rules')
  rules.title = 'Original is the game as it was. Optimized has its known faults repaired and answers quicker, and not every mission has been played to its end by it.'
  fill(rules, [['original', 'Original'], ['optimized', 'Optimized']])
  rules.addEventListener('change', () => send({ kind: 'rules', isOptimized: rules.value === 'optimized' }))
  fill(level, LEVELS.map((text, i) => [String(i), text]))
  const chosen = (): void => {
    const its = campaigns.find(({ id }) => id === campaign.value), missions = its?.missions ?? [], one = (campaign.value === now?.mission.campaign ? missions.find(({ id }) => id === mission.value) : undefined) ?? missions[0]
    send({ kind: 'mission', mission: { campaign: campaign.value, mission: one?.id ?? '', difficulty: Number(level.value) as 0, armies: Number(armies.value || FOR_ALL), side: its?.isChallenge ? Number(general.value || -1) : -1 } })
  }
  for (const select of [campaign, mission, level, armies, general]) select.addEventListener('change', chosen)
  const back = button('Play against each other', () => send({ kind: 'mission', mission: null }))
  const labelled = (text: string, select: HTMLSelectElement): HTMLLabelElement => {
    const label = make('label', '', text)
    label.append(select)
    return label
  }
  const withArmies = labelled('Armies', armies), withGeneral = labelled('Second general', general)
  what.append(labelled('Campaign', campaign), labelled('Mission', mission), labelled('Difficulty', level), withArmies, withGeneral, labelled('Rules', rules), back)
  const says = make('p'), about = make('p', 'about')
  all.append(make('h2', '', 'Campaign together'), about, says, what, list, parts)
  all.hidden = true
  canvas.after(style, all)
  for (const kind of ['keydown', 'keyup', 'mousedown', 'mouseup', 'mousemove', 'wheel', 'contextmenu'] as const) all.addEventListener(kind, event => event.stopPropagation())
  const begin = button('Campaign together', () => send({ kind: 'mission', mission: '' }))
  begin.title = 'Play a mission with up to three others, who lead the same army as you, or one of their own beside yours.'
  begin.hidden = true
  corner.append(begin)

  let now: CrewNow | null = null, box: Box = null, campaigns: readonly Campaigns[] = [], generals: readonly General[] = []
  const lines: Line[] = []
  const lay = (): void => {
    all.hidden = now === null || box === null
    if (!box) return
    const { clientWidth, clientHeight, width, height } = canvas, scale = Math.min(clientWidth / width, clientHeight / height)
    const wide = width * scale, high = height * scale, left = (clientWidth - wide) / 2, top = (clientHeight - high) / 2
    Object.assign(all.style, { left: `${left + box.left * wide}px`, top: `${top + box.top * high}px`, width: `${(box.right - box.left) * wide}px`, height: `${(box.bottom - box.top) * high}px` })
  }
  const show = (): void => {
    if (!now) return
    const { rows, mission: { campaign: id, mission: its, difficulty, armies: count, side }, isOptimized, isHost, isOpen } = now
    fill(campaign, campaigns.map(({ id, name, isChallenge }) => [id, isChallenge ? `Challenge: ${name}` : name]))
    fill(mission, (campaigns.find(campaign => campaign.id === id)?.missions ?? []).map(({ id, name }) => [id, name]))
    campaign.value = id
    mission.value = its
    level.value = String(difficulty)
    rules.value = isOptimized ? 'optimized' : 'original'
    const chosen = campaigns.find(campaign => campaign.id === id), most = chosen?.missions.find(({ id }) => id === its)?.armies ?? 1
    fill(armies, [[FOR_ALL, 'One for all'], ...most > 1 ? [[ONE_EACH, 'One each']] as const : []])
    armies.value = count > 1 ? ONE_EACH : FOR_ALL
    withArmies.hidden = most < 2
    all.classList.toggle('each', count > 1)
    fill(general, [['-1', 'The same general'], ...generals.map(({ side, name }) => [String(side), name] as const)])
    general.value = String(side)
    withGeneral.hidden = count < 2 || !chosen?.isChallenge
    write(about, chosen?.missions.find(({ id }) => id === its)?.about ?? '')
    write(says, count < 2 ? 'You all lead one army: the same units, the same base, one purse.' : `Each has a base, money and units of his own, side by side. There is room for ${COUNTS[count]} here, and whoever comes after them leads one with somebody. You win together, and lose when nobody has anything left. The enemy does not grow: choose the next difficulty if it is too easy.`)
    for (const select of [campaign, mission, level, armies, general, rules]) select.disabled = !isHost || !isOpen
    back.hidden = !isHost || !isOpen
    while (lines.length < rows.length) lines.push(new Line(send, () => canvas.focus(), parts.id))
    for (const [i, row] of rows.entries()) lines[i]!.show(row, now)
    if (list.children.length !== rows.length) list.replaceChildren(...lines.slice(0, rows.length).map(({ element }) => element))
  }
  link.on<Campaigns[]>('crew campaigns', all => {
    campaigns = all
    show()
  })
  link.on<General[]>('crew generals', all => {
    generals = all
    show()
  })
  /** His name is not there yet, and the first letter that he types begins it. */
  let isAsked = false
  const askName = (): void => {
    const own = lines.find(({ own }) => !own.hidden && own.isConnected)?.own
    if (!isAsked || all.hidden || !own) return
    isAsked = false
    own.focus()
    own.select()
  }
  link.on<ToCrewRoom>('crew', said => {
    isAsked = said.now !== null && (isAsked || (now === null && said.now.asksName))
    now = said.now
    begin.hidden = !said.mayBegin
    show()
    lay()
    askName()
  })
  link.on<Box>('crew box', said => {
    box = said
    lay()
    askName()
  })
  const resized = new ResizeObserver(lay)
  resized.observe(canvas)
  signal.addEventListener('abort', () => {
    resized.disconnect()
    style.remove()
    all.remove()
    begin.remove()
  })
}
