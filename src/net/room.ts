// A room of the relay: who is in it, what they have chosen, and what goes to each of them. It knows no sockets, no time of its own and nothing of what is played.

import { fromBytes, joined, Malformed, toBytes, toHex, withLength } from './bytes.ts'
import { BATTLE, type Battle, fileOfBattle, fromFile, toFile } from './battle.ts'
import { Claims, type Answer } from './claims.ts'
import { Countdown, type Neighbours, NEXT, sameIn, startsIn } from './beside.ts'
import { blocksOf, type Differing, Game, type View } from './game.ts'
import { GoesOver } from './goesover.ts'
import { Handover } from './handover.ts'
import type { FrameChange } from './line.ts'
import { type Listed, SHOWN, SHOWN_OF_HOST } from './listing.ts'
import { closeWith, type Connection, emptySeat, LINE_EACH, LINES, Member } from './member.ts'
import { isSame, News } from './news.ts'
import { type KeptRoom, keptRoom, type Shelf, toEntry } from './shelf.ts'
import type { Referees } from './referee.ts'
import { type Free, isOwnMap, type Machines, type Match, type Purpose, settingsOf, type Ticketed, WATCHES as WATCHES_MATCH } from './machines.ts'
import { ANTI_MAPHACK, ARMIES, type Army, CREW, LATECOMERS, downLetter, downPacket, FACTS, FIXED, type Frames, FRAMES_PER_SECOND, GAME, type Held, type Hello, isFinal, isSameWaiting, isStopped, letsLatecomersPlay, LISTED, type Main, MOST, PASS, OTHER_GAME, PLACES, type Room, room as roomField, roomFor, ROOM_ON_MAP, type Seat, SLOTS, slotsIn, SOLE, STARTS, STATES, STOPS, stopsWith, type UpLetter, upLetter, type UpPacket, USUAL_SLOTS, usualWaiting, type Values, type Waiting, WATCHERS, WATCHING } from './protocol.ts'
import { ALL, COULD_RUN, GOES_OVER, NOBODY, RUNS, SERVER, STANDS_BY, THINKERS, wantsOne } from './runs.ts'
import { Results } from './results.ts'
import { beginning, Memory, Saves } from './saves.ts'
import { cleanLine, cleanName, looks, withoutCode } from './words.ts'
import type { Streamed } from './streaming.ts'
import { HEAD } from './streams.ts'

const PERIOD = 1000 / FRAMES_PER_SECOND
const PACKETS_AT_ONCE = 32
/** So many frames go together to those who watch: a moment later is no matter to them. */
const WATCHES = 10
const WATCHES_BADLY = 3
/** Milliseconds after which something is answered when nothing else goes there. */
const ANSWERS = 100
/** The relay's clock is not even to the millisecond. */
const EARLY = 5
/** Milliseconds from telling what has changed in the room to the next time, and so many more for each who is there. */
const NEWS = 100
const NEWS_OF_EACH = 6
/** Milliseconds by which somebody's delay has to change before the others hear of it, and until they do. */
const UNSTEADY = 15
const NEWS_OF_LINES = 5000
/** After so many milliseconds without a connection a place in the room is free again, but not in a running game. */
const FORGOTTEN = 60_000
/** Of so many whose places are free again the ends of the streams are kept: their pages may still be there, and go on with them. */
const ABSENT = 8
/** After so many another one is the host, until he is back. */
const AWAY = 10_000
/** All names and values of a seat and of the game, in bytes. All seats together have to fit into one letter. */
const SEAT_VALUES = 1000
const GAME_VALUES = 16000
const sizeOf = (values: Values): number => [...values].reduce((sum, [name, value]) => sum + (name.length + value.length) * 3, 0)
/** What somebody who is not the host chooses, and whether he is ready, goes to all: some at once, and then four a second. So does what is written down at once while a match runs. */
const CHOICE = 12_000
/** What a letter costs beside its bytes: more, when all others get something for it, or he himself the whole game anew. So nobody can give more than 60 orders a second for long. */
const COSTS: { readonly [K in UpLetter['kind']]?: number } = { mute: CHOICE, pause: CHOICE, late: 24_000, chat: 2000, rename: 16_000, move: 16_000, slots: 4000, slot: 4000, fill: 16_000, watch: 4000, wait: 4000, lock: 4000, renew: 48_000, aside: 48_000, take: 24_000, stream: 4000, armies: 2000, counts: 1000, want: 4000, order: 700 }
/** Each byte of an order goes to everybody. Where more than so many are in the room it costs so many times more, so that one who gives as much as he can never takes more than some 3 Mbit a second of a host's line. People give less than a kilobyte. */
const HEARERS = 8
const CHEAP = 100
/** So many milliseconds lie between two words about somebody's mouse. */
const POINTS = 60
/** What changes all the time and is kept too, such as how long somebody has been gone, is kept again after so many milliseconds. */
const KEEPS = 5000
/** When the disk was full, or something else has failed, all of it is tried again after so many. */
const KEEPS_AGAIN = 30_000
/** After a power cut the others have so long to come back and say whether they have the same of the game: their pages knock every three seconds. */
const SURE = 5000
/** So long no machine may say that it plays the match of this room until it is given up. The second one needs some seconds to go on with it. When both are gone it can go on at a new one (tools/evening-side.ts replace), which takes some minutes, and until
 * then the host can end it. Beside a large match nobody waits for that. */
const UNHEARD = 20 * 60_000
const UNHEARD_BESIDE = 60_000
/** For so long a machine is told again and again that somebody has another ticket: it may have died with the first word, and the other one goes on. */
const MOVES = 30_000
/** Whoever was sent away so often does not come again. */
const SENT_AWAY = 2
/** Nor does anybody new from an address where it was so often, also when others from there are in the room: they may all be his. */
const SENT_AWAY_OF_HOUSE = 3 * SENT_AWAY
/** A color, or a place on the map, in the only way in which it is written. Else two could have the same. */
const WHOLE = /^(?:0|[1-9]\d{0,2})$/
/** A line of a chat has so many letters, some more than fit into the window of the game. */
const LINE = 300
/** So many lines all together have those who come from one address to say at once. Whoever leaves and comes again and again has said them, and begins with none. */
const FIRST_LINES = 4 * LINES
/** When the one whose room it is has been gone for so long, whoever is the host can do in his place what cannot be taken back: send people away, and go back in the game. Before that a stranger shall not. */
const DEPUTY = 120_000
/** A room without a game is written down no more often than this, and as a whole when so much of it has come together. */
const KEEPS_ROOM = 2000
const KEPT_CHANGES = 1 << 20
/** So many codes that it had before lead to it still, for those who have a place here. */
const BEFORE = 20
/** When the engines of more than half have ended within so many frames of each other, it was the game and not a machine, and it would end there again. So it goes back by itself, but only so often: then the host has to look. */
const TOGETHER = 60
const FALLS = 3

/** What the relay or the host has settled for this room, and no battle that is opened in it. */
const OF_NOW = [LISTED, PASS, RUNS, STANDS_BY, COULD_RUN]
/** What belongs to a place of a battle that was saved, whoever sits there. */
const OF_PLACE = ['side', 'color', 'start', 'team']
const cutInPieces = (bytes: Uint8Array): Uint8Array[] => Array.from({ length: Math.ceil(bytes.length / MOST.piece) }, (_, i) => bytes.subarray(i * MOST.piece, (i + 1) * MOST.piece))

/** What somebody is called who has no name. */
const numbered = (place: number): string => `Player ${place + 1}`

/** After so many milliseconds a page that was on its way to a room beside this one has not come there. */
const ON_ITS_WAY = 60_000
/** Seconds by which the window of a stream is behind at least when whoever has its address plays himself, or nobody may watch the match. So long a host who plays himself waits for the file of a match that he has saved. */
const BLIND = 180
/** So many of those who have been told its address are remembered. */
const TOLD = 50

/** Milliseconds: a machine from which nothing has come for so long will not play the next match, and so long everybody has to read that another one does. */
const SILENT = 3000, READS = 2000

/** So many files of the host, a map, a balance set and a pack. */
const FILES = 3
/** Something that the host has alone, on its way to those who lack it: a map of his own, a balance set, or the pack that this is out of. */
interface File {
  name: string
  size: number
  have: number
  pieces: Uint8Array[]
  usedAt: number
}

/** Whose computer runs a match, as RUNS says it, and by his token whose has all of it too */
interface Runs { runs: string; standsBy: string | null }
const standsByOf = (on: Free): string | null => (typeof on === 'string' ? null : on.standsBy ?? null)
interface Played { name: string; tickets: Map<string, Uint8Array>; heardAt: number; host: string }

/** What whoever runs the relay may see of a room. */
export interface RoomNow {
  code: string
  phase: Room['phase']
  /** The games of a room are counted from 1. */
  game: number
  /** Of the running game. */
  seconds: number
  players: string[]
  watchers: string[]
  /** All of them, and those who can still come to play. */
  people: number
  /** With Anti-maphack: a machine plays, and everybody gets more than in any other room. */
  isPlayed: boolean
  /** Beside another one, for those who are out of its match. Its link leads nobody in. */
  isBeside: boolean
}

/** The same for whoever watches over an evening (tools/evening-side.ts), with what becomes of each. It goes to the door of the relay's own machine and nowhere else. */
export interface RoomSeen extends Pick<RoomNow, 'code' | 'phase' | 'game' | 'seconds' | 'isPlayed' | 'isBeside'> {
  /** So many people can play here. */
  places: number
  isLocked: boolean
  /** Why the clock stands still, where each page works the game out for itself. */
  held: Held['reason'] | null
  people: {
    place: number
    name: string
    isHost: boolean
    /** Or he plays in a room beside it. */
    isHere: boolean
    /** Milliseconds since his line has gone. 0: it is there. */
    away: number
    isReady: boolean
    loaded: number
    isOut: boolean
    delay: number
  }[]
}

/** What awaits somebody new with the link of a room: a place to play, or only to watch before or during a match, or the army of a computer in it, or none. */
export type Entry = 'open' | 'watch' | 'late' | 'take' | 'full' | 'locked' | 'none'
/** And somebody is missing in the match who was playing, whom the host can let in again by his name (claims.ts). */
export type Missing = 'missing' | ''

/** What a room needs of the relay beside what is given to all. */
export interface RoomOptions {
  games?: number
  shelf?: Shelf | null
  isStanding?: boolean
  /** Another code for it, which the relay knows from then on. Null: this relay gives none. */
  renew?: ((room: RelayRoom) => string) | null
  machines?: Machines | null
  /** One machine plays every match of more than eight (runs.ts). Else the host chooses it. */
  oneRuns?: boolean
  referees?: Referees | null
  /** For rooms beside this one. Null: there can be none. */
  neighbours?: Neighbours | null
  /** This one is beside that one. */
  main?: RelayRoom | null
}

export class RelayRoom {
  code: string
  /** The codes that it had before. */
  before: string[] = []
  members: Member[] = []
  private absent: Member[] = []
  /** The time of the frame that is open. */
  private next: number
  private readonly random: (size: number) => Uint8Array
  /** Those of the members, and the empty ones. */
  private slots: Seat[] = Array.from({ length: USUAL_SLOTS }, (_, place) => emptySeat(place))
  private host: number = 0
  private watch: number | null = 0
  /** What the host has chosen, or null as long as it is the usual. */
  private wait: Waiting | null = null
  private changes: number = 0
  private readonly sentAway: { token: string; address: string }[] = []
  private readonly values: Values = new Map()
  private seed: number = 0
  /** The last one, also when it is over. */
  private game: Game | null = null
  private handover: Handover | null = null
  private readonly referees: Referees | null
  /** The game that has been given a referee, or for which none was there. */
  private judged: Game | null = null
  /** Who has begun it, by his token, and at which place. */
  private began = new Map<string, number>()
  /** Who of them has come later, and behind which frame he took the army of a computer. */
  private came = new Map<string, number>()
  /** What the computers of the game with this number have, as the host's page has said it last */
  private counts: { game: number; armies: readonly Army[] } = { game: 0, armies: [] }
  /** Games before it, from which it goes on, had come so far. */
  private reached: number = 0
  /** So often it has gone back by itself, since the engines of most have ended. */
  private falls: number = 0
  private toldBack: number | null = null
  /** So many have been here. */
  private people: number = 0
  /** Whose the room is, when he has been gone for so long that his place is free again. */
  private owner: { token: string; goneAt: number } | null = null
  /** What some have of the game behind the place `at`, and this relay has not got, until it is sure how much of it is right. */
  private readonly rests = new Map<Member, { at: number; bytes: Uint8Array; blocks: readonly { end: number; isOwn: boolean }[]; until: number }>()
  /** Whose names the host has taken away, by their tokens. */
  private readonly nameless = new Set<string>()
  /** What is left of the first lines of each address. */
  private readonly firstLines = new Map<string, { may: number; at: number }>()
  private isLocked = false
  /** '' or the code of the first room, beside which this one is. */
  mainCode: string
  private readonly neighbours: Neighbours | null
  /** Its host wants rooms beside it. */
  private wantsBesides = true
  private readonly countdown = new Countdown()
  private toldMain = 'null'
  private lookedBesideAt = -Infinity
  /** The match that a machine plays for this room, and the ticket of each who was given one. */
  private played: Played | null = null
  /** The last one, also when it is over */
  private ticketed: Played | null = null
  /** These have another ticket there since a moment ago. */
  private moved: { was: Uint8Array; ticket: Uint8Array; until: number; at: number }[] = []
  /** The next match is this one, which was saved on another day. */
  private battle: Battle | null = null
  /** The host waits for what the machine gives of the match. */
  private saves = false
  /** It is for him from then on, or as soon as the match is over. */
  private later: { battle: Battle; at: number } | null = null
  /** Who says at the start page that he was playing in this match */
  private claims = new Claims()
  private readonly machines: Machines | null
  /** The word that opens the window of a stream, how late the host wants it, and who has been told the word: with "Make host" it may be several. Null: nobody has asked for one. */
  private stream: { key: Uint8Array; late: number; told: string[] } | null = null
  private readonly oneRuns: boolean
  /** Until then not everybody has read on whose computer the next match runs now, who could see everything, and it does not begin. */
  private readBy = -Infinity
  /** Since when there has been no machine for the next match, though the room still says that there is one. */
  private lacksSince = Infinity
  /** When it was looked at who could run a match, and when somebody could the last time */
  private couldAt = -Infinity
  private couldSince = -Infinity
  /** A machine plays the match along, to lead it soon. */
  private over: GoesOver | null = null
  private overOn: Free = 'server'
  /** Behind which frames of this game somebody was out of step, whose word against others that was, by their tokens, and since when a machine leads it that each page has worked out until then */
  private parted: number[] = []
  private readonly doubted = new Set<string>()
  private apartSince: number | null = null
  private wentOverAt: number | null = null
  private triesAgainAt = -Infinity
  /** The machine has said that it cannot play this map, by its checksum. */
  private refusedMap: string | null = null
  /** What stays of its matches that are over, for its host */
  private results = new Results()
  /** So many games have begun here. */
  games: number
  private isChanged = false
  private isLineChanged = false
  private readonly news = new News()
  private toldAt: number = 0
  private list: Listed | null = null
  private listedAt: number = -1
  private readonly files = new Map<string, File>()
  /** The host has begun a match, and the map or the balance set that the machine needs for it is on its way. */
  private startsWithFiles: { isWithout: boolean } | null = null
  /** The one of which the host sends pieces now */
  private sent: File | null = null
  /** Where this room is kept while a game runs, so that it stands again when this program has ended. */
  private readonly shelf: Shelf | null
  private readonly isStanding: boolean
  private readonly renew: RoomOptions['renew']
  /** What of it is there: so much of the game's stream, and the room as it was at this time. Null: nothing. */
  private kept: { name: string; game: number; size: number; changes: number; room: Uint8Array; at: number; isRoom: boolean } | null = null
  /** When it is tried again. */
  private keepsAt: number = -Infinity

