import {
  CAMERA, type Condition, doScriptsWait, G, isCrew, KEYNAME, lengthOfSound, musicWaitedFor, NAMEKEY, type ObjectID, type Parameter, type Player, type Script, type ScriptAction, ScriptAction_ScriptActionType, type ScriptGroup, type ScriptList, scriptsOfGame as allScripts, soundsWaitedFor,
} from '../engine/all.ts'
import { Bytes } from './words.ts'

/** How long a sound is, as long as nobody of those who lead this army has said it */
const NOT_SAID = -1

/** What hangs on a chain of the C++ */
function chain<T>(first: T | null, next: (it: T) => T | null): T[] {
  const all: T[] = []
  for (let it = first; it; it = next(it)) all.push(it)
  return all
}
const scriptsOf = (of: ScriptList | ScriptGroup): Script[] => chain(of.getScript(), it => it.getNext())

/** In a recording of a game alone it is the player who made it, since the scripts that follow him belong to that game. Who looks at it is another one. */
function whoPlays(): Player {
  const players = G.ThePlayerList!, slot = G.TheGameLogic!.isInReplayGame() ? G.TheRecorder!.m_crcInfo!.getLocalPlayer() : -1
  return (slot < 0 ? null : players.findPlayerWithNameKey(NAMEKEY(`player${slot}`))) ?? players.getLocalPlayer()!
}

/** How a condition's words and an action stand there, for rust/scripts/src/scripts.rs */
function writersTo(out: Bytes): { parameters: (it: Condition | ScriptAction) => void; action: (it: ScriptAction) => void } {
  const parameter = (it: Parameter): void => {
    out.int(it.getParameterType())
    out.int(it.getInt())
    out.real(it.getReal())
    out.ascii(it.getString())
    for (const axis of [it.m_coord.x, it.m_coord.y, it.m_coord.z]) out.real(axis)
  }
  const parameters = (it: Condition | ScriptAction): void => out.list(Array.from({ length: it.getNumParameters() }, (_, i) => it.getParameter(i)!), parameter)
  const action = (it: ScriptAction): void => {
    out.int(it.getActionType())
    parameters(it)
  }
  return { parameters, action }
}
/** One action alone: `ScriptEngine::act` in rust/scripts/src/engine.rs */
export function writeAction(it: ScriptAction): Uint8Array {
  const out = new Bytes()
  writersTo(out).action(it)
  return out.done()
}

/** All scripts of the game as they stand now, each side's with the names of its player: `Begin` in rust/scripts/src/engine.rs. Which script is which the engine in Rust says by its place in `allScripts`. */
export function writeScripts(hasPage: boolean): Uint8Array {
  const out = new Bytes()
  const { parameters, action } = writersTo(out)
  const actions = (first: ScriptAction | null): void => out.list(chain(first, it => it.getNext()), action)
  const script = (it: Script): void => {
    out.ascii(it.getName())
    for (const is of [it.isActive(), it.isOneShot(), it.isSubroutine(), it.isEasy(), it.isNormal(), it.isHard()]) out.boolean(is)
    out.int(it.getDelayEvalSeconds())
    out.list(chain(it.getOrCondition(), or => or.getNextOrCondition()), or => out.list(chain(or.getFirstAndCondition(), and => and.getNext()), condition => {
      out.int(condition.getConditionType())
      parameters(condition)
    }))
    actions(it.getAction())
    actions(it.getFalseAction())
    out.int(it.getFrameToEvaluate())
    out.ascii(it.getConditionTeamName())
  }
  const sides = Array.from({ length: G.TheSidesList!.getNumSides() }, (_, i) => G.TheSidesList!.getSideInfo(i)!)
  out.list(sides.map(side => side.getScriptList()), list => {
    out.boolean(list !== null)
    if (!list) return
    out.list(scriptsOf(list), script)
    out.list(chain(list.getScriptGroup(), it => it.getNext()), group => {
      out.ascii(group.getName())
      out.boolean(group.isActive())
      out.boolean(group.isSubroutine())
      out.list(scriptsOf(group), script)
    })
  })
  // By the numbers of the players and not of the sides: on a map whose neutral side is not the first these are others.
  out.list(Array.from({ length: G.ThePlayerList!.getPlayerCount() }, (_, i) => KEYNAME(G.ThePlayerList!.getNthPlayer(i)!.getPlayerNameKey())), name => out.ascii(name))
  out.boolean(G.TheCampaignManager!.getCurrentCampaign()?.m_isChallengeCampaign ?? false)
  out.boolean(G.TheGameLogic!.isInSinglePlayerGame())
  // Who sits here: in a game against others nobody, since all machines have to come to the same. The scripts that follow him have their turns in the page then (localscripts.ts).
  out.boolean(doScriptsWait())
  if (doScriptsWait()) out.bytes(Uint8Array.of(whoPlays().getPlayerIndex()))
  out.list(doScriptsWait() ? soundsWaitedFor() : [], name => {
    out.ascii(name)
    out.real(isCrew() ? NOT_SAID : lengthOfSound(name))
  })
  // Whether somebody says when a film or the camera has come to its end. Among others nobody waits for that.
  out.boolean(hasPage && doScriptsWait())
  // Several lead the army of the one who sits here (crew.ts): the others have to come to the same.
  out.boolean(isCrew())
  return out.done()
}

