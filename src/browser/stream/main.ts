// Streaming programs bring a browser of their own, and it may be some years old: OBS has Chromium 103 from version 28 to 30. What is newer does not belong here, nor in what this takes from src/warmap (test/streamwindow.test.ts).
//
// The window of a stream (docs/streaming.md): who leads, the list and the map from above, for a streaming program, without the game and without sound. Its address has the code of a room and a word that only the host of the room gets. What comes here is as old as he has said.

import { readForWindow } from '../../net/streaming.ts'
import { badge, clock, LINE_STYLE, LineView, make } from '../../warmap/lineview.ts'
import { type Person, ranked } from '../../warmap/person.ts'
import { WarPicture, Wars } from '../../warmap/picture.ts'
import { type Told, Telling } from '../../warmap/telling.ts'
import { readHead, readSecond } from '../../warmap/track.ts'

const element = <E extends HTMLElement = HTMLElement>(id: string): E => document.getElementById(id) as E
const body = document.body, map = element<HTMLCanvasElement>('map'), list = element('list'), shows = new URLSearchParams(location.search).get('show')?.split(',')
document.head.append(make('style', LINE_STYLE))
const line = new LineView()
element('line').append(line.element)
if (shows) {
  body.classList.add('part')
  for (const name of shows) document.getElementById(name)?.classList.add('wanted')
}

/** Pictures in a second: what fades does it in so many steps, and everybody has moved once in a second. */
const PICTURES = 10
const SIDE = 1080
const [side, title, time] = [make('div'), make('strong'), make('span')]
const head = make('header')
head.append(title, time)
list.append(head, side)
map.width = map.height = SIDE
const screen = map.getContext('2d')!

interface War { telling: Telling; picture: WarPicture; wars: Wars; told: Told | null; /** By the numbers of the engine */ players: ReadonlyMap<number, number> }
let war: War | null = null, late = 0

const COLUMNS = ['units', 'built', '$ a min', 'kills'] as const
/** 12,345 dollars: "12.3k" */
const thousands = (much: number): string => (much < 0 ? '' : `${(much / 1000).toFixed(much < 99950 ? 1 : 0)}k`)
function rowOf(person: Person): HTMLElement {
  const { army, units, buildings, income, kills, isAlive } = person, row = make('div', '', isAlive ? 'row' : 'row out')
  row.append(badge(person), make('span', army, 'who'), ...[...(isAlive ? [String(units), String(buildings), thousands(income)] : ['', '', '']), String(kills)].map(text => make('span', text)))
  return row
}
function showList({ at, persons, line: { left, of, leader } }: Told): void {
  title.textContent = left > 1 ? `${left} of ${of} left` : `${of} armies`
  time.replaceChildren(make('b', clock(at)), late > 0 ? `  ${late / 60} min late` : '')
  const names = make('div', '', 'row head')
  names.append(make('span'), make('span'), ...COLUMNS.map(text => make('span', text)))
  // As many as the window has room for.
  const room = Math.max(3, Math.floor((list.parentElement!.clientHeight * (shows ? 0.94 : 0.83) - head.offsetHeight) / (innerHeight * 0.04)) - 1)
  side.replaceChildren(names, ...ranked(persons, leader).slice(0, room).map(rowOf))
}

const hex = (colour: number): string => `#${colour.toString(16).padStart(6, '0')}`
function hear(bytes: Uint8Array): void {
  const said = readForWindow(bytes)
  if (said?.kind === 'room') late = said.late
  else if (said?.kind === 'ground') {
    const head = readHead(said.bytes), armies = new Map(head.players.map(it => [it.player, { ...it, colour: hex(it.colour) }]))
    war = { telling: new Telling(head), picture: new WarPicture({ ...head, armies }, SIDE), wars: new Wars(), told: null, players: new Map(head.players.map(it => [it.number, it.player])) }
  } else if (said?.kind === 'second' && war) {
    const second = readSecond(said.bytes)
    for (const { slot, name } of said.names) war.telling.call(slot + 1, name)
    const told = war.told = war.telling.hear(second)
    war.picture.fade(1)
    war.picture.hear(second.things, second.gone, second.strikes)
    war.wars.hear(second.hits)
    showList(told)
    line.show(told.line, told.persons)
    body.classList.add('shows')
  }
}
/** In each look of the film, which is two or three seconds of a war, so much fades. Here it does in one second, and flashes burn down in half of the time, or the map is full of what is over. */
const LOOKS = 1 / PICTURES
setInterval(() => {
  if (!war?.told) return
  const { picture, wars, told, players } = war
  picture.burn(2 * LOOKS)
  wars.fade(LOOKS)
  screen.clearRect(0, 0, SIDE, SIDE)
  picture.draw(screen, { wars: wars.now, alive: new Set(told.persons.filter(it => it.isAlive).map(it => players.get(it.number)!)) }, 22)
}, 1000 / PICTURES)

const word = location.hash.slice(1)
/** The relay by its own address, when the page came by another name, by that of the page, and the one that stands by for it */
const addresses = [...new Set(['own', '', 'second'].map(name => (name === '' ? location.origin : document.querySelector<HTMLMetaElement>(`meta[name=${name}]`)?.content ?? '')).filter(Boolean))].map(origin => `${origin.replace(/^http/, 'ws')}${location.pathname}`)
/** Milliseconds until it knocks again, and for which a door may keep it waiting */
const AGAIN = 2000, PATIENCE = 5000
let at = 0
function connect(): void {
  const socket = new WebSocket(addresses[at]!)
  let hasHeard = false
  const patience = setTimeout(() => socket.close(), PATIENCE)
  socket.binaryType = 'arraybuffer'
  socket.onopen = () => {
    clearTimeout(patience)
    socket.send(new TextEncoder().encode(word))
  }
  socket.onmessage = ({ data }) => {
    hasHeard = true
    hear(new Uint8Array(data as ArrayBuffer))
  }
  socket.onclose = () => {
    // It is not there, or the room is not.
    if (!hasHeard) at = (at + 1) % addresses.length
    setTimeout(connect, AGAIN)
  }
}
connect()
