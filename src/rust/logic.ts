// ?rust: a game whose logic is the engine in Rust (rust/engine/src/play.rs), under the client of this engine. This one starts the map and has its first frame. From then on its objects are twins: windows, pointer and picture ask them,
// but none of them has a turn. In each frame the orders of the players go over, and what comes back is set on the twins (rust/engine/src/twins.rs).
//
// The same holds for whatever else begins or changes a game, such as a saved one that is loaded: whenever the frame is not the one that Rust has left, what stands here is handed over anew.

import type { GameFile } from '../browser/page/folders.ts'
import { filesFolder } from '../browser/disk.ts'
import {
  type AheadFrame, type Coord3D, Crate, type DamageType, type EvaMessage, type FarUnit, FXList, G, type GameLogic, type GameMessage, GameMessage_Type, KindOfType, LOGICFRAMES_PER_SECOND, type Network, type Object as Thing, ObjectID, ObjectStatusMaskType, type Player, Pro, ObjectStatusTypes, RandomValue, RTS, SaveCode, ScriptEngine_TFade,
  SnapshotType, type ScriptAction, stepsOfFile, TCounter, type ThingTemplate, isCrew, VeterancyLevel, withHandOf, type WeaponSlotType, type WeaponTemplate, WWMath, XferDisk, XferMode, isNetworkGame, isOwnAffair, messageOfSteps, ORIGINAL_PLAYERS, RecorderModeType,
} from '../engine/all.ts'
import { fly, seeAir, throb } from './air.ts'
import { swell } from './blast.ts'
import { seeDone } from './base.ts'
import { forgetSmokes, knowLoadedSmokes, readDying, seeWhetherHeSinks, sway } from './dying.ts'
import { Eyes } from './eyes.ts'
import { readFog, seeThroughRust } from './fog.ts'
import { type Letter, pageFunctions } from './functions.ts'
import { beginsThere, handedOver, stepsOf } from './handed.ts'
import { Kept } from './history.ts'
import { fromFor, helperFrom, mayShare, processors } from './helper.ts'
import { beginsNow, type Healer, isLeftToTypeScript, isSaidToBeOurs, isOrder, isOurs, nameEngine, wordsOf, Together } from './line.ts'
import { Lent } from './lent.ts'
import { ScriptsHere } from './localscripts.ts'
import { newMission } from './mission.ts'
import { initialize, isThreaded, load, type Program } from './program.ts'
import { withBlocksOf } from './saved.ts'
import { PageOfScripts, writeAction } from './scripts.ts'
import { hear, keepSounds, readMore, seeHit, silence, takeLoops } from './seen.ts'
import { keepMobsTogether, closeWindows, seeSmall, shimmer } from './small.ts'
import { Bearing } from './steps.ts'
import { digAsThere } from './ground.ts'
import { forgetGame } from './thisgame.ts'
import { beTwin, destroy, type Kinds, letOut, leavePlayersToRust, onlyByRust, putEarly, readPlayer, readThing, remove, withPayloads } from './twins.ts'
import { Bytes, readHead, Words } from './words.ts'

/** Where tools/page.ts has put the program for one thread, the one for several, and the script of a helper. */
export interface Built { one: string; several: string; helper: string; build: string }

/** Whoever stands in the place of the program has them too: src/guest/twins.ts. */
export interface Exports {
  room(size: number): number
  play_reads(): number
  play_expect(threads: number, isApart: boolean): void
  play_begin(threads: number, areForMany: boolean, isApart: boolean): void
  play_begun(): number
  play_names(): void
  play_sit(player: number): void
  play_frame(isTold: boolean): void
  // Not there when the words are made of letters (src/guest): a host sends nobody more than he sees, and no thing stands there whose place could be made anew.
  play_eyes?(): void
  play_near?(): void
  play_catch_up?(): void
  play_lent?(): void
  play_go?(period: number, long: number): number
  play_say?(): void
  play_ahead?(wait: number, frame: number, asks: number): void
  play_given?(): number
  play_news?(): number
  play_rest?(): void
  play_far?(): void
  play_lend?(): number
  play_patch?(): void
  play_back?(id: number): void
  play_draw?(time: number): void
  play_anew(id: number): number
  play_look(): void
  play_counter(): number
  play_flag(): number
  play_save(): number
  play_random(): void
  play_sum(): number
  play_asks(step: number): void
  play_differs(step: number): void
  play_take(): number
  play_parted(): number
  play_squads(): void
  play_strengths(): void
  play_spoil(number: number): number
  play_kill?(id: number): number
  play_act?(): number
  play_sums(): void
  play_history(): number
  play_state(): number
  play_ground(): number
  play_bytes(): number
  play_rows(): number
  play_words(): number
}

/** So much memory a program may have behind a game and still play the next one, in bytes: twice what it has behind one on a small map. */
const LARGE = 256e6

/** `kind` there. */
const SHOT = 1, BURST = 2, HIT = 3, DIED = 4, EFFECT = 5, SOUND = 6, MESSAGE = 7, EVA = 8, MISSING = 9, SCRIPT = 16, NAMED = 20, DONE = 40, LAUNCH = 69

/** Those that change nothing in the world, or only what the windows of this client ask for. They count here too. */
const HERE_TOO: ReadonlySet<GameMessage_Type> = new Set([
  GameMessage_Type.MSG_NEW_GAME, GameMessage_Type.MSG_CLEAR_GAME_DATA, GameMessage_Type.MSG_CREATE_SELECTED_GROUP, GameMessage_Type.MSG_CREATE_SELECTED_GROUP_NO_SOUND, GameMessage_Type.MSG_REMOVE_FROM_SELECTED_GROUP,
  GameMessage_Type.MSG_DESTROY_SELECTED_GROUP, GameMessage_Type.MSG_CLEAR_INGAME_POPUP_MESSAGE, GameMessage_Type.MSG_SET_REPLAY_CAMERA, GameMessage_Type.MSG_SET_BEACON_TEXT, GameMessage_Type.MSG_SET_RALLY_POINT,
  GameMessage_Type.MSG_ENABLE_RETALIATION_MODE,
])
const isHereToo = (type: GameMessage_Type): boolean =>
  HERE_TOO.has(type) || (type >= GameMessage_Type.MSG_CREATE_TEAM0 && type <= GameMessage_Type.MSG_CREATE_TEAM9) || (type >= GameMessage_Type.MSG_SELECT_TEAM0 && type <= GameMessage_Type.MSG_SELECT_TEAM9) ||
  (type >= GameMessage_Type.MSG_ADD_TEAM0 && type <= GameMessage_Type.MSG_ADD_TEAM9)

/** Whoever goes on from a state that is so many frames farther has come in the middle of the game. */
const COMES = 300
/** What the first word behind a frame says. */
const GOES_ON = 0, HEALS = 2

/** On how many threads the page has the frames of large battles worked out, if its address does not say. In one of 8,000 two halved the time of one, and eight won little more. The page, the picture, its helpers and the browser need theirs. */
const threadsForMany = (): number => Math.min(Math.max(processors - 4, 1), 4)
/** With fewer processors both engines would load at the cost of each other: on two slow ones the first picture came later in four of six pairs. Measured on 8 and 16, and not between. */
const BOTH_AT_ONCE = 5
const countOf = (threads: number | null): number => (mayShare() ? threads ?? threadsForMany() : 1)
/** Whether the program for several threads is taken. Also where the rules have one alone: then it is another one than this page's (rust/engine/src/desk.rs). Whoever asks for one thread in the address gets the program for one. */
const isShared = (threads: number | null): boolean => mayShare() && threads !== 1
/** So many milliseconds the rules go on by themselves while this page does nothing at all: a game alone stands still when nobody can play it. */
const ALONE = 1000
/** A word of 32 bits holds so many hundredths of a millisecond. */
const TURN = 2 ** 32
/** These end a game or begin one: for them the rules have to stand still. */
const ENDS: ReadonlySet<GameMessage_Type> = new Set([GameMessage_Type.MSG_NEW_GAME, GameMessage_Type.MSG_CLEAR_GAME_DATA])

