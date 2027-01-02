// Several people lead one army: a mission whose frames come over a line (docs/together.md). Not in the original, where a mission has one player.
//
// Each of them has a seat, and a seat is not an army. They all have the same Player, who is the local player on every page. So whatever a script asks of him is the same everywhere. What is not the same is what only a page knows: whether its camera has come to
// its end, how long a speech of its language is, what somebody has clicked. That is an answer: it goes to the relay like an order, and counts for all in the same frame. Every page gives it, and the first one counts. So it does not matter who of them is gone.

import {
  AudioEventRTS, type Campaign, type Condition, Condition_ConditionType, type ScriptAction, Clock, G, GameMessage, GameMessage_Type, GameSlot, type GameInfo, type GameDifficulty, GAME_SINGLE_PLAYER, LOGICFRAMES_PER_SECOND, MAX_SLOTS, type Mission, Network, NetworkFile, type Object as Thing, type ObjectID, type Player, ScriptAction_ScriptActionType, type ScriptGroup, type Script, type ScriptList,
  SkirmishGameInfo, SlotState, Squad, isNetworkGame, lookForOwn, orderToBytes, Party, partnersOn,
} from './all.ts'
import type { Line } from '../net/line.ts'

/** Whether the game that runs is one of these. */
export const isCrew = (): boolean => G.TheCrew !== null
/** Whether somebody else plays in this game too, in an army of his own or in the same one. */
export const isAmongOthers = (): boolean => G.TheGameLogic!.isInMultiplayerGame() || isCrew()
/** Whether scripts wait here for the camera, speeches and sounds. In a game of several armies nobody waits for them, since they do not end at the same time everywhere. */
export const doScriptsWait = (): boolean => !isNetworkGame() || isCrew()

/** What pages say of what scripts wait for. Orders with numbers behind all of GameMessage_Type: those of a page with the engine in Rust (src/rust/scripts.ts), and beside them those that only a crew has. */
export const MSG_CAMERA_FINISHED = 3000 as GameMessage_Type
export const MSG_MUSIC_TRACK = 3003 as GameMessage_Type
/** How many milliseconds each speech and sound takes for which a script waits, in the order of soundsWaitedFor. */
export const MSG_SOUND_LENGTHS = 3004 as GameMessage_Type
/** The window for which time stands still has been read. */
export const MSG_POPUP_READ = 3005 as GameMessage_Type
/** One of them has read it. The engine does nothing with it: each page counts them, and who sees that it is enough says so with the one before. */
export const MSG_POPUP_VOTE = 3006 as GameMessage_Type
const ANSWERS: ReadonlyMap<GameMessage_Type, RegExp> = new Map([[MSG_CAMERA_FINISHED, /^ii$/], [MSG_MUSIC_TRACK, /^ii$/], [MSG_SOUND_LENGTHS, /^i+$/], [MSG_POPUP_READ, /^i$/], [MSG_POPUP_VOTE, /^ii$/]])
export const isAnswer = (type: GameMessage_Type): boolean => ANSWERS.has(type)
/** As patternOf in networkorders.ts. Nobody can say any of them in another game. */
export const patternOfAnswer = (type: GameMessage_Type): RegExp | undefined => (isCrew() ? ANSWERS.get(type) : undefined)

/** Whoever comes back in the middle does not know whether the camera is on its way. He says that it is there when nobody else has for so many milliseconds. */
const LEFT_TO_OTHERS = 30_000

/** What a chain of the C++ holds */
function chain<T>(first: T | null, next: (it: T) => T | null): T[] {
  const all: T[] = []
  for (let it = first; it; it = next(it)) all.push(it)
  return all
}
export const conditionsOf = (script: Script): Condition[] => chain(script.getOrCondition(), or => or.getNextOrCondition()).flatMap(or => chain(or.getFirstAndCondition(), and => and.getNext()))
const scriptsOf = (of: ScriptList | ScriptGroup): Script[] => chain(of.getScript(), it => it.getNext())
/** Of the whole game: those of a side, then those of its groups, then those of the next side */
export const scriptsOfGame = (): Script[] =>
  Array.from({ length: G.TheSidesList!.getNumSides() }, (_, i) => G.TheSidesList!.getSideInfo(i)!.getScriptList()).flatMap(list => (list ? [...scriptsOf(list), ...chain(list.getScriptGroup(), it => it.getNext()).flatMap(scriptsOf)] : []))
