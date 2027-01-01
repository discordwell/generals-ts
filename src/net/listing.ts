// The list of the open rooms, for whoever looks for one. It has lines of its own beside those of the rooms, one for each who looks: all of it once, and then what has changed, the same bytes for all of them.
// Nobody's address is in it: only what people have chosen themselves, and the checksums of the host's files. looker.ts is the other end.

import type { Single } from './abreast.ts'
import { blob, flag, fromBytes, list, Malformed, oneOf, parts, record, text, toBytes, uint, upTo } from './bytes.ts'
import { ANTI_MAPHACK, CREW, LISTED, MOST, SLOTS, type Values } from './protocol.ts'

/** Both sides have to have the same. It goes up with each change of what they say to each other here. */
export const LISTING = 6

/** The game's values, and that of the host's machine, that everybody may see. The program is no question: a relay has only rooms of the one that it hands out. */
export const SHOWN = [LISTED, 'map', 'rules', 'pro', 'balance', 'pack', ANTI_MAPHACK, CREW] as const
export const SHOWN_OF_HOST = 'files'
const NAMES = [...SHOWN, SHOWN_OF_HOST]

export interface Listed {
  code: string
  /** Of its host. */
  name: string
  hasBegun: boolean
  /** Whoever finds no place, or comes when the game has begun. */
  canWatch: boolean
  /** So many can play, and so many of these places are taken, by computer players too. */
  places: number
  taken: number
  players: string[]
  values: Values
}

/** So many rooms are in the list, the oldest. */
const ROOMS = 500
/** Of a map the folder and the file, which any stranger can have named. */
const LONGEST = 200
const value = text(MOST.value)
/** Nothing that cannot be seen, and nothing that begins a line. */
const visible = (text: string): string => text.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ')
const listed = record({
  code: text(MOST.name), name: text(MOST.player), hasBegun: flag, canWatch: flag, places: upTo(SLOTS), taken: upTo(SLOTS), players: list(text(MOST.player), SLOTS),
  values: {
    write(to, values: Values) {
      for (const name of NAMES) value.write(to, visible(values.get(name) ?? '').slice(0, name === 'pro' ? MOST.value : LONGEST))
    },
    read: from => new Map(NAMES.map(name => [name, value.read(from)])),
  },
})
export const readListed = (bytes: Uint8Array): Listed => fromBytes(listed, bytes)

/** From whoever looks. The first one opens the list, and each is answered at once, so he knows how far away it is. */
export const upLook = record({ version: uint, id: uint })
export const downLook = parts({
  closed: oneOf('version', 'busy'),
  pong: uint,
  news: record({
    /** What was there before is no more. */
    isAll: flag,
    gone: list(text(MOST.name), ROOMS),
    rooms: list(blob(0x4000), ROOMS),
  }),
})

/** Milliseconds from one look at the rooms to the next, and what each who looks adds to it: many of them hear of several changes at once. */
const EACH = 1000
const EACH_LOOKER = 3
/** Whoever asks more often gets no answer. */
const OFTEN = 100
/** So many may look from one address. */
const LOOKERS = 120

/** A room and its bytes, as text for those who can send only that from one process to another. */
export type Told = [code: string, bytes: string]
const isSame = (a: Uint8Array | undefined, b: Uint8Array): boolean => a === b || (a?.length === b.length && b.every((byte, at) => byte === a[at]))

/** The relay's end. */
export class Listing {
  private readonly rooms: () => Listed[]
  private readonly tell: ((own: Told[]) => void) | null
  /** Those of this process, and of others that hand out the same program. */
  private own = new Map<string, Uint8Array>()
  private readonly others = new Map<string, Map<string, Uint8Array>>()
  /** Rooms mostly stay as they were. */
  private readonly bytes = new WeakMap<Listed, Uint8Array>()
  /** What all who look have been told. */
  private shown = new Map<string, Uint8Array>()
  private readonly lookers = new Map<Single, { address: string; askedAt: number }>()
  private next: number = -Infinity

  /** `tell` hears of each change of the rooms of this process. */
  constructor(rooms: () => Listed[], tell: ((own: Told[]) => void) | null = null) {
    this.rooms = rooms
    this.tell = tell
  }
  get count(): number {
    return this.lookers.size
  }

  open(line: Single, address: string): void {
    if ([...this.lookers.values()].filter(looker => looker.address === address).length >= LOOKERS) return this.refuse(line, 'busy')
    this.lookers.set(line, { address, askedAt: -Infinity })
  }
  close(line: Single): void {
    this.lookers.delete(line)
  }
  private refuse(line: Single, closed: 'version' | 'busy'): void {
    line.send(toBytes(downLook, { closed }))
    line.close()
    this.lookers.delete(line)
  }
  receive(line: Single, bytes: Uint8Array, now: number): void {
    const looker = this.lookers.get(line)
    if (!looker) return
    try {
      const { version, id } = fromBytes(upLook, bytes)
      if (version !== LISTING) return this.refuse(line, 'version')
      const isFirst = looker.askedAt === -Infinity
      if (now - looker.askedAt < OFTEN) return
      if (isFirst) this.step(now)
      looker.askedAt = now
      line.send(toBytes(downLook, { pong: id, ...(isFirst && { news: { isAll: true, gone: [], rooms: [...this.shown.values()] } }) }))
    } catch (error) {
      if (!(error instanceof Malformed)) throw error
      line.close()
      this.lookers.delete(line)
    }
  }
  /** The rooms of another process. None when it has ended. */
  hear(from: string, rooms: Told[]): void {
    this.others.set(from, new Map(rooms.map(([code, bytes]) => [code, Uint8Array.from(bytes, letter => letter.charCodeAt(0))])))
  }

  private bytesOf(room: Listed): Uint8Array {
    const bytes = this.bytes.get(room) ?? toBytes(listed, room)
    this.bytes.set(room, bytes)
    return bytes
  }

  /** Now and then. It looks at the rooms only when somebody looks at them. */
  step(now: number): void {
    if (now < this.next || (this.lookers.size === 0 && !this.tell)) return
    this.next = now + Math.max(EACH, this.lookers.size * EACH_LOOKER)
    const own = new Map(this.rooms().map(room => [room.code, this.bytesOf(room)]))
    if (this.tell && (own.size !== this.own.size || [...own].some(([code, bytes]) => !isSame(this.own.get(code), bytes)))) this.tell([...own].map(([code, bytes]) => [code, String.fromCharCode(...bytes)]))
    this.own = own
    const shown = new Map([own, ...this.others.values()].flatMap(rooms => [...rooms]).slice(0, ROOMS))
    const rooms = [...shown].filter(([code, bytes]) => !isSame(this.shown.get(code), bytes)).map(([, bytes]) => bytes)
    const gone = [...this.shown.keys()].filter(code => !shown.has(code))
    this.shown = shown
    if (rooms.length + gone.length === 0) return
    const news = toBytes(downLook, { news: { isAll: false, gone, rooms } })
    for (const [line, { askedAt }] of this.lookers) if (askedAt !== -Infinity) line.send(news)
  }
}