type Answer = [kind: number, words: number[]]
/** What the rules have been told and have not said yet in which frame it counted. `ahead`: in a room, where the line says that, and it is one frame. */
interface Batch { messages: GameMessage[]; bytes: Uint8Array; answers: Answer[]; ahead: AheadFrame | null }
const messagesIn = (list: { getFirstMessage(): GameMessage | null }): GameMessage[] => {
  const all: GameMessage[] = []
  for (let msg = list.getFirstMessage(); msg; msg = msg.next()) all.push(msg)
  return all
}
const joined = (all: readonly Uint8Array[]): Uint8Array => {
  const whole = new Uint8Array(all.reduce((sum, { length }) => sum + length, 0))
  let at = 0
  for (const bytes of all) {
    whole.set(bytes, at)
    at += bytes.length
  }
  return whole
}

export class RustLogic {
  /** The program, as soon as somebody knows that it will be needed: it has megabytes, and comes while the player still looks at the start page. */
  static compile(built: Built, threads: number | null): Promise<WebAssembly.Module> {
    const module = WebAssembly.compileStreaming(fetch(new URL(isShared(threads) ? built.several : built.one, self.location.href)))
    module.catch(() => {}) // `load` hears of it.
    return module
  }
  /** Begins the program, before the engine does: from then on it is called without a wait. On one thread where the browser does not give what more of them need. */
  static async load(built: Built, share: GameFile[][], threads: number | null, tellMissing: (names: string[]) => void, module: Promise<WebAssembly.Module> = RustLogic.compile(built, threads)): Promise<RustLogic> {
    const count = countOf(threads)
    const logic = await module.then(module => RustLogic.start(module, built, share, count, tellMissing, threads === null)).catch(async error => {
      if (!isShared(threads)) throw error
      console.warn(`The engine in Rust does not start on ${count} threads of its own, and runs on that of the page.`, error)
      return RustLogic.start(await RustLogic.compile(built, 1), built, share, 1, tellMissing, false)
    })
    logic.readRules()
    return logic
  }
  /** Before anybody hears that this engine is here: with a mod whose rules it does not understand it would be of no use in a room. */
  private readRules(): void {
    let isRead = 0
    try {
      this.call(() => { isRead = this.exports.play_reads() })
    } finally {
      if (!isRead) nameEngine(null)
    }
    if (!isRead) throw new Error(this.complaints.splice(0).join('\n'))
  }
  private static async start(module: WebAssembly.Module, built: Built, share: GameFile[][], count: number, tellMissing: (names: string[]) => void, isAuto: boolean): Promise<RustLogic> {
    const complaints: string[] = []
    const print = (line: string, isError: boolean): void => {
      ;(isError ? console.error : console.log)(line)
      if (isError && complaints.push(line) > 20) complaints.shift()
    }
    const make = async (): Promise<Program> => {
      const helpers = isThreaded(module) ? Array.from({ length: count }, () => helperFrom(new URL(built.helper, self.location.href).href)) : []
      try {
        return await load(module, { words: ['engine'], print }, helpers, {
          from: fromFor(new URL(built.several, self.location.href)), share, onSaid: letter => logic.hears(letter as Letter), onFailed: error => logic.fails(error), functions: memory => pageFunctions(share.map(files => filesFolder(files)), memory, ([kind, data]) => console.log(`${kind}: ${new TextDecoder().decode(data)}`)),
        })
      } catch (error) {
        for (const helper of helpers) helper.end()
        throw error
      }
    }
    const logic: RustLogic = new RustLogic(await make(), built.build, count, complaints, tellMissing, isAuto, isThreaded(module))
    logic.make = make
    return logic
  }

  /** Makes the program once more. Null: whoever began it can make no other one, or it is being made. */
  private make: (() => Promise<Program>) | null = null
  /** The memory of a program never gets smaller. So behind a game on a large map the next one begins in a new program, which is made while nobody plays. */
  private async renew(): Promise<void> {
    const { make, program: old } = this
    if (!make || old.memory.buffer.byteLength <= LARGE) return
    this.make = null
    try {
      const program = await make()
      if (this.isPlaying || this.prepared || this.isExpected) program.end()
      else {
        initialize(program)
        this.program = program
        this.exports = program.exports as unknown as Exports
        old.end()
      }
      this.make = make
    } catch (error) {
      console.warn('The engine in Rust keeps the memory of its last game.', error)
    }
  }

  /** For tests: the last seconds are played again, and what there is of the state is older. */
  get isHealing(): boolean { return this.together?.isHealing ?? false }

  private exports: Exports
  private beganAt = 0
  /** The frame that comes next, as Rust has left it. */
  private frame = -1
  private scripts = new PageOfScripts()
  private scriptsHere: ScriptsHere | null = null
  private together: Together | null = null
  /** What upgrades, sciences, powers and things are called by there: see wordsOf. */
  private readonly numbers = new Map<string, number>()
  /** As Rust numbers them. */
  private kinds: Kinds = { templates: [], weapons: [], upgrades: [], ofLost: () => null }

  /** For the file of a fault */
  readonly kept = new Kept()
  /** Of the game that runs, a second: 30 or 60. The frames here are always 30. */
  steps = 30
  /** And so many at most. With less than 60 it stays there, however quick this machine is: for the blind trial (src/browser/page/blind.ts). */
  most = 60
  /** Whether this machine bears them, and what it has to say of that */
  private bearing = new Bearing()
  private says: boolean | null = null
  /** For a test: a frame with 60 steps a second takes so many milliseconds at least, and one with 30 half of them. */
  least = 0
  /** The file of a game that is just loaded. It goes on from there, and no frame runs here: behind one, turrets and trucks would begin once more with what they were at, and the game would be another than in the engine in TypeScript. */
  private loaded: Uint8Array | null = null

  private program: Program
  readonly threads: number
  /** Small games are worked out on one thread. */
  private readonly areForMany: boolean
  /** The rules have a thread of their own. */
  private readonly isApart: boolean
  private readonly complaints: string[]
  private readonly tellMissing: (names: string[]) => void

  /** `program` is the crate web, which has not begun yet. `complaints`: what it has said as errors. */
  constructor(program: Program, build: string, threads: number, complaints: string[], tellMissing: (names: string[]) => void, areForMany = false, isApart = false) {
    initialize(program)
    nameEngine(build)
    this.program = program
    this.threads = threads
    this.areForMany = areForMany
    this.isApart = isApart
    this.complaints = complaints
    this.tellMissing = tellMissing
    this.exports = program.exports as unknown as Exports
  }

