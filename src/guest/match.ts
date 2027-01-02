// A match that another machine plays and this page only shows (docs/seen-only.md): the host sends what this player sees, and his orders go there. The engine has a game over a network for it, whose frames are src/rust/logic.ts
// over the letters, and whose line is line.ts of this folder.

import {
  AudioEventRTS, Coord3D, G, type GameInfo, type Gone, GameMessage_Type, LANGameInfo, NAMEKEY, type Object as Thing, Outfit, ParseAsciiStringToGameInfo, PlayedBy, type Player, type PlayerTemplate, RGBColor, SlotState, type SpecialPowerType, goOnOverLine, startNetworkGame, type VictoryConditions, WITHOUT, OF_OTHERS,
  timeOfFrame,
} from '../engine/all.ts'
import { abreast } from '../net/abreast.ts'
import type { Connect } from '../net/client.ts'
import { HostedLine, type HostedPlayer, type HostedScore } from '../net/hosted.ts'
import { reached } from '../net/reach.ts'
import { GOES_OVER } from '../net/runs.ts'
import type { LineEvent } from '../net/line.ts'
import { seeThroughRust } from '../rust/fog.ts'
import { RustLogic } from '../rust/logic.ts'
import { NOTE } from '../seen/kinds.ts'
import { keyOf } from '../seen/letter.ts'
import { type Row, ROW, rowOf as rowFrom } from '../warmap/person.ts'
import { Clocks } from './clocks.ts'
import { Letters, WATCHER } from './letters.ts'
import { GuestLine, readerOf, type SeatNow } from './line.ts'
import { Lists } from './lists.ts'
import { Own } from './own.ts'
import { LetterTwins } from './twins.ts'

/** Milliseconds from one word about the view to the next, and how much of the ground is seen each way, by the height of the camera. */
const LOOKS = 100, ACROSS = 0.95, UP = 0.92
/** In NOTE.SCORE the number of the name of his side stands behind so many words. */
const SIDE = 9
/** Places in NOTE.WHO: behind the second word, for whoever watches, what somebody has */
const ALIVE = 0, STANDS = 2
/** As in every room: a line about who is gone for a moment would only come and go. Milliseconds */
const PATIENCE = 1500

/** So many milliseconds of its rounds a page may have no part in its match before it says so, and so much counts of a round at most: in a longer one it was busy itself. */
const OUT = 5000, ROUND = 200
/** So many milliseconds somebody has to read why his base stands again. */
const READS = 15_000

/** What a room has to do with a match that it has agreed on: `showMatch` of src/engine/room.ts. */
export interface RoomOfMatch {
  /** As it was agreed on. */
  game: LANGameInfo
  hear(event: LineEvent): void
  /** Whether nothing comes from the machine any more, in each round. */
  lost(is: boolean): void
  /** The machine has ended the line of this page before the match was over on it, in each round. */
  ended(): void
  /** So many seconds later than it happens whoever watches sees it, and whoever has lost. */
  late(): number
  /** What becomes of the army in this slot when its player does not come back in time, as in every room */
  then(slot: number): string
  /** Whether somebody is there who gets what he had */
  hasAlly(slot: number): boolean
  /** This player has gone out of the match. */
  leave(): void
  /** This page has worked the match out itself until now. */
  isUnderWay: boolean
  /** It begins here in this moment. */
  begins(): void
}

export class GuestMatch {
  readonly twins = new LetterTwins()
  readonly logic: GuestLogic
  line: GuestLine | null = null
  letters: Letters | null = null
  readonly hosted: HostedLine
  /** By this name its logic knows a game as its own (src/rust/line.ts). */
  private readonly engine: string
  /** The room in which it was agreed on, or null: then all stands in what the host says. */
  private readonly room: RoomOfMatch | null
  /** The match that has been begun here. */
  private begun = -1
  /** Its map has been begun. */
  private isIn = false
  /** A match begins: so many slots it has, and the names of the people in them. */
  onBegin: (slots: number, names: ReadonlyMap<number, string>) => void = () => {}
  /** The slot of this player, as the host has said it last. */
  private me = -1
  /** Who has the frames of other games on this page. */
  before: { UPDATE(): void } | null = null
  /** The match begins here in the next moment, and until then what this page has worked out itself went on (src/net/goesover.ts). */
  onStart: () => void = () => {}
  /** Of a room: this page is out of the match. */
  onEnd: () => void = () => {}
  private players: readonly HostedPlayer[] = []
  /** When the host had said what is played, when its map stood here, and when its first frame ran, in milliseconds since the page was asked for. Tools say it. */
  readonly times = { told: 0, loaded: 0, shown: 0 }