/** The speeches and sounds for which a script waits, by their names */
export function soundsWaitedFor(): string[] {
  const waited = new Set<string>()
  for (const condition of scriptsOfGame().flatMap(conditionsOf)) {
    const type = condition.getConditionType()
    if (type === Condition_ConditionType.HAS_FINISHED_SPEECH || type === Condition_ConditionType.HAS_FINISHED_AUDIO) waited.add(condition.getParameter(0)!.getString())
  }
  return [...waited].sort()
}
export const lengthOfSound = (name: string): number => G.TheAudio!.getAudioLengthMS(new AudioEventRTS(name))
/** For a script that waits for it, in milliseconds. Null: nobody has said it yet. */
export const lengthForScript = (name: string): number | null => (G.TheCrew ? G.TheCrew.lengthOf(name) : isNetworkGame() ? 0 : lengthOfSound(name))
/** For each piece of music of which a script asks whether it is over, after how many times: the most first */
export function musicWaitedFor(): Map<string, number[]> {
  const all = new Map<string, number[]>()
  for (const condition of scriptsOfGame().flatMap(conditionsOf)) {
    if (condition.getConditionType() !== Condition_ConditionType.MUSIC_TRACK_HAS_COMPLETED) continue
    const name = condition.getParameter(0)!.getString(), times = all.get(name) ?? []
    all.set(name, [...new Set([...times, condition.getParameter(1)!.getInt()])].sort((a, b) => b - a))
  }
  return all
}

/** With these a script sends the camera on a way for whose end it can wait: `movesCamera` in rust/scripts/src/page.rs */
export const CAMERA: ReadonlySet<ScriptAction_ScriptActionType> = new Set([
  ScriptAction_ScriptActionType.MOVE_CAMERA_TO, ScriptAction_ScriptActionType.ZOOM_CAMERA, ScriptAction_ScriptActionType.PITCH_CAMERA, ScriptAction_ScriptActionType.SETUP_CAMERA,
  ScriptAction_ScriptActionType.MOVE_CAMERA_ALONG_WAYPOINT_PATH, ScriptAction_ScriptActionType.ROTATE_CAMERA, ScriptAction_ScriptActionType.RESET_CAMERA,
  ScriptAction_ScriptActionType.CAMERA_LOOK_TOWARD_OBJECT, ScriptAction_ScriptActionType.CAMERA_LOOK_TOWARD_WAYPOINT,
])

/** What one of them has in his hands: whom he has chosen, and his groups on the number keys. */
export class Hand {
  m_currentSelection: Squad | null = new Squad()
  m_squads: (Squad | null)[] = Array.from({ length: 10 }, () => new Squad())
}

export class Crew {
  /** Of this page, or -1 for somebody who watches */
  readonly m_seat: number
  /** By the seat. The first one's is in the Player himself, as in a game alone, and there is the one whose order is carried out. */
  private readonly m_hands = new Map<number, Hand>()

  // What all pages agree on. Where the engine in Rust has the frames it has the same in its state.

  /** So many times a script has sent the camera somewhere. */
  m_cameraSent = 0
  /** It has not said yet that it is there. In the first frame it may have been this engine that sent it. */
  private m_cameraMoves = true
  /** As long as it is on its way the time stands: that of this page's own camera would end when this machine has drawn it. */
  private m_freezeForCamera = false
  private m_lengths: ReadonlyMap<string, number> | null = null
  private m_music: readonly [name: string, times: number] = ['', 0]
  /** So many windows have stopped the time, and the number of the one that does now, or 0 */
  private m_popups = 0
  private m_popup = 0
  private m_popupRead = 0

  // What this page has said of it.

