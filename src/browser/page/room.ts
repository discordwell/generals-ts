// What the page has to do with a room at the relay: its link, and who this player is there. The room itself is the engine's (src/engine/room.ts), and its line runs in the worker.

import type { Link } from '../link.ts'
import { button } from './fault.ts'

/** Whether whoever hands out this page has a relay beside it. */
declare const RELAY: boolean

/** What the worker needs for its line. */
export interface Rooms {
  address: string
  /** Of the link with which this page was opened, or ''. */
  code: string
  /** With it a player comes back to his place, also from another page. */
  token: Uint8Array
}

/** The link of a room is the address of the page with the code of the room behind it, and #generals for one of the first game. */
export const codeOfLink = (): string => (RELAY ? location.pathname.slice(1) : '')
export const isLinkToGenerals = (): boolean => location.hash === '#generals'

const LOCK = 'generals-ts seat '
const SEATS = 'seats'
/** So many rooms are remembered. */
const KEPT = 20

type Seat = [code: string, token: string]
function seats(): Seat[] {
  try {
    return JSON.parse(localStorage.getItem(SEATS) ?? '[]') as Seat[]
  } catch {
    return []
  }
}

/** Holds a token for as long as the page is there. Two tabs of a browser are two players. */
const hold = (token: string): Promise<boolean> => new Promise(resolve => void navigator.locks.request(LOCK + token, { ifAvailable: true }, lock => {
  resolve(lock !== null)
  return lock === null ? undefined : new Promise(() => {})
}))

/** The token with which this browser was in the room before, unless another tab of it is there with that one. A page that is loaded again gets its own. */
async function tokenFor(code: string): Promise<string> {
  const mine = sessionStorage.getItem('seat')
  const known = seats().filter(([of]) => code !== '' && of === code).map(([, token]) => token)
  for (const token of [...known.filter(token => token === mine), ...known]) if (await hold(token)) return token
  const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
  await hold(token)
  return token
}

let token: Promise<string> | null = null
/** Null on a page without a relay. */
export async function openRooms(): Promise<Rooms | null> {
  if (!RELAY) return null
  const code = codeOfLink()
  const hex = await (token ??= tokenFor(code))
  sessionStorage.setItem('seat', hex)
  return { address: new URL('line', import.meta.url).href.replace(/^http/, 'ws'), code, token: Uint8Array.from(hex.match(/../g)!, byte => parseInt(byte, 16)) }
}

/** What the worker says of the room: its code, or '' outside, and whether a game runs. */
export interface InRoom {
  code: string
  isPlaying: boolean
}

/** Beside the window: the link of the room, which is the address of this page as long as the player is in it. */
export function watchRoom(link: Link, canvas: HTMLElement, isGenerals: boolean): { end(): void } {
  const copy = button('Copy link', async () => {
    await navigator.clipboard.writeText(location.href)
    copy.textContent = 'Copied'
    setTimeout(() => (copy.textContent = 'Copy link'), 2000)
    canvas.focus()
  })
  const corner = document.createElement('div')
  corner.className = 'fault'
  corner.hidden = true
  corner.append(copy)
  canvas.after(corner)
  for (const kind of ['mousedown', 'wheel'] as const) corner.addEventListener(kind, event => event.stopPropagation())

  const leave = (): void => history.replaceState(null, '', new URL('/', location.href))
  link.on<InRoom>('room', async ({ code, isPlaying }) => {
    corner.hidden = code === '' || isPlaying
    if (code === '') return leave()
    history.replaceState(null, '', new URL(`/${code}${isGenerals ? '#generals' : ''}`, location.href))
    const seat: Seat = [code, await token!]
    localStorage.setItem(SEATS, JSON.stringify([seat, ...seats().filter(([, token]) => token !== seat[1])].slice(0, KEPT)))
  })
  return {
    end() {
      corner.remove()
      if (RELAY) leave()
    },
  }
}
