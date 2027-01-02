// What the page has to do with a room at the relay: its link, and who this player is there. The room itself is the engine's (src/engine/room.ts), and its line runs in the worker.

import { proSetsOf } from '../../packs/pro.ts'
import { isSameWaiting, THEN, THEN_WORDS, TOURNAMENT, USUAL_SLOTS, usualWaiting, type Waiting } from '../../net/protocol.ts'
import { type Runner, standsByWords } from '../../net/runs.ts'
import { codeIn } from '../../net/words.ts'
import type { More } from './more.ts'
import type { Asking } from '../../net/claims.ts'
import type { Gone } from '../../engine/room.ts'
import { saveFile } from '../desktop-page.ts'
import type { Link } from '../link.ts'
import { copyText } from './copytext.ts'
import { button } from './fault.ts'
import { COUNTS } from './manyroom.ts'
import type { Wish } from './manyseats.ts'
import { watchPeople } from './people.ts'
import type { Rules } from './rules.ts'
import { some } from './manywords.ts'
import { sureButton } from './sure.ts'
import { hold, isHeld } from './held.ts'
import { ofBrowser, ofTab } from './kept.ts'
import { sayPass } from './pass.ts'
import { Unanswered } from './unanswered.ts'
import { wordForOthers } from './which.ts'

/** Whether whoever hands out this page has a relay beside it. */
declare const RELAY: boolean

/** What the worker needs for its line. */
export interface Rooms {
  address: string
  /** Where another relay stands by, which goes on with the rooms when this one is dead (tools/relay/twin.ts): https://... or ''. */
  second: string
  /** Where the page has come from, when the relay has told it another address for its lines: the way round, for whoever does not get there. Else ''. */
  detour: string
  /** Of the link with which this page was opened, or ''. */
  code: string
  /** The first room, when that one is beside it (src/net/beside.ts). Else ''. */
  main: string
  /** With it a player comes back to his place, also from another page. */
  token: Uint8Array
  /** Whoever hosts keeps the recordings of all games (tools/host/recordings.ts). */
  keepsRecordings: boolean
  /** Whether there is a list of the rooms that want to be found (tools/relay/rooms.ts). */
  hasList: boolean
  /** Whether the relay has machines that play matches with Anti-maphack (tools/relay/machines.ts). */
  hasMachines: boolean
  /** And only a room whose host has the word for it gets one (pass.ts). */
  asksPass: boolean
  /** The page of a player may work the match of its room out for all. */
  canHost: boolean
  /** Kilobits a second in which the page came. */
  loads: number
  /** The last engine of this page has ended with an error, in this game of the room and behind this frame. */
  fell: { game: number; frame: number } | null
}

/** In ofBrowser: whoever films his screen keeps the code out of the address. In ofTab it stands then for as long as the tab is there. */
const HIDES = 'hide link'
const HIDDEN = 'link'
const isHiding = (): boolean => ofBrowser.get(HIDES) !== null
/** The link of a room is the address of the page with the code of the room behind it, and #generals for one of the first game. */
export const codeOfLink = (): string => (RELAY ? codeIn(location.pathname) || (isHiding() ? ofTab.get(HIDDEN) ?? '' : '') : '')
/** The address of the page is the link of this room from now on, or nobody who sees the screen can read it there. */
function setLink(code: string, hash = location.hash): void {
  ofTab.set(HIDDEN, isHiding() && code !== '' ? code : null)
  history.replaceState(null, '', `/${isHiding() ? '' : code}${location.search}${hash}`)
}
/** As soon as the page is there, when it was opened by a link. */
export function hideLink(): void {
  if (RELAY && isHiding() && location.pathname !== '/') setLink(codeOfLink())
}
/** A game that is in no room takes the room out of the address. What this gives puts it back. */
export function holdLink(): () => void {
  const address = location.href, hidden = ofTab.get(HIDDEN)
  return () => {
    history.replaceState(history.state, '', address)
    ofTab.set(HIDDEN, hidden)
  }
}
export const isLinkToGenerals = (): boolean => location.hash === '#generals'

/** In ofBrowser: the room in which somebody was who has not left it, with #generals behind one of the first game. His tab was closed, or his computer has gone off, and with "Hide link" the address of it stands nowhere. */
const LAST = 'last room'
export const forgetLastRoom = (): void => ofBrowser.set(LAST, null)
/** As if its link had been opened. */
export function takeLastRoom(): void {
  const [code = '', mark] = ofBrowser.get(LAST)?.split('#') ?? []
  setLink(code, mark === undefined ? '' : `#${mark}`)
}

