// What a player and the relay say to each other. docs/multiplayer.md says how a game over the relay works.
//
// Three streams of bytes run between them: letters from the player, letters from the relay, and the frames of the game. A stream is a row of blocks, each with its length in front: a block is one letter, or one
// frame with its entries, packed (pack.ts; an empty frame is one byte). A packet carries pieces of streams, each with its place in the stream, and says how far the other side's streams have come. So a packet may be lost, come
// twice or late, and after a new connection both go on where they were. When the relay has started again it knows nothing of the two streams of letters ('anew'), and they begin anew; that of the frames goes on ('stands').

import { blob, exactly, type Field, flag, list, Malformed, message, oneOf, parts, record, type RecordOf, text, uint, upTo, type ValueOf, word } from './bytes.ts'
import { ending, result } from './record.ts'

/** Both sides have to have the same. It goes up with each change of anything in this file. */
export const PROTOCOL = 30

export const FRAMES_PER_SECOND = 30
/** Whoever is so many frames behind, and no more, keeps up while the clock runs. */
export const NEAR = 45
/** The most that can play in one game. A room has as many slots as its host says, from place 0 on, and at first the original's eight. */
export const SLOTS = 64
export const USUAL_SLOTS = 8
/** From SLOTS on sit those who watch, and only so many may come for that. */
export const WATCHING = 24
/** The others are for those without whom a game has begun, since they were not ready. At least the host plays. */
export const PLACES = SLOTS + WATCHING + SLOTS - 1
/** Stands for all who watch in the list of those to whom something is said. */
export const WATCHERS = SLOTS

export const MOST = {
  /** Orders name each unit that was selected, so in a large battle they are long. */
  order: 0x7FFF,
  chat: 1000,
  name: 60,
  /** The name of a player, as in the original. */
  player: 12,
  value: 500,
  values: 40,
  file: 8 << 20,
  piece: 0x4000,
  pointer: 16,
  /** One piece of a stream in a packet. */
  packet: 0x10000,
  /** The state of an engine, packed as it likes. */
  state: 32 << 20,
  /** A battle that was saved (battle.ts), which only the host and the relay send each other. */
  battle: 64 << 20,
} as const

/** What the players have chosen, or what their machines say of themselves. The relay does not understand it, but for the two lists below. */
export type Values = Map<string, string>
/** Of these only one slot may have the same. */
export const SOLE: ReadonlySet<string> = new Set(['color', 'start'])
/** The game's values with which its host's page deals out colors and teams in a room for more than eight (dealt.ts): numbers with commas between them, one for each place of the map. */
export const COLORS = 'colors'
export const TEAMS = 'teams'
/** When the host means to start, in milliseconds since 1970 by the clock of the relay's machine, or ''. It starts nothing: everybody sees how long it is until then. */
export const STARTS = 'starts'
/** The game's value that is '1' or '0' when the host has said whether whoever comes late can take the army of a computer. As long as he has not it is so above eight. */
export const LATECOMERS = 'latecomers'
export const letsLatecomersPlay = (values: Values, slots: number): boolean => (values.get(LATECOMERS) || (slots > USUAL_SLOTS ? '1' : '0')) === '1'
/** What the relay alone says of maps that have stopped the engines of most, and did it again from the beginning: nobody can begin with them here any more. Each with its pack, a line each. */
export const STOPS = 'stops'
const mapAndPack = (values: Values): string => `${values.get('mapCRC') ?? ''} ${values.get('pack') ?? ''}`
export const isStopped = (values: Values): boolean => (values.get(STOPS) ?? '').split('\n').includes(mapAndPack(values))
/** The last eight of them */
export const stopsWith = (values: Values): string => [mapAndPack(values), ...(values.get(STOPS) ?? '').split('\n')].slice(0, 8).join('\n')
/** The game's value with a mission that all in the room play as one army (src/engine/crew.ts), or ''. Whoever comes while they play sits down in a slot that is free. */
export const CREW = 'crew'
/** Where several lead one army: what each of them does, as the host has shared it out, in plain words by their places with | between them. It is a value of the host's own, so it can change while they play. */
export const PARTS = 'parts'
/** There too: somebody does not want to see the rest of the film before the game with this number. */
export const FILM = 'film'
/** In a room beside another one, where nobody presses a button to begin: so many the host's map has room for. */
export const ROOM_ON_MAP = 'places'
/** What the host's page says of its game when no machine has it: 'generals', the first of the two games, or 'mod', one with rules of its own. Else ''. */
export const OTHER_GAME = 'other'
/** What a machine says of itself, and what the host tells the others. All others are agreed on: when one of the game's changes, everybody has to say again that he is ready, and when one of his own does, he himself. */
export const FACTS: ReadonlySet<string> = new Set(['program', 'files', 'has', 'asked', 'timer', 'fixed', 'online', COLORS, STARTS, LATECOMERS, PARTS, FILM, OTHER_GAME])
/** The game's value with this name puts the room into the list of listing.ts, and says for which of the two games it is. */
export const LISTED = 'online'
/** The game's value that is '1' when the host works the game out and tells each player only what he can see. */
export const ANTI_MAPHACK = 'antimaphack'
/** The game's value with this name is '1' where whoever runs the relay has lent this room a machine that plays (machines.ts, takesPass). The relay alone writes it, and it goes with the room. */
export const PASS = 'pass'
/** The game's value with this name is '1' when the machines of all who play it can give their state and take another one's (handover.ts). The relay writes it at the start, so it goes with the game, also to a relay that takes it over. */
export const STATES = 'states'
/** The game's value with this name names others, with commas between them, and from then on nobody changes any of them in this room, whoever is the host. */
export const FIXED = 'fixed'