  /** It has not been able to begin a game, and is not asked again. */
  private hasGivenUp = false
  /**
   * For a game alone that Rust cannot begin, as with a mod that it cannot read: the engine in TypeScript has its map and its first frame, and simply goes on. Not in a room, where all have to come to the same, and not with a game that only Rust can go on with:
   * one with 60 steps, or of more than the other has players for.
   * Whoever has asked for this engine in the address hears of it.
   */
  onUnable: ((error: unknown) => void) | null = null
  private beginOrGiveUp(logic: GameLogic, mission: ((to: Bytes) => void) | null): void { this.orGiveUp(() => this.begin(logic, mission)) }
  private beginLoaded(logic: GameLogic): void {
    this.begin(logic)
    knowLoadedSmokes()
    takeLoops(this.begun.splice(0))
  }
  /** What goes on for the ear in the game that is being loaded: whose it is, its name and its handle */
  private readonly begun: [who: number, name: string, handle: number][] = []
  private notingSounds<T>(load: () => T): T {
    const audio = G.TheAudio!, { addAudioEvent } = audio
    this.begun.length = 0
    audio.addAudioEvent = sound => {
      const handle = addAudioEvent.call(audio, sound), who = sound?.getObjectID() ?? 0
      if (who !== 0) this.begun.push([who, sound!.getEventName(), handle])
      return handle
    }
    try {
      return load()
    } finally {
      audio.addAudioEvent = addAudioEvent
    }
  }
  private orGiveUp(act: () => void): void {
    const isOnlyOurs = (this.loaded !== null && this.steps !== 30) || G.ThePlayerList!.getPlayerCount() > ORIGINAL_PLAYERS
    try {
      act()
    } catch (error) {
      if (!this.onUnable || isOnlyOurs || isNetworkGame()) throw error
      this.onUnable(error)
      this.hasGivenUp = true
      this.prepared = null
      this.loaded = null
      this.frame = -1
      seeThroughRust(false)
      nameEngine(null)
    }
  }

  /** In the place of GameLogic.UPDATE. `isFollowed`: no picture is made behind this frame, since the next one comes at once. So nobody here has to hear of it, which takes half as long again as the frame itself. */
  UPDATE(isFollowed = false): void {
    const logic = G.TheGameLogic!
    this.rest()
    if (this.hasGivenUp) return logic.UPDATE()
    if (!this.hasHooks) this.hook()
    if (beginsNow(logic, this.frame) || (isCrew() && this.frame === -1 && this.prepared?.network === G.TheNetwork && isOurs(logic))) {
      this.steps = Math.min(this.most, stepsOf(logic))
      this.begin(logic)
    }
    if (this.loaded && isOurs(logic)) this.orGiveUp(() => this.beginLoaded(logic))
    // As it stands, without a frame of this engine: its twins do not know all that a turn asks for.
    else if (this.isChanged && this.frame !== -1 && isOurs(logic)) {
      this.bringEverybody(logic)
      this.steps = Math.min(this.most, stepsOf(logic))
      withPayloads(logic, () => this.beginOrGiveUp(logic, null))
    }
    this.isChanged = false
    if (logic.isInGame() && !logic.m_startNewGame && logic.getFrame() === this.frame) return this.update(logic, isFollowed)
    seeThroughRust(false)
    leavePlayersToRust(false)
    this.mission = newMission(logic) ?? (logic.m_isWaitingForOthers ? this.mission : null)
    logic.UPDATE()
    if (this.hasGivenUp || logic.m_isWaitingForOthers) return
    if (this.frame !== -1) this.end()
    if (isOurs(logic)) {
      this.steps = Math.min(this.most, stepsOf(logic))
      this.beginOrGiveUp(logic, this.mission)
    }
    this.prepared = null
    if (logic.isInGame()) return
    this.isExpected = false // Whoever was loading it has left.
    void this.renew()
  }

  /** For whoever watches (src/rust/match): where somebody has hit, and who has shot, or 0 when somebody has died there. */
  onFight: ((at: Coord3D, who: ObjectID) => void) | null = null
  /** And who has hit whom. */
  onHit: ((victim: Thing, source: ObjectID, by: Player) => void) | null = null
  /** And where a superweapon will strike. */
  onLaunch: ((at: Coord3D, by: Player | null) => void) | null = null

  /** For tests: the kinds of the last orders. */
  readonly sent: GameMessage_Type[] = []
  /** For tests: what stands here has been changed around Rust, and is handed over anew. */
  again(): void {
    this.rest()
    this.isChanged = true
  }
  private isChanged = false

  /** For tests: where a twin is another than the thing in Rust. */
  differences(): string[] {
    const wasFree = this.isFree
    this.rest()
    if (this.frame === -1) return []
    if (wasFree && this.exports.play_eyes) { // The camera may have moved since the rules have heard of it.
      this.tellEyes()
      this.readNear(G.TheGameLogic!)
    }
    const logic = G.TheGameLogic!, all = this.call(() => this.exports.play_look()), found = this.lent.differences(), seen = new Set<number>()
    while (!all.isAtEnd) {
      const id = all.int, template = this.kinds.templates[all.int]!, isAwake = all.int, twin = logic.findObjectByID(id), place = Array.from({ length: 12 }, () => all.real), health = all.real, most = all.real, turrets = Array.from({ length: 4 }, () => all.real)
      seen.add(id)
      if (!twin && isAwake !== 2) found.push(`${id}, ${template.getName()}, is not here`)
      else if (isAwake !== 1 || !twin) {
        if (this.eyes.sees(place[3]!, place[7]!) || (twin && this.eyes.sees(twin.getPosition()!.x, twin.getPosition()!.y))) found.push(`${id}, ${template.getName()}, sleeps and is in sight`)
      }
      // Beside the picture he is told of in each fourth frame.
      else if (!this.eyes.sees(place[3]!, place[7]!)) continue
      else if (place.some((it, at) => it !== twin.getTransformMatrix().Row[at]) && !(twin.getDrawable() && this.lent.isBehind(twin.getDrawable()!))) found.push(`${id} stands elsewhere: ${place[3]},${place[7]},${place[11]} and here ${twin.getPosition()!.x},${twin.getPosition()!.y},${twin.getPosition()!.z}`)
      else if (most !== 0 && twin.getBodyModule()!.getHealth() !== health) found.push(`${id} has the health ${health} and here ${twin.getBodyModule()!.getHealth()}`)
      else if (twin.getAI()?.m_turretAI.some((it, at) => it && (it.m_angle !== turrets[at * 2] || it.m_pitch !== turrets[at * 2 + 1]))) found.push(`${id}, ${template.getName()}, has turrets that look elsewhere: ${turrets}`)
    }
    for (let it = logic.getFirstObject(); it; it = it.getNextObject()) if (!seen.has(it.getID())) found.push(`${it.getID()}, ${it.getTemplate()!.getName()}, is only here`)
    return found
  }

  /** For tests: the random numbers of the logic as they stand, in a game by the rules Original. */
  random(): number[] {
    this.rest()
    if (this.frame === -1) return [...RandomValue.theGameLogicSeed]
    const words = this.call(() => this.exports.play_random())
    return Array.from({ length: 6 }, () => words.int)
  }

  /** For tests: of each part of the state its name and its sum, in a word. Two machines in one room have the same. */
  sums(): string[] {
    this.rest()
    if (this.frame === -1) return []
    const words = this.call(() => this.exports.play_sums()), all: string[] = []
    while (!words.isAtEnd) all.push(`${words.text} ${(words.int >>> 0).toString(16)}${(words.int >>> 0).toString(16).padStart(8, '0')}`)
    return all
  }

  /** For a robot that plays a mission: whether a flag of its scripts is set. */
  flag(name: string): boolean {
    this.put(Uint8Array.from(name, letter => letter.charCodeAt(0)))
    return this.exports.play_flag() !== 0
  }