/** Whether this tab was in the room of the link when it was last here. */
export const wasInRoom = (): boolean => codeOfLink() !== '' && ofTab.get('room') === codeOfLink()

/** In ofBrowser: the last room for more than eight. */
const MANY = 'room for many'
/** Whether the room of the link was one when this browser was last there. */
export const wasForMany = (): boolean => codeOfLink() !== '' && ofBrowser.get(MANY) === codeOfLink()

/** In ofTab: the code of the link, and that of the room beside it in which he plays. The link stays that of the first one. */
const BESIDE = 'beside'
export const goneTo = (code: string): void => ofTab.set(BESIDE, code === codeOfLink() ? null : JSON.stringify([codeOfLink(), code]))
function besideOf(link: string): string {
  const [first, side] = ofTab.read<[string, string]>(BESIDE) ?? []
  return link !== '' && first === link && side ? side : ''
}

const SEATS = 'seats'
/** So many rooms are remembered. */
const KEPT = 20

type Seat = [code: string, token: string]
const seats = (): Seat[] => ofBrowser.read<Seat[]>(SEATS) ?? []

/** Whether this browser has been in the room of the link. */
export const hasSeat = (): boolean => seats().some(([code]) => code === codeOfLink())

/** Behind the player's own link stands the word that gives him his place, for another computer of his. */
const OWN = /^#(generals)?&?seat=([0-9a-f]{32})$/
/** As soon as the page is there. The word goes out of the address at once: whoever has it is this player. */
export function takeSeat(): void {
  const [, generals, token] = OWN.exec(location.hash) ?? [], code = codeOfLink()
  if (token === undefined || code === '') return
  ofBrowser.set(SEATS, JSON.stringify([[code, token], ...seats().filter(([of]) => of !== code)].slice(0, KEPT)))
  ofTab.set('seat', token)
  setLink(code, generals ? '#generals' : '')
}

/** The token with which this browser was in the room before, unless another tab of it is there with that one. A page that is loaded again gets its own. */
async function tokenFor(code: string): Promise<string> {
  const mine = ofTab.get('seat')
  const known = seats().filter(([of]) => code !== '' && of === code).map(([, token]) => token)
  for (const token of [...known.filter(token => token === mine), ...known]) if (await hold(token)) return token
  const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
  await hold(token)
  return token
}

/** The word with which this page comes into the room of its link. */
export const ownWord = (): Promise<string> => (token ??= tokenFor(codeOfLink()))
/** The word with which this browser was there before, or ''. */
export const knownWord = (code: string): string => seats().find(([of]) => of === code)?.[1] ?? ''
/** It has a place there now. */
export function keepSeat(code: string, word: string): void {
  ofBrowser.set(SEATS, JSON.stringify([[code, word], ...seats().filter(([, token]) => token !== word)].slice(0, KEPT)))
}

/** By its largest file. 0 when the browser had it already. Whoever hosts hears by it how much his line carries. */
function speedOfPage(): number {
  const files = (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).filter(({ name, transferSize }) => name.startsWith(document.baseURI) && transferSize > 200_000)
  return Math.round(Math.max(0, ...files.map(({ transferSize, requestStart, responseEnd }) => transferSize * 8 / (responseEnd - requestStart))))
}

/** '' also when he is there in another tab. */
export async function lastRoom(): Promise<string> {
  const last = ofBrowser.get(LAST) ?? '', token = seats().find(([code]) => code === last.split('#')[0])?.[1]
  return token === undefined || await isHeld(token) ? '' : last
}

/** What the relay has written into the head of its page, as https://name (tools/relay/server.ts): another relay that stands by, its own address where the page may have come by another name, and that name. */
const told = (what: string): string => (RELAY ? document.querySelector<HTMLMetaElement>(`meta[name=${what}]`)?.content ?? '' : '')
const SECOND = told('second'), NAME = told('name'), DIRECT = told('own')
/** The room has gone on there. */
let isAtSecond = false

let token: Promise<string> | null = null
/** Null on a page without a relay. */
export async function openRooms(fell: Rooms['fell'] = null): Promise<Rooms | null> {
  if (!RELAY) return null
  const code = codeOfLink(), side = besideOf(code)
  const hex = await ownWord()
  ofTab.set('seat', hex)
  const line = new URL('line', import.meta.url)
  return { address: new URL(line.pathname, DIRECT || line).href.replace(/^http/, 'ws'), second: SECOND, detour: DIRECT && DIRECT !== line.origin ? line.origin : '', code: side || code, main: side && code, token: Uint8Array.from(hex.match(/../g)!, byte => parseInt(byte, 16)), keepsRecordings: document.querySelector('meta[name=recordings]') !== null, hasList: document.querySelector('meta[name=no-list]') === null, hasMachines: document.querySelector('meta[name=machines]') !== null, asksPass: told('machines') === 'pass', canHost: document.querySelector('meta[name=pages-play]') !== null, loads: speedOfPage(), fell }
}