/** What becomes of the army of somebody for whom the others have waited for long enough. */
export const THEN = ['computer', 'lost', 'allies', 'stands'] as const
/** How many seconds the others wait for somebody who is gone or falls behind: each time, and in the whole game. */
export interface Waiting {
  each: number
  inAll: number
  then: (typeof THEN)[number]
}
export const TOURNAMENT: Waiting = { each: 60, inAll: 300, then: 'lost' }
/**
 * What holds when the host has not said anything else. The more there are who wait for one, and of whom one may be gone, the shorter it is: docs/multiplayer.md has the measurements. `isHosted`: one machine plays the match for all. Where that are
 * more than eight nobody waits, and it is only how long somebody has to come back (docs/hosted.md).
 */
export const usualWaiting = (players: number, isHosted = false): Waiting => ({ ...(isHosted && players > USUAL_SLOTS ? { each: players < 32 ? 30 : 20, inAll: 1800 } : players < 5 ? { each: 30, inAll: 180 } : { each: 2, inAll: 30 }), then: 'computer' })
/** How a player reads them. */
export const THEN_WORDS: Readonly<Record<Waiting['then'], string>> = { computer: 'Computer', lost: 'Defeat', allies: 'Allies', stands: 'Stand still' }
/** The same as a sentence that somebody can read who sees it for the first time: behind the time that is left. */
export const THEN_SAYS: Readonly<Record<Waiting['then'], (name: string) => string>> = { computer: () => 'then a computer plays', lost: name => `then ${name} has lost`, allies: () => 'then the allies get the army', stands: () => 'then the army stands still' }
/** He has lost when his time is up, and does not come back. */
export const isFinal = ({ then }: Waiting): boolean => then === 'lost' || then === 'allies'
export const isSameWaiting = (a: Waiting, b: Waiting): boolean => a.each === b.each && a.inAll === b.inAll && a.then === b.then