  private m_toldCamera = -1
  private m_isLeftTo = 0
  private m_hasToldLengths = false
  private m_toldMusic = '-1 0'
  private m_asked: { lengths: string[]; music: string[]; times: Map<string, number[]> } | null = null
  /** Who has still to read the window that stands there now, and how many they were. Nobody waits for whoever has gone meanwhile, or comes later: he does not have it. */
  private readonly m_toRead = new Set<number>()
  private m_readersOf = 0
  private m_toldPopup = 0
  /** Whether this page is the one of the host, who can go on for all. */
  isHost: () => boolean = () => false
  /** So many have read the window and so many are to. */
  onRead: ((seat: number, read: number, of: number) => void) | null = null

  /** Who sat where when the mission began. */
  private readonly seats: readonly number[]

  constructor(seat: number, seats: readonly number[] = []) {
    this.m_seat = seat
    this.seats = seats
  }

  // ---- hands

  /**
   * Which army a seat leads, and the how many-th of those who lead it he is: the first one's hand is that of the Player himself. All lead the one army, or each has an army of his own (party.ts). Then the armies are dealt out in the order
   * of the seats, and whoever is left over leads one with somebody. Where somebody has left for good his army has gone to another one (MSG_SELF_DESTRUCT), and whoever takes his seat later leads that one with him.
   */
  private placeOf(seat: number): { army: number; hand: number } {
    const members = G.TheScriptEngine?.m_party?.members ?? [], place = this.placeAmong(Math.max(members.length, 1), seat), heir = members[place.army]?.m_isPlayerDead ? members.findIndex(it => !it.m_isPlayerDead) : -1
    return heir < 0 ? place : { army: heir, hand: seat < 0 ? 0 : this.seats.length + seat }
  }
  private placeAmong(armies: number, seat: number): { army: number; hand: number } {
    const at = this.seats.indexOf(seat)
    if (armies === 1) return { army: 0, hand: Math.max(seat, 0) }
    if (at >= 0) return { army: at % armies, hand: Math.floor(at / armies) }
    // Whoever has come later leads an army with somebody. Who only watches looks at the first one.
    return seat < 0 ? { army: 0, hand: 0 } : { army: seat % armies, hand: this.seats.length + seat }
  }
  /** Before there are players: so many armies there will be. */
  armyAmong(armies: number, seat: number): number { return this.placeAmong(armies, seat).army }
  /** And which one he leads now */
  armyOf(seat: number): number { return this.placeOf(seat).army }
  playerOf(seat: number): Player { return G.TheScriptEngine?.m_party?.members[this.placeOf(seat).army] ?? this.player }
  handIn(seat: number): number { return this.placeOf(seat).hand }
  /** 0xrrggbb of the army that is his own, or null where all lead one: then the room has given each a color. */
  armyColor(seat: number): number | null { return G.TheScriptEngine?.m_party ? this.playerOf(seat).getPlayerColor() & 0xffffff : null }
  /** Whether nobody else who is there leads this one's army. */
  isAlone(seat: number): boolean { return Boolean(G.TheScriptEngine?.m_party) && !G.TheNetwork!.seatsHere().some(it => it !== seat && this.playerOf(it) === this.playerOf(seat)) }
  /** His army goes to another one. Whoever led it has nobody in his hands any more. */
  leaves(seat: number): void {
    const his = this.playerOf(seat), members = G.TheScriptEngine?.m_party?.members ?? []
    if (members.some(it => it !== his && !it.m_isPlayerDead)) for (const other of [...this.m_hands.keys()]) if (this.playerOf(other) === his) this.m_hands.delete(other)
  }
  /** The army of this page has gone to another one, or had before somebody took this seat: he leads that one from now on. */
  private changeArmy(): void {
    const players = G.ThePlayerList!, lead = this.playerOf(this.m_seat)
    if (!this.player?.m_isPlayerDead || lead === this.player) return
    Party.here = this.placeOf(this.m_seat).army
    G.TheInGameUI!.deselectAllDrawables()
    players.setLocalPlayer(lead)
    G.TheControlBar?.setControlBarSchemeByPlayer(lead)
    this.lookHome()
  }
  private handOf(seat: number): Hand {
    let hand = this.m_hands.get(seat)
    if (!hand) this.m_hands.set(seat, (hand = new Hand()))
    return hand
  }
  private swap(player: Player, hand: Hand): void {
    const { m_currentSelection, m_squads } = player
    player.m_currentSelection = hand.m_currentSelection
    player.m_squads = hand.m_squads
    hand.m_currentSelection = m_currentSelection
    hand.m_squads = m_squads
  }
  /** The Player has the hand of this seat meanwhile. */
  with(player: Player, seat: number, act: () => void): void {
    if (this.handIn(seat) <= 0) return act()
    const hand = this.handOf(seat)
    this.swap(player, hand)
    try {
      act()
    } finally {
      this.swap(player, hand)
    }
  }
  /** What the logic does to the choice of a player it does to that of each of them. */
  withEach(player: Player, act: () => void): void {
    act()
    for (const seat of this.m_hands.keys()) if (player === this.playerOf(seat)) this.with(player, seat, act)
  }
  /** Of those who are there and lead this army the first one: what only one of them shall say he says. */
  isFirst(): boolean { return G.TheNetwork!.seatsHere().find(seat => this.playerOf(seat) === this.player) === this.m_seat }
  get player(): Player { return G.ThePlayerList!.getLocalPlayer()! }
  /** The groups of the one who sits here. */
  squadsHere(player: Player): (Squad | null)[] { return this.handIn(this.m_seat) > 0 && player === this.player ? this.handOf(this.m_seat).m_squads : player.m_squads }
  /** Whom the one in this seat has chosen. */
  chosenBy(seat: number): readonly ObjectID[] { return (this.handIn(seat) === 0 ? this.playerOf(seat).m_currentSelection : this.m_hands.get(seat)?.m_currentSelection)?.m_objectIDs ?? [] }
  squadsOf(seat: number): readonly (Squad | null)[] { return this.handIn(seat) === 0 ? this.playerOf(seat).m_squads : this.m_hands.get(seat)?.m_squads ?? [] }
  isChosen(id: ObjectID): boolean { return [...new Set([0, ...this.seats, ...this.m_hands.keys()])].some(seat => this.chosenBy(seat).includes(id)) }
  /** As the engine in Rust has them, when this page has come in the middle. */
  takeHand(army: number, hand: number, chosen: ObjectID[], squads: ObjectID[][]): void {
    const seat = Array.from({ length: MAX_SLOTS }, (_, seat) => seat).find(seat => this.placeOf(seat).army === army && this.handIn(seat) === hand)
    if (seat !== undefined) this.fill(seat, chosen, squads)
  }
  private fill(seat: number, chosen: ObjectID[], squads: ObjectID[][]): void {
    const hand = this.handOf(seat)
    hand.m_currentSelection!.m_objectIDs = chosen
    for (const [at, ids] of squads.entries()) hand.m_squads[at]!.m_objectIDs = ids
  }