  /** `isStanding`: its code was given away before anybody was there. */
  constructor(code: string, random: (size: number) => Uint8Array, now: number, { games = 0, shelf = null, isStanding = false, renew = null, machines = null, oneRuns = false, referees = null, neighbours = null, main = null }: RoomOptions = {}) {
    this.games = games
    this.code = code
    this.random = random
    this.next = now
    this.shelf = shelf
    this.isStanding = isStanding
    this.renew = renew
    this.machines = machines
    this.oneRuns = oneRuns
    this.referees = referees
    this.neighbours = neighbours
    this.mainCode = main?.code ?? ''
    if (main) for (const [name, value] of sameIn(main.values)) this.values.set(name, value)
  }

  /** What Shelf has kept stands again. All who were there are gone for now. `isWhole`: nothing of it can be missing. */
  static again({ room, isUsualWait, isStanding, isPaused, isHalved, before, members, sentAway, pending, began, came, marks, states, from, reached, played, begun, stream: [streamed] }: KeptRoom, stream: Uint8Array,
    { random, now, shelf, isWhole, renew, machines, oneRuns, referees, neighbours }: { random: (size: number) => Uint8Array; now: number; shelf: Shelf; isWhole: boolean } & Required<Pick<RoomOptions, 'renew' | 'machines' | 'oneRuns' | 'referees' | 'neighbours'>>): RelayRoom {
    const own = new RelayRoom(room.code, random, now, { games: room.game, shelf, isStanding, renew, machines, oneRuns, referees, neighbours })
    Object.assign(own, { before, slots: room.seats.filter(({ place }) => place < SLOTS), host: room.host, watch: room.watch, isLocked: room.isLocked, wait: isUsualWait ? null : room.wait, changes: room.changes, seed: room.seed, reached, mainCode: room.main?.code ?? '', wantsBesides: room.main !== null || room.beside !== null, stream: streamed ?? null })
    for (const [name, value] of room.values) if ((name !== RUNS && name !== STANDS_BY) || oneRuns) own.values.set(name, value)
    if (own.mainCode !== '') own.values.delete(STARTS) // The time runs anew.
    own.sentAway.push(...sentAway.map(token => ({ token, address: '' })))
    const players: Member[] = []
    for (const { place, token, isOwner, hasLeft, isPlaying, bearsFull, lost, waited, hearsNobody, isNameless, beside } of members) {
      const seat = room.seats.find(seat => seat.place === place)
      if (!seat) throw new Malformed('seat')
      const member = new Member(token, null, seat, now)
      Object.assign(member, { isOwner, hasLeft, bearsFull, hearsNobody, beside, besideAt: now })
      member.lost.inAll = lost
      member.waited.inAll = waited
      own.members.push(member)
      if (isNameless) own.nameless.add(token)
      if (isPlaying) players.push(member)
    }
    for (const [i, { muted }] of members.entries()) for (const { id, token } of own.members) if (muted.includes(id)) own.members[i]!.muted.add(token)
    own.people = Math.max(0, ...room.seats.map(({ id }) => id))
    own.results = Results.of(shelf, room.code, begun)
    for (const { place, token } of began) own.began.set(token, place)
    for (const { token, frame } of came) own.came.set(token, frame)
    own.kept = { name: room.code, game: room.game, size: stream.length, changes: 0, room: new Uint8Array(0), at: now, isRoom: room.phase === 'room' }
    for (const { name, tickets } of played) own.played = own.ticketed = { name, tickets: new Map(tickets.map(({ token, ticket }) => [token, ticket])), heardAt: now, host: '' }
    if (stream.length === 0) {
      if (room.phase !== 'room' && !own.played) throw new Malformed('game')
      return own
    }
    const setup = fromBytes(roomField, blocksOf(stream).next().value!.block)
    // One whose bytes the shelf no longer has whole is found out when somebody needs it.
    own.game = new Game(setup, players, { stream, isPaused, isHalved, pending, isWhole, from, saves: new Saves(shelf, `${setup.code}-${setup.game}`, { marks, states }) })
    own.game.phase = room.phase === 'room' ? 'over' : room.phase
    own.seeThatItRuns()
    for (const token of own.came.keys()) own.game.sits(own.began.get(token)!)
    return own
  }

  /** All have said that they go. Whoever is gone without a word may come back, and the link that he has given away is good until then. Nobody is on his way here from the first room. */
  get isLeft(): boolean {
    return this.members.length === 0 && this.absent.length === 0 && !this.main?.members.some(({ beside }) => beside === this.code)
  }
  /** Milliseconds from one frame to the next. */
  private get period(): number {
    return PERIOD * 100 / (this.game?.speed ?? 100)
  }
  /** When it wants to be called again. A frame with an order in it is closed at once and not at its time, but only one: so the clock is never more than one frame ahead, and no order waits longer than it would otherwise. */
  get wakes(): number {
    return this.game?.isAwaited ? this.next - this.period : this.next
  }
  get phase(): Room['phase'] {
    if (this.played) return 'playing'
    return this.game && this.game.phase !== 'over' ? this.game.phase : 'room'
  }
  /** Bytes that it keeps. */
  get size(): number {
    const games = new Set([this.game, ...this.members.map(({ game }) => game)])
    return [...games].reduce((sum, game) => sum + (game?.stream.length ?? 0), [...this.files.values()].reduce((sum, file) => sum + file.have, 0) + (this.handover?.size ?? 0) + (this.game?.saves.size ?? 0) + (this.later?.battle.match.length ?? 0) + (this.machines?.sizeOf(this.played?.name ?? this.nameOfMatch) ?? 0))
  }

  get now(): RoomNow {
    const { code, phase, game } = this
    const names = (isPlayer: boolean): string[] => this.members.map(({ seat }) => seat).filter(({ place }) => place < SLOTS === isPlayer).toSorted((a, b) => a.place - b.place).map(({ name }) => name)
    const seconds = this.played ? this.machines?.stateOf(this.played.name)?.seconds ?? 0 : phase === 'playing' ? Math.floor(game!.closed / FRAMES_PER_SECOND) : 0
    return { code, phase, isBeside: this.mainCode !== '', isPlayed: this.values.get(ANTI_MAPHACK) === '1', game: this.played ? this.games : game?.number ?? 0, seconds, players: names(true), watchers: names(false), people: this.members.filter(({ beside }) => beside === '').length + (phase === 'room' ? this.slots.filter(({ kind }) => kind === 'open').length : 0) }
  }

  seen(now: number): RoomSeen {
    const { code, phase, game, seconds, isPlayed, isBeside } = this.now
    return {
      code, phase, game, seconds, isPlayed, isBeside, isLocked: this.isLocked, held: this.running?.held?.reason ?? null, places: this.slots.filter(({ kind }) => kind === 'open' || kind === 'player').length,
      people: this.members.map(({ goneAt, beside, seat: { place, name, isHere, isReady, loaded, isOut, delay } }) => ({ place, name, isHost: place === this.host, isHere: isHere || beside !== '', away: isHere || beside !== '' ? 0 : Math.round(now - goneAt), isReady, loaded, isOut, delay })),
    }
  }

  /** What everybody may see of it, when the host wants that and somebody is here. The same object as long as nobody in the room has been told of a change. */
  get listed(): Listed | null {
    if (this.listedAt !== this.toldAt) this.list = this.asListed()
    this.listedAt = this.toldAt
    return this.list
  }
  private asListed(): Listed | null {
    const { code, host, phase, slots, values } = this
    const owner = this.members.find(({ seat }) => seat.place === host)?.seat
    if (!values.get(LISTED) || !owner || !this.members.some(({ connection }) => connection)) return null
    const used = slots.filter(({ kind }) => kind !== 'closed')
    return {
      code, name: owner.name, hasBegun: phase !== 'room', canWatch: this.watchersPlace() !== null, places: used.length, taken: used.filter(({ kind }) => kind !== 'open').length,
      players: used.filter(({ kind }) => kind === 'player').map(({ name }) => name), values: new Map([...SHOWN.map(name => [name, name === ANTI_MAPHACK && values.has(RUNS) ? '' : values.get(name) ?? ''] as const), [SHOWN_OF_HOST, owner.values.get(SHOWN_OF_HOST) ?? '']]),
    }
  }

  get slotCount(): number { return this.slots.length }
  get entry(): Entry {
    if (this.isLocked || this.mainCode !== '') return 'locked'
    const isBefore = this.phase === 'room'
    if (isBefore && this.slots.some(({ kind }) => kind === 'open')) return 'open'
    return this.watchersPlace() === null ? 'full' : isBefore ? 'watch' : this.armies.length > 0 ? 'take' : 'late'
  }

  // Coming and going

