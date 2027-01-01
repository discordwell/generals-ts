// Games against others and recordings with ?rust: what the line to the others, the room and the recorder of this engine have to know of the one in Rust.

import { G, GAME_SINGLE_PLAYER, type GameLogic, GameMessage, GameMessage_Type, isCrew, isSameEngine, MSG_MUSIC_TRACK, type Network, namedArgument, PlayedBy, RecorderFile, RecorderModeType } from '../engine/all.ts'
import type { LineEvent, States } from '../net/line.ts'
import { Bytes, type Head } from './words.ts'

/** In the head of a recording and in what a page says of itself in a room, with the build behind it: the order within a frame (docs/fast-order.md). */
const ENGINE = 'rust1'

/** Null: it is not there any more. */
export const nameEngine = (build: string | null): void => void (PlayedBy.engine = build === null ? '' : `${ENGINE}.${build}`)

/** A mission, or a battle of the Generals Challenge, that the engine in TypeScript plays although this one is there. A recording of one says for itself who has played it, and where several lead an army the room does: only this engine lets somebody come in the middle. */
export const isLeftToTypeScript = (logic: GameLogic): boolean =>
  logic.getGameMode() === GAME_SINGLE_PLAYER && (G.TheCampaignManager?.getCurrentCampaign()?.m_isChallengeCampaign ? PlayedBy.leavesChallenge : PlayedBy.leavesMissions) && !isCrew()

/** A room and a recording say who has the frames of their game. */
export const isSaidToBeOurs = (logic: GameLogic): boolean =>
  !isLeftToTypeScript(logic) && (!logic.isInReplayGame() && !logic.isInMultiplayerGame() && !isCrew() || isSameEngine((logic.isInReplayGame() ? G.TheRecorder!.m_gameInfo : isCrew() ? G.TheNetwork!.getGameInfo() : G.TheGameInfo!).getEngine(), ENGINE))
/** Whether the engine in Rust has the frames of this game. Not those of the map behind the menu, and not where the other one has them. */
export const isOurs = (logic: GameLogic): boolean => logic.isInGame() && !logic.isInShellGame() && !logic.m_startNewGame && !logic.m_isWaitingForOthers && isSaidToBeOurs(logic)

/** In a game against others the first frame runs as soon as all have loaded the map, and not where the others run (GameEngine.update). */
export const beginsNow = (logic: GameLogic, frame: number): boolean => logic.isInMultiplayerGame() && logic.getFrame() === 1 && frame !== 1 && isOurs(logic)

/** What one machine says to itself is no order, and differs from those of the others. */
const ITS_OWN: ReadonlySet<GameMessage_Type> = new Set([GameMessage_Type.MSG_FRAME_TICK, GameMessage_Type.MSG_LOGIC_CRC, GameMessage_Type.MSG_SET_REPLAY_CAMERA, GameMessage_Type.MSG_CLEAR_INGAME_POPUP_MESSAGE])
export const isOrder = (type: GameMessage_Type): boolean => !ITS_OWN.has(type)

/**
 * An order as Rust reads it: its kind, its player, how many arguments it has, and these with four words each. An upgrade, a science, a power or a thing has another number there than here, where a name gets the next number when somebody
 * first asks for it. Beside the player stands the seat of whoever has given it, where several lead one army. `numbers`: theirs, by the letter of its kind (networkorders.ts) and its name.
 */
export function wordsOf(msg: GameMessage, numbers: ReadonlyMap<string, number>): number[] {
  if (isCrew() && msg.getType() === MSG_MUSIC_TRACK) return [MSG_MUSIC_TRACK, msg.getPlayerIndex(), ...wordsOfText(G.TheCrew!.wordsOfMusic(msg))]
  const words = [msg.getType(), msg.getPlayerIndex() | (G.TheCrew?.handIn(msg.m_seat) ?? 0) << 8, msg.getArgumentCount()], named = namedArgument(msg)
  for (let at = 0; at < msg.getArgumentCount(); at++) words.push(...msg.getArgument(at)!.ints)
  if (named) words[3 + 4 * named[0]] = numbers.get(named[1]) ?? words[3 + 4 * named[0]]!
  return words
}

/** How many arguments a text takes, and their words: four letters in each, and zeros behind it */
function wordsOfText(text: string): number[] {
  const count = Math.ceil((text.length + 1) / 16), words = new Array<number>(count * 4).fill(0)
  for (let at = 0; at < text.length; at++) words[at >> 2]! |= text.charCodeAt(at) << ((at & 3) * 8)
  return [count, ...words]
}

/** What of the game's frames hangs on the others, and is asked of Rust. */
export interface Healer {
  /** Of the whole state as it is now */
  sum(): number
  /** Behind this frame the line wants that sum: it is the word of this frame, also when Rust plays it again. */
  asks(frame: number): void
  state(): Uint8Array
  /** The state of another machine in the place of its own. Whether it could be read. */
  take(state: Uint8Array): boolean
  /** The sums of this frame are not the same for all. */
  differs(frame: number, sums: Uint8Array): void
  /** Behind so many steps this was the sum. */
  says(step: number, sum: number): void
  /** What differed when this machine was last healed, a line each */
  parted(): string
}
const BACK = 1, AS_BEFORE = 2, NEEDS_STATE = 3