export interface Seat {
  place: number
  kind: 'open' | 'closed' | 'player' | 'computer'
  /** Of a person, the same as long as the room is there, at whatever place and by whatever name. Else 0. */
  id: number
  name: string
  /** Has a connection now. */
  isHere: boolean
  isReady: boolean
  /** The map, in percent. */
  loaded: number
  /** Out of the running game for good: he has left, or has lost by being gone for too long. */
  isOut: boolean
  /** Nobody waits for him: the others went on without him, and he has not caught up yet. */
  isLetGo: boolean
  /** Milliseconds that the others still wait for him. They run while the clock stands still for him. */
  left: number
  asksPause: boolean
  /** He plays in a room beside this one (beside.ts), and keeps his place here. Nobody waits for him. */
  isBeside: boolean
  /** The slots without whom he wants to go on. */
  without: readonly number[]
  /** Milliseconds from an order to its frame, as he measures it. */
  delay: number
  values: Values
}
export interface Held {
  reason: 'behind' | 'gone' | 'pause'
  /** The slots for whom the clock stands still. With a pause those who have not asked to go on. */
  slots: readonly number[]
  /** Of a pause: so many milliseconds later it ends by itself. 0: when those who play want it. */
  left: number
}
/** What those who play beside a room know of it. */
export interface Main {
  code: string
  /** A match runs there. */
  isPlaying: boolean
  /** More than eight can play there, for which a page needs more room from its beginning. */
  isMany: boolean
  /** STARTS of it. */
  starts: string
  /** The places here of those who have an army there again: its host has gone back to a moment at which they were not out yet. */
  needs: readonly number[]
}
/** Everything about a room that everybody in it knows. */
export interface Room {
  code: string
  /** The place of whoever may change the game's values, the computer players and the slots, and start. */
  host: number
  phase: 'room' | 'loading' | 'playing'
  /** The games of a room are counted from 1. 0: none has begun yet. */
  game: number
  seed: number
  held: Held | null
  /** The slots whose machines do not keep up. The clock goes on without them, and only they themselves are told. */
  slow: readonly number[]
  wait: Waiting
  /** Seconds that those who watch are behind the game. Null: nobody but the host may watch. */
  watch: number | null
  /** Nobody new comes in, whatever link he has. */
  isLocked: boolean
  /** So many play in rooms beside this one, or wait there. Null: its host wants none. */
  beside: number | null
  /** This room is beside that one, for those who are out of its match. */
  main: Main | null
  /** Behind this frame of the last game the host can let it go on, when something has gone wrong with it. Null: there has been none yet. In the room as it was at the start of a game: that one goes on from there. */
  back: number | null
  /** The next match is this battle that was saved, so far in, and these are to sit in their places again. All that is agreed on is as it was. */
  battle: { seconds: number; people: { place: number; name: string }[] } | null
  /** Is counted up with each change of what all players agree on: the map and the rules. */
  changes: number
  /** The game's. */
  values: Values
  /** All slots, and behind them those who watch. */
  seats: Seat[]
  /** The place of the reader of this. */
  me: number
}

const name = text(MOST.name)
const value = text(MOST.value)
const values: Field<Values> = (() => {
  const pairs = list(record({ name, value }), MOST.values)
  return {
    write: (to, map) => pairs.write(to, [...map].map(([name, value]) => ({ name, value }))),
    read: from => new Map(pairs.read(from).map(({ name, value }) => [name, value])),
  }
})()
const place = upTo(PLACES - 1)
/** Always one byte, so that a letter for one is soon one for another: roomFor. */
const me: Field<number> = {
  write: (to, value) => to.byte(value),
  read(from) {
    const value = from.byte()
    if (value >= PLACES) throw new Malformed('place')
    return value
  },
}
const slot = upTo(SLOTS - 1)
const slots: Field<readonly number[]> = list(slot, SLOTS)
const places: Field<readonly number[]> = list(place, PLACES)
const percent = upTo(100)
const seconds = upTo(3600)
const who = { place, kind: oneOf('open', 'closed', 'player', 'computer'), id: uint, name, values }
const state = { isHere: flag, isReady: flag, loaded: percent, isOut: flag, isLetGo: flag, left: uint, asksPause: flag, isBeside: flag, without: slots, delay: uint }
const seat: Field<Seat> = record({ ...who, ...state })
/** What a seat is, and how it is, which changes more often. */
export const seatWho = record(who)
export const seatState = record({ place, ...state })
export const waiting: Field<Waiting> = record({ each: seconds, inAll: seconds, then: oneOf(...THEN) })
const orNull = <T>(of: Field<T>): Field<T | null> => ({
  write(to, value) {
    flag.write(to, value !== null)
    if (value !== null) of.write(to, value)
  },
  read: from => flag.read(from) ? of.read(from) : null,
})
const head = {
  host: place, phase: oneOf('room', 'loading', 'playing'), game: uint, seed: word, held: orNull(record({ reason: oneOf('behind', 'gone', 'pause'), slots, left: uint })), slow: slots, wait: waiting, watch: orNull(seconds), isLocked: flag, beside: orNull(uint), main: orNull(record({ code: name, isPlaying: flag, isMany: flag, starts: value, needs: places })), back: orNull(uint), battle: orNull(record({ seconds: uint, people: list(record({ place: slot, name }), SLOTS) })), changes: uint, values,
}
export const roomHead = record(head)
export const room: Field<Room> = record({ code: name, ...head, seats: list(seat, PLACES), me })
const changed = { head: orNull(roomHead), gone: list(place, PLACES), who: list(seatWho, PLACES), states: list(seatState, PLACES), me }
/** What has changed in a room: its head, whose place is empty, what other seats are and how they are. */
export type Changed = RecordOf<typeof changed>

/** How many can play in it. */
export const slotsIn = ({ seats }: Room): number => seats.filter(({ place }) => place < SLOTS).length