  /** Whoever has this token, or somebody new. `address` is only compared with others. `isOwner`: he has made the room, or runs the relay. `isAtRelay`: he sits at the computer on which it runs. The room stays his until he says good-bye. */
  join(connection: Connection, token: string, { life, name, isBack, has, hasStates, fell }: Hello, address: string, now: number, isOwner = false, isAtRelay = false): Member | 'full' | 'removed' | 'anew' | 'locked' {
    let member = this.members.find(member => member.token === token)
    if (isBack && !(member ? [member] : this.absent.filter(other => other.token === token)).some(other => other.life === life)) return 'anew'
    if (!member) {
      isOwner ||= token === this.owner?.token
      if (!isOwner && this.staysAway(token, address)) return 'removed'
      if (!isOwner && !this.lets(token)) return 'locked'
      const place = (this.phase === 'room' ? (this.battle ? this.placeOf(name) : this.slotForOneMore) : undefined) ?? this.watchersPlace() ?? (isOwner ? this.emptyPlace() : null)
      if (place === null) return 'full'
      member = this.absent.find(member => member.token === token && member.life === life)
      this.absent = this.absent.filter(other => other !== member)
      // Beside another room he is called as there.
      const there = this.main?.members.find(member => member.token === token)?.seat.name
      const seat: Seat = { ...emptySeat(place), kind: 'player', id: member?.id ?? ++this.people, name: this.nameFor(this.nameless.has(token) ? numbered(place) : member?.seat.name ?? there ?? name, null) || this.nameFor(place < SLOTS ? numbered(place) : 'Player', null) }
      if (member) {
        for (const [name, value] of member.seat.values) if (!SOLE.has(name)) seat.values.set(name, value)
        member.seat = seat
      } else member = new Member(token, life, seat, now, this.linesFor(address, now))
      member.cameTo = this.phase === 'room' ? 0 : this.games
      if (this.running && member.game !== this.running) member.watch(this.running)
      this.members.push(member)
      this.sit(member, place)
      member.waitsForSeat = this.phase === 'room' && place >= SLOTS && !this.battle
      if (this.members.length === 1) this.host = place
      else if (isOwner && !this.members.some(({ isOwner }) => isOwner)) {
        this.host = place
        this.askNewHost()
      }
      member.isOwner = isOwner
      if (isOwner) this.owner = null
    }
    // Of the same page an older connection may come through last. Then the page has to come once more, but it is not told to stay away.
    this.main?.isBeside(token, this.code, now)
    if (member.beside !== '' && member.life !== life) this.isBack(member)
    if (member.connection && member.life === life) member.connection.close()
    else if (member.connection) closeWith(member.connection, 'elsewhere')
    member.address = address
    member.isAtRelay = isAtRelay
    member.hasStates = hasStates
    this.handover?.restart(member)
    const isNew = member.connect(connection, life)
    if (isNew) {
      this.handover?.forget(member)
      member.watch(member.hasLeft ? null : this.running)
      this.game?.forgetSums(member)
      if (this.phase !== 'room') member.seat.loaded = 0
      if (has) this.goOn(member, has)
      if (member.seat.place === this.host) this.askNewHost()
    }
    if (this.played) this.giveTicket(member)
    // Who watches under the name of somebody who is missing is asked about without a word of his own.
    if (member.seat.place >= SLOTS) this.claim(token, name, address, now)
    this.isChanged = true
    if (isNew && fell && fell.game === this.running?.number) this.takeFall(member, fell.frame, now)
    return member
  }
  private takeFall(member: Member, frame: number, now: number): void {
    member.fell = frame
    const { players } = this.game!
    const together = players.filter(({ fell }) => fell !== null && Math.abs(fell - frame) <= TOGETHER)
    // That of one alone: his computer makes faults, as when he is out of step.
    if (together.length * 2 <= players.length) return players.includes(member) ? this.hasParted(frame, [member]) : undefined
    if (this.falls >= FALLS) return
    const back = this.back!
    if (this.falls++ === 0 || back > 0) return this.goBack(back, now)
    // It was played from its beginning once more, and has stopped them again: it is the map.
    this.game!.end()
    this.values.set(STOPS, stopsWith(this.values))
    this.afterMatch(now)
  }
  /** His page is in the middle of a game, and this relay has not known him. */
  private goOn(member: Member, has: NonNullable<Hello['has']>): void {
    const { game } = this
    // It was not kept, or is none of this room.
    if (game?.number !== has.game) return member.tell({ kind: 'over', game: has.game, frames: 0 })
    this.say(member, game, has, game.agreed(has))
  }
  private say(member: Member, game: Game, has: NonNullable<Hello['has']>, right: number): void {
    member.watch(game, right)
    if (right > 0 && right < has.bytes) member.lacking = has
    member.tell({ kind: 'stands', game: game.number, right, frames: game.closed, isOn: game.isOn })
  }
  private takeRest(member: Member, at: number, bytes: Uint8Array, now: number): void {
    const { game, lacking } = member
    if (!game || !lacking) return
    // Another one has given some of it meanwhile.
    if (at !== game.stream.length) return this.say(member, game, lacking, game.agreed(lacking))
    const blocks = game.restOf(bytes, lacking.sum, member.seat.place)
    if (!blocks) return this.say(member, game, lacking, 0)
    this.rests.set(member, { at, bytes, blocks, until: now + SURE })
    this.weighRests(now)
  }
  /** The room is written down now and then, and its frames at once or by who has them: they know better that all had loaded. Else whoever plays already would not be heard until the last one is back. */
  private seeThatItRuns(): void {
    const { game } = this
    if (game?.phase === 'loading' && game.closed > game.from) game.phase = 'playing'
  }
  /** Each says what he has, and it is for all. So it counts as far as another player has the same, and behind that as long as there is nothing in it but his own orders. Where nobody else has come back after a while all of it counts. */
  private weighRests(now: number): void {
    const { game, rests } = this
    for (const [giver, { at, bytes, blocks, until }] of [...rests]) {
      const { lacking } = giver
      if (!game || !lacking || !giver.connection || giver.game !== game || game.isOn || at !== game.stream.length) {
        rests.delete(giver)
        if (game && lacking && giver.connection && giver.game === game) this.say(giver, game, lacking, game.isOn ? 0 : game.agreed(lacking))
        continue
      }
      const others = game.players.filter(player => player !== giver), here = others.filter(({ connection }) => connection)
      let sure = 0, same = 0, isMoreToCome = here.length < others.length
      for (const other of here) {
        const size = (other.lacking?.bytes ?? 0) - at, his = rests.get(other)
        if (!other.lacking || size <= 0) continue
        if (size > bytes.length && !his) isMoreToCome = true
        else if (size > bytes.length ? bytes.every((byte, i) => byte === his!.bytes[i]) : game.isNext(bytes.subarray(0, size), other.lacking.sum)) {
          ++same
          sure = Math.max(sure, Math.min(size, bytes.length))
        } else --same
      }
      if (same < 0) sure = 0
      for (const { end, isOwn } of blocks) {
        if (end <= sure) continue
        if (!isOwn) break
        sure = end
      }
      if (sure < bytes.length && isMoreToCome && now < until) continue
      rests.delete(giver)
      const size = here.length > 0 ? sure : bytes.length
      if (size > 0) game.goOnWith(bytes.subarray(0, size))
      this.seeThatItRuns()
      this.say(giver, game, lacking, size === bytes.length ? game.agreed(lacking) : 0)
    }
  }
  /** He is here, or was here a moment ago or plays the last game, and nobody has sent him away. */
  knows(token: string): boolean {
    const isHis = (other: { token: string }): boolean => other.token === token
    return this.members.some(isHis) || (!this.sentAway.some(isHis) && (this.began.has(token) || this.absent.some(isHis) || this.owner?.token === token))
  }
  /** He has been here, or the link is enough. Beside another room only who comes from there gets in. */
  private lets(token: string): boolean {
    return this.knows(token) || (!this.isLocked && (this.mainCode === '' || (this.main?.knows(token) ?? false)))
  }
  /** In a house or a hall all have one address. So it says nothing of those who have been here, little when somebody else is here with it, and nothing at all when that is the one whose room it is. */
  private staysAway(token: string, address: string): boolean {
    if (this.sentAway.filter(other => other.token === token).length >= SENT_AWAY) return true
    const others = this.members.filter(member => member.address === address)
    if (this.knows(token) || others.some(({ isOwner }) => isOwner)) return false
    return this.sentAway.filter(other => other.address === address).length >= (others.length > 0 ? SENT_AWAY_OF_HOUSE : SENT_AWAY)
  }
  private linesFor(address: string, now: number): number {
    const { firstLines } = this
    const left = (address: string): number => {
      const { may, at } = firstLines.get(address) ?? { may: FIRST_LINES, at: now }
      return Math.min(FIRST_LINES, may + (now - at) / LINE_EACH)
    }
    for (const address of firstLines.keys()) if (left(address) === FIRST_LINES) firstLines.delete(address)
    const all = left(address), may = Math.min(LINES, Math.floor(all))
    firstLines.set(address, { may: all - may, at: now })
    return may
  }
  /** No two look the same. '' when nothing is left of it. */
  private nameFor(said: string, member: Member | null): string {
    const wanted = withoutCode(said, this.code)
    const others = new Set(this.members.filter(other => other !== member).map(({ seat }) => looks(seat.name)))
    let own = cleanName(wanted, MOST.player)
    for (let count = 2; own !== '' && others.has(looks(own)); ++count) own = `${cleanName(wanted, MOST.player - 3)} ${count}`
    return own
  }
  disconnect(member: Member, now: number): void {
    member.connection = null
    member.goneAt = now
    member.seat.isHere = false
    this.isChanged = true
  }
  private get running(): Game | null {
    return this.phase === 'room' || this.played ? null : this.game
  }
  /** The last place is kept for whoever has made the room: when hundreds have the link his own may be gone before he is back. */
  private watchersPlace(): number | null {
    return this.watch === null ? null : this.emptyPlace(SLOTS + WATCHING - 1)
  }
  private emptyPlace(end = SLOTS + WATCHING): number | null {
    for (let place = SLOTS; place < end; ++place) if (this.isFree(place)) return place
    return null
  }
  private isFree(place: number): boolean {
    return place < SLOTS ? this.slots[place]?.kind === 'open' : !this.members.some(({ seat }) => seat.place === place)
  }
  private sit(member: Member, place: number): void {
    const from = member.seat.place
    if (from < SLOTS && this.slots[from] === member.seat) this.slots[from] = this.vacant(from)
    member.seat.place = place
    if (place >= SLOTS) return
    // In a battle that was saved the army, the colour and the team belong to the place.
    for (const name of this.battle ? OF_PLACE : []) {
      const value = this.battle!.room.seats[place]!.values.get(name)
      if (value === undefined) member.seat.values.delete(name)
      else member.seat.values.set(name, value)
    }
    this.slots[place] = member.seat
  }
  private sendAway(member: Member): void {
    if (member.connection) closeWith(member.connection, 'removed')
    // His allies have done nothing wrong: what he has is led on as if he were gone for too long.
    this.game?.leave(member, this.game.whenGone)
    this.unseat(member)
    this.remove(member)
  }
  /** In the match that a machine plays for this room. */
  private unseat({ token }: Member): void {
    const ticket = this.played?.tickets.get(token)
    if (!ticket) return
    this.played!.tickets.delete(token)
    this.machines?.unseat(this.played!.name, ticket)
  }
  private remove(member: Member): void {
    this.game?.leave(member)
    // Who has played comes back to his army. Who has watched gets another ticket then, or there would be more and more of them.
    if (member.seat.place >= SLOTS) this.unseat(member)
    this.members = this.members.filter(other => other !== member)
    const { place } = member.seat
    if (place < SLOTS) this.slots[place] = this.vacant(place)
    if (this.host === place) {
      this.host = -1
      this.passOn(this.members)
      this.host = Math.max(0, this.host)
    }
    this.isChanged = true
  }
  private passOn(to: Member[]): void {
    const [next] = to.toSorted((a, b) => Number(b.isOwner) - Number(a.isOwner) || Number(b.seat.isHere) - Number(a.seat.isHere) || a.seat.place - b.seat.place)
    if (!next || next.seat.place === this.host) return
    this.host = next.seat.place
    this.isChanged = true
    this.askNewHost()
  }
  /** Nobody waits long for a host whose line is gone, and the owner is the host again when he is back. */
  private lookForHost(now: number): void {
    const host = this.members.find(({ seat }) => seat.place === this.host)
    const here = this.members.filter(({ connection }) => connection)
    const away = this.phase === 'room' ? AWAY : DEPUTY // While a game runs there is hardly anything to do for him.
    if ((host && !host.connection && now - host.goneAt > away) || (!host?.isOwner && here.some(({ isOwner }) => isOwner))) this.passOn(here)
  }
  /** What cannot be taken back. */
  private mayRule(member: Member, now: number): boolean {
    const isGone = (goneAt: number): boolean => now - goneAt >= DEPUTY
    return member.seat.place === this.host && (member.isOwner || ((!this.owner || isGone(this.owner.goneAt)) && !this.members.some(other => other.isOwner && (other.connection || !isGone(other.goneAt)))))
  }

  // Whoever comes late

  /** The largest armies of computers that somebody can take now, each of another side where there are enough. Never that of a player who may come back. */
  private get armies(): Army[] {
    const { played, game, counts } = this
    // Who leads an army with others takes nobody's place.
    if (this.values.get(CREW)) return game?.letsPlay && this.values.get(LATECOMERS) !== '0' ? this.slots.filter(({ kind }) => kind === 'open').slice(0, ARMIES).map(({ place }) => ({ slot: place, side: 0, units: 1, buildings: 1 })) : []
    if (!letsLatecomersPlay(this.values, this.slots.length) || this.mainCode !== '' || !(played ? !this.wait || !isFinal(this.wait) : game?.letsPlay)) return []
    const all = played ? this.machines?.armiesOf(played.name) ?? [] : counts.game === game!.number ? counts.armies : []
    const free = all.filter(({ slot, units, buildings }) => this.slots[slot]?.kind === 'computer' && units + buildings > 0).sort((a, b) => b.units + b.buildings - a.units - a.buildings || a.slot - b.slot)
    // Three times the same would be no choice.
    const first = free.filter(({ side }, i) => free.findIndex(other => other.side === side) === i)
    return [...first, ...free.filter(army => !first.includes(army))].slice(0, ARMIES)
  }
  /** Who has seen the match from its beginning knows too much, and who has played in it has had his army. */
  private mayTake(member: Member): boolean {
    return member.seat.place >= SLOTS && member.cameTo === this.games && !this.began.has(member.token) && (this.played !== null || member.hasStates)
  }
  private take(member: Member, slot: number): void {
    const { played, game } = this, computer = this.mayTake(member) && this.armies.some(army => army.slot === slot) ? this.slots[slot]! : null
    if (computer) {
      const { seat, token } = member
      this.sit(member, slot)
      for (const name of ['side', 'color', 'start', 'team']) {
        const value = computer.values.get(name)
        if (value === undefined) seat.values.delete(name)
        else seat.values.set(name, value)
      }
      this.began.set(token, slot)
      if (played) {
        this.unseat(member)
        this.giveTicket(member, slot)
      } else {
        this.came.set(token, game!.closed)
        game!.comes(member)
      }
    } else if (!member.isFull) this.tellArmies(member)
    if (played || !game) return
    const took = member.took + 1
    member.watch(this.sees(member) ? game : null)
    member.took = took
    this.handover?.forget(member)
  }

  // Whoever comes from another computer (claims.ts)

  /** Nobody is there for them, and their armies wait, or a computer leads them. */
  private get missing(): Member[] {
    const { played, game } = this
    if (this.phase === 'room' || this.mainCode !== '') return []
    return this.members.filter(member => member.seat.place < SLOTS && !member.connection && !member.hasLeft && member.beside === '' && (played ? played.tickets.has(member.token) : game!.players.includes(member)))
  }
  /** For the start page of whoever has this token, or none: whether it makes sense that he says he was playing. */
  missingFor(token: string): Missing {
    return this.missing.length > 0 && !this.members.some(member => member.token === token && member.seat.place < SLOTS) ? 'missing' : ''
  }
  /** Somebody says it. His page asks again and again, and with this token he comes into the room when the answer is yes. */
  claim(token: string, name: string, address: string, now: number): Answer {
    if (this.members.some(member => member.token === token && member.seat.place < SLOTS)) return 'yes'
    const wanted = looks(cleanName(name, MOST.player)), isHis = ({ seat }: Member): boolean => looks(seat.name) === wanted
    const of = this.missing.find(isHis)
    if (!of) return this.members.some(member => member.seat.place < SLOTS && member.connection !== null && isHis(member)) ? 'here' : 'nobody'
    if (this.staysAway(token, address)) return 'no'
    return this.claims.ask({ token, address, of: of.token, name: of.seat.name, isSameHouse: address !== '' && address === of.address }, now)
  }
  /** The host, and whoever stands in for him: when it is the host himself who has come from elsewhere the other one has to say so. */
  private mayAnswer(member: Member, now: number): boolean { return member.isOwner || this.mayRule(member, now) }
  private answer(id: number, is: boolean): void {
    const claim = this.claims.get(id), member = claim && this.missing.find(({ token }) => token === claim.of)
    if (!claim) return
    if (!is) return this.claims.refuse(claim)
    // As long as no machine leads the match nobody there can be told. He asks on.
    if (!member || (this.played && !this.machines?.stateOf(this.played.name))) return
    this.claims.grant(claim)
    this.giveSeat(member, claim.token)
  }
  /** Whoever has this token is he from now on, as if he had loaded his page again. With the old one nobody is known here any more. */
  private giveSeat(member: Member, token: string): void {
    const { token: old } = member, { played } = this, guest = this.members.find(other => other.token === token)
    if (guest) {
      if (guest.connection) closeWith(guest.connection, 'seated')
      this.remove(guest)
    }
    this.absent = this.absent.filter(other => other.token !== token)
    for (const places of [this.began, this.came]) {
      const at = places.get(old)
      if (places.delete(old)) places.set(token, at!)
    }
    for (const set of [this.nameless, ...this.members.map(({ muted }) => muted)]) if (set.delete(old)) set.add(token)
    Object.assign(member, { token, life: null, address: '' })
    const was = played?.tickets.get(old)
    if (was) {
      const ticket = this.random(16)
      played!.tickets.delete(old)
      played!.tickets.set(token, ticket)
      this.moved.push({ was, ticket, until: this.next + MOVES, at: -Infinity })
    }
  }
  private tellClaims(now: number): void {
    const asking = this.claims.asking(now, token => this.members.some(member => member.token === token && member.connection !== null)), ids = asking.map(({ id }) => id).join()
    if (ids === '' && this.members.every(({ toldClaims }) => toldClaims === '')) return
    for (const member of this.members) {
      const wanted = member.connection && this.mayAnswer(member, now) ? ids : ''
      if (!member.connection || member.isFull || member.toldClaims === wanted) continue
      member.toldClaims = wanted
      member.tell({ kind: 'claims', all: wanted === '' ? [] : asking.map(({ id, name, isSameHouse }) => ({ id, name, isSameHouse })) })
    }
  }

  private tellArmies(member: Member): void {
    if (!member.isFull) member.tell({ kind: 'armies', armies: this.mayTake(member) ? this.armies : [] })
  }

  // Beside a large match (beside.ts)