  /** All that is needed to play this game again without a page, for rust/line, and the whole state as it is now. */
  history(): Uint8Array {
    this.rest()
    return this.bytesOf(this.exports.play_history())
  }
  get isPlaying(): boolean { return this.frame !== -1 }
  state(): Uint8Array {
    this.rest()
    return this.bytesOf(this.exports.play_state())
  }
  /** For a test: a bit of Rust's state is another one. What it was. */
  spoil(number: number): string {
    this.rest()
    return new TextDecoder().decode(this.bytesOf(this.exports.play_spoil(number)))
  }
  /** For a test of a mission: this thing dies, and everybody hears of it as if somebody had shot it. */
  kill(id: number): boolean {
    this.rest()
    return this.frame !== -1 && this.exports.play_kill!(id) !== 0
  }
  /** For a test of a mission: what this action of a script does to the world, from outside. */
  act(action: ScriptAction): boolean {
    this.rest()
    if (this.frame === -1) return false
    this.put(writeAction(action))
    return this.exports.play_act!() !== 0
  }
  /** Goes on from the state of another machine that plays this game, as `state` gives it: maybe an hour further on. */
  goOn(state: Uint8Array<ArrayBuffer>): void {
    this.rest()
    if (!this.healer.take(state)) throw new Error('This is no state of this game.')
  }
  private bytesOf(size: number): Uint8Array<ArrayBuffer> { return new Uint8Array(this.program.memory.buffer, this.exports.play_bytes(), size).slice() }

  private run(act: () => void): void {
    try {
      act()
    } catch (error) {
      throw this.complaints.length === 0 ? error : new Error(this.complaints.splice(0).join('\n'), { cause: error })
    }
  }
  /** `words`: what takes them. Only the words of a frame have some of their own, since others come while they are read. */
  private call(act: () => void, words: Words | null = null): Words {
    this.run(act)
    const from = [this.program.memory.buffer, this.exports.play_rows(), this.exports.play_words()] as const
    return words?.read(...from) ?? new Words(...from)
  }
  private readonly ofFrame = new Words(new ArrayBuffer(0), 0, 0)
  /** Where the program has them, until it is called again */
  private wordsOf(act: () => void): Uint32Array {
    this.run(act)
    return new Uint32Array(this.program.memory.buffer, this.exports.play_rows(), this.exports.play_words())
  }
  private put(bytes: Uint8Array): void {
    const at = this.exports.room(bytes.length)
    new Uint8Array(this.program.memory.buffer).set(bytes, at)
  }

  /** Of a game that is saved Rust writes what it has, and this engine the rest: the picture, the windows, the map's file. Behind a game that is loaded all is handed over anew. */
  private hasHooks = false
  private hook(): void {
    this.hasHooks = true
    const logic = G.TheGameLogic!
    // Where the rules have a thread of their own both engines load the map at once. What Rust does not know yet, the scripts and the sounds of the page, comes with `prepare`.
    logic.onMapChosen = () => {
      if (!this.isApart || processors < BOTH_AT_ONCE || !isSaidToBeOurs(logic) || this.hasGivenUp || !(beginsThere(logic) || this.mission)) return
      this.steps = stepsOf(logic)
      this.end()
      this.put(this.handed(logic, this.mission, true))
      this.run(() => this.exports.play_expect(this.threads, this.isApart))
      this.isExpected = true
    }
    logic.onMapLoaded = () => {
      if (!logic.m_isWaitingForOthers || !isSaidToBeOurs(logic) || this.hasGivenUp || !(beginsThere(logic) || this.mission)) return
      this.steps = Math.min(this.most, stepsOf(logic))
      const orGiveUp = (act: () => void): void => (G.TheNetwork ? act() : this.orGiveUp(act))
      orGiveUp(() => {
        this.prepare(logic, this.mission)
        this.prepared = { network: G.TheNetwork }
      })
      return () => {
        let hasBegun = false
        if (!this.hasGivenUp) orGiveUp(() => this.run(() => { hasBegun = this.exports.play_begun() !== 0 }))
        return hasBegun || this.hasGivenUp
      }
    }
    // The client shows some counters of the scripts, and only Rust has them.
    const scripts = G.TheScriptEngine!, { getCounter } = scripts
    scripts.getCounter = name => {
      const known = getCounter.call(scripts, name)
      if (this.frame === -1) return known
      // This engine knows only those that the first frame has asked for.
      const counter = known ?? Object.assign(new TCounter(), { name })
      this.put(Uint8Array.from(name, letter => letter.charCodeAt(0)))
      counter.value = this.exports.play_counter()
      return counter
    }
    const state = G.TheGameState!, { loadGame, saveGame, xferSaveData } = state
    state.saveGame = (...words) => {
      this.rest() // The file has the picture and the rules of one frame.
      return saveGame.apply(state, words)
    }
    state.loadGame = game => {
      this.rest()
      this.frame = -1
      this.prepared = null
      const file = XferDisk.files.get(state.getFilePathInSaveDirectory(game.filename)), steps = file ? stepsOfFile(file) : 0
      const code = this.notingSounds(() => loadGame.call(state, game))
      if (file && code === SaveCode.SC_OK && !isLeftToTypeScript(G.TheGameLogic!)) {
        this.loaded = file.slice()
        this.steps = steps || 30
        G.TheGameLogic!.m_frame = G.TheGameLogic!.getFrame() * 30 / this.steps
        // Here the picture of the loading still stands. It takes seconds on a large map, and in the first frame it would be the game that stands.
        if (isOurs(logic)) this.orGiveUp(() => this.beginLoaded(logic))
      }
      return code
    }
    state.xferSaveData = (xfer, which) => {
      const write = (): void => xferSaveData.call(state, xfer, which)
      if (this.frame === -1 || xfer!.getXferMode() !== XferMode.XFER_SAVE || which !== SnapshotType.SNAPSHOT_SAVELOAD) return write()
      const size = this.exports.play_save()
      if (size === 0) throw new Error(this.complaints.splice(0).join('\n'))
      withBlocksOf(this.bytesOf(size), this.steps, write)
    }
  }

  /** Whom Rust draws by itself */
  private readonly lent = new Lent({
    lend: words => {
      this.put(new Uint8Array(words.buffer, words.byteOffset, words.byteLength))
      return Boolean(this.exports.play_lend!())
    },
    patch: words => {
      this.put(new Uint8Array(words.buffer, words.byteOffset, words.byteLength))
      this.exports.play_patch!()
    },
    back: id => this.wordsOf(() => this.exports.play_back!(id)),
    draw: time => this.wordsOf(() => this.exports.play_draw!(time)),
  })

  /** What stands here goes on from now on by what somebody else says: the letters of a machine that leads the match (src/guest). He calls `goesOnHere` of his own. */
  letsGo(): void { if (this.frame !== -1) this.end() }
  goesOnHere(): void { this.begin(G.TheGameLogic!) }
  private end(): void {
    this.rest()
    this.lent.endAll()
    Crate.lender = null
    this.frame = -1
    for (let at = 0, count = G.ThePlayerList?.getPlayerCount() ?? 0; at < count; at++) G.ThePlayerList!.getNthPlayer(at)!.m_unseen = 0
    forgetGame()
    this.tellMissing([])
  }

