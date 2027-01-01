// Who is in the room, and what one can do about each of them: a list behind one button, in the room and, with the Escape menu, in the game. The names are written by strangers: they are only ever text here.

import type { Link } from '../link.ts'
import { SLOTS } from '../../net/protocol.ts'
import { button } from './fault.ts'
import { sureButton } from './sure.ts'

/** What the worker says of them, when something of it has changed. */
export interface People {
  /** The player himself. */
  me: number
  /** He may send people away, lock the room and give it another link. */
  mayRule: boolean
  isLocked: boolean
  hearsNobody: boolean
  /** He looks on, so he can go and see what somebody does. */
  looksOn: boolean
  /** So many play in matches beside this one. 'none': he wants none. Null: this room is itself beside another one, or the relay has none. */
  besides: number | 'none' | null
  all: Person[]
}
export interface Person {
  /** The same as long as the room is there (Seat.id). */
  id: number
  place: number
  name: string
  /** He has no connection now. */
  isGone: boolean
  /** Milliseconds from an order of his to its frame. */
  delay: number
  isMuted: boolean
  /** The one whose room it is, or who stands in for him. */
  isHost: boolean
  /** He is out of it and plays another one beside it. */
  isBeside: boolean
  /** Plays in the running game and is not out of it. */
  hasArmy: boolean
}

const tick = (text: string, change: (is: boolean) => void): { element: HTMLLabelElement; box: HTMLInputElement } => {
  const box = document.createElement('input'), element = document.createElement('label')
  box.type = 'checkbox'
  box.addEventListener('change', () => change(box.checked))
  element.append(box, text)
  return { element, box }
}

/** A row that stays the same element as long as this person is there: a click that is on its way must not hit another one. */
class Row {
  readonly element = document.createElement('li')
  private readonly name = document.createElement('span')
  private readonly state = document.createElement('span')
  private readonly watch: HTMLButtonElement
  private readonly mute: ReturnType<typeof tick>
  private readonly nameless: HTMLButtonElement
  private readonly away: HTMLButtonElement[]
  private readonly host: HTMLButtonElement
  private id = 0
  private place = -1

  constructor(link: Link, close: () => void) {
    this.name.dir = 'auto' // Names in Hebrew or Arabic begin on the right, and leave alone what stands beside them.
    this.name.className = 'name'
    this.watch = button('Watch', () => {
      link.send('look at', this.place)
      close()
    })
    this.mute = tick('Mute', is => link.send('mute', { id: this.id, is }))
    this.nameless = button('Hide name', () => link.send('hide name', this.id))
    this.away = [false, true].map(isForGood => button(isForGood ? 'Keep out' : 'Remove', () => link.send('remove', { id: this.id, isForGood })))
    this.away[0]!.title = 'Can come back by the link'
    this.away[1]!.title = 'Cannot come back'
    this.host = sureButton(() => link.send('make host', this.id), 'Make host').element
    this.host.title = 'Has all of your buttons from then on, and you stand in'
    this.element.append(this.name, this.state, this.watch, this.mute.element, this.nameless, this.host, ...this.away)
  }
  show({ id, place, name, isGone, delay, isMuted, isHost, isBeside, hasArmy }: Person, { me, mayRule, looksOn }: People): void {
    Object.assign(this, { id, place })
    this.name.textContent = name
    this.state.textContent = [isHost && 'Host', place >= SLOTS && 'Watching', isBeside ? 'In a side match' : isGone ? 'Gone' : delay > 0 && `${delay} ms`].filter(Boolean).join(', ')
    this.watch.hidden = !looksOn || !hasArmy
    this.mute.element.hidden = id === me
    this.mute.box.checked = isMuted
    const number = `Player ${place + 1}`
    this.nameless.title = `Everybody sees "${number}"`
    this.nameless.hidden = !mayRule || id === me || name === number
    for (const away of this.away) away.hidden = !mayRule || id === me
    this.host.hidden = !mayRule || id === me || isGone
  }
}

export interface PeopleButton {
  /** Stands beside the link in the room, and beside the settings while the Escape menu of the game is open. */
  readonly element: HTMLButtonElement
  end(): void
}

export function watchPeople(link: Link, canvas: HTMLElement): PeopleButton {
  const dialog = document.createElement('dialog')
  dialog.className = 'people'
  for (const kind of ['keydown', 'mousedown', 'mousemove', 'wheel', 'contextmenu'] as const) dialog.addEventListener(kind, event => event.stopPropagation())
  dialog.addEventListener('close', () => canvas.focus())
  const title = document.createElement('h2')
  title.textContent = 'Players'
  const muteAll = tick('Mute all', is => link.send('mute', { id: 0, is }))
  const lock = tick('Lock room', is => link.send('lock', is))
  const renew = button('New link', () => link.send('renew'))
  const head = document.createElement('div')
  head.className = 'head'
  const besides = tick('', are => link.send('besides', are)), playing = document.createTextNode('')
  besides.element.title = 'Who is out can play another match with the others who are out'
  besides.element.append(playing)
  head.append(muteAll.element, lock.element, besides.element, renew)
  const list = document.createElement('ul')
  const buttons = document.createElement('div')
  buttons.className = 'buttons'
  const done = button('Done', () => dialog.close())
  done.className = 'main'
  buttons.append(done)
  dialog.append(title, head, list, buttons)
  document.body.append(dialog)

  const rows = new Map<number, Row>()
  const element = button('Players', () => dialog.showModal())
  element.hidden = true
  link.on<People | null>('people', people => {
    element.hidden = people === null
    if (people === null) {
      rows.clear()
      list.replaceChildren()
      return dialog.close()
    }
    element.textContent = `Players ${people.all.length}`
    muteAll.box.checked = people.hearsNobody
    lock.box.checked = people.isLocked
    lock.element.hidden = renew.hidden = !people.mayRule
    besides.element.hidden = !people.mayRule || people.besides === null
    besides.box.checked = people.besides !== 'none'
    playing.data = people.besides === 'none' || !people.besides ? 'Side matches' : `Side matches: ${people.besides} playing`
    const gone = new Set(rows.keys())
    for (const person of people.all) {
      let row = rows.get(person.id)
      if (!row) rows.set(person.id, row = new Row(link, () => dialog.close()))
      gone.delete(person.id)
      row.show(person, people)
    }
    for (const id of gone) {
      rows.get(id)!.element.remove()
      rows.delete(id)
    }
    const order = people.all.map(({ id }) => rows.get(id)!.element)
    if (order.some((row, i) => list.children[i] !== row)) list.append(...order)
  })
  return {
    element,
    end() {
      dialog.remove()
    },
  }
}