  /** The first room, when this one is beside it. Null also when it is gone, or not here yet since the first relay has died. */
  private get main(): RelayRoom | null { return this.mainCode === '' ? null : this.neighbours?.roomOf(this.mainCode) ?? null }
  /** He plays beside this room, and has an army in its match all the same. */
  misses(token: string): boolean { return this.game?.phase !== 'over' && (this.game?.players.some(player => player.token === token && player.beside !== '') ?? false) }
  /** He is there, or was a moment ago, and has not gone for good from the match there. */
  isFor(token: string): boolean { return this.members.some(member => member.token === token && !member.hasLeft) }
  holds(token: string): boolean { return this.members.some(member => member.token === token) }
  /** So many can still sit down here for its next match, those included who are on their way from there. A computer makes room for somebody. */
  freeFor(main: RelayRoom): number {
    if (this.phase !== 'room' || this.isLocked) return 0
    return this.slots.filter(({ kind }) => kind === 'open' || kind === 'computer').length - this.onTheirWay(main)
  }
  private onTheirWay(main: RelayRoom | null): number { return main?.members.filter(({ beside, token }) => beside === this.code && !this.holds(token)).length ?? 0 }
  private get slotForOneMore(): number | undefined {
    return (this.slots.find(({ kind }) => kind === 'open') ?? (this.mainCode === '' ? undefined : this.slots.findLast(({ kind }) => kind === 'computer')))?.place
  }
  /** He is there now. */
  isBeside(token: string, code: string, now: number): void {
    const member = this.members.find(member => member.token === token)
    if (!member) return
    this.isChanged ||= member.beside !== code
    member.beside = code
    member.besideAt = now
    member.seat.isBeside = true
    member.seat.isReady = false
  }
  /** He sees the match again that he has left. */
  private isBack(member: Member): void {
    member.beside = ''
    member.seat.isBeside = member.hasLeft = false
    this.isChanged = true
  }
  /** He has lost here, or only watches. */
  private goBeside(member: Member, now: number): void {
    // Who is out of a match beside the first one finds the next one there too.
    const first = this.mainCode === '' ? this : this.main, left = member.hasLeft
    member.hasLeft = true
    const code = this.phase !== 'room' && first && first.phase !== 'room' && first.wantsBesides ? this.neighbours?.open(first, member.token, now) ?? '' : ''
    if (code !== '') {
      this.game?.leave(member)
      first!.isBeside(member.token, code, now)
    } else member.hasLeft = left
    member.tell({ kind: 'aside', code })
  }
  /** Whom the host here has sent away may not be there either, and whose page has come neither here nor there is gone. */
  private lookBeside(now: number): void {
    if (now - this.lookedBesideAt < 1000) return
    this.lookedBesideAt = now
    const { main } = this
    if (main) for (const member of this.members) if (main.sentAway.some(({ token }) => token === member.token) && !main.holds(member.token)) this.sendAway(member)
    for (const member of this.members) {
      if (member.beside === '') continue
      const room = this.neighbours?.roomOf(member.beside)
      if (room?.holds(member.token)) Object.assign(member, { besideAt: now, beside: room.code })
      else if (now - member.besideAt > ON_ITS_WAY) {
        this.isBack(member)
        member.goneAt = now
      }
    }
    if (this.toldMain !== JSON.stringify(this.mainNow)) this.isChanged = true
  }
  /** So many are beside this one. */
  private get besideNow(): number | null {
    return this.neighbours && this.wantsBesides && this.mainCode === '' ? this.members.filter(({ beside }) => beside !== '').length : null
  }
  private get mainNow(): Main | null {
    if (this.mainCode === '') return null
    const { main } = this
    return { code: main?.code ?? this.mainCode, isPlaying: main === null || main.phase !== 'room', isMany: (main?.slots.length ?? 0) > USUAL_SLOTS, starts: main ? startsIn(main.values) : '', needs: this.members.filter(({ token }) => main?.misses(token)).map(({ seat }) => seat.place) }
  }
  /** Who can play here at once: his page is there and has the map, with the same files as the host's. */
  private canBegin({ connection, seat }: Member): boolean {
    const map = this.values.get('mapCRC'), host = this.members.find(({ seat }) => seat.place === this.host)
    return connection !== null && map !== undefined && `${seat.values.get('has')} `.startsWith(`${map} `) && seat.values.get('files') === host?.seat.values.get('files')
  }
  // Who works the match out (runs.ts)

  private get isMany(): boolean { return this.slots.length > USUAL_SLOTS }
  /** What everybody reads of it. `runs` is '' when there is nothing to say, since each page works it out as usual. */
  private get runner(): Runs {
    const { values, battle, isMany } = this, usual = { runs: isMany ? ALL : '', standsBy: null }
    if (battle ? battle.match.length === 0 : !wantsOne(values, this.slots.length) || values.get('mapCRC') === this.refusedMap) return usual
    // Asked in each round of each room that wants one: it costs a look at all pages that could play.
    const { free } = this
    return free === null ? (battle ? { ...usual, runs: NOBODY } : usual) : { runs: this.runnerOn(free), standsBy: standsByOf(free) }
  }
  /** Everybody reads whose computer has all of the match beside the one that runs it. */
  private namesStandsBy(token: string | null): void {
    const id = this.members.find(member => member.token === token)?.seat.id, value = id === undefined ? undefined : String(id)
    if (this.values.get(STANDS_BY) === value) return
    if (value === undefined) this.values.delete(STANDS_BY)
    else this.values.set(STANDS_BY, value)
    this.isChanged = true
  }
  /** The tokens of those whom the room names: who runs the match, and who stands by. Nobody takes their places who is no better. */
  get named(): { runs: string; standsBy: string } {
    const tokenOf = (name: string): string => this.members.find(({ seat }) => String(seat.id) === this.values.get(name))?.token ?? ''
    return { runs: tokenOf(RUNS), standsBy: tokenOf(STANDS_BY) }
  }
  private runnerOn(free: Free): string {
    const here = this.members.filter(({ isAtRelay, token }) => (free === 'here' ? isAtRelay : free !== 'server' && free.token === token)), whose = here.find(({ seat }) => seat.place === this.host) ?? here[0]
    return whose ? String(whose.seat.id) : SERVER
  }
  /** It is no reason to ask anybody whether he is ready: nobody has chosen it, and a machine may come or go at any moment. */
  private runsBy({ runs: runner, standsBy }: Runs): void {
    this.lacksSince = Infinity
    this.namesStandsBy(standsBy)
    const before = this.values.get(RUNS) ?? '', isOfPerson = (value: string): boolean => ![SERVER, ALL, NOBODY, ''].includes(value)
    if (before === runner) return
    if (isOfPerson(runner) && (before === SERVER || isOfPerson(before))) this.readBy = this.next + READS
    if (runner === '') this.values.delete(RUNS)
    else this.values.set(RUNS, runner)
    if (this.isMany) {
      if (runner === ALL) this.values.delete(ANTI_MAPHACK)
      else this.values.set(ANTI_MAPHACK, '1')
      this.need(this.nameOfMap())
    }
    this.isChanged = true
  }
  /** Who could play for all if the host chose that. Once a second: it costs a look at all pages. */
  private lookWhoCould(now: number): void {
    if (this.phase !== 'room' || now - this.couldAt < 1000) return
    this.couldAt = now
    const { values, slots } = this, free = this.battle || this.mainCode !== '' || values.get(OTHER_GAME) || values.get(CREW) ? null : this.free
    const isTooMuch = free !== 'server' && slots.filter(({ kind }) => kind === 'player' || kind === 'computer').length > THINKERS, could = free === null || isTooMuch ? '' : this.runnerOn(free)
    if (could !== '') this.couldSince = now
    if (could === (values.get(COULD_RUN) ?? '') || (could === '' && !isTooMuch && now - this.couldSince <= SILENT)) return
    if (could === '') values.delete(COULD_RUN)
    else values.set(COULD_RUN, could)
    this.isChanged = true
  }
  private lookForRunner(now: number): void {
    if (!this.oneRuns || this.phase !== 'room') return
    const { runner } = this, isSilent = (this.values.get(RUNS) ?? ALL) !== ALL && (runner.runs === ALL || runner.runs === '') && wantsOne(this.values, this.slots.length)
    if (!isSilent) return this.runsBy(runner)
    this.lacksSince = Math.min(this.lacksSince, now)
    if (now - this.lacksSince > SILENT) this.runsBy(runner)
  }

  /** Beyond eight a machine plays their match for all, by the rules that have room for so many. */
  resizeBeside(count: number): void {
    this.resize(count)
    this.values.delete(ANTI_MAPHACK)
    if (count > USUAL_SLOTS) {
      this.values.set(ANTI_MAPHACK, '1')
      this.values.set('rules', '1')
    }
    this.changeSetup()
  }
  /** Beside another room a match begins by itself, as long as there is one there to wait for. */
  private gather(now: number): void {
    const { main, countdown } = this, before = countdown.at, coming = this.onTheirWay(main)
    if (this.slots.length > USUAL_SLOTS && this.members.filter(({ seat }) => seat.place < SLOTS).length + coming <= USUAL_SLOTS) this.resizeBeside(USUAL_SLOTS)
    const sitting = this.members.filter(({ seat, connection }) => seat.place < SLOTS && connection)
    // The page of the host takes a larger map as soon as it has seen that they are more.
    const isRoom = this.slots.filter(({ kind }) => kind === 'player' || kind === 'computer').length <= Number(this.values.get(ROOM_ON_MAP) ?? 0)
    const begins = countdown.look(now, sitting.map(member => ({ isReady: member.seat.isReady, hasMap: isRoom && this.canBegin(member) })), coming, main === null || (main.wantsBesides && main.phase !== 'room'))
    if (countdown.at !== before) {
      this.values.set(STARTS, countdown.at === null ? '' : String(Math.round(this.neighbours!.date(now) + countdown.at - now)))
      this.isChanged = true
    }
    const host = this.members.find(({ seat }) => seat.place === this.host)
    if (begins && host) this.start(host, true)
  }
  /** The match is over. Whoever plays beside it hears when the next one begins. */
  private afterMatch(now: number): void {
    if (this.wentOverAt !== null) for (const name of [ANTI_MAPHACK, RUNS]) this.values.delete(name)
    this.values.delete(STANDS_BY)
    this.wentOverAt = this.over = null
    this.parted = []
    this.doubted.clear()
    this.giveLater()
    // Of whoever was sent away a match that has gone on from before that still had the name and the army. The next one shall not have them.
    for (const { place, kind } of this.slots) if (kind === 'player' && !this.members.some(({ seat }) => seat.place === place)) this.slots[place] = this.vacant(place)
    this.seatThoseLeftOut()
    if (this.members.some(({ beside }) => beside !== '') && startsIn(this.values) === '') this.values.set(STARTS, String(Math.round(this.neighbours!.date(now) + NEXT)))
    this.changeSetup()
  }

  // What a player says