  constructor(hosted: HostedLine, room: RoomOfMatch | null = null) {
    this.hosted = hosted
    this.room = room
    hosted.onDrop = why => console.warn(`The line to the match is opened again: ${why}`)
    // What a page says of itself in rooms and recordings is who has the frames of its other games.
    const own = PlayedBy.engine
    this.logic = new GuestLogic(this.twins)
    this.engine = PlayedBy.engine
    PlayedBy.engine = own
    this.twins.onSuperweapon = (owner, look) => this.warn(owner, look)
  }
  /** `ticket`: 32 hexadecimal digits. `then` is called when something has come. */
  static at(addresses: readonly string[], ticket: string | Uint8Array, then: () => void, room: RoomOfMatch | null = null, connect = abreast): GuestMatch {
    const bytes = typeof ticket === 'string' ? Uint8Array.from({ length: 16 }, (_, i) => parseInt(ticket.slice(2 * i, 2 * i + 2), 16)) : ticket
    const calling = (connect: Connect): Connect => events => connect({ ...events, packet(bytes, cameAt) {
      events.packet(bytes, cameAt)
      then()
    } })
    return new GuestMatch(new HostedLine(addresses.map(reached(connect)).map(calling), bytes), room)
  }

  /** In each round of the page. */
  update(now: number): void {
    if (this.line) this.line.step(now)
    else this.hosted.step(now)
    this.look(now)
    // Once it has begun here he is in it until its line is left, whatever else stands on this page for a moment. Before that a game runs that this page works out itself, or the battle behind the menu.
    const hasBegun = this.begun !== -1 && !this.starts, hasLine = hasBegun && this.line !== null && G.TheNetwork?.m_line === this.line && G.TheNetwork.hasGame()
    const isIn = hasBegun && ((G.TheGameLogic !== null && G.TheGameLogic.isInGame() && !G.TheGameLogic.isInShellGame()) || (this.isIn && hasLine)), { letters } = this
    this.lookWhetherOut(now, hasLine)
    const { setup } = this.hosted
    // Whoever has lost watches from then on. His base stands again there, and he has to know that this is the past.
    if (setup && setup.match === this.begun && this.me !== setup.me) this.past = this.isLate ? { since: null } : null
    this.me = setup?.me ?? -1
    if (letters?.backTo != null) {
      if (this.past?.since === null) this.past.since = now
      else this.say(`Back to ${timeOfFrame(letters.backTo)}`)
      ;(G.TheVictoryConditions as VictoryConditions).goBack()
      letters.backTo = null
    }
    if (this.times.loaded === 0 && isIn && !G.TheGameLogic!.isLoadingMap()) this.times.loaded = now
    if (this.times.shown === 0 && this.letters && this.letters.ran > 0) this.times.shown = now
    if (this.isIn && !isIn) G.TheGameLogic!.m_onlyShows = false
    if (this.room && this.isIn && !isIn) return this.end()
    this.isIn = isIn
    this.room?.lost(isIn && this.hosted.isLost)
    if (hasLine && this.hosted.closed !== null && !this.line!.over) this.room?.ended()
    if (isIn && !this.hasCompared && this.letters!.ran > 0) this.compare()
    if (this.line?.over && !this.hasScore) this.score(this.line.over.scores)
    if (this.hasScore && isIn) this.learnAll()
    if (this.starts && this.letters!.isReady) {
      const { starts } = this
      this.starts = null
      starts()
    }
    if (!setup || setup.match === this.begun || !G.TheShell || G.TheWritableGlobalData!.m_playIntro) return
    this.begun = setup.match
    this.past = null
    Object.assign(this.times, { told: now, loaded: 0, shown: 0 })
    this.hasCompared = false
    this.hasScore = false
    this.players = setup.players
    const me = setup.players.find(({ slot }) => slot === setup.me), names = new Map(setup.players.map(({ slot, name }) => [slot, name]))
    this.twins.letters = this.letters = new Letters(readerOf(setup), { across: setup.across, cells: setup.wide * setup.high }, this.hosted)
    this.line = new GuestLine(me?.slot ?? -1, this.hosted, this.letters, id => this.twins.nameOf(id), names)
    this.line.step(now)

    // Both engines have 64 colours in a game of more than eight (src/engine/manycolours.ts).
    if (setup.players.length > 8) G.TheMultiplayerSettings!.addColorsForMany()
    const game = this.room?.game ?? new LANGameInfo()
    if (!this.room) {
      game.enterGame()
      // The seed is the host's secret, and the line is nothing without one.
      if (!ParseAsciiStringToGameInfo(game, `SD=0;${setup.settings}`)) throw new Error(`These settings nobody can read: ${setup.settings}`)
    }
    // What was left to chance the host has drawn, and says as much of it as this player may know.
    for (const { slot, name, side, color, start } of setup.players) {
      const place = game.getSlot(slot)
      if (!place) continue
      if (!this.room && place.isHuman()) place.setName(name)
      if (side > 0) place.setPlayerTemplate(side - 1)
      if (color > 0) place.setColor(color - 1)
      if (start > 0) place.setStartPos(start - 1)
    }
    game.setEngine(this.engine)
    this.line.onLeave = () => this.room?.leave()
    this.line.onSeat = (slot, is, was) => this.seat(slot, is, was)
    this.line.onName = (slot, name) => this.rename(slot, name, game)
    this.line.onScore = score => this.keep([score])
    this.computers = new Set((/(?:^|;)S=([^;]*)/.exec(setup.settings)?.[1] ?? '').split(':').flatMap((slot, i) => (slot.startsWith('C') ? [i] : [])))
    this.line.onPlayers = players => {
      for (const { slot, index, side, isComputer } of players) {
        const template = side > 0 ? G.ThePlayerTemplateStore!.getNthPlayerTemplate(side - 1) : null
        this.learn(index, template)
        // In the list beside a match of many a computer is called after its army.
        if (template && isComputer) this.onRename(slot, template.getDisplayName())
      }
    }
    const line = this.line, begins = (begin: () => void): void => {
      this.room?.begins()
      this.onStart()
      G.TheGameLogic!.m_onlyShows = true
      begin()
      G.TheNetwork!.onEvent = event => this.hear(event, game)
      this.onBegin(Math.max(...setup.players.map(({ slot }) => slot)) + 1, new Map(setup.players.filter(({ isComputer }) => !isComputer).map(({ slot, name }) => [slot, name])))
    }
    // What this page has worked out itself until now goes on until the first picture of the match is here, and then everything stays where it stands.
    if (this.wasUnderWay) {
      this.wasUnderWay = false
      this.starts = () => begins(() => {
        this.twins.isUnderWay = true
        goOnOverLine(game, me?.slot ?? -1, line)
        this.logic.goesOnHere()
        this.begins()
      })
      return
    }
    begins(() => startNetworkGame(game, me?.slot ?? -1, line))
    this.begins()
  }
  /** Nothing of the match comes onto this picture any more, and nobody has left it: only a page that begins anew is in it again. */
  get isOut(): boolean { return this.outFor > OUT }
  private outFor = 0
  private lastRound = 0
  private ranThen = 0
  /** The host has closed the line for good, or frames are due and nobody runs them here. */
  private lookWhetherOut(now: number, hasLine: boolean): void {
    const ran = this.letters?.ran ?? 0, stands = ran === this.ranThen, round = Math.min(now - this.lastRound, ROUND)
    this.ranThen = ran
    this.lastRound = now
    const isOut = hasLine && !this.line!.over && (this.hosted.closed !== null || (stands && (G.TheNetwork!.isInGame() ? this.letters!.due(now, 1) > 0 : !G.TheGameLogic!.isLoadingMap())))
    this.outFor = isOut ? this.outFor + round : 0
  }