  // ---- what scripts wait for

  /** Before an action of a script is done. */
  act(action: ScriptAction): void {
    if (CAMERA.has(action.getActionType())) {
      this.m_cameraSent++
      this.m_cameraMoves = true
    } else if (action.getActionType() === ScriptAction_ScriptActionType.INGAME_POPUP_MESSAGE && action.getParameter(4)!.getInt() !== 0) {
      this.m_popup = ++this.m_popups
      this.m_toRead.clear()
      for (const seat of G.TheNetwork!.seatsHere()) this.m_toRead.add(seat)
      this.m_readersOf = this.m_toRead.size
    } else if (action.getActionType() === ScriptAction_ScriptActionType.CAMERA_MOD_FREEZE_TIME) this.m_freezeForCamera = true
  }
  isCameraMovementFinished(): boolean { return !this.m_cameraMoves }
  hasMusicTrackCompleted(name: string, times: number): boolean { return this.m_music[0] === name && this.m_music[1] >= times }
  /** Milliseconds, or null as long as nobody has said it. */
  lengthOf(name: string): number | null { return this.m_lengths && (this.m_lengths.get(name) ?? 0) }
  isTimeFrozen(): boolean { return this.m_popup !== 0 || (this.m_freezeForCamera && this.m_cameraMoves) }
  /** The number of the window that stops it, or 0 */
  popupNow(): number { return this.m_popup }