  /** What the program needs of a map that this engine has started. */
  protected handed(logic: GameLogic, mission: ((to: Bytes) => void) | null, isEarly = false): Uint8Array { return handedOver(logic, this.steps, this.loaded, mission, isEarly) }
  /** Of a mission whose map is loaded: what stood here before that. */
  private mission: ((to: Bytes) => void) | null = null
  /** A game that Rust begins or has begun already, and the line over which it comes, if there is one. */
  private prepared: { network: Network | null } | null = null
  /** Rust begins a game whose map this engine is still loading. */
  private isExpected = false
  /** What takes long: rules, map and all that stands there. It is done while the loading screen still stands, where there are threads on one of its own, and whoever says in a room that he has loaded the map has done this too. */
  private prepare(logic: GameLogic, mission: ((to: Bytes) => void) | null = null): void {
    this.end()
    const handed = this.handed(logic, mission)
    this.put(handed)
    this.loaded = null
    this.isExpected = false
    this.isFirst = true
    try {
      this.run(() => this.exports.play_begin(this.threads, this.areForMany, this.isApart))
    } finally {
      // Behind it, since where there are threads Rust loads meanwhile. Also when it breaks: the file for a fault needs it then.
      this.kept.begins(handed)
    }
  }
  /** What things and orders are called by there */
  private learnNames(): void {
    const names = this.call(() => this.exports.play_names())
    this.numbers.clear()
    /** Names with the numbers that orders to Rust call them by. */
    const numbered = (letter: string): string[] => Array.from({ length: names.int }, () => {
      const number = names.int, name = names.text
      this.numbers.set(letter + name, number)
      return name
    })
    const templates = numbered('T').map(name => G.TheThingFactory!.findTemplate(name)?.getFinalOverride() as ThingTemplate)
    const weapons = Array.from({ length: names.int }, () => G.TheWeaponStore!.findWeaponTemplate(names.text))
    this.kinds = { templates, weapons, upgrades: numbered('U').map(name => G.TheUpgradeCenter!.findUpgrade(name)), ofLost: id => templates[this.exports.play_anew(id)] ?? null }
    numbered('S')
    numbered('P')
  }
  private begin(logic: GameLogic, mission: ((to: Bytes) => void) | null = null): void {
    if (this.prepared?.network !== G.TheNetwork) this.prepare(logic, mission)
    this.prepared = null
    this.learnNames()
    this.frame = logic.getFrame()
    seeThroughRust(true)
    leavePlayersToRust(true)
    this.scripts = new PageOfScripts()
    this.scriptsHere = isNetworkGame() && !isCrew() ? new ScriptsHere() : null
    this.beganAt = logic.getFrame()
    this.together = new Together(this.healer, this.beganAt)
    this.bearing = new Bearing()
    this.says = null
    if (this.exports.play_eyes) Crate.lender = this.lent
    for (let thing = logic.getFirstObject(); thing; thing = thing.getNextObject()) beTwin(thing)
    G.TheAI!.pathfinder()!.letUnitsGo()
  }