  receive(member: Member, packet: UpPacket, now: number): void {
    const { confirmed, ping, frames, letters, loses, state, hasState } = packet
    if (confirmed !== undefined) {
      member.letters.confirm(confirmed, now)
      member.letters.store.forget(member.letters.confirmed)
    }
    if (ping) {
      if (Math.abs(ping.delay - member.seat.delay) > UNSTEADY) {
        member.seat.delay = ping.delay
        this.isLineChanged = true
      }
      member.ping = { id: ping.id, at: now }
    }
    if (frames && member.frames && frames.game === member.game!.number && frames.took === member.took) {
      member.frames.confirm(frames.confirmed, now)
      member.hasRun(Math.min(frames.ran, member.game!.closed), now)
      member.isBehind(frames.behind, now)
    }
    // When nobody needs it any more he hears that all of it is here, or he would send it for ever.
    if (state && !this.handover?.take(member, state, now)) member.connection?.send(toBytes(downPacket, { hasState: { game: state.game, frame: state.frame, delivery: 0, has: state.size, stamp: state.stamp, held: 0, unheard: 0 } }))
    if (hasState) this.handover?.confirm(member, hasState, now)
    member.loses(loses?.isMissing ?? false, this.isSmall ? (loses ? 2 : 1) : loses?.more ?? 0)
    if (letters) {
      member.inflow.add(letters)
      member.owesConfirm = true
      this.read(member, now)
      this.step(now)
    }
  }
  /** What is no letter ends his line, and nothing else: it may be read long after it came, in a round of the whole room. */
  private read(member: Member, now: number): void {
    try {
      this.readLetters(member, now)
    } catch (error) {
      if (!(error instanceof Malformed)) throw error
      if (!member.connection) return
      closeWith(member.connection, 'malformed')
      this.disconnect(member, now)
    }
  }
  /** As many as he may send now. The others wait, and he sends no more as long as these are not confirmed. */
  private readLetters(member: Member, now: number): void {
    while (member.connection && member.maySend(now) && !this.game?.isFull) {
      const block = member.inflow.block()
      if (!block) return
      const letter = fromBytes(upLetter, block)
      member.owesConfirm = true
      const isChoice = member.seat.place !== this.host && ((letter.kind === 'set' && (this.phase !== 'room' || !FACTS.has(letter.name))) || letter.kind === 'ready')
      member.pay(block.length * (letter.kind === 'piece' ? 1 / 16 : letter.kind === 'order' ? Math.max(1, this.members.length / HEARERS) : 1) + (isChoice ? CHOICE : COSTS[letter.kind] ?? CHEAP))
      this.hear(member, letter, now)
    }
  }
  private hear(member: Member, letter: UpLetter, now: number): void {
    const { seat } = member
    const { phase, game } = this
    const isHost = seat.place === this.host
    const isPlaying = game !== null && game.players.includes(member)
    if (this.battle && (letter.kind === 'slots' || letter.kind === 'slot' || letter.kind === 'fill')) return
    switch (letter.kind) {
      case 'order':
        // His page did not know yet that a machine leads, when he gave it.
        if (this.played && this.wentOverAt !== null && now - this.wentOverAt < GOES_OVER.late && member.seat.place < SLOTS) return this.machines?.order(this.played.name, member.seat.place, letter.bytes)
        return game?.order(member, letter.bytes)
      case 'sum': {
        if (letter.game !== game?.number || letter.sum === 0) return // 0 is what an engine says that has none.
        this.handover?.hearSum(member, letter.frame, letter.sum)
        const differs = game.compare(member, letter.frame, letter.sum)
        if (!differs) return
        // Whoever only watches may say what he likes of his own engine.
        if (isPlaying) this.hasParted(letter.frame, this.whoDiffers(differs))
        this.tellDiffering(differs, letter.frame, isPlaying ? this.members : [member])
        return
      }
      case 'stuck':
        if (letter.game === game?.number) game.stuck(member, letter.frame)
        return
      case 'mute': {
        const other = this.members.find(({ id }) => id === letter.id)
        if (letter.id === 0) member.hearsNobody = letter.is
        else if (other && other !== member && letter.is) member.muted.add(other.token)
        else if (other) member.muted.delete(other.token)
        break
      }
      case 'late': {
        if (phase === 'room' || letter.game !== game?.number || member.game !== game) return
        game.leave(member)
        const took = member.took + 1
        member.watch(game)
        Object.assign(member, { took, late: letter.seconds * FRAMES_PER_SECOND })
        this.handover?.forget(member)
        break
      }
      case 'bears':
        if (letter.game !== game?.number || !isPlaying) return
        member.bearsFull = letter.isFull
        if (!letter.isFull) member.slowAt = now
        return
      case 'took':
        if (letter.game !== member.game?.number || member.beside !== '' || this.handover?.took(member, letter, now)) break
        // It was taken back while it was on its way, and he may be at a place of the stream that nobody here knows: he says anew what he has. Not who is on his way to the match beside this one: he would count as back from there.
        if (member.connection) closeWith(member.connection, 'anew')
        member.life = null // Over a bad line this word may be lost: then he hears it when he is back, and not never.
        return this.disconnect(member, now)
      case 'loaded':
        if (phase === 'room' || letter.game !== game?.number || letter.percent <= seat.loaded) return
        seat.loaded = letter.percent
        break
      case 'leave':
        if (this.played && letter.game === this.games) {
          member.hasLeft = true
          break
        }
        if (letter.game !== member.game?.number) return
        if (isPlaying) game.leave(member)
        if (seat.place < SLOTS) member.hasLeft = true
        else member.watch(member.game === game ? null : this.running)
        break
      case 'pause':
        if (isPlaying || isHost) game?.askPause(member, letter.is, now, isHost)
        break
      case 'without':
        if (phase !== 'room' && isPlaying) seat.without = [...seat.without.filter(slot => slot !== letter.slot), ...(letter.is ? [letter.slot] : [])]
        break
      case 'chat': {
        const text = cleanLine(letter.text, LINE)
        if (text !== '' && member.talk.wants({ to: letter.to, text })) this.passLines(member, now)
        return
      }
      case 'points':
        if (!isPlaying || now - member.pointedAt < POINTS) return
        member.pointedAt = now
        for (const other of this.members) if (other !== member && game.players.includes(other) && other.connection && !other.isFull) other.tell({ kind: 'points', place: seat.place, bytes: letter.bytes })
        return
      case 'rename':
        // In a game nobody becomes somebody else.
        if (phase === 'room' && !this.nameless.has(member.token)) {
          seat.name = this.nameFor(letter.name, member) || seat.name
          // Also from another seat: who has no name of his own yet may have come in under that of somebody else in the battle.
          const place = this.placeOf(seat.name)
          if (place !== undefined) this.reseat(member, place)
        }
        break
      case 'ready':
        if (phase === 'room' && letter.changes === this.changes) seat.isReady = letter.is
        break
      case 'set': return this.set(member, letter, now)
      case 'watch':
        if (!isHost || phase !== 'room' || (letter.seconds === null && !this.mayRule(member, now))) return
        this.watch = letter.seconds
        if (this.watch === null) for (const other of this.members) if (other !== member && other.seat.place >= SLOTS && !other.isOwner) this.sendAway(other)
        return this.changeSetup()
      case 'wait':
        if (!isHost || phase !== 'room') return
        this.wait = letter.wait
        return this.changeSetup()
      case 'move': return this.move(member, letter.from, letter.to)
      case 'slots':
        if (!isHost || phase !== 'room' || letter.count === 0) return
        this.resize(letter.count)
        break
      case 'fill':
        if (!isHost || phase !== 'room') return
        for (const { place, kind } of this.slots) {
          if (kind !== letter.becomes && kind !== 'player') this.slots[place] = { ...emptySeat(place), kind: letter.becomes }
          if (kind !== 'player' && letter.becomes === 'computer') this.slots[place]!.values.set('level', letter.level)
        }
        break
      case 'slot':
        if (!isHost || phase !== 'room' || (this.slots[letter.slot]?.kind ?? 'player') === 'player') return
        this.slots[letter.slot] = { ...emptySeat(letter.slot), kind: letter.becomes }
        break
      case 'remove': {
        const other = this.members.find(({ id }) => id === letter.id)
        if (!this.mayRule(member, now) || !other || other === member || other.isOwner) return
        for (let times = letter.isForGood ? SENT_AWAY : 1; times > 0; --times) this.sentAway.push({ token: other.token, address: other.address })
        return this.sendAway(other)
      }
      case 'hide': {
        const other = this.members.find(({ id }) => id === letter.id)
        if (!this.mayRule(member, now) || !other || other === member || other.isOwner) return
        this.nameless.add(other.token)
        other.seat.name = this.nameFor(numbered(other.seat.place), other)
        const ticket = this.played?.tickets.get(other.token)
        if (ticket) this.machines?.name(this.played!.name, ticket, other.seat.name)
        break
      }
      case 'answer':
        if (!this.mayAnswer(member, now)) return
        this.answer(letter.id, letter.is)
        break
      case 'aside': return this.goBeside(member, now)
      case 'armies': return this.tellArmies(member)
      case 'stream':
        if (!this.machines || !this.purpose.isLent || !this.mayRule(member, now)) return
        this.stream = { key: this.stream?.key ?? this.random(16), late: letter.late, told: [...new Set([...this.stream?.told ?? [], member.token])].slice(-TOLD) }
        member.tell({ kind: 'stream', key: this.stream.key, late: this.streamed!.late })
        break
      case 'take':
        if (phase === 'room' || letter.game !== this.games) return
        this.take(member, letter.slot)
        break
      case 'counts':
        if (isHost) this.counts = letter
        return
      case 'besides':
        if (!this.mayRule(member, now)) return
        this.wantsBesides = letter.are
        break
      case 'lock':
        if (!this.mayRule(member, now)) return
        this.isLocked = letter.is
        break
      case 'renew':
        if (!this.renew || !this.mayRule(member, now)) return
        this.results.goesTo(this.shelf, this.code)
        this.before = [this.code, ...this.before].slice(0, BEFORE)
        this.code = this.renew(this)
        for (const other of this.members) other.knows = -1 // The code is only in a letter with all of the room.
        break
      case 'back':
        if (!this.mayRule(member, now) || letter.game !== (this.played ? this.games : game?.number) || letter.frame !== this.back) return
        if (this.played) this.machines?.back(this.played.name, letter.frame / FRAMES_PER_SECOND)
        else this.goBack(letter.frame, now)
        return
      case 'save':
        if (!this.mayRule(member, now) || phase !== 'playing' || letter.game !== (this.played ? this.games : game?.number)) return
        if (this.played) {
          this.saves = true
          this.machines?.save(this.played.name)
        } else this.giveBattle(member, this.battleOfGame())
        break
      case 'end':
        if (!this.mayRule(member, now) || phase === 'room' || letter.game !== (this.played ? this.games : game?.number)) return
        if (this.played && this.machines?.stateOf(this.played.name)) this.machines.over(this.played.name)
        else if (this.played) {
          // Should a machine still come with it nobody is there.
          this.machines?.end(this.played.name)
          this.played = null
          this.afterMatch(now)
        } else {
          game!.end()
          this.afterMatch(now)
        }
        break
      case 'ends':
        if (this.began.has(member.token)) this.results.says(letter.game, member.token, letter, now)
        return
      case 'host': {
        const other = this.members.find(({ id }) => id === letter.id)
        if (!this.mayRule(member, now) || !other || other === member || !other.connection) return
        other.isOwner = true
        this.host = other.seat.place
        this.askNewHost()
        break
      }
      case 'start':
        if (isHost && phase === 'room') this.start(member, letter.isWithout)
        return
      case 'want':
        member.wants = { name: letter.name, next: -1 }
        if (!this.files.has(letter.name) && this.isOfRoom(letter.name)) this.askFor(letter.name)
        return
      case 'file':
        if (!isHost || letter.size > (letter.name === fileOfBattle(this.values.get(BATTLE) ?? '') ? MOST.battle : MOST.file)) return
        this.sent = { name: letter.name, size: letter.size, have: 0, pieces: [], usedAt: now }
        this.files.delete(letter.name)
        this.files.set(letter.name, this.sent)
        for (const name of this.files.keys()) if (this.files.size > FILES && !this.isNeeded(name)) this.files.delete(name)
        for (const { wants } of this.members) if (wants?.name === letter.name) wants.next = -1
        return
      case 'piece':
        if (!isHost || !this.sent) return
        // Small ones would need more memory than what is in them.
        if (letter.bytes.length === 0 || letter.bytes.length !== Math.min(MOST.piece, this.sent.size - this.sent.have)) throw new Malformed('file')
        this.sent.have += letter.bytes.length
        this.sent.pieces.push(letter.bytes)
        this.sent.usedAt = now
        if (this.sent.have === this.sent.size && this.sent.name === fileOfBattle(this.values.get(BATTLE) ?? '')) return this.openBattle(this.sent)
        if (this.startsWithFiles && this.lacking.length === 0) this.start(member, this.startsWithFiles.isWithout)
        return
      case 'rest':
        if (letter.game === member.game?.number) this.takeRest(member, letter.at, letter.bytes, now)
        break
      case 'bye': {
        const { connection } = member
        this.remove(member)
        member.connection = null
        return connection?.close()
      }
    }
    this.isChanged = true
  }
  private set(member: Member, { place, name, value }: Extract<UpLetter, { kind: 'set' }>, now: number): void {
    // What a page says of itself it says once, when it comes, and that may be in the middle of a match: the next one needs it.
    if (this.phase !== 'room' && !(place === member.seat.place && FACTS.has(name))) return
    const isHost = member.seat.place === this.host
    const seat = place === member.seat.place ? member.seat : this.slots[place]
    if (place === GAME ? !isHost : seat !== member.seat && !(isHost && seat?.kind === 'computer')) return
    if (place === GAME && name === PASS) return // Only givePass.
    if (place === GAME && name === STOPS) return
    if (place === GAME && (name === FIXED || name === LISTED) && !this.mayRule(member, now)) return // Nobody takes back what is fixed, or what strangers have seen.
    if (SOLE.has(name) && value !== '' && (!WHOLE.test(value) || this.hasAnother(seat, name, value))) return
    const values = place === GAME ? this.values : seat!.values
    if (values.get(name) === value || (place === GAME && (name === RUNS || name === STANDS_BY || name === COULD_RUN || (this.oneRuns && this.isMany && name === ANTI_MAPHACK)))) return
    if (this.battle && !FACTS.has(name) && !(place === GAME && (name === BATTLE || name === LISTED))) return // All of that is as it was.
    if (place === GAME && values.has(FIXED) && (name === FIXED || values.get(FIXED)!.split(',').includes(name))) return
    if (sizeOf(new Map([...values, [name, value]])) > (place === GAME ? GAME_VALUES : SEAT_VALUES) || (!values.has(name) && values.size === MOST.values)) return
    values.set(name, value)
    if (place === GAME && name === BATTLE) {
      this.battle = null
      this.need(fileOfBattle(value))
    }
    if (place === GAME && name === 'balance') this.need(this.nameOfSet())
    if (place === GAME && name === 'pack') this.need(this.nameOfPack())
    if (place === GAME && (name === 'map' || name === 'mapOf' || name === ANTI_MAPHACK)) this.need(this.nameOfMap())
    this.isChanged = true
    if (FACTS.has(name)) return
    if (place === GAME) this.changeSetup()
    else seat!.isReady = false
  }
  private hasAnother(seat: Seat | undefined, name: string, value: string): boolean {
    return this.slots.some(other => other !== seat && other.values.get(name) === value)
  }
  private move(member: Member, from: number, to: number): void {
    const isHost = member.seat.place === this.host
    if (this.phase !== 'room' || !this.isFree(to) || to >= SLOTS + WATCHING || (to >= SLOTS && this.watch === null && !isHost)) return
    if (from === member.seat.place) this.reseat(member, to)
    else {
      const seat = this.slots[from]
      if (!isHost || seat?.kind !== 'computer' || to >= SLOTS || this.battle) return
      this.slots[from] = emptySeat(from)
      this.slots[to] = Object.assign(seat, { place: to })
    }
    this.isChanged = true
  }
  private reseat(member: Member, to: number): void {
    const isHost = member.seat.place === this.host
    this.sit(member, to)
    member.seat.isReady = false
    member.sitsOut = null
    member.waitsForSeat = false
    // While he only watched another one may have chosen the same.
    for (const name of SOLE) if (to < SLOTS && this.hasAnother(member.seat, name, member.seat.values.get(name) || '-')) member.seat.values.delete(name)
    if (isHost) this.host = to
  }
  private resize(count: number): void {
    if (this.oneRuns && this.isMany && count <= USUAL_SLOTS) this.values.delete(ANTI_MAPHACK) // Nobody has chosen it.
    const behind = this.members.filter(({ seat }) => seat.place >= count && seat.place < SLOTS).sort((a, b) => a.seat.place - b.seat.place)
    for (const member of behind) {
      const before = this.slots.slice(0, count), to = before.find(({ kind }) => kind === 'open') ?? before.find(({ kind }) => kind !== 'player')
      if (to) this.reseat(member, to.place)
    }
    const end = Math.max(count, this.slots.findLastIndex(({ kind }) => kind === 'player') + 1)
    const isLarger = end > Math.max(USUAL_SLOTS, this.slots.length)
    this.slots = Array.from({ length: end }, (_, place) => this.slots[place] ?? emptySeat(place))
    // Whoever had the link before the host has made room for him did not come to watch.
    for (const member of isLarger ? this.members.filter(({ waitsForSeat }) => waitsForSeat) : []) {
      const to = this.slots.find(({ kind }) => kind === 'open')
      if (to) this.reseat(member, to.place)
    }
  }
  /** Whoever was left out is there, but where nobody may watch he does not either. */
  private sees({ sitsOut }: Member): boolean { return sitsOut === null || this.watch !== null }
  /** The next game would begin without them too if they had to look for a place themselves. */
  private seatThoseLeftOut(): void {
    for (const member of this.members) {
      const { sitsOut } = member
      if (sitsOut === null) continue
      const to = [sitsOut, ...this.slots.keys()].find(place => this.isFree(place))
      if (to !== undefined) this.reseat(member, to)
      member.sitsOut = null
    }
  }
  /** Something has changed that concerns everybody, such as the map or a rule: all have to look again whether they are ready. Who else comes, goes or chooses an army is no reason for that: among many somebody always does. */
  private changeSetup(): void {
    ++this.changes
    this.startsWithFiles = null
    // Beside another room the map changes with how many they are, and all begin after a minute anyway.
    if (this.phase === 'room' && this.mainCode === '') for (const { seat } of this.members) seat.isReady = false
    this.isChanged = true
  }
  /** The file with the balance set of this room, as src/engine/room.ts calls it: '' without one. It stays as long as the room has it: whoever comes back in the middle of a game needs it, also when the host is not there. */
  private nameOfSet(): string {
    const word = this.values.get('balance') ?? ''
    return word === '' ? '' : `balance ${word.slice(0, 16)}`
  }
  /** The same of the pack with its pictures, models and sounds: the first letters of its sum, and how large it is. One that is too large for this way everybody gets from its author. */
  private nameOfPack(): string {
    const [, sum, size] = /^([\da-f]{16}) (\d{1,8})\b/.exec(this.values.get('pack') ?? '') ?? []
    return sum === undefined || Number(size) > MOST.file ? '' : `pack ${sum}`
  }
  /** That with a map of the host's own or of his pack, when a machine plays the matches of this room or may have to go on with one: it has only those of the game and ours. Its checksum is the name. */
  private nameOfMap(): string {
    const { values } = this, isOfPack = values.get('mapOf') === 'pack', isOwn = isOwnMap(values.get('map') ?? '')
    const isWanted = values.get(ANTI_MAPHACK) === '1' ? isOwn || isOfPack : isOwn && !isOfPack && this.oneRuns && this.machines !== null
    return isWanted ? values.get('mapCRC') ?? '' : ''
  }
  /** That map, when all of it is here. Null: it needs none, or has not come. */
  private get map(): File | null {
    const file = this.files.get(this.nameOfMap())
    return file && file.have === file.size ? file : null
  }
  /** What the machine that plays the next match has to have of the host and has not yet */
  private get lacking(): string[] {
    if (this.values.get(ANTI_MAPHACK) !== '1') return []
    return [this.nameOfSet(), this.nameOfMap()].filter(name => {
      const file = this.files.get(name)
      return name !== '' && !(file && file.have === file.size)
    })
  }
  /** The map that is chosen now, the balance set, or the pack. What else somebody asks for the host does not hear of. */
  private isOfRoom(name: string): boolean { return name === fileOfBattle(this.values.get(BATTLE) ?? '') || name === this.values.get('mapCRC') || name === this.nameOfSet() || name === this.nameOfPack() }
  private isNeeded(name: string): boolean { return name === this.nameOfSet() || name === this.nameOfPack() || name === this.nameOfMap() }
  private need(name: string): void {
    if (name !== '' && !this.files.has(name)) this.askFor(name)
  }
  /** Maps and whatever has not come as a whole */
  private forgetFiles(): void {
    for (const [name, file] of this.files) if (!this.isNeeded(name) || file.have < file.size) this.files.delete(name)
    this.sent = null
  }
  /** `isWithout`: those who are not ready watch this one. */
  private start(host: Member, isWithout = false): void {
    if (isStopped(this.values)) return
    const sitting = this.members.filter(({ seat }) => seat.place < SLOTS)
    const late = sitting.filter(player => (this.mainCode === '' ? player !== host && !(player.seat.isReady && player.connection) : !this.canBegin(player)))
    if (sitting.length === late.length || (!isWithout && late.some(({ beside }) => beside === ''))) return
    if (this.oneRuns) {
      const { runner } = this
      // Somebody may have a page that cannot work it out itself: his host sees that now, and begins without him.
      const isRefused = runner.runs === NOBODY || (runner.runs === ALL && this.values.get(ANTI_MAPHACK) === '1' && this.mainCode === '')
      this.runsBy(runner)
      if (isRefused || (this.mainCode === '' && this.next < this.readBy)) return
    }
    // It begins as soon as the machine can have the map and the balance set.
    const lacking = this.battle ? [] : this.lacking
    this.startsWithFiles = lacking.length === 0 ? null : { isWithout }
    if (this.startsWithFiles) return lacking.forEach(name => this.need(name))
    for (const member of late) {
      const { place } = member.seat
      this.reseat(member, this.emptyPlace(PLACES)!)
      member.sitsOut = place
    }
    const players = sitting.filter(player => !late.includes(player))
    if (this.battle) return this.goOnWith(this.battle)
    const [a, b, c, d] = this.random(4) as Uint8Array & [number, number, number, number]
    this.seed = (a | b << 8 | c << 16 | d << 24) >>> 0
    this.forgetFiles()
    for (const { seat } of this.members) Object.assign(seat, { isReady: false, loaded: 0, isOut: false, isLetGo: false, left: 0, asksPause: false, without: [] })
    for (const member of this.members) member.hasLeft = false
    this.values.delete(STARTS)
    this.handover = null
    if (this.values.get(ANTI_MAPHACK) === '1') return this.haveItPlayed(players)
    this.beginWith(players)
    this.game?.saves.forget()
    this.reached = this.falls = 0
    const values = new Map(this.values)
    if (players.every(({ hasStates }) => hasStates)) values.set(STATES, '1')
    else values.delete(STATES)
    const setup: Room = { ...this.view(0), values, phase: 'loading', game: ++this.games, back: null }
    this.game = new Game(setup, players, null, this.shelf ?? undefined)
    this.noteMatch(setup.game, '', settingsOf(setup, setup.seed, this.textOfSet()))
    // Who still watches the end of the game before comes to this one when he has seen it.
    for (const member of this.members) if (member.seat.place < SLOTS || !member.game || !member.connection || member.ran === 0) member.watch(this.sees(member) ? this.game : null)
    this.isChanged = true
  }