  /** What has come over the line. */
  hear(msg: GameMessage): void {
    const numbers = Array.from({ length: msg.getArgumentCount() }, (_, at) => msg.getArgument(at).integer), [first = 0, second = 0] = numbers
    const { lengths, music } = this.asked()
    switch (msg.getType()) {
      case MSG_CAMERA_FINISHED: {
        if (first !== this.m_cameraSent) break
        this.m_cameraMoves = false
        this.m_freezeForCamera = second !== 0
        break
      }
      case MSG_MUSIC_TRACK: {
        this.m_music = [music[first] ?? '', second]
        break
      }
      case MSG_SOUND_LENGTHS: {
        this.m_lengths ??= new Map(lengths.map((name, at) => [name, numbers[at] ?? 0]))
        break
      }
      case MSG_POPUP_READ: {
        this.m_popupRead = Math.max(this.m_popupRead, first)
        this.closePopup()
        break
      }
      case MSG_POPUP_VOTE: {
        if (first !== this.m_popup) break
        if (second !== 0) this.m_toRead.clear()
        else this.m_toRead.delete(msg.m_seat)
        this.onRead?.(msg.m_seat, this.m_readersOf - this.m_toRead.size, this.m_readersOf)
        this.countReaders()
        break
      }
      default:
    }
  }
  private countReaders(): void {
    if (this.m_popup === 0 || this.m_toldPopup === this.m_popup) return
    const here = G.TheNetwork!.seatsHere()
    for (const seat of this.m_toRead) if (!here.includes(seat)) this.m_toRead.delete(seat)
    if (this.m_toRead.size > 0) return
    this.m_toldPopup = this.m_popup
    this.say(MSG_POPUP_READ, this.m_popup)
  }
  /** With the engine in Rust this page may hear of the window when all have read it already. */
  private closePopup(): void {
    if (this.m_popup === 0 || this.m_popup > this.m_popupRead) return
    this.m_popup = 0
    G.TheInGameUI!.clearPopupMessageData()
  }
  private asked(): { lengths: string[]; music: string[]; times: Map<string, number[]> } {
    if (this.m_asked) return this.m_asked
    const times = musicWaitedFor()
    return (this.m_asked = { lengths: soundsWaitedFor(), music: [...times.keys()].sort(), times })
  }
  /** For the engine in Rust, which wants the name: how many times it has been through, and what is heard */
  wordsOfMusic(msg: GameMessage): string { return `${msg.getArgument(1).integer} ${this.asked().music[msg.getArgument(0).integer] ?? ''}` }

  /** Before each frame this page says what it knows. */
  tell(): void {
    this.closePopup()
    this.changeArmy()
    this.countReaders()
    lookForOwn()
    if (this.m_seat < 0) return
    const { lengths, music, times } = this.asked()
    if (!this.m_hasToldLengths && lengths.length > 0) this.say(MSG_SOUND_LENGTHS, ...lengths.map(name => Math.round(lengthOfSound(name))))
    this.m_hasToldLengths = true
    if (this.m_toldCamera !== this.m_cameraSent && G.TheTacticalView!.isCameraMovementFinished() && Clock.timeGetTime() >= this.m_isLeftTo) {
      this.m_toldCamera = this.m_cameraSent
      this.say(MSG_CAMERA_FINISHED, this.m_cameraSent, G.TheTacticalView!.isTimeFrozen() ? 1 : 0)
    }
    const name = G.TheAudio!.getMusicTrackName(), asked = times.get(name)
    const heard = asked ? `${music.indexOf(name)} ${asked.find(times => G.TheAudio!.hasMusicTrackCompleted(name, times)) ?? 0}` : '-1 0'
    if (heard !== this.m_toldMusic) this.say(MSG_MUSIC_TRACK, ...heard.split(' ').map(Number))
    this.m_toldMusic = heard
  }
  private say(type: GameMessage_Type, ...numbers: number[]): void {
    if (this.m_seat < 0) return
    const msg = new GameMessage(type)
    for (const number of numbers) msg.appendIntegerArgument(number)
    G.TheNetwork!.m_line.send(orderToBytes(msg)!)
  }
  /** The one who sits here has read the window for which time stands still. */
  readPopup(): void { if (this.m_popup !== 0) this.say(MSG_POPUP_VOTE, this.m_popup, this.isHost() ? 1 : 0) }