/** So many who have not come to a saved battle are called by their names. */
const MOST_MISSING = 5
/** Milliseconds until the button to save can be pressed again when nothing has come. */
const SAVES = 300_000
const nameOfBattle = (seconds: number): string => `battle-${new Date().toLocaleDateString('sv')}-${Math.floor(seconds / 3600)}h${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}.generals`


/** What the worker says of the room. The code is '' outside, and that of the first room in one beside it. */
export interface InRoom {
  code: string
  isBeside: boolean
  /** The first relay is dead, and the room is at the second one. */
  isAtSecond: boolean
  isPlaying: boolean
  /** Milliseconds from an order of this player to the frame in which it counts. */
  delay: number
  /** How far the game has come here and at the relay, or a map from there: null when there is nothing to wait for. */
  behind: { have: number; all: number } | null
  /** So many seconds late is the game for those who watch it. Null: nobody may. */
  watch: number | null
  /** How long everybody waits for whoever is gone. Null: outside. */
  wait: Waiting | null
  players: number
  isHost: boolean
  /** He has an army, or will have one. */
  hasPlace: boolean
  /** By these names the host waits for people before he can start. */
  notReady: readonly string[]
  /** He can end the match for all. */
  canEnd: boolean
  /** Whether everybody finds the room by ONLINE. Null: there is no list. */
  isListed: boolean | null
  /** Whether a machine works the game out and tells each what he can see. Null: it does not, and there is none that could. */
  isHosted: boolean | null
  /** Who works the match out, when it is one machine for all, or when they are more than eight: then there is nothing to choose. */
  runs: Runner | null
  /** Who would, if the host chose that one machine does. Null: nobody could now. */
  could: Runner | null
  /** More than eight can play. */
  isMany: boolean
  /** All lead one army through a mission (crewroom.ts): how long they wait for whoever is gone is settled. */
  isCrew: boolean
  /** He is the host, and only eight can play: he can have more. */
  canHaveMany: boolean
  /** Of a match that a machine plays nothing comes onto this page any more: GuestMatch.isOut */
  isOut: boolean
  /** Why the clock stands in such a match, as GuestMatch.waits says it. */
  waits: readonly [before: string, name: string, behind: string] | null
  /** For whom the game stands still. */
  gone: readonly Gone[]
  /** These say at the start page that they were playing, and he, as the host or for him, knows whether it is so. */
  asking: readonly Asking[]
  /** The next match is one that was saved, so far in, and these have not come yet. */
  battle: { time: string; missing: readonly string[] } | null
  /** This player's computer does not keep up with the game. */
  isSlow: boolean
  /** What this player's army does while he is not back yet. */
  without: string
  /** The time of the game from which the host can let it go on. Null: there is none, or he is not the host. */
  back: string | null
  /** Most of those who play have fallen out at once. */
  isDown: boolean
  /** He has lost or only watches, and can see the game so many seconds later than it happens. */
  canLookOn: boolean
  isLate: number
  /** And not sooner than this, by the host. */
  leastLate: number
}

/** What the rest of the page needs of it. */
export interface Room {
  readonly delay: number | null
  /** For where the settings are in a running game. */
  readonly menu: HTMLElement
  /** `isFault`: the link of the room stays. Says whether the player was in it already. */
  end(isFault: boolean): boolean
}

const OFF = 'off'
/** The name and its two lines are the owner's, word for word (2026-12-31): the second one where the host plays on the computer that plays the match for all. */
const ANTI_MAPHACK_WORDS = ['Anti-maphack', 'The host runs the game and sends you only what you can see.', 'The host plays too and could see everything.'] as const
/** Around his name. "Runs on Fred's computer" and "Runs on the server" are the owner's, word for word (2027-01-01). */
const RUNS_ON: Readonly<Record<Runner['on'], readonly [before: string, behind: string]>> = {
  person: ['Runs on ', "'s computer"], server: ['Runs on the server', ''], all: ["Runs on every player's computer", ''], nobody: ['This battle goes on when a server is free', ''],
}
/** Seconds by which those who watch a tournament see it later, so that nobody can tell a player anything of use. */
const LATE = 180
/** The ready set that fits most games. Whoever has chosen another one keeps it. */
const usualProRules = (isGenerals: boolean): string => [...proSetsOf(isGenerals).keys()][1]!