  /** Not before it is sure that it begins: the last match can go on as long as no other one has, and needs its own people. */
  private beginWith(players: readonly Member[]): void {
    this.began = new Map(players.map(({ token, seat }) => [token, seat.place]))
    this.came.clear()
    this.claims = new Claims()
  }
  /** What the record of a match needs that begins now. `name`: by which a machine knows it that plays it. */
  private noteMatch(number: number, name: string, settings: string): void {
    this.results.begins({ began: Math.floor((this.neighbours?.date(this.next) ?? 0) / 1000), number, match: name, settings, pack: this.values.get('pack') ?? '' })
  }
  private lookAtResults(now: number): void {
    const { game, played, results, slots } = this, number = played ? this.games : game?.number ?? 0
    if (this.phase !== 'room') results.sit(number, slots)
    results.step(now, { number, isOver: this.phase === 'room', players: played || !game ? [] : game.players.filter(({ connection, hasLeft }) => connection && !hasLeft).map(({ token }) => token) }, this.machines)
    if (this.shelf) results.keep(this.shelf, this.code)
    for (const member of this.members) {
      if (!member.connection || member.seat.place !== this.host) continue
      for (const { version, result } of results.all) {
        if (version <= member.toldResult || member.isFull) continue
        member.toldResult = version
        member.tell({ kind: 'result', result })
      }
    }
  }

  /** The frame from which the last game can go on. */
  private get back(): number | null {
    if (this.played) return (this.machines?.stateOf(this.played.name)?.back ?? 0) * FRAMES_PER_SECOND || null
    return this.game && this.game.saves.back(this.game.closed, this.game.from, this.reached)
  }
  /**
   * The last game goes on from an earlier moment, as the next one of this room: with the same players at the same places, who load it anew. It may be running, or have come to an end that nobody wanted. Whoever is not there is waited for as when a
   * game begins.
   */
  private goBack(frame: number, now: number): void {
    if (this.over) this.machines!.end(this.nameOfMatch)
    this.over = this.battle = null
    this.parted = []
    const old = this.game!, mark = old.saves.marks.find(mark => mark.frame === frame)!
    // Whoever has come behind that moment can come again.
    for (const [token, at] of this.came) if (at > frame && this.came.delete(token)) this.began.delete(token)
    const host = this.members.find(({ seat }) => seat.place === this.host)
    const before = fromBytes(roomField, blocksOf(old.stream.read(0, old.stream.after(0))).next().value!.block)
    const tokens = new Map([...this.began].map(([token, place]) => [place, token]))
    // The host may have taken away a name since it began.
    const nameOf = ({ place, name }: Seat): string => this.members.find(({ token }) => token === tokens.get(place))?.seat.name ?? name
    const setup: Room = { ...before, game: ++this.games, back: frame, seats: before.seats.map(seat => ({ ...seat, name: nameOf(seat) })) }
    this.results.takeBack(old.number)
    const first = withLength(toBytes(roomField, setup)), from = old.stream.after(0)
    const stream = joined([first, old.stream.read(from, mark.end)])
    const players: Member[] = [], pending: FrameChange[] = [], sitting = new Set<Member>()
    this.slots = setup.seats.filter(({ place }) => place < SLOTS).map(({ place, kind, name, values }) => {
      const seat: Seat = { ...emptySeat(place), kind, name, values: new Map(values), isOut: mark.isOut.includes(place), isLetGo: mark.isLetGo.includes(place) }
      const token = tokens.get(place)
      if (token === undefined) return seat
      // A computer began there, and led the army until he had come as far as the others.
      if (this.came.has(token)) Object.assign(seat, { kind: 'player', isLetGo: true })
      if (this.sentAway.filter(other => other.token === token).length > 0 && !this.members.some(member => member.token === token)) {
        if (!seat.isOut) pending.push({ slot: place, change: old.whenGone })
        return { ...seat, isOut: true }
      }
      const member = this.members.find(member => member.token === token) ?? new Member(token, null, { ...seat, id: ++this.people }, now)
      member.seat = { ...seat, id: member.id, isHere: member.connection !== null, isBeside: member.beside !== '', delay: member.seat.delay }
      sitting.add(member)
      if (!seat.isOut) players.push(member)
      return member.seat
    })
    this.members = [...new Set([...this.members, ...sitting])]
    this.values.clear()
    for (const [name, value] of setup.values) this.values.set(name, value)
    this.watch = setup.watch
    this.wait = isSameWaiting(setup.wait, usualWaiting(this.began.size)) ? null : setup.wait
    this.seed = setup.seed
    this.reached = Math.max(this.reached, old.closed)
    this.handover = null
    this.forgetFiles()
    this.game = new Game(setup, players, { stream, isPaused: false, isHalved: mark.isHalved, pending, isWhole: true, from: frame, saves: old.saves.until(mark, `${this.code}-${setup.game}`, first.length - from) })
    this.noteMatch(setup.game, '', settingsOf(setup, setup.seed, this.textOfSet()))
    for (const token of this.came.keys()) this.game.sits(this.began.get(token)!)
    for (const member of this.members) if (member.cameTo === old.number) member.cameTo = this.games
    for (const member of this.members) {
      // Whoever has come since then looks on, if the host lets anybody.
      if (!sitting.has(member) && member.seat.place < SLOTS) {
        const place = this.emptyPlace()
        if (place === null) {
          this.members = this.members.filter(other => other !== member)
          if (member.connection) closeWith(member.connection, 'full')
          continue
        }
        member.seat = { ...member.seat, place }
      }
      const mayWatch = sitting.has(member) || member === host || this.watch !== null
      Object.assign(member.seat, { isReady: false, loaded: 0, asksPause: false, without: [] })
      member.watch(mayWatch ? this.game : null)
    }
    if (host) this.host = host.seat.place
    this.changeSetup()
  }

  // Another day (battle.ts)

  private vacant(place: number): Seat {
    const values = this.battle?.room.seats[place]?.values
    return { ...emptySeat(place), ...(values && { values: new Map(OF_PLACE.flatMap(name => values.has(name) ? [[name, values.get(name)!]] : [])) }) }
  }
  /** Who has had a place in the battle that was saved has it again by his name, and everybody else chooses a free one. */
  private placeOf(name: string): number | undefined {
    const wanted = looks(cleanName(name, MOST.player))
    return this.battle?.people.find(person => looks(person.name) === wanted && this.slots[person.place]?.kind === 'open')?.place
  }
  /** Who has a place in the match, and is not out of it for good. */
  private get peopleNow(): Battle['people'] {
    return [...this.began].map(([token, place]) => ({ place, name: this.members.find(member => member.token === token)?.seat.name ?? this.slots[place]!.name }))
  }
  private get ownFiles(): Battle['files'] {
    return [...this.files.values()].filter(({ name, size, have }) => have === size && this.isNeeded(name)).map(({ name, pieces }) => ({ name, bytes: joined(pieces) }))
  }
  /** As it was at the last full minute, the newest of those of which there is a state: with it nobody has to play the whole match again. */
  private battleOfGame(): Battle | null {
    const { stream, saves, from } = this.game!, state = saves.states.at(-1), mark = saves.marks.findLast(({ frame }) => frame === state?.frame) ?? saves.marks.at(-1)!
    if (mark.frame === 0) return null
    const first = stream.after(0), bytes = state?.frame === mark.frame ? saves.read(state) : null
    const before = fromBytes(roomField, blocksOf(stream.read(0, first)).next().value!.block)
    return {
      room: { ...before, code: '', battle: null }, people: this.peopleNow.filter(({ place }) => !mark.isOut.includes(place) && from <= mark.frame), seconds: Math.floor(mark.frame / FRAMES_PER_SECOND),
      stream: stream.read(first, mark.end), mark: { ...mark, end: mark.end - first }, states: bytes ? [{ state: { ...state!, name: '', at: state!.at - first }, bytes }] : [], match: new Uint8Array(0), files: this.ownFiles,
    }
  }
  private battleOfMatch({ seconds, bytes }: { seconds: number; bytes: Uint8Array }): Battle {
    const none = beginning(0).marks[0]!
    return { room: { ...this.view(0), code: '' }, people: this.peopleNow, seconds, stream: new Uint8Array(0), mark: none, states: [], match: bytes, files: this.ownFiles }
  }
  private giveLater(): void {
    const host = this.members.find(({ seat }) => seat.place === this.host)
    if (host && this.later) this.giveBattle(host, this.later.battle)
    this.later = null
  }
  /** As a file that he has asked for. */
  private giveBattle(host: Member, battle: Battle | null): void {
    if (!battle) return
    const bytes = toFile(battle)
    this.files.set(BATTLE, { name: BATTLE, size: bytes.length, have: bytes.length, pieces: cutInPieces(bytes), usedAt: this.next })
    host.wants = { name: BATTLE, next: -1 }
  }
  /** The host has opened one: everybody sits where he sat then, and all that was agreed on is as it was. */
  private openBattle(file: File): void {
    this.files.delete(file.name)
    this.sent = null
    const battle = fromFile(joined(file.pieces)), word = this.values.get(BATTLE)!, ofNow = OF_NOW.flatMap(name => this.values.has(name) ? [[name, this.values.get(name)!] as const] : [])
    this.isChanged = true
    // What the relay writes among the values of a room itself is beside what the host may.
    const isTooLarge = typeof battle !== 'string' && (sizeOf(battle.room.values) > GAME_VALUES * 2 || battle.room.seats.some(({ values }) => sizeOf(values) > SEAT_VALUES))
    if (typeof battle === 'string' || isTooLarge) return void this.values.delete(BATTLE)
    for (const member of this.members) if (member.seat.place < SLOTS) this.leaveSlot(member)
    this.battle = battle
    this.values.clear()
    for (const [name, value] of battle.room.values) this.values.set(name, value)
    for (const name of [...OF_NOW, STARTS, ANTI_MAPHACK]) this.values.delete(name)
    // Anybody can write such a file, and only a machine keeps what this word promises.
    for (const [name, value] of [[BATTLE, word], ...ofNow, ...battle.match.length > 0 ? [[ANTI_MAPHACK, '1']] as const : []]) this.values.set(name!, value!)
    const isOfSomebody = (place: number): boolean => battle.people.some(person => person.place === place)
    this.slots = battle.room.seats.filter(({ place }) => place < SLOTS).map(({ place, kind, values }) => isOfSomebody(place) ? this.vacant(place) : { ...this.vacant(place), kind: kind === 'computer' ? 'computer' : 'closed', values: new Map(values) })
    for (const { name, bytes } of battle.files) this.files.set(name, { name, size: bytes.length, have: bytes.length, pieces: cutInPieces(bytes), usedAt: this.next })
    for (const member of this.members) {
      const place = this.placeOf(member.seat.name)
      if (place !== undefined) this.reseat(member, place)
    }
    this.changeSetup()
  }
  /** To the first free place behind all slots, where he waits for what becomes of them. */
  private leaveSlot(member: Member): void { this.reseat(member, this.emptyPlace(PLACES)!) }
  /** With those who are here. For each of the others there is somebody who is gone, and a computer plays for him until he comes and says who he is (claims.ts). */
  private goOnWith(battle: Battle): void {
    const { mark, people } = battle, now = this.next
    this.battle = null
    this.values.delete(BATTLE)
    this.values.delete(STARTS)
    for (const { place, name } of people) {
      if (this.slots[place]!.kind === 'player') continue
      const seat: Seat = { ...this.slots[place]!, kind: 'player', id: ++this.people, name, isLetGo: true }
      this.slots[place] = seat
      this.members.push(new Member(Array.from(this.random(16), byte => byte.toString(16).padStart(2, '0')).join(''), null, seat, now))
    }
    const players = this.members.filter(({ seat }) => seat.place < SLOTS)
    this.beginWith(players)
    this.handover = null
    for (const { seat } of this.members) Object.assign(seat, { isReady: false, loaded: 0, isOut: false, left: 0, asksPause: false, without: [] })
    for (const member of this.members) member.hasLeft = false
    if (battle.match.length > 0) return this.haveItPlayed(players, { bytes: battle.match, absent: players.filter(({ connection }) => !connection).map(({ seat }) => seat.place) })
    this.game?.saves.forget()
    this.reached = this.falls = 0
    const number = ++this.games, { shelf } = this, seats = battle.room.seats.filter(({ place }) => place < SLOTS).map(seat => ({ ...seat, name: this.slots[seat.place]!.name }))
    const setup: Room = { ...battle.room, code: this.code, game: number, back: mark.frame, watch: this.watch, wait: this.wait ?? usualWaiting(players.length), seats }
    const first = withLength(toBytes(roomField, setup)), saves = new Saves(shelf ?? new Memory(), `${this.code}-${number}`, beginning(first.length))
    saves.marks.push({ ...mark, end: mark.end + first.length })
    for (const { state, bytes } of battle.states) saves.bring({ ...state, at: state.at + first.length }, bytes)
    const pending: FrameChange[] = []
    for (const member of players) {
      const { place, isHere } = member.seat, isLed = mark.isLetGo.includes(place)
      if (!isHere && !isLed) pending.push({ slot: place, change: 'computer' })
      member.seat.isLetGo = !isHere || isLed
      if (battle.room.seats[place]!.kind === 'computer') this.came.set(member.token, 0)
    }
    this.seed = setup.seed
    this.game = new Game(setup, players, { stream: joined([first, battle.stream]), isPaused: false, isHalved: mark.isHalved, pending, isWhole: true, from: mark.frame, saves })
    this.noteMatch(setup.game, '', settingsOf(setup, setup.seed, this.textOfSet()))
    for (const token of this.came.keys()) this.game.sits(this.began.get(token)!)
    for (const member of this.members) member.watch(this.sees(member) ? this.game : null)
    this.isChanged = true
  }