  /** Whoever comes in the middle sees the base first, or whatever there is. */
  lookHome(): void {
    let home = this.player.findNaturalCommandCenter()
    let anybody: Thing | null = null // Mostly a unit that one can order. Somebody in an aircraft that is still beyond the map shows nobody anything.
    if (!home) this.player.iterateObjects(object => {
      anybody ??= object
      if (object.isSelectable() && !object.getContainedBy()) home ??= object
    }, null)
    home ??= anybody
    if (!home) return
    G.TheTacticalView!.lookAt(home.getPosition()!)
    // This page may have begun with the opening of the mission, in which a script has laid the camera low over the ground.
    G.TheTacticalView!.setAngleAndPitchToDefault()
    G.TheTacticalView!.setZoomToDefault()
  }
  /** This page goes on from the state of another one, in which a script had sent the camera somewhere so many times, and so many windows had stopped the time, of which this one still does, or none (0). False: this page does not have that window, and has to open it. */
  comesInto(cameraSent: number, popups: number, popup: number): boolean {
    const hasWindow = popup === 0 || popup === this.m_popup
    this.m_cameraSent = cameraSent
    this.m_popups = hasWindow ? popups : popup - 1 // It is counted when it opens.
    this.m_popupRead = popup === 0 ? popups : popup - 1
    this.closePopup()
    this.m_toldCamera = -1
    this.m_isLeftTo = Clock.timeGetTime() + LEFT_TO_OTHERS
    return hasWindow
  }
}

/** An order is carried out with the hand of whoever has given it. */
export function withHandOf(msg: GameMessage, act: () => void): void {
  const player = msg.m_seat > 0 ? G.ThePlayerList!.getNthPlayer(msg.getPlayerIndex()) : null
  if (player && G.TheCrew) G.TheCrew.with(player, msg.m_seat, act)
  else act()
}
/** Of the logic's own doing, which holds for all who lead this army. */
export function withEachHand(player: Player, act: () => void): void {
  if (G.TheCrew) G.TheCrew.withEach(player, act)
  else act()
}

/** Which mission of which campaign, by their names in the game's files, and what the player brings along. */
export interface CrewMission {
  campaign: string
  mission: string
  difficulty: GameDifficulty
  /** What the army has earned in the missions before. Only the first game has it. */
  rankPoints: number
  /** So many armies, each with somebody of its own (docs/own-armies.md): 1, or 2 where the mission has room for it. */
  armies: number
  /** In the Generals Challenge the general of the second one: a side by its number, or -1 for the same as the first one's */
  side: number
}

/** How the menus call those campaigns that are no ladder of the Generals Challenge. The others that the file has nobody can choose there. */
const TITLES: ReadonlyMap<string, string> = new Map([['usa', 'USA'], ['china', 'China'], ['gla', 'GLA'], ['training', 'Training']])
/** '' for one that no menu has */
export function titleOfCampaign(campaign: string): string {
  const general = TITLES.has(campaign) ? null : G.TheChallengeGenerals?.getPlayerGeneralByCampaignName(campaign)
  return TITLES.get(campaign) ?? (general ? G.TheGameText!.fetch(general.getBioName()) : '')
}
/** In the order in which one leads to the next: the file has them in any. */
export function missionsInOrder(campaign: Campaign): Mission[] {
  const all: Mission[] = []
  for (let mission = campaign.getNextMission(null); mission && !all.includes(mission); mission = campaign.getNextMission(mission)) all.push(mission)
  return all
}
/** For the list of open rooms: whose campaign, and which of its missions */
export function titleOfMission({ campaign, mission }: Pick<CrewMission, 'campaign' | 'mission'>): string {
  const its = G.TheCampaignManager!.m_campaignList.find(({ m_name }) => m_name === campaign), place = its ? missionsInOrder(its).findIndex(({ m_name }) => m_name === mission) + 1 : 0
  return place === 0 ? '' : `${titleOfCampaign(campaign)} ${place}`
}

