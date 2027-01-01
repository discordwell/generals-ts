// Games against others and recordings with ?rust: what the line to the others, the room and the recorder of this engine have to know of the one in Rust.

import { G, type GameLogic, GameMessage, GameMessage_Type, isSameEngine, type Network, namedArgument, PlayedBy, RecorderFile, RecorderModeType } from '../engine/all.ts'
import type { LineEvent, States } from '../net/line.ts'
import { Bytes, type Head } from './words.ts'

/** In the head of a recording and in what a page says of itself in a room, with the build behind it: the order within a frame (docs/fast-order.md). */
const ENGINE = 'rust1'

/** Null: it is not there any more. */
export const nameEngine = (build: string | null): void => void (PlayedBy.engine = build === null ? '' : `${ENGINE}.${build}`)

/** A room and a recording say who has the frames of their game. */
export const isSaidToBeOurs = (logic: GameLogic): boolean =>
  !logic.isInReplayGame() && !logic.isInMultiplayerGame() || isSameEngine((logic.isInReplayGame() ? G.TheRecorder!.m_gameInfo : G.TheGameInfo!).getEngine(), ENGINE)
/** Whether the engine in Rust has the frames of this game. Not those of the map behind the menu, and not where the other one has them. */
export const isOurs = (logic: GameLogic): boolean => logic.isInGame() && !logic.isInShellGame() && !logic.m_startNewGame && !logic.m_isWaitingForOthers && isSaidToBeOurs(logic)

/** In a game against others the first frame runs as soon as all have loaded the map, and not where the others run (GameEngine.update). */
export const beginsNow = (logic: GameLogic, frame: number): boolean => logic.isInMultiplayerGame() && logic.getFrame() === 1 && frame !== 1 && isOurs(logic)

/** What one machine says to itself is no order, and differs from those of the others. */
const ITS_OWN: ReadonlySet<GameMessage_Type> = new Set([GameMessage_Type.MSG_FRAME_TICK, GameMessage_Type.MSG_LOGIC_CRC, GameMessage_Type.MSG_SET_REPLAY_CAMERA, GameMessage_Type.MSG_CLEAR_INGAME_POPUP_MESSAGE])
export const isOrder = (type: GameMessage_Type): boolean => !ITS_OWN.has(type)

/**
 * An order as Rust reads it: its kind, its player, how many arguments it has, and these with four words each. An upgrade, a science, a power or a thing has another number there than here, where a name gets the next number when somebody
 * first asks for it. `numbers`: theirs, by the letter of its kind (networkorders.ts) and its name.
 */
export function wordsOf(msg: GameMessage, numbers: ReadonlyMap<string, number>): number[] {
  const words = [msg.getType(), msg.getPlayerIndex(), msg.getArgumentCount()], named = namedArgument(msg)
  for (let at = 0; at < msg.getArgumentCount(); at++) words.push(...msg.getArgument(at)!.ints)
  if (named) words[3 + 4 * named[0]] = numbers.get(named[1]) ?? words[3 + 4 * named[0]]!
  return words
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

/** One game: what Rust says of its state to the others and to the recording, and what comes back. */
export class Together {
  private readonly rust: Healer
  /** The last one of the usual ones. Null: Rust has said none yet, of this game or of the state of another machine, or the last one was of a whole state. */
  private sum: number | null = null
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

  /** Before the orders of a frame: the recorder writes them down or brings them. In a recording every hundredth frame has the last sum, and where it is played the same has to come out there. */
  record(logic: GameLogic): void {
    const network = G.TheNetwork, recorder = G.TheRecorder!, frame = logic.getFrame()
    if (recorder.getMode() === RecorderModeType.RECORDERMODETYPE_PLAYBACK) {
      recorder.UPDATE()
      return this.compare()
    }
    // The line says which frame it is. The game here may be behind it, while it plays the last seconds again or goes on from a state that was older: what came then stands in the recording already.
    if (network) logic.m_frame = this.beganAt + network.getLastFrame() - 1
    if (logic.m_frame > this.recordedTo || isOverNow()) {
      if (this.sum !== null && !this.isHealing && logic.m_frame % (G.TheGameInfo?.getCRCInterval() || RecorderFile.REPLAY_CRC_INTERVAL) === 0) {
        const msg = new GameMessage(GameMessage_Type.MSG_LOGIC_CRC)
        msg.friend_setPlayerIndex(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
        msg.appendIntegerArgument(this.sum | 0)
        msg.appendBooleanArgument(false)
        G.TheCommandList!.appendMessage(msg)
      }
      recorder.UPDATE()
    }
    this.recordedTo = Math.max(this.recordedTo, logic.m_frame)
    logic.m_frame = frame
  }
  /** By the frame and not by how many there were: a machine that was healed just then has written none. The one in the first frame is the client's own, of the world before Rust had it. */
  private compare(): void {
    if (this.sum === null) return
    for (let msg = G.TheCommandList!.getFirstMessage(); msg; msg = msg.next()) {
      if (msg.getType() !== GameMessage_Type.MSG_LOGIC_CRC) continue
      Watched.sums++
      if (msg.getArgument(0)!.integer === (this.sum | 0)) continue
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
    if (last) this.sum = this.whole.has(last.frame) ? null : last.sum
    for (const { frame, sum } of sums) this.rust.says(frame, sum)
    const network = G.TheNetwork
    if (how !== 0) this.healed(how, step)
    if (!network) return
    const { m_line: line } = network as { m_line: Network['m_line'] & Partial<States> }, now = network.getLastFrame()
    const older = sums.filter(({ frame }) => frame !== now)
    if (older.length > 0) line.again?.(older)
    if (last?.frame === now) network.keepSum(last.sum)
    if (how === AS_BEFORE || how === NEEDS_STATE) line.stuck?.(step)
  }

  /** Behind a frame that Rust has run: what the line asks of it. */
  behind(): void {
    const network = G.TheNetwork
    if (!network) return
    const line = network.m_line as Partial<States>, frame = network.getLastFrame(), isAsked = line.asks?.(frame) ?? null, asks = this.isHealing ? null : isAsked
    if (isAsked) {
      this.whole.add(frame)
      this.rust.asks(frame)
    }
    if (asks) network.keepSum(this.rust.sum())
    network.frameDone()
    if (asks === 'state') {
      const standing = network.getStanding(), state = this.rust.state(), all = new Uint8Array(standing.length + state.length)
      all.set(standing)
      all.set(state, standing.length)
      line.give!(frame, all)
    }
  }

  /** In each round of the engine: the state of another machine may have come. Before it stands what only the frames say of the players (Network.getStanding). */
  private look(): void {
    const network = G.TheNetwork, line = network?.m_line as Partial<States> | undefined, coming = line?.state?.()
    if (!network || !line || !coming) return // It is over, or nothing has come.
    const slots = network.getStanding().length, isRight = this.rust.take(coming.bytes.subarray(slots))
    if (isRight) {
      if (this.beganAt + coming.frame - 1 > this.recordedTo) G.TheRecorder!.m_lacks = true
      network.goOnFrom(coming.frame, coming.bytes.subarray(0, slots))
      this.rust.asks(coming.frame)
      this.sum = null
    }
    line.took!(isRight ? this.rust.sum() : 0)
    if (this.differsAt > 0) this.part('with the state of another machine')
  }

  private differs({ frame, sums }: Extract<LineEvent, { kind: 'differs' }>): void {
    const words = new Bytes()
    words.int(...sums.map(({ sum }) => sum | 0))
    this.differsAt = frame
    this.rust.differs(frame, words.done())
  }
  private healed(how: number, frame: number): void {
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