/** The game ends in this frame, and with it the recording. */
function isOverNow(): boolean {
  for (let msg = G.TheCommandList!.getFirstMessage(); msg; msg = msg.next()) if (msg.getType() === GameMessage_Type.MSG_CLEAR_GAME_DATA) return true
  return false
}

/** What the file of a fault says of a machine that had parted from the others and is back: it is written by itself and goes nowhere. */
export const Partings = {
  /** The newest last. */
  all: [] as { frame: number; how: string; differences: string }[],
  /** Whoever keeps them, or tells the player. */
  onParting: null as ((parting: { frame: number; how: string; differences: string }) => void) | null,
}

/** For tests: so many sums of the recording that is played were compared, and so many were other ones. */
export const Watched = { sums: 0, others: 0 }

/** So many frames after a word of Rust's nobody says any more that it differs from that of the others: LATE in rust/line/src/game.rs. */
const SETTLED = 300

/** One game: what Rust says of its state to the others and to the recording, and what comes back. */
export class Together {
  private readonly rust: Healer
  /** The usual sums of the last seconds and the frames behind which Rust has said them, as they stand since it was last healed. */
  private readonly words = new Map<number, number>()
  private lastWord = 0
  /** It has parted and cannot come back by itself. Until the state of another machine is here, some seconds later, all that it says is wrong. */
  private isParted = false
  /** This page took a frame of the rules for another one. What it lacks since then nobody knows, and no sum belongs to its frame any more: so it says none, and whoever plays on and says none gets the state of another machine from the relay. */
  private isAstray = false
  /** Behind these frames the line has asked for the sum of the whole state. Rust says it again when it was healed, and nobody else would have it in his recording. */
  private readonly whole = new Set<number>()
  /** The last seconds are played again, and the state is none of this frame. */
  isHealing = false
  private differsAt = 0
  /** The frame here in which the first one of the line runs, and the last one that the recording has. */
  private readonly beganAt: number
  private recordedTo = -1

  constructor(rust: Healer, beganAt: number) {
    this.rust = rust
    this.beganAt = beganAt
    Watched.sums = Watched.others = 0
    const network = G.TheNetwork
    if (!network) return
    network.onDiffers = event => this.differs(event)
    network.onRound = () => this.look()
  }

  /** Before the orders of a frame: the recorder writes them down or brings them. In a recording every hundredth frame has a sum and says of which frame it is, and where it is played the same has to come out there. */
  record(logic: GameLogic): void {
    const network = G.TheNetwork, recorder = G.TheRecorder!, frame = logic.getFrame()
    if (isCrew()) return // There are no recordings of missions, and where a script stops the time the frames of the line are more than those of the game.
    if (recorder.getMode() === RecorderModeType.RECORDERMODETYPE_PLAYBACK) {
      recorder.UPDATE()
      return this.compare()
    }
    // The line says which frame it is. The game here may be behind it, while it plays the last seconds again or goes on from a state that was older: what came then stands in the recording already.
    if (network) logic.m_frame = this.beganAt + network.getLastFrame() - 1
    if (logic.m_frame > this.recordedTo || isOverNow()) {
      const word = this.settled()
      if (word && logic.m_frame % (G.TheGameInfo?.getCRCInterval() || RecorderFile.REPLAY_CRC_INTERVAL) === 0) {
        const msg = new GameMessage(GameMessage_Type.MSG_LOGIC_CRC)
        msg.friend_setPlayerIndex(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
        msg.appendIntegerArgument(word.sum | 0)
        msg.appendIntegerArgument(word.frame)
        G.TheCommandList!.appendMessage(msg)
      }
      recorder.UPDATE()
    }
    this.recordedTo = Math.max(this.recordedTo, logic.m_frame)
    logic.m_frame = frame
  }
  /** The newest sum that is surely right: a bit that has flipped is noticed some frames after the first wrong one, and then the last seconds are played again. */
  private settled(): { frame: number; sum: number } | null {
    if (this.isParted || this.isAstray) return null
    const frame = Math.max(...[...this.words.keys()].filter(frame => frame <= this.lastWord - SETTLED))
    return frame > 0 ? { frame, sum: this.words.get(frame)! } : null
  }
  /** The sum in the first frame is the client's own, of the world before Rust had it, and older recordings do not say of which frame theirs are. */
  private compare(): void {
    for (let msg = G.TheCommandList!.getFirstMessage(); msg; msg = msg.next()) {
      if (msg.getType() !== GameMessage_Type.MSG_LOGIC_CRC) continue
      const own = this.words.get(msg.getArgument(1)?.integer ?? 0)
      if (own === undefined) continue
      Watched.sums++
      if (msg.getArgument(0)!.integer === (own | 0)) continue
      Watched.others++
      G.TheRecorder!.m_crcInfo!.setSawCRCMismatch()
    }
  }