  /** This page has worked the match out itself until now, and another machine leads it from here on (src/net/goesover.ts). Said before the first `update`. */
  set isUnderWay(is: boolean) {
    this.wasUnderWay = is
    this.hosted.waitsForFirst = is ? 2 * GOES_OVER.opens : 0
  }
  private wasUnderWay = false
  private starts: (() => void) | null = null
  private begins(): void {
    Outfit.told = id => this.twins.outfitOf(id)
    // The orders of one player alone are no recording of a game.
    G.TheRecorder!.startRecording = () => {}
    this.decide()
  }

  /** What the engine was told for the time of the match it forgets again. */
  end(): void {
    this.hosted.close()
    this.room?.lost(false)
    Clocks.end()
    Outfit.told = null
    seeThroughRust(false)
    for (const [it, name] of [[G.TheVictoryConditions, 'hasSinglePlayerBeenDefeated'], [G.TheRecorder, 'startRecording']] as const) Reflect.deleteProperty(it!, name)
    this.onEnd()
  }

  /** The headquarters say that a superweapon stands, and whose, as a building that is here does it. */
  private warn(owner: number, look: number): void {
    const player = G.ThePlayerList!.getNthPlayer(owner), powers = Lists.powersOf(this.twins.lists?.things.get(look))
    const building = { m_interfaces: { m_specialPower: [] }, hasSpecialPower: (power: SpecialPowerType) => powers.includes(power), getControllingPlayer: () => player, getTeam: () => player?.getDefaultTeam() ?? null }
    player?.tellOfSuperweapon(building as unknown as Thing)
  }