  private readonly orders = new Bytes()
  private update(logic: GameLogic, isFollowed: boolean): void {
    const begun = performance.now(), { steps } = this
    this.updateNow(logic, isFollowed)
    for (const until = begun + this.least * steps / 60; performance.now() < until;);
    this.bear(performance.now() - begun, steps)
  }
  private bear(took: number, steps: number, late: number | null = null): void {
    if (this.frame === -1 || this.isHealing || Pro.repairs === 0 || this.most < 60) return // By Original it has 30 and keeps them.
    const bears = this.bearing.saw(took, steps, this.together!.isLate, late)
    if (bears === null || (!bears && late !== null && this.hasMoreToSpare())) return
    if (G.TheNetwork) this.together!.bears(bears)
    else if (G.TheRecorder!.getMode() !== RecorderModeType.RECORDERMODETYPE_PLAYBACK) this.says = bears
  }
  /** GameLogic::update, with Rust in the place of all that has turns. */
  private updateNow(logic: GameLogic, isFollowed: boolean): void {
    this.beginFrame(logic)
    const isTold = !isFollowed || this.isFirst
    this.sayBearing()
    this.together!.record(logic)
    const bytes = this.ordersOf(messagesIn(G.TheCommandList!), this.answers())
    this.obey(logic)
    if (logic.isInGame() && !logic.m_startNewGame) {
      this.kept.step(bytes)
      if (isTold) this.tellEyes()
      this.put(bytes)
      this.exports.play_sit(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
      if (this.readAll(this.call(() => this.exports.play_frame(isTold), this.ofFrame), logic)) this.goOnHere(logic, isTold)
    } else this.end()
    this.endFrame(logic)
  }
  /** What a frame of this engine does before the rules have theirs */
  private beginFrame(logic: GameLogic): void {
    logic.m_isInUpdate = true
    G.TheGameClient!.setFrame(logic.getFrame())
    this.countDown()
    G.TheTerrainLogic!.UPDATE()
  }
  /** What stands in the list counts in this frame: most of it for Rust alone, and some here too. */
  private obey(logic: GameLogic): void {
    for (let msg = G.TheCommandList!.getFirstMessage(); msg; msg = msg.next()) {
      const order = msg
      if (!logic.isInGame() || logic.m_startNewGame || isHereToo(msg.getType())) withHandOf(order, () => logic.logicMessageDispatcher(order, null))
    }
  }
  /** What Rust gets of these orders, and of the answers that its scripts wait for. It is good until the next call. */
  private ordersOf(messages: readonly GameMessage[], answers: readonly Answer[]): Uint8Array {
    const orders = this.orders.empty()
    for (const msg of messages) {
      if (msg.getType() === GameMessage_Type.MSG_SET_RALLY_POINT) G.TheAI!.pathfinder()!.processPathfindQueue() // It asks whether anybody can get there.
      if (!isOrder(msg.getType())) continue
      if (this.sent.push(msg.getType()) > 20) this.sent.shift()
      for (const word of wordsOf(msg, this.numbers)) orders.int(word)
    }
    for (const [kind, words] of answers) {
      orders.int(kind, G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex(), words.length / 4)
      orders.int(...words)
    }
    return orders.done()
  }
  private readonly unheard: Answer[] = []
  private answers(): Answer[] { return this.scriptsHere || isCrew() ? [] : [...this.unheard.splice(0), ...this.scripts.answers()] }
  /** Alone it is an order to oneself, by which the game has other steps from that frame on. */
  private sayBearing(): void {
    if (this.says !== null) G.TheCommandList!.appendMessage(messageOfSteps({ change: this.says ? 'steps60' : 'steps30' }))
    this.says = null
  }
  /** What goes on by itself in this engine, behind a frame of the rules. `isTold`: and the twins stand where they have them. */
  private goOnHere(logic: GameLogic, isTold: boolean): void {
    swell(logic.getFrame())
    throb()
    fly()
    sway()
    if (isTold) this.look(logic)
    G.TheVictoryConditions!.UPDATE()
    this.scriptsHere?.update()
    if (isTold) this.bringAll(logic)
    wantRetaliation(logic.getFrame())
  }
  private endFrame(logic: GameLogic): void {
    G.TheCommandList!.reset()
    logic.m_isInUpdate = false
    this.together?.behind()
  }
  // ---- the rules by themselves: rust/engine/src/desk.rs

  /** They go by their own clock now, and this page hears what has become of whom when it has time for it (`news`). */
  isFree = false
  /** Somebody has laid down something since it was read last. */
  hasNews = false
  /** Whoever makes the pictures wants to know at once. */
  onNews: () => void = () => {}
  /** Before each frame that this page hears of */
  onFrame: () => void = () => {}
  /** And behind it, when this page has done all of it: for tools. They may not ask the rules for anything there. */
  onRan: () => void = () => {}
  /** When the last of them was due, by the clock of this worker */
  ranAt = 0
  private readonly said: Batch[] = []
  /** For whoever measures: milliseconds of a frame, of the rules and of telling this page */
  onTook: (rules: number, told: number, late: number) => void = () => {}
  /** Whether there is something left at the page that can go before the steps of the game do */
  hasMoreToSpare: () => boolean = () => false
  /** In a room too. For whoever looks for a fault: false, and the page calls for each frame there. */
  isFreeInRooms = true
  /** For tools that look at each call of UPDATE: this page calls for each frame, as where there is one thread. */
  isCalled = false

  /** A letter of a thread. */
  hears([kind, data]: Letter): void {
    if (kind !== 'told') return console.log(`${kind}: ${new TextDecoder().decode(data)}`)
    this.hasNews = true
    if (this.isFree) this.onNews()
  }
  /** A thread has ended with an error, and nobody waits for it. */
  fails(error: string): void {
    this.failure = error
    this.hasNews = true
    this.onNews()
  }
  private failure: string | null = null

  /**
   * Whether that is so from now on, or still: a frame each `period` milliseconds, and in a room when the line says so, as soon as it has come. In a recording each frame has its orders, which only the recorder knows, and a mission asks the page in each of its frames how far it is:
   * there it is as ever.
   */
  goes(period: number): boolean {
    const logic = G.TheGameLogic!, network = G.TheNetwork
    const may = this.isApart && !this.isCalled && this.frame > 0 && !this.isFirst && !this.isChanged && !this.loaded && !this.hasGivenUp && !this.isHealing && this.least === 0 && logic.isInGame() && !logic.isInSinglePlayerGame() && !logic.m_startNewGame && logic.getFrame() === this.frame &&
      !logic.isInReplayGame() && (network ? this.isFreeInRooms && network.isInGame() && network.m_line.until !== undefined : !isNetworkGame()) && !messagesIn(G.TheCommandList!).some(msg => ENDS.has(msg.getType()))
    if (!may) {
      this.rest()
      return false
    }
    this.isFree = true
    if (!network) this.run(() => this.exports.play_go!(period, ALONE))
    this.tellEyes()
    this.exports.play_sit(G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex())
    this.say()
    return true
  }
  /** What the player has just ordered counts from the next frame of the rules on. In a room it goes out over the line first, and what has come of it is said. */
  say(): void {
    if (!this.isFree) return
    if (G.TheNetwork) {
      for (const ahead of G.TheNetwork.ahead()) {
        const bytes = this.ordersOf(ahead.messages, []).slice()
        this.said.push({ messages: ahead.messages, bytes, answers: [], ahead })
        this.put(bytes)
        this.run(() => this.exports.play_ahead!(ahead.wait, ahead.frame, ahead.asks === null ? 0 : ahead.asks === 'sum' ? 1 : 2))
      }
      return
    }
    this.sayBearing()
    const answers = this.answers(), list = G.TheCommandList!
    if ((list.getFirstMessage() === null && answers.length === 0) || messagesIn(list).some(msg => ENDS.has(msg.getType()))) return
    const messages = list.takeMessages(), bytes = this.ordersOf(messages, answers).slice()
    this.said.push({ messages, bytes, answers, ahead: null })
    this.put(bytes)
    this.run(() => this.exports.play_say!())
  }

  /** Reads what the rules have laid down. How many frames they are farther */
  news(): number {
    if (this.failure !== null) throw new Error([...this.complaints.splice(0), this.failure].join('\n'))
    this.hasNews = false
    let isNew = false, ran = 0
    this.run(() => { isNew = Boolean(this.exports.play_news!()) })
    if (!isNew) return 0
    const logic = G.TheGameLogic!, words = this.call(() => {}, this.ofFrame), list = G.TheCommandList!, waiting = list.takeMessages(), later: GameMessage[] = []
    for (let left = words.int; left > 0; left--) {
      const isFrame = words.int !== 0, batches = this.said.splice(0, words.int), rules = words.int / 1000, told = words.int / 1000, late = words.int / 1000, due = words.int >>> 0, sum = words.int >>> 0, of = words.int, { steps } = this, ahead = batches[0]?.ahead ?? null
      if (isFrame) {
        ran++
        this.onFrame()
        for (const msg of list.takeMessages()) waiting.push(msg) // It has let the stream flow: what is in it is none of this frame.
        if (ahead) G.TheNetwork?.hasRun(ahead)
        if (of !== (ahead?.frame ?? 0)) this.together!.goesAstray(of, ahead?.frame ?? 0)
        this.ranAt = performance.now() - (Math.floor((performance.timeOrigin + performance.now()) * 100) % TURN - due + TURN) % TURN / 100
        this.beginFrame(logic)
        // Where the camera stands, for the recording, and the like: no line brings it, so it counts in the next frame of which this page hears, and is gone with that.
        if (G.TheNetwork) for (const msg of waiting.splice(0)) (isOwnAffair(msg) && !ENDS.has(msg.getType()) ? list.appendMessage(msg) : later.push(msg))
        for (const { messages } of batches) for (const msg of messages) list.appendMessage(msg)
        this.together!.record(logic)
        this.obey(logic)
        this.kept.step(joined(batches.map(({ bytes }) => bytes)))
      }
      const goesOn = this.readAll(words, logic)
      if (!isFrame) {
        this.look(logic)
        this.bringAll(logic)
        continue
      }
      if (goesOn) this.goOnHere(logic, !this.isBehind)
      list.reset()
      logic.m_isInUpdate = false
      if (ahead) this.together!.behindAhead(ahead.asks === null ? null : sum, ahead.asks === 'state' ? this.bytesOf(this.exports.play_given!()) : null)
      this.onTook(rules, told, late)
      this.bear(rules + told, steps, late)
      this.onRan()
      waiting.unshift(...later.splice(0))
    }
    for (const msg of waiting) list.appendMessage(msg)
    return ran
  }
  /** The rules stand still when this returns, at the frame that this page shows, and are called for each one again. */
  rest(): void {
    if (!this.isFree) return
    this.isFree = false
    this.run(() => this.exports.play_rest!())
    // Whoever leaves a game, or loads another, clears all that stands here at once, and the rules have gone on meanwhile. Nobody wants to know of that, nor is there anybody of whom it could tell.
    const logic = G.TheGameLogic!
    if (this.loaded || !logic.isInGame() || logic.m_startNewGame || logic.getFrame() !== this.frame) {
      this.run(() => { while (this.exports.play_news!()); })
      this.said.length = 0
      this.hasNews = false
      return
    }
    while (this.news() > 0);
    // For some orders no frame has come any more.
    const late = this.said.splice(0), list = G.TheCommandList!, waiting = list.takeMessages()
    G.TheNetwork?.takeBack(late.flatMap(({ ahead }) => ahead ?? []))
    for (const { messages, answers, ahead } of late) {
      for (const msg of ahead ? [] : messages) list.appendMessage(msg)
      this.unheard.push(...answers)
    }
    for (const msg of waiting) list.appendMessage(msg)
  }

  /** When they stand where Rust has them */
  private look(logic: GameLogic): void {
    shimmer(logic.getFrame())
    keepSounds(logic.getFrame())
    keepMobsTogether(logic)
    this.lookAround()
    // Nobody waits for a way there. It is for the zones, by which a building place is allowed or not.
    if (G.TheInGameUI!.getPendingPlaceType()) G.TheAI!.pathfinder()!.processPathfindQueue()
  }
  /** Behind frames of which nobody was told: no other one comes before the picture after all. */
  catchUp(): void {
    const logic = G.TheGameLogic!
    if (!this.isBehind || this.frame === -1 || this.isHealing || !this.exports.play_catch_up) return
    this.tellEyes()
    this.readAll(this.call(() => this.exports.play_catch_up!(), this.ofFrame), logic)
    this.look(logic)
    this.bringAll(logic)
  }
  /** Rust has run a frame of which this page has not been told. */
  private isBehind = false

  private readonly eyes = new Eyes()
  private tellEyes(): void {
    if (!this.exports.play_eyes) return
    this.put(this.eyes.tell(this.onFight !== null))
    this.exports.play_eyes()
  }
  /** Between two frames the camera has gone somewhere else, or the game stands still and the player looks around. */
  see(): void {
    const logic = G.TheGameLogic!
    if (this.frame === -1 || this.isFirst || this.isBehind || logic.getFrame() !== this.frame || !this.eyes.isBeyond) return
    this.tellEyes()
    // By themselves the rules say with the next frame who is there now.
    if (!this.isFree && !this.isBehind) this.readNear(logic)
  }
  private readonly ofFar = new Words(new ArrayBuffer(0), 0, 0)
  forEachFar(look: (unit: FarUnit) => void): void {
    if (this.frame === -1 || !this.exports.play_far) return
    const words = this.call(() => this.exports.play_far!(), this.ofFar), unit = { status: new ObjectStatusMaskType() } as FarUnit
    for (let left = words.int; left > 0; left--) {
      unit.x = words.real
      unit.y = words.real
      unit.template = this.kinds.templates[words.int]!
      unit.player = G.ThePlayerList!.getNthPlayer(words.int)!
      words.bits(unit.status)
      look(unit)
    }
  }
  /** Everybody is here and awake, as for a page that looks at the whole map. */
  private bringEverybody(logic: GameLogic): void {
    if (!this.exports.play_eyes || this.isHealing || this.isFirst) return
    this.put(new Uint8Array(0))
    this.exports.play_eyes()
    this.readNear(logic)
  }
  private readNear(logic: GameLogic): void {
    const words = this.call(() => this.exports.play_near!()), near: Thing[] = []
    onlyByRust(logic, () => {
      for (let left = words.int; left > 0; left--) near.push(readThing(words, logic, this.kinds))
      putEarly(logic)
      this.readAllSeen(words, logic)
    })
    this.lookAround()
    this.bringAll(logic)
    const seat = G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()
    for (const thing of near) thing.getDrawable()?.updateShroud(seat)
  }
  private bringAll(logic: GameLogic): void {
    for (const thing of logic.m_movedObjects) if (!thing.isDestroyed()) thing.bringWhatFollows()
    logic.m_movedObjects.length = 0
  }

  /** The head of the rows and what follows (`Play::tell` in rust/engine/src/play.rs). Whether the game is a frame farther: time may stand still, and nothing is told while Rust plays the last seconds again. */
  private readAll(words: Words, logic: GameLogic): boolean {
    const head = readHead(words), { how } = head
    logic.m_frame = this.frame = this.beganAt + head.frame
    this.steps = head.steps
    this.together!.isHealing = how === HEALS
    this.together!.hear(head)
    this.isBehind = head.told === 0
    if (head.told > 0) onlyByRust(logic, () => {
      this.read(words, logic)
      logic.processDestroyList()
    })
    return how === GOES_ON
  }
  /** Rust as the others see it. */
  private readonly healer: Healer = {
    sum: () => this.exports.play_sum() >>> 0,
    asks: frame => this.exports.play_asks(frame),
    state: () => this.state(),
    take: bytes => {
      const before = this.frame
      this.rest()
      this.put(bytes)
      let isRight = false
      const words = this.call(() => { isRight = Boolean(this.exports.play_take()) })
      this.readAll(words, G.TheGameLogic!)
      if (isRight) this.kept.takes(this.frame - this.beganAt)
      if (isRight) this.readSquads(this.frame - before > COMES)
      if (isRight) digAsThere(this.bytesOf(this.exports.play_ground()))
      return isRight
    },
    differs: (frame, sums) => {
      this.rest()
      this.put(sums)
      this.readAll(this.call(() => this.exports.play_differs(frame)), G.TheGameLogic!)
    },
    says: (step, sum) => this.kept.says(step, sum),
    parted: () => new TextDecoder().decode(this.bytesOf(this.exports.play_parted())),
  }

  /** How many units and buildings each player has, by his number: this page does not have all things of those whom its player does not see. */
  strengths(): { units: number; buildings: number }[] {
    const words = this.call(() => this.exports.play_strengths())
    return Array.from({ length: G.ThePlayerList!.getPlayerCount() }, () => ({ units: words.int, buildings: words.int }))
  }

  /** The groups on the number keys: whoever has come in the middle of a game has heard none of the orders that made them. */
  private readSquads(isNew: boolean): void {
    const words = this.call(() => this.exports.play_squads())
    for (let at = 0; at < G.ThePlayerList!.getPlayerCount(); at++) {
      for (const squad of G.ThePlayerList!.getNthPlayer(at)!.m_squads) {
        const ids = Array.from({ length: words.int }, () => words.int as ObjectID)
        squad?.clearSquad()
        for (const id of ids) squad?.addObjectID(id)
      }
    }
    if (!G.TheCrew) return
    // Then those of everybody who leads an army with somebody, and whom each has chosen, and how often its scripts have sent the camera somewhere and stopped the time for a window.
    const list = (): ObjectID[] => Array.from({ length: words.int }, () => words.int as ObjectID)
    for (let left = words.int; left > 0; left--) G.TheCrew.takeHand(words.int, words.int, list(), Array.from({ length: 10 }, list))
    const hasWindow = G.TheCrew.comesInto(words.int, words.int, words.int)
    const shown = Array.from({ length: words.int }, () => Array.from({ length: 7 }, () => words.int))
    if (!hasWindow) this.scripts.openWindow(shown)
    if (!isNew) return
    this.scripts.again(shown)
    G.TheCrew.lookHome()
  }

  /** Of ScriptEngine::update what is no script: the picture comes out of the dark, and a game that is decided ends. */
  private countDown(): void {
    const scripts = G.TheScriptEngine!
    if (scripts.m_closeWindowTimer > 0 && --scripts.m_closeWindowTimer < 1) G.TheScriptActions!.closeWindows(false)
    if (scripts.m_endGameTimer > 0 && --scripts.m_endGameTimer < 1) G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CLEAR_GAME_DATA)
    if (scripts.m_fade !== ScriptEngine_TFade.FADE_NONE) scripts.updateFades()
  }