/** The same room for another reader. Only `me` differs, which is the last byte. */
export function roomFor(letter: Uint8Array, me: number): Uint8Array {
  const own = letter.slice()
  own[own.length - 1] = me
  return own
}

/** What a computer has, for whoever may take it: its slot, the number of its army in the files, units and buildings. */
export const army = record({ slot, side: uint, units: uint, buildings: uint })
export type Army = ValueOf<typeof army>
/** From so many he can choose. */
export const ARMIES = 3

/** From a player to the relay. What he may not do, or what comes too late, changes nothing. */
export const upLetter = message({
  /** Goes into the frame that is open. */
  order: { bytes: blob(MOST.order) },
  /** The map, in percent. The clock begins when all players have said 100. */
  loaded: { game: uint, percent },
  /** The checksum of the state after a frame. A later one for the same frame counts in its place. */
  sum: { game: uint, frame: uint, sum: word },
  /** The sums of this frame are not the same for all, and after working it out again this player's is as before. */
  stuck: { game: uint, frame: uint },
  /** Whether this player's machine bears 60 steps a second: see Game.choose. */
  bears: { game: uint, isFull: flag },
  /** To these slots and WATCHERS, or with null to all. */
  chat: { to: orNull<readonly number[]>(list(upTo(WATCHERS), SLOTS + 1)), text: text(MOST.chat) },
  rename: { name },
  /** A value of the player himself; of a computer player, by the host; with GAME for the place one of the game's, by the host. Empty is none. */
  set: { place: upTo(PLACES), name, value },
  /** How long everybody waits for whoever is gone, by the host. Null: as usual for so many players. */
  wait: { wait: orNull(waiting) },
  /** How many seconds those who watch are behind the game, by the host. With null they have to go. */
  watch: { seconds: orNull(seconds) },
  /** To an open slot, or to a place from 8 on to watch. A computer player is moved by the host. */
  move: { from: place, to: place },
  /** How many can play, by the host. Whoever sits behind them moves to a free one before, and where there is none there are so many more. */
  slots: { count: upTo(SLOTS) },
  /** What an empty slot is, or a computer's, by the host. */
  slot: { slot, becomes: oneOf('open', 'closed', 'computer') },
  /** The same of all in which nobody sits, and how strong the computers are. */
  fill: { becomes: oneOf('open', 'closed', 'computer'), level: text(20) },
  /** Sends somebody away, by the host, also out of a running game. For good: neither he nor his address comes in again. The second time it is for good anyway. */
  remove: { id: uint, isForGood: flag },
  /** He is called Player and his number from now on, whatever he says, by the host, also in a running game. */
  hide: { id: uint },
  /** Where his mouse points, for those who lead an army with him (src/engine/crewdraw.ts). It is no part of the game: nobody waits for it, and the relay leaves out what comes too often. */
  points: { bytes: blob(MOST.pointer) },
  /** He is out of this match, or only watches it, and wants to play another one beside it. The answer is 'aside'. */
  aside: {},
  /** An address for the window of his stream, and so many seconds later than it happens it shows the match, by the host. It is never earlier than for those who watch, nor than three minutes when he plays himself. The answer is 'stream'. */
  stream: { late: seconds },
  /** He has come in the middle of the match, and wants to know which armies of computers he could take. The answer is 'armies'. */
  armies: {},
  /** He takes one of them, and plays from then on. The game comes to him anew, also when he does not get it: then 'armies' says what is left. */
  take: { game: uint, slot },
  /** What the computers have, by the page of the host where no machine plays for all. */
  counts: { game: uint, armies: list(army, SLOTS) },
  /** Whether there are matches beside this room, by the host. Those that run go on to their end. */
  besides: { are: flag },
  /** Nobody new comes in, by the host. Whoever has a place here comes back to it. */
  lock: { is: flag },
  /** The room gets another code, by the host. With the old one nobody comes in any more but those who have a place here. */
  renew: {},
  /** The game goes on from an earlier moment, by the host: the one that Room.back says. */
  back: { game: uint, frame: uint },
  /** The match as it is now becomes a file, by the host: it comes to him as one that he has asked for, under the name of battle.ts. */
  save: { game: uint },
  /** The running game is over for all, by the host, and everybody sees the score. He can still let it go on from an earlier moment. */
  end: { game: uint },
  /** This one is the host from now on, as if the room were his too, by the host. Whoever had it keeps it beside him: each of them stands in for the other. */
  host: { id: uint },
  /** Somebody at the start page is the one he says he is, and has his place from now on, or is not, by the host or whoever stands in for him: 'claims'. */
  answer: { id: uint, is: flag },
  /** He hears nothing more of what this one says, or with 0 of what anybody says. It holds for him alone. */
  mute: { id: uint, is: flag },
  /** He is out of the game, or gives it up, and sees the rest of it so many seconds later. All of it comes to him anew. */
  late: { game: uint, seconds },
  /** Counts only for what he has seen: `changes` is that of his room. */
  ready: { is: flag, changes: uint },
  /** By the host, when all players are ready. Or without those who are not: they watch this game, and have a slot again behind it. */
  start: { isWithout: flag },
  /** Out of the running game for good. He stays in the room. */
  leave: { game: uint },
  /** The clock stands still when all players ask for it, and goes on when all have taken it back, or half a minute after the first one. */
  pause: { is: flag },
  /** Go on without this slot, for which the clock stands still, before his time is up. It happens when more than half of the others want it and he has kept them waiting for long enough (SOONER in game.ts). */
  without: { slot, is: flag },
  /** Asks for a file that somebody in the room has. */
  want: { name },
  /** A file, as an answer to 'wanted'. Its pieces follow, all of them as large as they may be but the last. */
  file: { name, size: upTo(MOST.battle) },
  piece: { bytes: blob(MOST.piece) },
  /** Out of the room. The place is free. */
  bye: {},
  /** The game that he plays is decided, or the host has ended it, and this is what came of it on his computer. No name is in it (record.ts). */
  ends: { game: uint, ...ending },
  /** What the relay lacks of the stream of this game, as an answer to 'stands'. */
  rest: { game: uint, at: uint, bytes: blob(MOST.packet) },
  /** Goes on from the state behind this frame, or cannot: it was not right. Then the game comes from its beginning. */
  took: { game: uint, frame: uint, isRight: flag },
})
/** The place in `set` for the game's own values. */
export const GAME = PLACES