/** In the order of `Scripts` in rust/scripts/src/scripts.rs */
export { allScripts }

/** How a counter stood in a frame of the page */
export interface Counted { value: number; frame: number; isTimer: boolean }
/** Which counters an action of an event shows, by their names, with what the host says of them: in the order of its words, as `ownWords` in rust/scripts/src/page.rs goes through them. */
export function countedBy(script: number, isFalse: boolean, place: number, numbers: readonly number[]): [string, Counted][] {
  const it = allScripts()[script], action = it && chain(isFalse ? it.getFalseAction() : it.getAction(), it => it.getNext())[place]
  if (!action || numbers.length === 0) return []
  const words = Array.from({ length: action.getNumParameters() }, (_, i) => action.getParameter(i)!.getString()).find(text => text.startsWith('PACK:Event')) ?? ''
  const names = words.split(' ').slice(1).map(pair => pair.split('=')).filter(([name]) => !['to', 'player', 'killer'].includes(name!)).map(([, its]) => its!)
  const isTimer = action.getActionType() === ScriptAction_ScriptActionType.DISPLAY_COUNTDOWN_TIMER
  return names.slice(0, numbers.length).map((name, i) => [name, { value: numbers[i]!, frame: G.TheGameLogic!.getFrame(), isTimer }])
}

/** What the engine in Rust hears from the page is an order with a number of its own: `answerOf` in rust/orders/src/lib.rs. */
const CAMERA_FINISHED = 3000, VIDEO_COMPLETED = 3001, UI_INTERACT = 3002, MUSIC_TRACK = 3003

const ScriptAction_NAMES = new Map(Object.entries(ScriptAction_ScriptActionType).map(([name, type]) => [type as number, name]))
/** Not a sound, a flash, a shake or a way of the camera */
const LASTS = /^(RADAR_(DISABLE|ENABLE|FORCE_ENABLE|REVERT_TO_NORMAL)|((EN|DIS)ABLE_(BORDER_SHROUD|INPUT|SPECIAL_POWER_DISPLAY|COUNTDOWN_TIMER_DISPLAY|OBJECT_SOUND|SCORING))|SOUND_(AMBIENT|DISABLE|ENABLE|REMOVE|SET).*|(SUSPEND|RESUME)_BACKGROUND_SOUNDS|MUSIC_SET_.*|CAMERA_(LETTERBOX|BW_MODE)_.*|CAMERA_SET_DEFAULT|DRAW_SKYBOX_.*|(UN)?FREEZE_TIME|NAMED_(HIDE|SHOW)_SPECIAL_POWER_DISPLAY|(DISPLAY|HIDE)_(COUNTER|COUNTDOWN_TIMER)|AUDIO_.*|OPTIONS_.*|SPEECH_SET_VOLUME|RESIZE_VIEW_GUARDBAND|SHOW_(WEATHER|MILITARY_CAPTION)|(RE)?SET_INFANTRY_LIGHTING_OVERRIDE|OVERSIZE_TERRAIN|PLAYER_(EXCLUDE_FROM_SCORE_SCREEN|RELATES_PLAYER)|TECHTREE_.*|COMMANDBAR_.*|EVA_SET_.*)$/

/** The page's half of the scripts: it does what only a page can (camera, films, sounds, texts), and says what they wait for. */
export class PageOfScripts {
  private all: Script[] | null = null
  /** How many times scripts want a piece of music to have been heard, for each piece: the most first */
  private music: Map<string, number[]> | null = null
  private musicTold = '0 '
  /** An action has sent the camera somewhere, and nobody has been told yet that it is there. In the first frame it may have been this engine that did so. */
  private isCameraOnItsWay = true

  private actionOf(number: number, isFalse: boolean, place: number): ScriptAction | undefined {
    const script = (this.all ??= allScripts())[number]
    return script && chain(isFalse ? script.getFalseAction() : script.getAction(), it => it.getNext())[place]
  }