  private hasCompared = false
  /** So many players have another number here than with the host: a fault, or more of them than the map has places for. */
  strangers = 0
  /** Both engines make the same list of players out of the same map and settings, and the letters count on it. */
  private compare(): void {
    this.hasCompared = true
    for (const { slot, index } of this.players) {
      const here = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`))?.getPlayerIndex()
      if (here === index) continue
      this.strangers++
      console.error(`The player in slot ${slot} has the number ${index} with the host and ${here} here.`)
    }
  }

  /** What chance has made of somebody this engine has guessed wrong, until it is told. */
  private learn(index: number, template: PlayerTemplate | null): void {
    const player = G.ThePlayerList!.getNthPlayer(index)
    if (player && template) player.m_playerTemplate = template
  }
  /** At the end everybody is told, for the score. */
  private learnAll(): void {
    const { guest } = this.letters!, all = G.ThePlayerTemplateStore!
    for (const { index } of this.players) {
      const words = guest?.notes.get(keyOf({ kind: NOTE.SCORE, about: index, isOfThing: false }))?.words, side = words ? guest!.text(words[SIDE] ?? 0) : ''
      if (side === '' || G.ThePlayerList!.getNthPlayer(index)?.getPlayerTemplate()?.getSide() === side) continue
      this.learn(index, Array.from({ length: all.getPlayerTemplateCount() }, (_, at) => all.getNthPlayerTemplate(at)!).find(it => it.isPlayableSide() && it.getSide() === side) ?? null)
    }
  }

  private hasScore = false
  /** What stood in nobody's letters as long as the match went on. */
  private score(scores: readonly HostedScore[]): void {
    this.hasScore = true
    this.keep(scores)
    // Nobody has won: the host of the room has ended it, and the engine here would wait for a victory that does not come.
    if (!scores.some(({ hasWon }) => hasWon)) this.room?.hear({ kind: 'over' })
  }
  private keep(scores: readonly HostedScore[]): void {
    for (const it of scores) {
      const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${it.slot}`)), to = player?.getScoreKeeper()
      if (!player || !to) continue
      Object.assign(to, { m_totalUnitsBuilt: it.unitsBuilt, m_totalUnitsLost: it.unitsLost, m_totalBuildingsBuilt: it.buildingsBuilt, m_totalBuildingsLost: it.buildingsLost, m_totalMoneyEarned: it.earned })
      // It counts for each enemy, and only the sum is shown. What one destroys of his own does not count.
      const other = (player.getPlayerIndex() + 1) % G.ThePlayerList!.getPlayerCount()
      to.m_totalUnitsDestroyed.fill(0)
      to.m_totalBuildingsDestroyed.fill(0)
      to.m_totalUnitsDestroyed[other] = it.unitsDestroyed
      to.m_totalBuildingsDestroyed[other] = it.buildingsDestroyed
    }
  }

  /** What the host says of a player to whoever watches, and to nobody who plays */
  rowOf(player: number): Row | null {
    const words = this.letters?.guest?.notes.get(keyOf({ kind: NOTE.WHO, about: player, isOfThing: false }))?.words
    return words && words.length >= STANDS + ROW ? rowFrom(words.subarray(STANDS)) : null
  }

  private lookedAt = 0
  /** What the screen shows comes first in the letters. */
  private look(now: number): void {
    if (now - this.lookedAt < LOOKS || !G.TheGameLogic?.isInGame()) return
    this.lookedAt = now
    const view = G.TheTacticalView!, at = new Coord3D(), high = view.getHeightAboveGround()
    view.getPosition(at)
    this.hosted.look({ x: at.x, y: at.y, across: high * ACROSS, up: high * UP })
  }

  /** Who has lost the host says: most of what others have is not here. */
  private decide(): void {
    const isOut = (player: Player | null): boolean => {
      const words = player && this.letters?.guest?.notes.get(keyOf({ kind: NOTE.WHO, about: player.getPlayerIndex(), isOfThing: false }))?.words
      return words ? words[ALIVE] === 0 : false
    }
    ;(G.TheVictoryConditions as VictoryConditions).hasSinglePlayerBeenDefeated = isOut
  }

  private hear(event: LineEvent, game: GameInfo): void {
    if (this.room && event.kind === 'chat') this.room.hear(event)
    else if (event.kind === 'chat') this.hearChat(event.slot, `[${event.name}] ${event.text}`, game)
    else if (event.kind === 'held') this.say('Paused')
    else if (event.kind === 'goes on') this.say('Resumed')
  }
  /** He has lost and watches, later than it happens, and since when he sees that: until then his picture stands. */
  private past: { since: number | null } | null = null
  /** He watches, and the room has said that they see the match later. */
  private get isLate(): boolean {
    const { setup } = this.hosted
    return setup !== null && readerOf(setup) === WATCHER && (this.room?.late() ?? 0) > 0
  }
  /** For the upper edge of the page: why the clock of the match stands, as it is said before a name, the name, and what comes behind it. */
  waits(now: number): readonly [string, string, string] | null {
    const stands = this.line?.stands, { past } = this
    if (!stands && past && (past.since === null || now - past.since < READS)) return [`You have lost. You see the rest ${this.room!.late() / 60} min late.`, '', '']
    // He has the map at once, and then nothing for these minutes.
    if (!stands) return this.isLate && this.letters?.ran === 0 ? [`You see this match ${this.room!.late() / 60} min late. It has not begun for you yet.`, '', ''] : null
    const { why, name, more, until } = stands, left = Math.max(0, Math.ceil((until - now) / 1000)), time = until > 0 ? ` ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : ''
    if (why === 'most') return ['Most players have lost their connection. Waiting.', '', time]
    if (why === 'loading') return ['Waiting for ', name, `${more > 0 ? ` and ${more} more` : ''}.${time}`]
    return [name === '' ? 'Paused' : 'Paused by ', name, `.${time}`]
  }
  /** For whom the match stands still, as in every room, and a button to go on without him. Where more than eight play it never does. */
  gone(now: number): readonly Gone[] {
    const { line } = this
    if (!line) return []
    return line.away.filter(({ slot, since, until }) => slot !== line.slot && now - since > PATIENCE && until - now > PATIENCE).map(({ slot, isHere, until, votes }) => {
      const left = Math.ceil((until - now) / 1000), time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
      return { slot, name: this.nameOf(slot), why: isHere ? 'behind' : 'gone', time: this.room ? `${time}, ${this.room.then(slot)}` : time, votes, of: line.others, canVote: line.slot !== WATCHER && !line.isOut && !line.hasVoted(slot) }
    })
  }
  /** Somebody is called otherwise from now on: in the score, in the list beside a match of many, and wherever he is named. */
  private rename(slot: number, name: string, game: GameInfo): void {
    const player = G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`))
    this.players = this.players.map(it => (it.slot === slot ? { ...it, name } : it))
    const place = game.getSlot(slot)
    place?.setName(name)
    if (place?.isAI()) Object.assign(place, { m_state: SlotState.SLOT_PLAYER, m_IP: slot + 1 }) // He has come late.
    if (player) player.m_playerDisplayName = name
    this.onRename(slot, name)
  }
  onRename: (slot: number, name: string) => void = () => {}

  /** The slots in which a computer began and nobody has come late yet to take its army */
  private computers = new Set<number>()
  /** The words of every room. */
  private seat(slot: number, is: SeatNow, was: SeatNow): void {
    const isMine = slot === this.line!.slot, name = this.nameOf(slot)
    if (this.computers.has(slot)) {
      if (is !== 'here' || name === '') return
      this.computers.delete(slot)
      return this.say(isMine ? WITHOUT.comes : OF_OTHERS.comes(name))
    }
    if (this.letters!.ran === 0) return // All still come.
    if (is === 'computer') this.say(isMine ? WITHOUT.computer : OF_OTHERS.computer(name))
    else if (is === 'stands') this.say(isMine ? WITHOUT.stands : OF_OTHERS.stands(name))
    else if (is === 'here' && isMine && (was === 'computer' || was === 'stands')) this.say(WITHOUT.back)
    else if (isMine) return // That his line is gone he reads as in every room.
    else if (is === 'here' && was !== 'out') this.say(OF_OTHERS.back(name))
    else if (is === 'gone' && !this.line!.away.some(other => other.slot === slot)) this.say(`${name} has lost the connection.`) // Where all wait for him the page says it.
    else if (is === 'allies' && this.room?.hasAlly(slot)) this.say(OF_OTHERS.allies(name)) // That somebody has lost the game itself says.
  }
  private nameOf(slot: number): string { return this.players.find(player => player.slot === slot)?.name ?? '' }
  private say(text: string): void { G.TheInGameUI!.message('%s', text) }

  /** As LANRoom.OnChatInGame. */
  private hearChat(slot: number, line: string, game: GameInfo): void {
    const player = slot < 0 ? null : G.ThePlayerList!.findPlayerWithNameKey(NAMEKEY(`player${slot}`))
    if (player && G.ThePlayerList!.getLocalPlayer()!.isPlayerActive() && (!player.isPlayerActive() || game.getConstSlot(slot)!.isMuted())) return
    if (!player) return this.say(line)
    const rgb = new RGBColor()
    rgb.setFromInt(player.getPlayerColor())
    G.TheInGameUI!.messageColor(rgb, '%s', line)
    G.TheAudio!.addAudioEvent(new AudioEventRTS('GUICommunicatorIncoming'))
  }
}
/** The frames of RustLogic, with the letters in the place of the program. */
class GuestLogic extends RustLogic {
  private readonly twins: LetterTwins
  constructor(twins: LetterTwins) {
    super(twins.program, 'GUEST', 1, [], () => {})
    this.twins = twins
  }
  /** Who makes words out of letters needs nothing of it, and with sixty-four it takes half a second. */
  protected override handed(): Uint8Array { return new Uint8Array() }
  private readonly clocks = new Clocks()
  private own = new Own()
  /** The game for which the clocks have begun. */
  private letters: Letters | null = null
  override UPDATE(): void {
    const { letters } = this.twins, logic = G.TheGameLogic!
    // Until his next match begins here the one that he has seen so far stands there as it was, and he can leave it.
    if (!letters && logic.isInGame() && !logic.isInShellGame()) {
      const leaves = G.TheCommandList!.containsMessageOfType(GameMessage_Type.MSG_CLEAR_GAME_DATA)
      G.TheCommandList!.reset()
      return leaves ? logic.clearGameData() : undefined
    }
    super.UPDATE()
    if (!letters?.guest || letters.ran === 0) return
    if (letters !== this.letters) {
      this.letters = letters
      this.clocks.begin()
      this.own = new Own()
    }
    this.own.update(letters.guest, G.ThePlayerList!.getLocalPlayer()!)
    this.clocks.update(letters.guest)
    this.twins.ground()
    this.twins.parts()
  }
}