/** From the relay to a player. */
export const downLetter = message({
  /** Comes first, and later what has changed of it. */
  room: { room },
  changed,
  chat: { place, name, text: text(MOST.chat) },
  points: { place, bytes: blob(MOST.pointer) },
  /** Whom he does not hear: these, or nobody at all. */
  muted: { isAll: flag, ids: list(uint, PLACES) },
  /** To the host and whoever stands in for him: these say on the start page that they were playing and come from another computer or browser (claims.ts). `isSameHouse`: from the address of the one who is missing. */
  claims: { all: list(record({ id: uint, name, isSameHouse: flag }), 8) },
  /** In this frame the states are no longer the same. */
  differs: { game: uint, frame: uint, sums: list(record({ slot, sum: word }), SLOTS) },
  /** To those who watch, when they have all of it, and to whoever was gone at the end: everybody has left this game, and it has so many frames. */
  over: { game: uint, frames: uint },
  /** He can play in this room beside this one, with the same token. Without a code there is no place now. */
  aside: { code: name },
  /** The word that opens the window of a stream for this room, and how late it really is. */
  stream: { key: exactly(16), late: uint },
  /** Those that he can take, the largest first. */
  armies: { armies: list(army, ARMIES) },
  /** Somebody lacks this file: whoever has it sends it. */
  wanted: { name },
  file: { name, size: upTo(MOST.battle) },
  piece: { bytes: blob(MOST.piece) },
  /**
   * To somebody who has said in `hello` what he has of this game: so many bytes of it are right. If he has more he gives the rest. If none are right the game comes to him from the beginning.
   * The game has so many frames, and orders of his that are in none of them have been lost. `isOn`: it goes on already. Else somebody may still give more of them, and they end where the stream is packed anew.
   */
  stands: { game: uint, right: uint, frames: uint, isOn: flag },
  /**
   * To somebody who is far behind or has parted from the others: the state behind this frame comes (`state` of the packets), and with it he shall have this sum. The frames go on behind the place `at` of the stream, and all before
   * that place has the sum `before` (sumOn).
   */
  state: { game: uint, frame: uint, sum: word, at: uint, before: word },
  /** To the host: what stays of a match of this room that is over, or has gone on from an earlier moment. One that began at the same time counts in its place. */
  result: { result },
  /** A machine plays this game for all (Anti-maphack), and lets in whoever has this ticket: at /play/MATCH beside the address of the relay (src/net/hosted.ts). Without a number there is none: no machine is free, or, with the name of the match, the machine cannot play its map. */
  played: { game: uint, match: text(40), ticket: exactly(16) },
})
export type UpLetter = ValueOf<typeof upLetter>
export type DownLetter = ValueOf<typeof downLetter>