const spanOf = (seconds: number): string => (seconds < 60 || seconds % 60 ? `${seconds} s` : `${seconds / 60} min`)

type Option = [text: string, value: string]

/** Where one machine plays for more than eight nobody waits, and the same times run meanwhile (docs/hosted.md). */
const WAITS = ['How long everybody waits for a player who is gone', 'How long a player who is gone has to come back'] as const

/** The usual and the three values, for all to see. The host can change them. */
function waitChoice(change: (wait: Waiting | null) => void): { element: HTMLElement; show(wait: Waiting, players: number, isHost: boolean, isHosted: boolean): void } {
  const element = document.createElement('div')
  element.append('Waiting')
  const choice = (title: string, ...options: Option[]): HTMLSelectElement => {
    const select = document.createElement('select')
    select.title = select.ariaLabel = title
    select.append(...options.map(([text, value]) => new Option(text, value)))
    element.append(select)
    return select
  }
  const spans = (...seconds: number[]): Option[] => seconds.map(count => [spanOf(count), String(count)])
  const sets = choice(WAITS[0], ['Usual', 'usual'], ['Own', 'own'])
  const each = choice('At most so long each time', ...spans(2, 5, 10, 20, 30, 60, 120, 300))
  const inAll = choice('At most so long for one player in the whole match', ...spans(30, 60, 180, 300, 600, 1800))
  const then = choice('What becomes of his army then', ...THEN.map((name): Option => [THEN_WORDS[name], name]))
  sets.lastElementChild!.toggleAttribute('hidden', true)
  const goesOn = Object.assign(document.createElement('small'), { textContent: 'The match goes on meanwhile.' })
  element.append(goesOn)
  let usual = usualWaiting(0)
  const unanswered = new Unanswered(isSameWaiting)
  const show = (wait: Waiting): void => {
    sets.value = isSameWaiting(wait, usual) ? 'usual' : 'own'
    each.value = String(wait.each)
    inAll.value = String(wait.inAll)
    then.value = wait.then
  }
  // It is shown at once: the next choice may come before the relay has answered.
  const choose = (wait: Waiting): void => {
    unanswered.choose(wait, performance.now())
    show(wait)
    change(sets.value === 'usual' ? null : wait)
  }
  sets.addEventListener('change', () => choose(usual))
  for (const select of [each, inAll, then]) select.addEventListener('change', () => choose({ each: Number(each.value), inAll: Number(inAll.value), then: THEN[then.selectedIndex]! }))
  return {
    element,
    show(wait, players, isHost, isHosted) {
      usual = usualWaiting(players, isHosted)
      goesOn.hidden = !isHosted || players <= USUAL_SLOTS
      sets.title = sets.ariaLabel = WAITS[goesOn.hidden ? 0 : 1]
      show(unanswered.shown(wait, performance.now()))
      for (const select of [sets, each, inAll, then]) select.disabled = !isHost
    },
  }
}

/** Whoever hosts plays at an address of his own machine, which is good for nobody else, and the server knows the right one (tools/host/server.ts). */
export async function linkForOthers(): Promise<string> {
  const { origin, hostname, search, hash } = location
  const answer = hostname === 'localhost' && await fetch(new URL('link.txt', import.meta.url))
  return `${answer && answer.ok ? await answer.text() : isAtSecond ? SECOND : NAME || origin}/${codeOfLink()}${wordForOthers(new URLSearchParams(search))}${hash}`
}

const WHY: Readonly<Record<Gone['why'], string>> = { gone: 'is gone', behind: 'is catching up', loading: 'is still loading' }
/** More have no room there. */
const GONE_SHOWN = 4