  get hasPass(): boolean { return this.values.get(PASS) === '1' }
  private get purpose(): Purpose { return { isBeside: this.mainCode !== '', isMany: this.isMany, isLent: !this.machines?.takesPass || this.hasPass } }
  /** Whoever could play the next match for all now */
  private get free(): Free | null { return this.machines?.freeFor(this.code, this.purpose) ?? null }
  /** Its host says the word for which this room has a machine. */
  givePass(token: string, word: string): boolean {
    if (token === '' || token !== this.hostsToken || !this.machines?.takesPass?.(word)) return false
    this.values.set(PASS, '1')
    this.isChanged = true
    return true
  }
  /** Of everybody in the match that is played for this room. Null: it is none of this name. */
  ticketsOf(match: string): Uint8Array[] | null { return this.played?.name === match ? [...this.played.tickets.values()] : null }
  /** Whether somebody of the last match that was played for this room comes with this ticket, also when he wants to see its score. Compares all of them, so that the time it takes says nothing. */
  hasTicket(match: string, ticket: Uint8Array): boolean {
    const differs = (other: Uint8Array): number => ticket.reduce((all, byte, i) => all | (byte ^ other[i]!), 0)
    return this.ticketed?.name === match && [...this.ticketed.tickets.values()].filter(other => differs(other) === 0).length > 0
  }
  /**
   * Whether his page may play the match of this room for all, or play it along: with that he has all of it. So he has an army in it, or is the host. Whoever only watches may be anybody who has the link, and shall see it later. And whoever was out of step
   * with the others in a match is not the one who has it from then on.
   */
  mayPlay(token: string): boolean {
    const member = this.members.find(member => member.token === token)
    return member !== undefined && !this.doubted.has(token) && (member.seat.place < SLOTS || member.seat.place === this.host)
  }
  /** The same while another one plays it. Not where the host has chosen Anti-maphack: there the room says whose computer it is, and that he could see everything, and it shall be nobody else's too. Where each page has worked it out until now all have had it. */
  mayFollow(token: string): boolean { return this.mayPlay(token) && (this.isMany || this.wentOverAt !== null) }
  /** As somebody who has only the link may read it. '': he has given none, or it is hidden. */
  get hostsName(): string {
    const host = this.members.find(({ seat }) => seat.place === this.host)
    return !host || this.nameless.has(host.token) || /^Player( \d+)?$/.test(host.seat.name) ? '' : host.seat.name
  }
  get hostsToken(): string { return this.members.find(({ seat }) => seat.place === this.host)?.token ?? '' }
  /** The word in hexadecimal digits, and what its window shows. It shows the whole map: so when one of those who know the word has an army himself it is late, whatever he has asked for, and it is where nobody may watch. */
  get streamed(): (Streamed & { key: string }) | null {
    const { stream, watch } = this
    if (!stream) return null
    const isPlaying = this.members.some(({ token, seat }) => seat.place < SLOTS && stream.told.includes(token))
    return { key: toHex(stream.key), match: this.played?.name ?? null, late: Math.max(stream.late, watch ?? BLIND, isPlaying ? BLIND : 0) }
  }
  private textOfSet(): string { return (this.files.get(this.nameOfSet())?.pieces ?? []).map(piece => new TextDecoder().decode(piece)).join('') }
  private matchOf(name: string, number: number, settings: string, members: readonly Member[], tickets: ReadonlyMap<string, Uint8Array>, map: File | null, waited: ReadonlyMap<string, number> = new Map()): Match {
    return {
      name, number, settings, steps: this.values.get('rules') === '1' ? 60 : 30,
      // `waited`: so many seconds of his time are used up already, by his token.
      seats: members.map(({ token, seat }): Ticketed => ({ ticket: tickets.get(token)!, slot: seat.place < SLOTS ? seat.place : WATCHES_MATCH, name: seat.name, away: Math.floor(waited.get(token) ?? 0) })),
      wait: this.wait ?? usualWaiting(members.filter(({ seat }) => seat.place < SLOTS).length, true), strength: 1, watchDelay: this.watch ?? 0, gathering: 120, host: tickets.get(this.hostsToken) ?? new Uint8Array(16), map: joined(map?.pieces ?? []),
    }
  }
  /**
   * The match that each page works out shall be played by one machine from now on, since somebody is out of step again and again or too slow. It is played along first, and all go on as before until it leads. False: there is none for it, or this
   * match is not one for it.
   */
  goOver(): boolean {
    const { game, machines, values, wentOverAt, purpose } = this
    if (this.over || wentOverAt !== null) return true
    if (!this.oneRuns || !machines || this.played || game?.phase !== 'playing' || !game.hasStates || values.get('rules') !== '1' || values.get(OTHER_GAME) || values.get('mapOf') === 'pack') return false
    if (this.nameOfMap() !== '' && !this.map) return false
    const free = this.next < this.triesAgainAt ? null : this.free
    // Anybody can bring it about, by saying twice that his game is another one, and one computer decides from then on. Among friends that may be a player's. In a room that strangers find in the list it is a server's or nobody's.
    if (free === null || (values.get(LISTED) && this.runnerOn(free) !== SERVER)) return false
    this.overOn = free
    this.over = GoesOver.begin(game, machines, this.nameOfMatch, purpose, this.settingsNow, joined(this.map?.pieces ?? []), slotsIn(this.setupNow), this.next)
    return this.over !== null
  }
  private get nameOfMatch(): string { return `${this.code}-${this.games}` }
  /** The room as it was when the game began: whoever has come late has the army of what was a computer then. */
  private get setupNow(): Room { return fromBytes(roomField, blocksOf(this.game!.stream.read(0, this.game!.stream.after(0))).next().value!.block) }
  private get settingsNow(): string {
    const { setupNow } = this
    return settingsOf(setupNow, setupNow.seed, this.textOfSet())
  }
  private lookWhetherItGoesOver(now: number): void {
    const { over, game, machines, overOn } = this, isBelieved = typeof overOn === 'string' || !this.doubted.has(overOn.token), stands = this.phase === 'playing' && game && isBelieved ? over!.step(now) : 'lost'
    if (stands === 'plays along') return
    if (stands === 'lost') {
      machines!.end(this.nameOfMatch)
      this.over = this.ticketed = null
      this.triesAgainAt = now + GOES_OVER.again
      return
    }
    // Who sees the match later still has some of it before him, and comes to the machine when he has seen that (`goesAfterThem`).
    const members = this.members.filter(member => this.sees(member) && !(member.game === game && game!.viewOf(member).frames < game!.closed)), name = this.nameOfMatch
    // They open their lines to it while their own match still goes on. To wait for that afterwards would cost everybody some ways there and back.
    if (this.ticketed?.name !== name) {
      const tickets = new Map(members.map(({ token }) => [token, this.random(16)]))
      this.ticketed = { name, tickets, heardAt: now, host: '' }
      for (const member of members) member.tell({ kind: 'played', game: this.games, match: name, ticket: tickets.get(member.token)! })
    }
    if (now - this.ticketed.heardAt < GOES_OVER.opens && machines!.comeTo(name) < members.filter(({ connection }) => connection).length) return
    const { tickets } = this.ticketed
    for (const { token } of members) if (!tickets.has(token)) tickets.set(token, this.random(16))
    const match = this.matchOf(name, this.games, this.settingsNow, members, tickets, this.map, new Map(members.map(({ token, waited }) => [token, waited.inAll / 1000])))
    game!.finish(now)
    over!.finish()
    machines!.leads(match)
    game!.saves.forget()
    this.runsBy({ runs: this.runnerOn(this.overOn), standsBy: null })
    this.values.set(ANTI_MAPHACK, '1')
    this.over = this.game = this.handover = null
    this.results.goesOver(this.games, name)
    this.wentOverAt = now
    this.played = this.ticketed = { name, tickets, heardAt: now, host: this.hostsToken }
    for (const member of members) {
      member.watch(null)
      this.giveTicket(member)
    }
    this.isChanged = true
  }
  /** All of the match that the pages have worked out has come to him, and the rest of it is with the machine, as soon as he has seen that, or nobody can tell a player anything any more. False: it is none that has gone over. */
  private goesAfterThem(member: Member, isOver = false): boolean {
    const { game } = member
    if (!this.played || this.wentOverAt === null || game?.number !== this.games) return false
    if (!isOver && member.ran < game.closed) return true
    member.watch(null)
    this.giveTicket(member)
    return true
  }
  /** One of those who play is out of step. What happens once may be a bit that has flipped, and heals by itself. */
  private hasParted(frame: number, whose: readonly Member[]): void {
    for (const { token } of whose) this.doubted.add(token)
    const last = this.parted.at(-1)
    if (last !== undefined && frame - last < GOES_OVER.apart) return
    this.parted.push(frame)
    if (this.parted.length >= GOES_OVER.times) this.goOver()
  }

  /** A machine works the game out, and this relay has nothing to do with it but to lead the lines there. */
  private haveItPlayed(players: Member[], saved?: { bytes: Uint8Array; absent: number[] }): void {
    const { slots, values, machines } = this, members = this.members.filter(member => this.sees(member))
    const game = this.games + 1, name = `${this.code}-${game}`, tickets = new Map(members.map(({ token }) => [token, this.random(16)]))
    const settings = settingsOf({ seats: slots, values }, this.seed, this.textOfSet())
    const match = this.matchOf(name, game, settings, members, tickets, saved ? null : this.map)
    const hasBegun = this.free !== null && machines!.begin(match, this.purpose, saved)
    if (!hasBegun && this.mainCode !== '') {
      // It has gone meanwhile: then each of them works it out.
      this.values.delete(ANTI_MAPHACK)
      return this.start(players[0]!, true)
    }
    if (!hasBegun) {
      for (const member of members) if (!member.isFull) member.tell({ kind: 'played', game: 0, match: '', ticket: new Uint8Array(16) })
      this.seatThoseLeftOut()
      return this.changeSetup()
    }
    this.beginWith(players)
    this.games = game
    this.noteMatch(game, name, settings)
    this.game?.saves.forget()
    this.game = null
    this.reached = 0
    this.played = this.ticketed = { name, tickets, heardAt: this.next, host: this.hostsToken }
    for (const member of members) {
      member.watch(null)
      this.giveTicket(member)
    }
    this.isChanged = true
  }
  /** Whoever comes later watches, or has the army of the computer in this slot from now on. */
  private giveTicket(member: Member, slot?: number): void {
    if (!this.sees(member)) return
    const { name, tickets } = this.played!
    let ticket = tickets.get(member.token)
    if (!ticket) {
      tickets.set(member.token, ticket = this.random(16))
      this.machines?.seat(name, ticket, member.seat.name, slot)
    }
    member.tell({ kind: 'played', game: this.games, match: name, ticket })
  }
  private lookAtMatch(now: number): void {
    const played = this.played!, state = this.machines?.stateOf(played.name), ticket = played.tickets.get(this.hostsToken)
    if (state) played.heardAt = now
    // Whoever goes on with the match knows who was the host when it began.
    else played.host = ''
    if (state && !state.isOver && ticket && played.host !== this.hostsToken) {
      played.host = this.hostsToken
      this.machines!.host(played.name, ticket)
    }
    const on = state && this.values.has(RUNS) ? this.machines!.runsOn(played.name) : null, runner = on && this.runnerOn(on)
    if (on) this.namesStandsBy(standsByOf(on))
    if (runner && runner !== this.values.get(RUNS)) {
      this.values.set(RUNS, runner)
      this.isChanged = true
    }
    const saved = this.saves ? this.machines?.savedOf(played.name) : null, host = this.members.find(({ seat }) => seat.place === this.host)
    if (saved) {
      this.saves = false
      // All of the match is in it. So whoever plays in it himself against others has it no sooner than the window of a stream, but where all of it is in his computer anyway.
      const isHis = host !== undefined && Object.values(this.named).includes(host.token), isAmongOthers = [...this.began.keys()].some(token => token !== host?.token)
      this.later = { battle: this.battleOfMatch(saved), at: now + (host && host.seat.place < SLOTS && !isHis && isAmongOthers ? BLIND * 1000 : 0) }
    }
    if (this.later && now >= this.later.at) this.giveLater()
    this.moved = this.moved.filter(({ until }) => now < until)
    for (const moved of state ? this.moved.filter(({ at }) => now - at > 1000) : []) {
      moved.at = now
      this.machines!.again(played.name, moved.was, moved.ticket)
    }
    // All who were in it are out and play beside it: nobody is left to see how the computers go on.
    if (state && !state.isOver && this.members.length > 0 && this.members.every(({ beside }) => beside !== '')) this.machines!.over(played.name)
    if (state ? !state.isOver : now - played.heardAt < (this.mainCode === '' ? UNHEARD : UNHEARD_BESIDE)) return
    for (const member of this.members) this.goesAfterThem(member, true)
    if (state?.isRefused && !state.isFull) this.refusedMap = this.values.get('mapCRC') ?? null
    if (state?.isRefused) for (const member of this.members) if (!member.isFull) member.tell({ kind: 'played', game: 0, match: state.isFull ? '' : played.name, ticket: new Uint8Array(16) })
    this.played = null
    this.afterMatch(now)
  }

  // What goes to the players

  /** As many lines as somebody may say now. The others wait, only his, and the orders that he gives do not wait for them. */
  private passLines(member: Member, now: number): void {
    const { seat } = member
    for (let line = member.talk.next(now); line; line = member.talk.next(now)) {
      // Who watches a running game may know what the players do not.
      const to = seat.place >= SLOTS && this.phase !== 'room' ? [WATCHERS] : line.to
      for (const other of this.members) {
        const isMeant = other === member || to === null || to.includes(Math.min(other.seat.place, WATCHERS))
        const hears = other === member || (!other.hearsNobody && !other.muted.has(member.token))
        if (isMeant && hears && !other.isFull) other.tell({ kind: 'chat', place: seat.place, name: seat.name, text: line.text })
      }
    }
  }
  private view(me: number): Room {
    const watchers = this.members.map(({ seat }) => seat).filter(({ place }) => place >= SLOTS)
    const { code, host, phase, seed, watch, isLocked, back, changes, values, game } = this
    const wait = this.wait ?? usualWaiting(this.slots.filter(({ kind }) => kind === 'player').length, this.values.get(ANTI_MAPHACK) === '1')
    return { code, me, host, phase, game: this.played ? this.games : game?.number ?? 0, seed: this.played ? 0 : seed, battle: this.battle && { seconds: this.battle.seconds, people: this.battle.people }, held: game?.held ?? null, slow: game?.slow ?? [], wait, watch, isLocked, beside: this.besideNow, main: this.mainNow, back, changes, values, seats: [...this.slots, ...watchers] }
  }
  private askFor(name: string): void {
    const host = this.members.find(({ seat }) => seat.place === this.host)
    if (host && !host.isFull) host.tell({ kind: 'wanted', name })
  }
  /** He does not know what is missing, and of what he has not begun he cannot send the rest. */
  private askNewHost(): void {
    for (const [name, file] of this.files) if (file.have < file.size) this.files.delete(name)
    this.sent = null
    for (const name of new Set(this.members.flatMap(({ wants }) => wants ? [wants.name] : []))) if (!this.files.has(name) && this.isOfRoom(name)) this.askFor(name)
  }
  private feed(member: Member, now: number): void {
    const { wants } = member
    const file = wants && this.files.get(wants.name)
    if (!wants || !file || member.isFull) return
    if (wants.next < 0) {
      member.tell({ kind: 'file', name: file.name, size: file.size })
      wants.next = 0
    }
    while (wants.next < file.pieces.length && !member.isFull) member.tell({ kind: 'piece', bytes: file.pieces[wants.next++]! })
    file.usedAt = now
    if (wants.next === file.pieces.length && file.have === file.size) member.wants = null
  }