/** Why the relay has closed a connection. It makes no sense to come again, but for 'busy' to a room that is there, for 'anew': the relay knows nothing of the streams of this page, which has to begin them anew, and for 'seated': he has watched, and has the
 * place of somebody who plays from now on, for which his page has to load the game anew. */
export const CLOSED = ['no room', 'full', 'busy', 'version', 'malformed', 'elsewhere', 'removed', 'anew', 'locked', 'seated'] as const
export type Closed = (typeof CLOSED)[number]

export class OtherProtocol extends Error {}
const protocol: Field<number> = {
  write: uint.write,
  read(from) {
    if (uint.read(from) !== PROTOCOL) throw new OtherProtocol()
    return PROTOCOL
  },
}
/** `at` is the place of the first byte in the stream. */
const piece = record({ at: uint, bytes: blob(MOST.packet) })

/** A part of a state, and when it was sent, in milliseconds of the sender's clock. `size` is that of all of it. To a page each delivery has a number of its own, from 1 on: the same state may come again, and parts of an earlier delivery late. To the relay it is 0. */
const ofState = record({ game: uint, frame: uint, delivery: uint, size: upTo(MOST.state), at: uint, stamp: word, bytes: blob(MOST.packet) })
/** So many bytes of it are here. The stamp is that of the last packet, which has waited for so many milliseconds, and for so many at most before the page has heard it. */
const hasState = record({ game: uint, frame: uint, delivery: uint, has: uint, stamp: word, held: uint, unheard: uint })
export type OfState = ValueOf<typeof ofState>
export type HasState = ValueOf<typeof hasState>

/** Who I am. Stands in each packet until the relay has answered on this connection. */
export const hello = record({
  protocol,
  /** Empty: make a room. */
  code: name,
  /** 16 random bytes that the player makes and keeps. Whoever comes with them is this player, also from another page. */
  token: exactly(16),
  /** Another number each time the page is loaded. With the same one the streams go on, with another one they begin anew. */
  life: word,
  name,
  /** So many kilobits a second came of the page from whoever hands it out, or 0: the browser had it already. */
  loads: uint,
  /** The relay has answered to this life before. */
  isBack: flag,
  /** What this page has of the running game, when the letters begin anew: so many bytes of its stream, and their sum (sumOn). */
  has: orNull(record({ game: uint, bytes: uint, sum: word })),
  /** The engine can give all of its state as bytes and go on from that of another one. */
  hasStates: flag,
  /** The engine of this player has just ended with an error, behind this frame. */
  fell: orNull(record({ game: uint, frame: uint })),
})
export type Hello = ValueOf<typeof hello>

/** From a player to the relay. */
export const upPacket = parts({
  hello,
  /** `id` comes back as `pong`. `delay` is what the others see as Seat.delay. */
  ping: record({ id: uint, delay: uint }),
  /** So many bytes of the relay's letters are here. */
  confirmed: uint,
  /** So many bytes of this game's frames are here, so many frames have run, and so many are here and due that have not run. `took`: so many times he has said that letter. What he said of the frames before counts no more, and may come later. */
  frames: record({ game: uint, took: uint, confirmed: uint, ran: uint, behind: uint }),
  letters: piece,
  /** This line loses packets: each byte shall go so many times more. And when something is missing now everything that is not confirmed shall go again. */
  loses: record({ more: upTo(2), isMissing: flag }),
  state: ofState,
  hasState,
})
/** From the relay to a player. */
export const downPacket = parts({
  closed: oneOf(...CLOSED),
  /** `held`: so many milliseconds it has waited for this packet. */
  pong: record({ id: uint, held: uint }),
  confirmed: uint,
  letters: piece,
  frames: record({
    game: uint,
    /** So many frames are closed for the reader, */
    closed: uint,
    /** the last of them has its time at this moment, in milliseconds of the relay's clock. */
    stamp: word,
    /** So many milliseconds before its time it was closed, since an order was in it. */
    early: upTo(10_000),
    /** The clock's speed in percent. */
    speed: upTo(100),
    piece,
  }),
  state: ofState,
  hasState,
})
export type UpPacket = ValueOf<typeof upPacket>
export type DownPacket = ValueOf<typeof downPacket>
export type Frames = NonNullable<DownPacket['frames']>