/** Its map, or '' when there is no such mission */
export function mapOfCrewMission({ campaign, mission }: CrewMission): string {
  return G.TheCampaignManager!.m_campaignList.find(({ m_name }) => m_name === campaign)?.getMission(mission)?.m_mapName ?? ''
}

/** Sets the campaign manager onto it, and for the Generals Challenge the general. False: there is no such mission. */
export function setCrewMission({ campaign, mission, difficulty, rankPoints }: CrewMission): boolean {
  const manager = G.TheCampaignManager!
  manager.setCampaign('')
  manager.setCampaignAndMission(campaign, mission)
  const current = manager.getCurrentCampaign()
  if (!current || !manager.getCurrentMission()) return false
  manager.setGameDifficulty(difficulty)
  manager.setRankPoints(rankPoints)
  G.TheScriptEngine!.setGlobalDifficulty(difficulty)
  if (!current.isChallengeCampaign()) return true
  const general = G.TheChallengeGenerals!.getPlayerGeneralByCampaignName(current.m_name)
  if (!general) return false
  const templateNum = G.ThePlayerTemplateStore!.getTemplateNumByName(general.getPlayerTemplateName())
  G.TheChallengeGenerals!.setCurrentPlayerTemplateNum(templateNum)
  G.TheChallengeGenerals!.setCurrentDifficulty(difficulty)
  const game = (G.TheChallengeGameInfo ??= new SkirmishGameInfo()), slot = new GameSlot()
  game.init()
  game.clearSlotList()
  game.reset()
  game.enterGame()
  game.setMap(manager.getCurrentMap())
  slot.setState(SlotState.SLOT_PLAYER, G.ThePlayerTemplateStore!.getNthPlayerTemplate(templateNum)!.getDisplayName())
  slot.setPlayerTemplate(templateNum)
  game.setSlot(0, slot)
  return true
}

/**
 * Begins a mission over a line for all who sit in the room. The mission itself is the same as when one plays it alone: GameLogic has the mode of a single player. `game` is the room, of which the mission knows nothing.
 */
export function startCrewGame(game: GameInfo, localSlot: number, line: Line, mission: CrewMission): void {
  if (G.TheGameLogic!.isInGame()) G.TheGameLogic!.clearGameData(false)
  G.TheNetwork?.destroy()
  if (!setCrewMission(mission)) throw new Error('there is no such mission')

  for (let i = 0; i < MAX_SLOTS; ++i) if (game.getConstSlot(i)!.isHuman()) game.getSlot(i)!.setIP(i + 1)
  game.m_inGame = true
  // Whoever plays a mission alone begins with these chances each time, and so its makers have tried it. With those of the room one game in sixty of the GLA's fourth one was won in its first second: a script that looks for the
  // money of a load came before the one that takes the money of the beginning away.
  game.setSeed(0)
  game.setLocalIP(localSlot + 1)
  G.TheNetwork = new Network(line, game, localSlot)
  const seats = Array.from({ length: MAX_SLOTS }, (_, slot) => slot).filter(slot => game.getConstSlot(slot)!.isHuman())
  G.TheCrew = new Crew(localSlot, seats)
  const partners = seats.slice(1, mission.armies).map(slot => ({ name: game.getConstSlot(slot)!.getName(), color: game.getConstSlot(slot)!.getColor(), side: mission.side }))
  Party.next = partnersOn(G.TheCampaignManager!.getCurrentMap(), partners)
  Party.here = G.TheCrew.armyAmong(1 + Party.next.length, localSlot)
  Party.name = Party.next.length > 0 ? game.getConstSlot(seats[0]!)!.getName() : ''
  NetworkFile.difference = null
  game.startGame(0)

  Object.assign(G.TheWritableGlobalData!, { m_playIntro: false, m_afterIntro: false, m_breakTheMovie: false })
  if (G.TheDisplay!.isMoviePlaying()) G.TheDisplay!.stopMovie()
  G.TheWritableGlobalData!.m_pendingFile = G.TheCampaignManager!.getCurrentMap()
  const msg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_NEW_GAME)
  for (const argument of [GAME_SINGLE_PLAYER, mission.difficulty, G.TheCampaignManager!.getRankPoints(), LOGICFRAMES_PER_SECOND]) msg.appendIntegerArgument(argument)
}