  /** PartitionManager::update without what those do to each other who touch, and without the fog: here it is for the pointer. */
  private lookAround(): void {
    const manager = G.ThePartitionManager!
    // A script that gives the map a new border begins it anew, and until somebody has looked nobody is seen or hidden.
    manager.m_updatedSinceLastReset = true
    for (let dirty = manager.m_dirtyModules; dirty; dirty = manager.m_dirtyModules) {
      const isMoved = dirty.isInNeedOfUpdatingCells()
      manager.removeFromDirtyModules(dirty)
      if (dirty.m_place >= 0) manager.m_crowd!.moved(dirty.m_place)
      if (isMoved) dirty.friend_updateCellsTouched()
    }
    manager.m_crowd?.settle()
  }

  /** Behind the first frame Rust says all that is there. Whatever else stands here goes. */
  private isFirst = false
  private read(words: Words, logic: GameLogic): void {
    const go = (): void => {
      for (let left = words.int; left > 0; left--) {
        const thing = logic.findObjectByID(words.int)
        if (!thing) continue
        silence(thing.getID())
        forgetSmokes(thing.getID())
        closeWindows(thing)
        letOut(thing)
        destroy(logic, thing)
      }
    }
    go()
    const all = new Set<Thing>()
    for (let left = words.int; left > 0; left--) all.add(readThing(words, logic, this.kinds))
    putEarly(logic)
    if (this.exports.play_eyes) {
      this.lent.read(this.call(() => this.exports.play_lent!()), logic.getFrame())
      for (let at = 0, count = words.int; at < count; at++) G.ThePlayerList!.getNthPlayer(at)!.m_unseen = words.int
      logic.setObjectIDCounter(words.int)
    }
    if (this.isFirst) for (let it = logic.getFirstObject(); it; it = it.getNextObject()) if (!all.has(it)) remove(logic, it)
    this.isFirst = false
    for (let at = 0, count = words.int; at < count; at++) readPlayer(words, G.ThePlayerList!.getNthPlayer(at)!)
    this.readAllSeen(words, logic)
    readFog(words)
    go() // Who has gone in a frame of which nobody was told, and was seen to do something before that
  }