/** At the upper edge of the picture, where it hides nothing of the fight, and only its button takes a click. */
function goneLines(vote: (slot: number) => void, answer: (id: number, is: boolean) => void, comesBack: () => void): { element: HTMLElement; show(now: Pick<InRoom, 'gone' | 'isOut' | 'waits' | 'asking'>): void } {
  const element = document.createElement('div')
  element.className = 'gone'
  element.role = 'status'
  element.hidden = true
  for (const kind of ['mousedown', 'wheel'] as const) element.addEventListener(kind, event => event.stopPropagation())
  const waiting = Object.assign(document.createElement('div'), { innerHTML: '<span></span><bdi></bdi><span></span>' })
  const out = document.createElement('div')
  out.append('The match goes on without this page.', button('Back into the match', comesBack))
  let shown = ''
  return {
    element,
    show({ gone, isOut, waits, asking }) {
      element.hidden = gone.length === 0 && !isOut && !waits && asking.length === 0
      waits?.forEach((text, i) => (waiting.children[i]!.textContent = text))
      const texts = gone.slice(0, GONE_SHOWN).map(({ name, why, time, votes, of }) => [name, ` ${WHY[why]}. ${time}.${votes > 0 ? ` ${votes} of ${of} want to go on.` : ''}`] as const)
      const now = JSON.stringify([texts, gone.map(({ slot, canVote }) => [slot, canVote]), isOut, waits !== null, asking])
      if (now === shown) return
      shown = now
      // A button that somebody is about to press stays the same one while the seconds run.
      const before = new Map([...element.children].map(line => [(line as HTMLElement).dataset.slot, line as HTMLElement]))
      const questions = asking.map(({ id, name, isSameHouse }) => {
        const key = `asks ${id}`, known = before.get(key)
        if (known) return known
        const line = Object.assign(document.createElement('div'), { innerHTML: '<bdi></bdi><span></span>' })
        line.dataset.slot = key
        line.children[0]!.textContent = name
        line.children[1]!.textContent = ` wants to come back, with another computer or browser.${isSameHouse ? ' Same address as before.' : ''}`
        line.append(button(`Yes, that is ${name}`, () => answer(id, true)), button('No', () => answer(id, false)))
        return line
      })
      element.replaceChildren(...(isOut ? [out] : []), ...questions, ...(waits && !isOut ? [waiting] : []), ...texts.map(([name, text], i) => {
        const { slot, canVote } = gone[i]!
        const line = before.get(String(slot)) ?? Object.assign(document.createElement('div'), { innerHTML: '<bdi></bdi><span></span>' })
        line.dataset.slot = String(slot)
        line.children[0]!.textContent = name
        line.children[1]!.textContent = text
        if (canVote !== line.children.length > 2) canVote ? line.append(button(`Go on without ${name}`, () => vote(slot))) : line.children[2]!.remove()
        return line
      }), ...(gone.length > GONE_SHOWN ? [`and ${gone.length - GONE_SHOWN} more`] : []))
    },
  }
}

/** For whoever streams the match: an address for his streaming program, which shows who leads and where the armies are, without the game (docs/streaming.md), and how late. */
function streamChoice(link: Link, canvas: HTMLElement): { element: HTMLElement; show(is: boolean, code: string, least: number): void } {
  const element = document.createElement('div'), late = document.createElement('select')
  late.title = late.ariaLabel = 'Stream window'
  late.append(...[0, 60, LATE, 300, 600].map(seconds => new Option(seconds === 0 ? 'Live' : `${seconds / 60} min late`, String(seconds))))
  late.value = String(LATE)
  let code = '', answer: ((address: string) => void) | null = null
  late.addEventListener('change', () => {
    if (isThere) link.send('stream', Number(late.value))
    canvas.focus()
  })
  /** There is an address already. */
  let isThere = false
  link.on<{ key: string; late: number }>('stream', stream => {
    isThere = true
    late.value = String(stream.late)
    answer?.(`${isAtSecond ? SECOND : location.origin}/${code.slice(0, 2)}/stream#${code}.${stream.key}`)
    answer = null
  })
  const copy = button('Copy link', async () => {
    const address = new Promise<string>(resolve => (answer = resolve))
    link.send('stream', Number(late.value))
    await copyText(address)
    copy.textContent = 'Copied'
    setTimeout(() => (copy.textContent = 'Copy link'), 2000)
    canvas.focus()
  })
  copy.title = 'For your streaming program. It shows the whole map. Give it to nobody.'
  element.append('Stream window', late, copy)
  return {
    element,
    show(is, now, least) {
      if (now !== code) isThere = false
      code = now
      element.hidden = !is
      for (const option of late.options) option.hidden = option.disabled = Number(option.value) < least
      if (Number(late.value) < least) late.value = String(least)
    },
  }
}