  /** The others are some frames farther, and the relay's clock may go slower for it (SLOW in src/net/game.ts). Not that of whoever comes back and has far to go. */
  get isLate(): boolean {
    const network = G.TheNetwork
    return network !== null && !network.isCatchingUp() && network.getTime() - network.getLastFrame() > 5
  }
  /** Whether this machine bears 60 steps a second: the relay lets all go on with 30 if somebody's does not. */
  bears(isFull: boolean): void { (G.TheNetwork!.m_line as Partial<States>).bears?.(isFull) }

  /** What stands in front of the rows behind a frame. */
  hear({ healing: how, healedFrom: step, sums }: Head): void {
    const last = sums.at(-1)
    for (const { frame, sum } of sums) {
      this.rust.says(frame, sum)
      if (this.whole.has(frame)) this.words.delete(frame)
      else this.words.set(frame, sum)
      this.lastWord = Math.max(this.lastWord, frame)
    }
    for (const frame of this.words.keys()) if (frame < this.lastWord - 2 * SETTLED) this.words.delete(frame)
    const network = G.TheNetwork
    if (how !== 0) this.healed(how, step)
    if (!network || this.isAstray) return
    const { m_line: line } = network as { m_line: Network['m_line'] & Partial<States> }, now = network.getLastFrame()
    const older = sums.filter(({ frame }) => frame !== now)
    if (older.length > 0) line.again?.(older)
    if (older.length > 0 && how === 0) this.differsAt = 0 // It was right all the time, or is again.
    if (last?.frame === now) network.keepSum(last.sum)
    if (how === AS_BEFORE || how === NEEDS_STATE) line.stuck?.(step)
  }

  /** The same when the rules went by themselves, and have said then what the line had asked for: the sum of the whole state, or the state too. */
  behindAhead(sum: number | null, state: Uint8Array | null): void {
    const network = G.TheNetwork
    if (!network) return
    const frame = network.getLastFrame()
    if (this.isAstray) return network.frameDone()
    if (sum !== null) {
      this.whole.add(frame)
      network.keepSum(sum)
    }
    network.frameDone()
    if (state) this.give(network, frame, state)
  }
  private give(network: Network, frame: number, state: Uint8Array): void {
    const standing = network.getStanding(), all = new Uint8Array(1 + standing.length + state.length)
    all[0] = standing.length
    all.set(standing, 1)
    all.set(state, 1 + standing.length)
    ;(network.m_line as Partial<States>).give!(frame, all)
  }

  /** Behind a frame that Rust has run: what the line asks of it. */
  behind(): void {
    const network = G.TheNetwork
    if (!network) return
    const line = network.m_line as Partial<States>, frame = network.getLastFrame(), isAsked = line.asks?.(frame) ?? null, asks = this.isHealing || this.isAstray ? null : isAsked
    if (isAsked) {
      this.whole.add(frame)
      this.rust.asks(frame)
    }
    if (asks) network.keepSum(this.rust.sum())
    network.frameDone()
    if (asks === 'state') this.give(network, frame, this.rust.state())
  }

  /** In each round of the engine: the state of another machine may have come. Before it stands what only the frames say of the players, and of how many (Network.getStanding, and standing in rust/line/src/referee.rs, which writes one for each slot of the room). */
  private look(): void {
    const network = G.TheNetwork, line = network?.m_line as Partial<States> | undefined, coming = line?.state?.()
    if (!network || !line || !coming) return // It is over, or nothing has come.
    const behind = 1 + (coming.bytes[0] ?? 0), isRight = this.rust.take(coming.bytes.subarray(behind))
    if (isRight) {
      if (this.beganAt + coming.frame - 1 > this.recordedTo) G.TheRecorder!.m_lacks = true
      network.goOnFrom(coming.frame, coming.bytes.subarray(1, behind))
      this.rust.asks(coming.frame)
      this.words.clear()
      this.lastWord = 0
      this.isParted = this.isAstray = false
    }
    line.took!(isRight ? this.rust.sum() : 0)
    if (this.differsAt > 0) this.part('with the state of another machine')
  }

  private differs({ frame, sums }: Extract<LineEvent, { kind: 'differs' }>): void {
    const words = new Bytes()
    words.int(...sums.map(({ sum }) => sum | 0))
    this.differsAt = frame
    if (!this.isAstray) this.rust.differs(frame, words.done())
  }
  /** `frame`: of the line, as the rules say. This page has it for another one. */
  goesAstray(frame: number, here: number): void {
    if (!this.isAstray) console.warn(`The rules are at frame ${frame} of the line and this page at ${here}: it waits for the state of another machine.`)
    this.isAstray = true
  }
  private healed(how: number, frame: number): void {
    this.isParted = how === NEEDS_STATE
    if (how === BACK) this.part('by playing the last seconds again')
    else if (how === AS_BEFORE) console.warn(`The states differ from frame ${frame} on, and nothing else comes out here when the last seconds are played again.`)
  }
  private part(how: string): void {
    const parting = { frame: this.differsAt, how, differences: this.rust.parted() }
    this.differsAt = 0
    Partings.all.push(parting)
    console.warn(`This machine had parted at frame ${parting.frame} and is back ${how}: ${parting.differences}`)
    Partings.onParting?.(parting)
  }
}