  private readAllSeen(words: Words, logic: GameLogic): void { for (let left = words.int; left > 0; left--) words.part(words.int, () => this.readSeen(words, logic)) }
  /** What is for one player alone is for the one who sits here, or not shown. Whether he sees the place or the thing is not asked yet. */
  private readSeen(words: Words, logic: GameLogic): void {
    const kind = words.int, audience = words.int, player = words.int
    const isMine = audience !== 3 || player === G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()
    switch (kind) {
      case SHOT: {
        const id = words.int as ObjectID, who = logic.findObjectByID(id), weapon = this.kinds.weapons[words.int], slot = words.int as WeaponSlotType, barrel = words.int, at = words.int, victim = logic.findObjectByID(at), pos = words.coord()
        const isBeside = who?.getDrawable()?.isAsleep() === true
        if (who && weapon && !isBeside) seeShot(who, weapon, slot, barrel, victim, pos)
        else if (weapon && (at === 0 || isBeside) && !this.onFight) seeShotBeside(who, weapon, at === 0 || weapon.isContactWeapon() ? pos : who!.getPosition()!)
        this.onFight?.(victim?.getPosition() ?? pos, id)
        break
      }
      case BURST: {
        const who = logic.findObjectByID(words.int), weapon = this.kinds.weapons[words.int], pos = words.coord()
        who?.getDrawable()?.setDrawableHidden(true) // In the first game some shots lie there for a while yet.
        if (weapon) FXList.doFXPos(weapon.getProjectileDetonateFX(who?.getVeterancyLevel() ?? VeterancyLevel.LEVEL_REGULAR), pos, null, weapon.getWeaponSpeed(), pos, weapon.m_primaryDamageRadius)
        break
      }
      case HIT: {
        const victim = logic.findObjectByID(words.int), id = words.int as ObjectID, source = logic.findObjectByID(id)
        const type = words.int as DamageType, amount = words.real, hasMore = this.exports.play_far !== undefined
        const by = source?.getControllingPlayer() ?? null, owner = hasMore ? G.ThePlayerList!.getNthPlayer(words.int) : by
        seeHit(victim, source, type, amount, hasMore ? words.int !== 0 : by !== null && by === victim?.getControllingPlayer())
        if (victim && owner) this.onHit?.(victim, id, owner)
        break
      }
      case DIED: {
        const who = logic.findObjectByID(words.int)
        who?.getDrawable()?.setTerrainDecalFadeTarget(0, -0.03)
        if (who) seeWhetherHeSinks(who)
        if (who) this.onFight?.(who.getPosition()!, ObjectID.INVALID_ID)
        break
      }
      case LAUNCH: {
        const at = words.coord(), by = G.ThePlayerList!.getNthPlayer(words.int)
        this.onLaunch?.(at, by)
        break
      }
      case EFFECT: {
        const who = logic.findObjectByID(words.int), pos = words.coord(), effect = G.TheFXListStore!.findFXList(words.text)
        if (who && isMine) FXList.doFXObj(effect, who)
        else if (isMine) FXList.doFXPos(effect, pos)
        break
      }
      case SOUND: {
        hear(words, isMine)
        break
      }
      case MESSAGE: {
        const label = words.text
        if (isMine) G.TheInGameUI!.message(G.TheGameText!.fetch(label))
        break
      }
      case EVA: {
        const message = words.int as EvaMessage
        if (isMine) G.TheEva!.setShouldPlay(message)
        break
      }
      case DONE: {
        const what = words.int, who = words.int as ObjectID, by = words.int as ObjectID
        seeDone(what, who, by, words.int, this.kinds.upgrades)
        break
      }
      case SCRIPT: {
        this.scripts.do(words.int, words.int !== 0, words.int, words.int, words.int, words.int, words.int)
        break
      }
      case NAMED: {
        this.scripts.name(words.int, words.text)
        break
      }
      case MISSING: {
        this.tellMissing(words.text.split('\n'))
        break
      }
      default: {
        const isKnown = readMore(kind, audience, player, words, logic) || readDying(kind, words, logic) || seeSmall(kind, isMine, words, logic) || seeAir(kind, isMine, words, logic)
        if (!isKnown) throw new Error(`Rust says something of a kind ${kind} that nobody knows here.`)
      }
    }
  }
}

/** Of Player::update: once a second whether his units shall strike back, as he who sits here has it in his options, if the logic has it otherwise. */
function wantRetaliation(frame: number): void {
  const player = G.ThePlayerList!.getLocalPlayer()!, { m_clientRetaliationModeEnabled } = G.TheWritableGlobalData!
  if (G.TheCrew?.isFirst() === false) return
  if (RTS.GENERALS || frame % LOGICFRAMES_PER_SECOND !== 0 || m_clientRetaliationModeEnabled === player.isLogicalRetaliationModeEnabled()) return
  const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_ENABLE_RETALIATION_MODE)
  msg.appendIntegerArgument(player.getPlayerIndex())
  msg.appendBooleanArgument(m_clientRetaliationModeEnabled)
}

/** Nobody is given away by his shot who hides from the one who sits here. */
export const isHiddenShot = (who: Thing, weapon: WeaponTemplate): boolean =>
  !who.isLocallyControlled() && who.testStatus(ObjectStatusTypes.OBJECT_STATUS_STEALTHED) && !who.testStatus(ObjectStatusTypes.OBJECT_STATUS_DETECTED) && !who.testStatus(ObjectStatusTypes.OBJECT_STATUS_DISGUISED) &&
  !who.isKindOf(KindOfType.KINDOF_MINE) && !weapon.isPlayFXWhenStealthed()
/**
 * Whoever blows himself up beside the picture, as a rocket where it comes down, has gone when his shot is read: the page never had him, or has him asleep. His bang carries farther than the picture, and is where he was.
 * Of all others out there Rust says itself what one hears (Twins::heard), and a letter has the shot itself: it is heard where the gun stands. Who watches (onFight) is told of each shot, also of those at a place far from the gun.
 */
function seeShotBeside(who: Thing | null, weapon: WeaponTemplate, pos: Coord3D): void {
  if (who && isHiddenShot(who, weapon)) return
  FXList.doFXPos(weapon.getFireFX(who?.getVeterancyLevel() ?? VeterancyLevel.LEVEL_REGULAR), pos, null, weapon.getWeaponSpeed(), pos, weapon.m_primaryDamageRadius)
}
/** What WeaponTemplate::fireWeaponTemplate has for the eye and the ear. */
function seeShot(who: Thing, weapon: WeaponTemplate, slot: WeaponSlotType, barrel: number, victim: Thing | null, pos: Coord3D): void {
  const drawable = who.getDrawable()
  if (!drawable || drawable.isAsleep() || isHiddenShot(who, weapon)) return
  const to = pos.clone(), from = who.getPosition()!
  if (victim) victim.getGeometryInfo().getCenterPosition(victim.getPosition()!, to)
  const recoil = weapon.getWeaponRecoilAmount(), direction = recoil !== 0 ? WWMath.Atan2(Math.fround(pos.y - from.y), Math.fround(pos.x - from.x)) : 0
  const effect = weapon.getFireFX(who.getVeterancyLevel())
  if (!drawable.handleWeaponFireFX(slot, barrel, effect, weapon.getWeaponSpeed(), recoil, direction, to, weapon.m_primaryDamageRadius) && effect) {
    FXList.doFXPos(effect, weapon.isContactWeapon() ? to : drawable.getPosition(), drawable.getTransformMatrix(), weapon.getWeaponSpeed(), to, weapon.m_primaryDamageRadius)
  }
}