/** Beside the window: the link of the room, which is the address of this page as long as the player is in it, and how far his line is. Below the picture a bar as long as he has to catch up. */
export function watchRoom(link: Link, canvas: HTMLElement, corner: HTMLElement, { plate, say }: More, rules: Rules, isGenerals: boolean, comesBack: () => void): Room {
  const copy = button('Copy link', async () => {
    await copyText(linkForOthers())
    copy.textContent = 'Copied'
    setTimeout(() => (copy.textContent = 'Copy link'), 2000)
    canvas.focus()
  })
  const own = button('Copy my own link', async () => {
    await copyText(Promise.all([linkForOthers(), token!]).then(([address, hex]) => `${address}${address.includes('#') ? '&' : '#'}seat=${hex}`))
    own.textContent = 'Copied'
    setTimeout(() => (own.textContent = 'Copy my own link'), 2000)
    canvas.focus()
  })
  own.title = 'Opens your own place on another computer. Give it to nobody.'
  own.hidden = true
  const watch = document.createElement('select')
  watch.append(...[0, 60, LATE].map(seconds => new Option(seconds === 0 ? 'Live' : `${seconds / 60} min late`, String(seconds))), new Option('Off', OFF))
  watch.addEventListener('change', () => {
    link.send('watch', watch.value === OFF ? null : Number(watch.value))
    canvas.focus()
  })
  const watching = document.createElement('div')
  watching.append('Watching', watch)
  const box = document.createElement('input')
  box.type = 'checkbox'
  const online = document.createElement('label')
  online.append(box, 'Online')
  box.addEventListener('change', () => {
    link.send('online', box.checked)
    canvas.focus()
  })
  const shield = document.createElement('input'), isOwnMachine = document.querySelector<HTMLMetaElement>('meta[name=machines]')?.content === 'own'
  shield.type = 'checkbox'
  const hosted = document.createElement('div')
  hosted.className = 'shield'
  const name = document.createElement('label')
  name.append(shield, ANTI_MAPHACK_WORDS[0])
  const line = document.createElement('small'), standsBy = document.createElement('small')
  const runs = Object.assign(document.createElement('span'), { innerHTML: '<span></span><bdi></bdi><span></span>' })
  const both = document.createElement('div')
  both.append(line, standsBy)
  hosted.append(name, runs, both)
  shield.addEventListener('change', () => {
    link.send('anti-maphack', shield.checked)
    canvas.focus()
  })
  const distance = document.createElement('span')
  const bar = document.createElement('progress')
  const slow = document.createElement('span')
  slow.className = 'slow'
  slow.textContent = 'Your computer is too slow. Close other programs.'
  const moved = document.createElement('span')
  moved.className = 'slow'
  moved.hidden = true
  moved.append('The first server is gone. New guests need another link.', button('Copy it', async () => {
    await copyText(linkForOthers())
    moved.hidden = true
    canvas.focus()
  }))
  const without = document.createElement('span')
  without.className = 'own'
  const notReady = document.createElement('span')
  notReady.className = 'slow'
  notReady.append('', button('Start without them', () => {
    link.send('start without')
    canvas.focus()
  }))
  const wait = waitChoice(chosen => {
    link.send('wait', chosen)
    canvas.focus()
  })
  const cup = document.createElement('input')
  cup.type = 'checkbox'
  const tournament = document.createElement('label')
  tournament.append(cup, 'Tournament')
  cup.addEventListener('change', () => {
    rules.choose(cup.checked ? rules.now!.proRules || usualProRules(isGenerals) : '')
    link.send('wait', cup.checked ? TOURNAMENT : null)
    link.send('watch', cup.checked ? LATE : 0)
    canvas.focus()
  })
  // In a room for more it stands in the list (manyroom.ts).
  const count = document.createElement('select'), counts = document.createElement('div')
  count.append(...COUNTS.map(it => new Option(String(it), String(it))))
  count.title = count.ariaLabel = 'Players'
  counts.append('Players', count)
  count.addEventListener('change', () => {
    link.send('many room', { kind: 'count', count: Number(count.value) } satisfies Wish)
    canvas.focus()
  })
  const people = watchPeople(link, canvas)
  const back = sureButton(() => {
    link.send('back')
    canvas.focus()
  })
  back.element.hidden = true
  const gone = goneLines(slot => {
    link.send('without', slot)
    canvas.focus()
  }, (id, is) => {
    link.send('answer', { id, is })
    canvas.focus()
  }, comesBack)
  canvas.after(gone.element)
  /** In the game they stand where the Escape menu brings them up. */
  const menu = document.createElement('span')
  menu.className = 'links'
  const streaming = streamChoice(link, canvas)
  const over = sureButton(() => {
    link.send('end')
    canvas.focus()
  }, 'End match')
  over.element.hidden = true
  menu.append(back.element, over.element)
  const save = button('Save this battle', () => {
    save.textContent = 'Saving'
    save.disabled = true
    link.send('save battle')
    setTimeout(() => saves('Save this battle'), SAVES) // Should it never come.
    canvas.focus()
  })
  save.title = 'Everybody can go on with it another day. Whoever has the file could read in it what each side has, so where a server runs the match you get it three minutes later, or when the match is over.'
  save.hidden = true
  const saves = (text: string): void => {
    save.textContent = text
    save.disabled = text !== 'Save this battle'
  }
  link.on<{ bytes: Uint8Array; seconds: number }>('battle', ({ bytes, seconds }) => {
    saveFile(nameOfBattle(seconds), new Blob([bytes as Uint8Array<ArrayBuffer>]))
    saves('Saved')
    setTimeout(() => saves('Save this battle'), 2000)
  })
  const file = Object.assign(document.createElement('input'), { type: 'file' })
  file.addEventListener('change', async () => {
    const [chosen] = file.files ?? []
    file.value = ''
    if (chosen) link.send('open battle', new Uint8Array(await chosen.arrayBuffer()))
    canvas.focus()
  })
  const open = button('Go on with a saved battle', () => file.click())
  const ofBattle = document.createElement('span')
  ofBattle.className = 'slow'
  ofBattle.append('', button('Play another one', () => {
    link.send('no battle')
    canvas.focus()
  }))
  const late = document.createElement('select')
  late.append(...[0, 60, LATE].map(seconds => new Option(seconds === 0 ? 'Live' : `${seconds / 60} min late`, String(seconds))))
  late.addEventListener('change', () => {
    link.send('look on', Number(late.value))
    canvas.focus()
  })
  const lookingOn = document.createElement('label')
  lookingOn.append('Watching', late)
  lookingOn.hidden = true
  const hides = document.createElement('input')
  hides.type = 'checkbox'
  hides.checked = isHiding()
  const hide = document.createElement('label')
  hide.append(hides, 'Hide link')
  hides.addEventListener('change', () => {
    const code = codeOfLink()
    ofBrowser.set(HIDES, hides.checked ? 'yes' : null)
    setLink(code)
    canvas.focus()
  })
  hide.hidden = true
  copy.hidden = distance.hidden = bar.hidden = watching.hidden = slow.hidden = without.hidden = notReady.hidden = wait.element.hidden = online.hidden = tournament.hidden = hosted.hidden = counts.hidden = open.hidden = ofBattle.hidden = true
  plate.prepend(tournament)
  menu.append(save)
  plate.append(counts, wait.element, watching, hide, own, open, streaming.element)
  corner.lastElementChild!.before(hosted, online, distance, copy, people.element, moved, ofBattle, slow, without, notReady, lookingOn)
  canvas.after(bar)

  let now: InRoom = { code: '', isBeside: false, isAtSecond: false, isPlaying: false, delay: 0, behind: null, watch: 0, wait: null, players: 0, isHost: false, hasPlace: false, notReady: [], canEnd: false, isListed: null, isHosted: null, runs: null, could: null, isMany: false, isCrew: false, canHaveMany: false, isOut: false, waits: null, gone: [], asking: [], battle: null, isSlow: false, without: '', back: null, isDown: false, canLookOn: false, isLate: 0, leastLate: 0 }
  const showTournament = (): void => {
    wait.element.hidden ||= now.isCrew
    tournament.hidden = wait.element.hidden || rules.now === null
    cup.checked = rules.now !== null && rules.now.proRules !== '' && now.wait !== null && isSameWaiting(now.wait, TOURNAMENT) && now.watch === LATE
    cup.disabled = !now.isHost || !rules.canChange
    say('waiting', now.isCrew ? '' : cup.checked ? 'Tournament' : now.wait === null || isSameWaiting(now.wait, usualWaiting(now.players, now.isHosted === true)) ? '' : `Wait ${spanOf(now.wait.each)}, then ${THEN_WORDS[now.wait.then]}`)
    say('watching', cup.checked || now.wait === null || now.watch === 0 ? '' : `Watching ${watch.selectedOptions[0]!.text}`)
  }
  rules.onChange = showTournament
  link.on<InRoom>('room', async said => {
    const { code } = now
    slow.hidden = !said.isSlow
    isAtSecond = said.isAtSecond
    if (said.isHost && !said.isBeside) void sayPass(said.code, ownWord)
    if (said.isHost && isAtSecond !== now.isAtSecond) moved.hidden = !isAtSecond
    without.hidden = said.without === ''
    without.textContent = said.without
    now = said
    copy.hidden = distance.hidden = watching.hidden = wait.element.hidden = hide.hidden = own.hidden = now.code === '' || now.isPlaying
    if (now.isPlaying) menu.prepend(people.element)
    else copy.after(people.element)
    own.hidden ||= now.isBeside
    counts.hidden = !now.canHaveMany
    count.value = String(USUAL_SLOTS)
    back.element.hidden = now.back === null
    back.name(`Back to ${now.back}`)
    over.element.hidden = !now.canEnd
    save.hidden = !now.canEnd || now.back === null || now.back === '0:00'
    open.hidden = now.code === '' || now.isPlaying || now.isBeside || !now.isHost
    ofBattle.hidden = now.battle === null || now.isPlaying
    ofBattle.lastElementChild!.toggleAttribute('hidden', !now.isHost)
    if (now.battle) ofBattle.firstChild!.nodeValue = `A saved battle goes on from ${now.battle.time}. ${now.battle.missing.length === 0 ? 'All are here.' : `Not here: ${some(now.battle.missing, MOST_MISSING)}. ${now.isCrew ? 'The others go on without them.' : `${now.battle.missing.length === 1 ? 'A computer plays' : 'Computers play'} for them.`}`} `
    // After a game it is rarely needed, and when everything has fallen down nobody looks for a menu.
    if (now.isPlaying && now.isDown) without.before(back.element)
    else (now.isPlaying ? menu : plate).append(back.element)
    // Only where a machine plays there is somebody who knows all of it and can tell it.
    // It shows the whole map: whoever plays himself gets it late, and nobody sooner than those who watch. The relay sees to it.
    streaming.show(now.isHost && !now.isBeside && now.isHosted === true, now.code, Math.max(now.watch ?? LATE, now.hasPlace ? LATE : 0))
    if (streaming.element.parentElement !== (now.isPlaying ? menu : plate)) (now.isPlaying ? menu : plate).append(streaming.element)
    lookingOn.hidden = !now.canLookOn
    for (const option of late.options) option.hidden = option.disabled = Number(option.value) < now.leastLate
    late.value = String(now.isLate)
    late.disabled = now.isHosted === true // One delay for all: the machine has it.
    online.hidden = copy.hidden || now.isListed === null
    hosted.hidden = copy.hidden || (now.isHosted === null && !now.runs)
    name.hidden = now.runs !== null && now.isMany
    runs.hidden = now.runs === null
    if (now.runs) {
      const [before, behind] = RUNS_ON[now.runs.on]
      for (const [i, text] of [before, now.runs.name, behind].entries()) runs.children[i]!.textContent = text
    }
    line.hidden = now.runs ? !now.runs.plays : !now.isHosted
    line.textContent = ANTI_MAPHACK_WORDS[now.runs || (now.could ? now.could.plays : isOwnMachine) ? 2 : 1]
    standsBy.hidden = !now.runs?.standsBy
    standsBy.textContent = now.runs?.standsBy ? standsByWords(now.runs.standsBy) : ''
    shield.checked = now.isHosted === true
    shield.disabled = !now.isHost
    box.checked = now.isListed === true
    box.disabled = !now.isHost
    if (now.wait) wait.show(now.wait, now.players, now.isHost, now.isHosted === true)
    watch.value = String(now.watch ?? OFF)
    showTournament()
    watch.disabled = !now.isHost
    distance.textContent = `${now.delay} ms`
    gone.show(now)
    notReady.hidden = now.notReady.length === 0
    notReady.firstChild!.nodeValue = `Not ready: ${some(now.notReady, 1)}. `
    notReady.title = now.notReady.join(', ')
    bar.hidden = now.behind === null
    if (now.behind) Object.assign(bar, { max: now.behind.all, value: now.behind.have })
    if (now.isMany) ofBrowser.set(MANY, now.code)
    else if (!now.isBeside && now.code !== '' && ofBrowser.get(MANY) === now.code) ofBrowser.set(MANY, null)
    if (now.code === code) return
    setLink(now.code, now.code !== '' && isGenerals ? '#generals' : '')
    ofTab.set('room', now.code)
    ofBrowser.set(LAST, now.code === '' ? null : `${now.code}${isGenerals ? '#generals' : ''}`)
    if (now.code === '') return
    const seat: Seat = [now.code, await token!]
    keepSeat(...seat)
  })
  return {
    get delay() {
      return now.isPlaying ? now.delay : null
    },
    menu,
    end(isFault) {
      bar.remove()
      gone.element.remove()
      people.end()
      // Whoever goes back, or tries once more when the game has not even begun, needs the link.
      if (isFault && codeOfLink() !== '') return now.code !== ''
      ofTab.set('room', null)
      forgetLastRoom()
      if (RELAY) setLink('', '')
      return false
    },
  }
}