  /** Where no more than half agree one of them has to be believed: the host. */
  private whoDiffers({ parted, sums }: Differing): readonly Member[] {
    if (parted.length > 0) return parted
    const all = this.members.filter(({ seat }) => sums.some(({ slot }) => slot === seat.place)).sort((a, b) => Number(b.seat.place === this.host) - Number(a.seat.place === this.host) || a.seat.place - b.seat.place)
    return all.slice(1)
  }
  private tellDiffering({ parted, sums }: Differing, frame: number, members: readonly Member[]): void {
    for (const other of parted) other.partedAt ??= frame
    for (const other of parted.length > 0 ? parted : members) if (!other.isFull) other.tell({ kind: 'differs', game: this.game!.number, frame, sums })
  }
  /** A game that all play with an engine that can give its state has a referee, if there is one free. He comes when it begins, and reads what has come to it since the last time. */
  private followReferee(): void {
    const { game, judged, referees } = this
    if (judged && (judged !== game || game.phase === 'over')) {
      judged.referee?.end('over')
      judged.referee = this.judged = null
    }
    if (!game || game.phase !== 'playing') return
    if (this.judged !== game && referees && game.hasStates && game.players.length > 0) {
      const setup = fromBytes(roomField, blocksOf(game.stream.read(0, game.stream.after(0))).next().value!.block)
      game.referee = referees.attend(`${this.code}-${game.number}`, settingsOf(setup, setup.seed), slotsIn(setup))
      if (game.referee) this.results.judges(game.number, game.referee)
      this.judged = game
    }
    const { referee } = game
    if (!referee) return
    referee.follow(game.stream)
    for (const { frame, sum } of referee.sums()) {
      const differs = game.compareWithReferee(frame, sum)
      if (!differs) continue
      this.hasParted(frame, this.whoDiffers(differs))
      this.tellDiffering(differs, frame, this.members)
    }
    if (referee.isGone) game.referee = null
  }

  step(now: number): void {
    if (now < this.wakes) return
    // A relay that has been busy for longer does not hurry: nobody could have given orders meanwhile.
    this.next = Math.max(this.next, now - 250)
    for (; this.wakes <= now; this.next += this.period) this.tick(now)
    this.keep(now)
    this.followReferee()
    if (this.rests.size > 0) this.weighRests(now)
    for (const member of this.members) {
      this.read(member, now)
      this.passLines(member, now)
      this.feed(member, now)
    }
    // A game that goes on from an earlier moment has states from before, which those who load it need.
    if (this.game?.phase === 'playing' || (this.game?.phase === 'loading' && this.game.from > 0)) (this.handover ??= new Handover(this.game)).step(this.members, now)
    else this.handover = null
    this.tellNews(now)
    this.tellClaims(now)
    this.lookAtResults(now)
    for (const member of this.members) {
      if (!member.connection) continue
      this.send(member, member.connection, now)
      this.handover?.send(member, now)
    }
    for (const [name, file] of this.files) if (now - file.usedAt > FORGOTTEN && !this.isNeeded(name)) this.files.delete(name)
  }
  /** Before anybody gets what has come to the game since the last time. */
  private keep(now: number): void {
    const { shelf, game, code: name } = this
    if (!shelf || (!this.kept && now < this.keepsAt)) return
    const length = game?.stream.length ?? 0
    // Another game, another code, or so many small changes that they are more than the game: then all of it is written anew.
    const isOther = this.kept !== null && (this.kept.game !== (game?.number ?? 0) || this.kept.name !== name || this.kept.changes > Math.max(KEPT_CHANGES, length))
    const kept = isOther ? null : this.kept
    const isRoom = this.phase === 'room'
    const isTime = !kept || (isRoom ? now - kept.at > KEEPS_ROOM || !kept.isRoom : this.isChanged || (game?.held && now - kept.at > KEEPS))
    const room = isTime ? this.asKept() : null
    const bytes = room && toBytes(keptRoom, room)
    const isNew = bytes !== null && !isSame(kept?.room, bytes)
    if (kept?.size === length && !isNew) {
      if (isTime) kept.at = now
      return
    }
    const entry = toEntry(isNew ? room : null, game?.stream.read(kept?.size ?? 0, length) ?? new Uint8Array(0))
    if (this.kept && this.kept.name !== name) shelf.remove(this.kept.name)
    if (kept ? shelf.add(name, entry) : shelf.begin(name, entry)) {
      this.kept = { name, game: game?.number ?? 0, size: length, changes: isNew && kept ? kept.changes + bytes.length : kept?.changes ?? 0, room: isNew ? bytes : kept!.room, at: isNew ? now : kept!.at, isRoom: isNew ? isRoom : kept!.isRoom }
    } else {
      this.kept = null
      this.keepsAt = now + KEEPS_AGAIN
    }
  }
  private asKept(): KeptRoom {
    const room = this.view(0), { game } = this
    return {
      // Behind a match that a machine has played there is no game here, and the next one needs a number that nobody has heard yet.
      room: { ...room, game: this.games, held: null, slow: [], seats: room.seats.map(seat => ({ ...seat, isHere: false, loaded: seat.loaded === 100 ? 100 : 0, left: 0, without: [], delay: 0 })) },
      isUsualWait: this.wait === null, isStanding: this.isStanding, isPaused: game?.isPausedNow ?? false, isHalved: game?.isHalved ?? false, before: this.before,
      members: this.members.map(member => {
        const { seat, token, isOwner, hasLeft, bearsFull, lost, waited, hearsNobody } = member
        return { beside: member.beside, isNameless: this.nameless.has(token), hearsNobody, muted: this.mutedBy(member), place: seat.place, token, isOwner, hasLeft, bearsFull, isPlaying: game?.players.includes(member) ?? false, lost: Math.floor(lost.inAll), waited: Math.floor(waited.inAll) }
      }),
      sentAway: this.sentAway.map(({ token }) => token), pending: game?.pending ?? [],
      began: [...this.began].map(([token, place]) => ({ token, place })), came: [...this.came].map(([token, frame]) => ({ token, frame })), marks: game?.saves.marks ?? [], states: game?.saves.states ?? [], from: game?.from ?? 0, reached: this.reached,
      played: this.played ? [{ name: this.played.name, tickets: [...this.played.tickets].map(([token, ticket]) => ({ token, ticket })) }] : [], stream: this.stream ? [this.stream] : [], begun: this.results.begun,
    }
  }
  /** Another one stands in its place, and has what is on the shelf. */
  leave(): void {
    this.judged?.referee?.end('over')
  }
  /** The room is no more, here or at all. */
  forget(isGivenAway = false): void {
    if (this.kept) this.shelf!.remove(this.kept.name)
    this.kept = null
    if (this.shelf) this.results.goesTo(this.shelf, this.code)
    this.game?.saves.forget()
    this.judged?.referee?.end('over')
    if (this.played && !isGivenAway) this.machines?.end(this.played.name)
  }
  /** What of it lies on the shelf beside the room itself. */
  get saved(): string[] {
    const results = this.results.nameFor(this.code)
    return [...this.game?.saves.states.map(({ name }) => name) ?? [], ...results ? [results] : []]
  }
  private tellNews(now: number): void {
    const { members, news } = this
    const hears = members.filter(({ connection, isFull }) => connection && !isFull)
    const isTime = (this.isChanged || (this.isLineChanged && now - this.toldAt > NEWS_OF_LINES)) && now - this.toldAt >= NEWS + members.length * NEWS_OF_EACH
    if (!isTime && hears.every(({ knows }) => knows === news.version)) return
    for (const member of hears) this.tellMuted(member)
    const room = this.view(0)
    const changed = news.next(room)
    let whole: Uint8Array | null = null
    for (const member of hears) {
      const letter = member.knows === news.version - 1 ? changed : (whole ??= toBytes(downLetter, { kind: 'room', room }))
      member.tellBytes(roomFor(letter, member.seat.place))
      member.knows = news.version
    }
    this.isChanged = this.isLineChanged = false
    this.toldAt = now
    this.toldBack = room.back
    this.toldMain = JSON.stringify(room.main)
  }
  /** Those who are here now. Whoever has left comes back with another number. */
  private mutedBy({ muted }: Member): number[] {
    return this.members.filter(({ token }) => muted.has(token)).map(({ id }) => id)
  }
  private tellMuted(member: Member): void {
    const ids = this.mutedBy(member)
    const now = `${member.hearsNobody} ${ids}`
    if (now === member.toldMuted || (member.toldMuted === '' && ids.length === 0 && !member.hearsNobody)) return
    member.toldMuted = now
    member.tell({ kind: 'muted', isAll: member.hearsNobody, ids })
  }
  private tick(now: number): void {
    const { game } = this
    if (game && game.phase !== 'over') {
      game.tick(now, this.next, this.members.some(member => member.connection))
      if (game.isChanged) this.isChanged = true
      game.isChanged = false
      if (this.phase === 'room') this.afterMatch(now)
    }
    const silent = game?.silent(this.members)
    if (silent) {
      this.hasParted(silent.frame, silent.parted)
      this.tellDiffering(silent, silent.frame, this.members)
    }
    if (this.played) this.lookAtMatch(now)
    this.lookForHost(now)
    this.lookBeside(now)
    this.lookForRunner(now)
    this.lookWhoCould(now)
    this.apartSince = this.game?.phase === 'playing' && this.game.isApart ? this.apartSince ?? now : null
    if ((this.apartSince !== null && now - this.apartSince > GOES_OVER.heals) || this.game?.isTooSlow(now, GOES_OVER.slow)) this.goOver()
    if (this.over) this.lookWhetherItGoesOver(now)
    if (this.mainCode !== '' && this.phase === 'room') this.gather(now)
    if (this.back !== this.toldBack) this.isChanged = true
    for (const member of this.members) {
      const { game } = member
      if (game?.phase !== 'over' || member.isToldOver || member.hasLeft) continue
      game.showRest(now)
      if (game.viewOf(member).frames < game.closed || this.goesAfterThem(member)) continue
      member.isToldOver = true
      member.tell({ kind: 'over', game: game.number, frames: game.closed })
    }
    for (const member of this.members) {
      // While a match runs nobody else can have the place of somebody who sits there, also when he is out of it: and when he comes back later than others who only watch he would find none.
      if (!member.connection && member.beside === '' && now - member.goneAt > FORGOTTEN && !(this.phase !== 'room' && member.seat.place < SLOTS)) {
        this.remove(member)
        this.absent = [member, ...this.absent].slice(0, ABSENT)
        if (member.isOwner) this.owner = { token: member.token, goneAt: member.goneAt }
      }
    }
  }
  private send(member: Member, connection: Connection, now: number): void {
    if (!this.isTime(member, connection, now)) return
    const isAnswer = this.hasAnswer(member)
    member.sentAt = now
    member.sentFrames = this.shownTo(member, now)?.frames ?? 0
    this.sendRound(member, connection, now)
    // His own order comes back over another line too: the packet may be lost, or the line held up by one that was.
    if (isAnswer && connection.repeats === 2 && member.frames!.more > 0) this.sendRound(member, connection, now)
  }
  private sendRound(member: Member, connection: Connection, now: number): void {
    const room = connection.most - HEAD
    for (let isFirst = true, count = 0; count < PACKETS_AT_ONCE; isFirst = false, ++count) {
      const letters = member.letters.next(now, room, connection.repeats, isFirst)
      const frames = this.framesFor(member, connection, now, room, isFirst)
      const { ping, owesConfirm } = member
      if (!letters && !frames && !ping && !owesConfirm) return
      const isTogether = !letters || !frames || letters.bytes.length + frames.piece.bytes.length <= room
      if (!isTogether) connection.send(toBytes(downPacket, { letters }))
      connection.send(toBytes(downPacket, {
        ...(ping && { pong: { id: ping.id, held: Math.round(now - ping.at) } }), ...(owesConfirm && { confirmed: member.inflow.confirmed }), ...(letters && isTogether && { letters }), ...(frames && { frames }),
      }))
      member.owesConfirm = false
      member.ping = null
    }
  }
  /** Each packet costs him and the relay more than what is in it. So frames wait for the next ones, but for those with an order of his own: he feels only how soon these come. */
  private isTime(member: Member, { repeats }: Connection, now: number): boolean {
    const { letters, frames, seat, sentFrames } = member
    if (letters.isNew()) return true
    const waited = now - member.sentAt + EARLY
    // What was lost comes with the next packet, so over a line that loses them that one has to be soon.
    const isLosing = this.isSmall ? letters.more > 1 : letters.more > 0
    const together = seat.place >= SLOTS ? (isLosing ? WATCHES_BADLY : WATCHES) : isLosing ? 1 : this.together
    const shown = this.shownTo(member, now)
    if (shown && frames?.isNew(shown.end)) {
      if (shown.frames - sentFrames >= together || waited >= (together + 1) * PERIOD || this.hasAnswer(member)) return true
    }
    if (letters.isUnsure(repeats) || frames?.isUnsure(repeats)) return waited >= (together + 1) * PERIOD
    return (member.ping !== null || member.owesConfirm) && waited >= ANSWERS
  }
  /** An order of his is in a frame that he has not been sent. */
  private hasAnswer({ game, frames, seat, sentFrames, late }: Member): boolean {
    return frames !== null && seat.place < SLOTS && late === null && (game!.given[seat.place] ?? 0) > sentFrames
  }
  /** Where few play all that they do has few bytes beside the heads of the packets. So it goes twice over each line, and thrice over one that has lost packets. */
  private get isSmall(): boolean {
    return this.slots.length <= USUAL_SLOTS
  }
  private get together(): number {
    return this.isSmall ? 1 : 2
  }
  private shownTo(member: Member, now: number): View | null {
    const { game, hasLeft } = member
    if (!game || hasLeft) return null
    if (game === this.game && this.handover?.holds(member, now)) return game.beginning
    return game.viewOf(member)
  }
  private framesFor(member: Member, { repeats }: Connection, now: number, room: number, isFirst: boolean): Frames | null {
    const { game } = member
    const shown = this.shownTo(member, now)
    if (!shown) return null
    const { frames, end, at, early } = shown
    const piece = member.frames!.next(now, room, repeats, isFirst, end)
    return piece && { game: game!.number, closed: frames, stamp: Math.floor(at) % 0x100000000, early: Math.round(early), speed: Math.round(game!.speed), piece }
  }
}