  /** An action of a script: `Seen::Script`, by the script's place in `allScripts` and its own in the script, and whom it means by <This Team>, <This Object> and <This Player>. */
  do(number: number, isFalse: boolean, place: number, callingTeam: number, conditionTeam: number, object: number, player: number): void {
    const action = this.actionOf(number, isFalse, place)
    // The page of a guest has none of a computer's scripts (src/guest), and a computer may take somebody's place at any time. What nobody here knows nobody here shows, and the match goes on.
    if (!action) return
    const scripts = G.TheScriptEngine!, team = (id: number) => (id === 0 ? null : G.TheTeamFactory!.findTeamByID(id))
    scripts.m_callingTeam = team(callingTeam)
    scripts.m_conditionTeam = team(conditionTeam)
    scripts.m_callingObject = G.TheGameLogic!.findObjectByID(object as ObjectID)
    scripts.m_currentPlayer = player < 0 ? null : G.ThePlayerList!.getNthPlayer(player)
    const next = action.getNext()
    action.setNextAction(null)
    scripts.executeActions(action)
    action.setNextAction(next)
    scripts.m_callingTeam = scripts.m_conditionTeam = scripts.m_callingObject = scripts.m_currentPlayer = null
    this.isCameraOnItsWay ||= CAMERA.has(action.getActionType())
  }

  /** Of what scripts have had the pages do before this one came, as `do` has it, all that has not passed. The caption that came last says what is to be done now. */
  again(shown: readonly number[][]): void {
    for (const it of shown) {
      const [number = 0, isFalse, place = 0] = it, action = this.actionOf(number, isFalse !== 0, place)
      if (action && LASTS.test(ScriptAction_NAMES.get(action.getActionType()) ?? '')) this.doAs(it)
    }
  }

  /** Time stands still there for a window that this page does not have: the last one that scripts have opened. Without it nobody here could say that he has read it. */
  openWindow(shown: readonly number[][]): void {
    const window = shown.findLast(([number = 0, isFalse, place = 0]) => {
      const action = this.actionOf(number, isFalse !== 0, place)
      return action?.getActionType() === ScriptAction_ScriptActionType.INGAME_POPUP_MESSAGE && action.getParameter(4)!.getInt() !== 0
    })
    if (window) this.doAs(window)
  }
  private doAs([number = 0, isFalse, place = 0, callingTeam = 0, conditionTeam = 0, object = 0, player = 0]: readonly number[]): void { this.do(number, isFalse !== 0, place, callingTeam, conditionTeam, object, player) }

  /** Scripts call this thing so from now on: `Seen::Named`. */
  name(id: number, name: string): void {
    const thing = G.TheGameLogic!.findObjectByID(id as ObjectID)
    if (!thing) return
    G.TheScriptEngine!.transferObjectName(name, thing)
    G.TheScriptEngine!.addObjectToCache(thing)
  }

  /** Each with its number and its words, four for an argument. */
  answers(): [kind: number, words: number[]][] {
    const scripts = G.TheScriptEngine!, all: [number, number[]][] = []
    if (this.isCameraOnItsWay && G.TheTacticalView!.isCameraMovementFinished()) {
      this.isCameraOnItsWay = false
      all.push([CAMERA_FINISHED, G.TheTacticalView!.isTimeFrozen() ? [1, 0, 0, 0] : []])
    }
    for (const name of scripts.m_completedVideo.splice(0)) all.push([VIDEO_COMPLETED, wordsOf(name)])
    for (const name of scripts.m_uiInteractions.splice(0)) all.push([UI_INTERACT, wordsOf(name)])
    const music = this.musicNow()
    if (music !== this.musicTold) all.push([MUSIC_TRACK, wordsOf(music)])
    this.musicTold = music
    return all
  }

  /** What is heard, if a script asks for it, behind how many times it has been through, as far as somebody asks */
  private musicNow(): string {
    this.music ??= musicWaitedFor()
    const name = G.TheAudio!.getMusicTrackName(), asked = this.music.get(name)
    return asked ? `${asked.find(times => G.TheAudio!.hasMusicTrackCompleted(name, times)) ?? 0} ${name}` : '0 '
  }
}
function wordsOf(name: string): number[] {
  const words = new Array<number>(Math.ceil((name.length + 1) / 16) * 4).fill(0)
  for (let at = 0; at < name.length; at++) words[at >> 2]! |= name.charCodeAt(at) << ((at & 3) * 8)
  return words
}
