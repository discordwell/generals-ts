/*
**	Command & Conquer Generals Zero Hour(tm)
**	Copyright 2025 Electronic Arts Inc.
**
**	This program is free software: you can redistribute it and/or modify
**	it under the terms of the GNU General Public License as published by
**	the Free Software Foundation, either version 3 of the License, or
**	(at your option) any later version.
**
**	This program is distributed in the hope that it will be useful,
**	but WITHOUT ANY WARRANTY; without even the implied warranty of
**	MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
**	GNU General Public License for more details.
**
**	You should have received a copy of the GNU General Public License
**	along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

// Translated to TypeScript and changed: InGameUI.h and InGameUI.cpp.

import {
  D3D8, Matrix3D, RenderObjClass,
  AbleToAttackType, AIGuardMachine, Anim2D, Anim2DStatus, type Anim2DTemplate, AudioEventRTS, BuildAssistant_LocalLegalToBuildOptions, CanAttackResult, CanEnterType,
  CanSelectDrawable, CellShroudStatus, COMMAND_OPTION_NEED_OBJECT_TARGET, COMMAND_OPTION_NEED_TARGET, Comfort, type CommandButton, CommandOption, CommandSourceType, ControlBar,
  Coord2D, Coord3D, DEFAULT_FLOATING_TEXT_TIMEOUT, type DisplayString, type Drawable, DrawableID, DrawableStatus, EvaMessage, type FieldParse, format, G, GadgetButtonSetText,
  GadgetGameMessage, GadgetStaticTextSetText, type GameFont, GameGetColorComponents, GameMakeColor, type GameMessage, GameMessage_Type, type GameWindow, GameWindowMessage,
  GUICommandType, HideControlBar, ICoord2D, InGameUI_ActionType, InGameUI_HintType, InGameUI_MAX_MOVE_HINTS, InGameUI_MAX_UI_MESSAGES, InGameUI_MouseMode, InGameUI_SelectionRules,
  INI, INILoadType, INT_TO_REAL, IRegion2D, type KindOfMaskType, KindOfType, LeftHUDInput, LegalBuildCode, LOGICFRAMES_PER_SECOND, MAX_PLAYER_COUNT, MAX_SLOTS, MAX_SUBTITLE_LINES,
  type MobMemberSlavedUpdate, Mouse_MouseCursor, NAMEKEY, type Object, ObjectID, ObjectShroudStatus, ObjectStatusTypes, type Player, RadiusCursorType, RadiusDecal,
  RadiusDecalTemplate, REAL_TO_INT, REAL_TO_UNSIGNEDINT, RecorderModeType, ref, type Ref, refTo, Relationship, ResetInGameChat, RGBAColorInt, RGBColor, ScienceType, SECONDS_PER_LOGICFRAME_REAL,
  type Snapshot, type SpecialPowerTemplate, SpecialPowerType, StaticNameKey, SubsystemInterface, type SupplyWarehouseDockUpdate, theTypeTable, type ThingTemplate, TimeOfDay,
  UpdateDiplomacyBriefingText, type VideoBuffer, type VideoStreamInterface, type View, ViewLocation, type Weapon, WeaponSlotType, WIN_STATUS_SEE_THRU, type WindowLayout,
  WindowMsgHandledType, WorldAnimationOptions, type Xfer, XferMode, ROWS, RTS, partScale, sizeOfPart,
  isPowerForbidden, isNoEnemy,
  type SpecialPowerModuleInterface,
  truceLeft, Large,
  ManyTimers,
} from './all.ts'
import { readable } from './manycolours.ts'

const fround = Math.fround

type FormatArgument = number | string | boolean | null

const placementOpacity = fround(0.45)
const illegalBuildColor = new RGBColor(1, 0, 0)
const FRAMES_BEFORE_EXPIRE_TO_FADE = LOGICFRAMES_PER_SECOND * 1

const moneyWindowKey = new StaticNameKey('ControlBar.wnd:MoneyDisplay')
const powerWindowKey = new StaticNameKey('ControlBar.wnd:PowerWindow')
const key_MobMemberSlavedUpdate = new StaticNameKey('MobMemberSlavedUpdate')
const warehouseModuleKey = new StaticNameKey('SupplyWarehouseDockUpdate')
const buttonSelectID = new StaticNameKey('IdleWorker.wnd:ButtonSelectNextIdleWorker')

export const InGameUIFile = {
  m_replayWindow: null as GameWindow | null,
  lastMoney: -1,
  /** null until the first call of updateFloatingText */
  lastLogicFrameUpdate: null as number | null,
  click: null as AudioEventRTS | null,
}

/** Of functions that run each frame. */
const r = ref(0)
const g = ref(0)
const b = ref(0)
const a = ref(0)
const width = ref(0)
const height = ref(0)
const cellX = ref(0)
const cellY = ref(0)
const screenPos = new ICoord2D()

const getFont = (name: string, pointSize: number, bold: boolean): GameFont | null =>
  G.TheFontLibrary!.getFont(name, G.TheGlobalLanguageData!.adjustFontSize(pointSize), bold)

/** How many frames a subtitle waits before its first letter and after a line. */
const captionDelay = (): number => REAL_TO_INT(fround(fround(LOGICFRAMES_PER_SECOND * fround(RTS.GENERALS ? G.TheInGameUI!.m_militaryCaptionDelayMS : G.TheGlobalLanguageData!.m_militaryCaptionDelayMS)) / 1000))

/** Puts a new key of a std::map in its place in the order of the names. */
function insert<T>(map: Map<string, T>, name: string, value: T): void {
  const later = map.has(name) ? [] : [...map].filter(([other]) => other > name)
  for (const [other] of later) map.delete(other)
  map.set(name, value)
  for (const [other, old] of later) map.set(other, old)
}

/** The Eva event of postDraw. */
function sayThatSuperweaponIsReady(type: SpecialPowerType, owner: Player | null, isEnemy: boolean): void {
  // Note: counting relationship NEUTRAL as ally. Not sure if this makes a difference???
  const say = (own: EvaMessage, ally: EvaMessage, enemy: EvaMessage): void => {
    if (G.ThePlayerList!.getLocalPlayer() === owner) G.TheEva!.setShouldPlay(own)
    else if (!isEnemy) G.TheEva!.setShouldPlay(ally)
    else G.TheEva!.setShouldPlay(enemy)
  }
  if (
    type === SpecialPowerType.SPECIAL_PARTICLE_UPLINK_CANNON || type === SpecialPowerType.SUPW_SPECIAL_PARTICLE_UPLINK_CANNON ||
    type === SpecialPowerType.LAZR_SPECIAL_PARTICLE_UPLINK_CANNON
  ) say(EvaMessage.EVA_SuperweaponReady_Own_ParticleCannon, EvaMessage.EVA_SuperweaponReady_Ally_ParticleCannon, EvaMessage.EVA_SuperweaponReady_Enemy_ParticleCannon)
  else if (type === SpecialPowerType.SPECIAL_NEUTRON_MISSILE || type === SpecialPowerType.NUKE_SPECIAL_NEUTRON_MISSILE || type === SpecialPowerType.SUPW_SPECIAL_NEUTRON_MISSILE) {
    say(EvaMessage.EVA_SuperweaponReady_Own_Nuke, EvaMessage.EVA_SuperweaponReady_Ally_Nuke, EvaMessage.EVA_SuperweaponReady_Enemy_Nuke)
  } else if (type === SpecialPowerType.SPECIAL_SCUD_STORM) {
    say(EvaMessage.EVA_SuperweaponReady_Own_ScudStorm, EvaMessage.EVA_SuperweaponReady_Ally_ScudStorm, EvaMessage.EVA_SuperweaponReady_Enemy_ScudStorm)
  }
}

interface KindOfSelectionData {
  m_mustbeSet: KindOfMaskType
  m_mustbeClear: KindOfMaskType
  newlySelectedDrawables: Drawable[]
}

/** The end of both functions below, which the C++ has twice. */
function selectUnderUnitCap(test: Drawable, newlySelectedDrawables: Drawable[]): boolean {
  const ui = G.TheInGameUI!
  // enforce optional unit cap
  if (ui.getMaxSelectCount() > 0 && ui.getSelectCount() >= ui.getMaxSelectCount()) {
    if (!ui.getDisplayedMaxWarning()) {
      ui.setDisplayedMaxWarning(true)
      const msg = format(G.TheGameText!.fetch('GUI:MaxSelectionSize'), ui.getMaxSelectCount())
      ui.message(msg)
    }
    return false
  } else {
    ui.selectDrawable(test)
    ui.setDisplayedMaxWarning(false)
    newlySelectedDrawables.push(test)
    return true
  }
}

function kindOfUnitSelection(test: Drawable | null, data: KindOfSelectionData): boolean {
  if (test) {
    const object = test.getObject()
    // Only things with objects can be selected, and the code below isn't
    // safe unless you've verified that there is a valid object.
    if (!object) return false

    const isKindOfMatch = object.isKindOfMulti(data.m_mustbeSet, data.m_mustbeClear)

    // only select objects if not already selected
    if (
      isKindOfMatch && object.isLocallyControlled() && !object.isContained() && !object.getDrawable()!.isSelected() && !object.isEffectivelyDead() && object.isMassSelectable() &&
      !object.isOffMap()
    ) return selectUnderUnitCap(test, data.newlySelectedDrawables)
  }
  return false
}

interface MatchingUnitSelectionData {
  templateToSelect: ThingTemplate | null
  newlySelectedDrawables: Drawable[]
  isCarBomb: boolean
}

function similarUnitSelection(test: Drawable | null, data: MatchingUnitSelectionData): boolean {
  if (test) {
    const object = test.getObject()
    // Only things with objects can be selected, and the code below isn't
    // safe unless you've verified that there is a valid object.
    if (!object) return false

    let isEquivalent = object.getTemplate()!.isEquivalentTo(data.templateToSelect)
    if (data.isCarBomb && !isEquivalent && object.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_CARBOMB)) isEquivalent = true

    // only select objects if not already selected
    if (
      isEquivalent && object.isLocallyControlled() && !object.isContained() && !object.getDrawable()!.isSelected() &&
      object.isMassSelectable() && // And only if they can be multiply selected. (otherwise the drawable will be, but the object will not be)
      !object.isOffMap()
    ) return selectUnderUnitCap(test, data.newlySelectedDrawables)
  }
  return false
}

export function showReplayControls(): void {
  if (InGameUIFile.m_replayWindow) {
    const show = G.TheGameLogic!.isInReplayGame()
    InGameUIFile.m_replayWindow.winHide(!show)
  }
}

export function hideReplayControls(): void {
  if (InGameUIFile.m_replayWindow) InGameUIFile.m_replayWindow.winHide(true)
}

export function toggleReplayControls(): void {
  if (InGameUIFile.m_replayWindow) {
    const show = G.TheGameLogic!.isInReplayGame() && InGameUIFile.m_replayWindow.winIsHidden()
    InGameUIFile.m_replayWindow.winHide(!show)
  }
}

export interface ClockElsewhere extends Pick<SpecialPowerModuleInterface, 'isReady' | 'getReadyFrame' | 'getSpecialPowerTemplate'> {
  owner: Player
  isEnemy: boolean
}

export class SuperweaponInfo {
  m_nameDisplayString: DisplayString | null = null
  m_timeDisplayString: DisplayString | null = null
  m_color: number = 0
  m_powerTemplate: SpecialPowerTemplate | null = null
  m_id: ObjectID = 0 as ObjectID
  m_timestamp: number = 0
  m_hiddenByScript: boolean = false
  m_hiddenByScience: boolean = false
  m_ready: boolean = false
  m_evaReadyPlayed: boolean = false
  m_forceUpdateText: boolean = false

  constructor(
    id: ObjectID, timestamp: number, hiddenByScript: boolean, hiddenByScience: boolean, ready: boolean, evaReadyPlayed: boolean, superweaponNormalFont: string,
    superweaponNormalPointSize: number, superweaponNormalBold: boolean, c: number, spt: SpecialPowerTemplate | null,
  ) {
    this.m_id = id
    this.m_timestamp = timestamp
    this.m_hiddenByScript = hiddenByScript
    this.m_hiddenByScience = hiddenByScience
    this.m_ready = ready
    this.m_evaReadyPlayed = evaReadyPlayed
    this.m_color = c
    this.m_powerTemplate = spt

    this.m_nameDisplayString = G.TheDisplayStringManager!.newDisplayString()
    this.m_nameDisplayString!.reset()
    this.m_nameDisplayString!.setText('')

    this.m_timeDisplayString = G.TheDisplayStringManager!.newDisplayString()
    this.m_timeDisplayString!.reset()
    this.m_timeDisplayString!.setText('')

    this.setFont(superweaponNormalFont, superweaponNormalPointSize, superweaponNormalBold)
  }

  destroy(): void {
    if (this.m_nameDisplayString) G.TheDisplayStringManager!.freeDisplayString(this.m_nameDisplayString)
    this.m_nameDisplayString = null

    if (this.m_timeDisplayString) G.TheDisplayStringManager!.freeDisplayString(this.m_timeDisplayString)
    this.m_timeDisplayString = null
  }

  getSpecialPowerTemplate(): SpecialPowerTemplate | null { return this.m_powerTemplate }

  setFont(superweaponNormalFont: string, superweaponNormalPointSize: number, superweaponNormalBold: boolean): void {
    this.m_nameDisplayString!.setFont(getFont(superweaponNormalFont, superweaponNormalPointSize, superweaponNormalBold))
    this.m_timeDisplayString!.setFont(getFont(superweaponNormalFont, superweaponNormalPointSize, superweaponNormalBold))
  }

  setText(name: string, time: string): void {
    this.m_nameDisplayString!.setText(name)
    this.m_timeDisplayString!.setText(time)
  }

  drawName(x: number, y: number, color: number, dropColor: number): void {
    this.m_nameDisplayString!.draw(x - this.m_nameDisplayString!.getWidth(), y, color === 0 ? this.m_color : color, dropColor)
  }

  drawTime(x: number, y: number, color: number, dropColor: number): void { this.m_timeDisplayString!.draw(x, y, color === 0 ? this.m_color : color, dropColor) }
  getHeight(): number { return fround(this.m_nameDisplayString!.getFont()!.height) }
}

export class PopupMessageData {
  message: string = ''
  x: number = 0
  y: number = 0
  width: number = 0
  textColor: number = 0
  pause: boolean = false
  pauseMusic: boolean = false
  layout: WindowLayout | null = null
  destroy(): void {}
}

export class NamedTimerInfo {
  m_timerName: string = ''
  timerText: string = ''
  displayString: DisplayString | null = null
  timestamp: number = 0
  color: number = 0
  isCountdown: boolean = false
  destroy(): void {}
}

const standing = new Matrix3D(true)
/** What is drawn on the screen from here on goes with this place in the world. */
function tellPlace(what: { m_number: number }, { x, y, z }: Coord3D): void {
  standing.Row[3] = x
  standing.Row[7] = y
  standing.Row[11] = z
  D3D8.Moves!((what.m_number ||= ++RenderObjClass.Last_Number), standing.Row, -1)
}

export class FloatingTextData {
  /** For D3D8.Moves */
  m_number = 0
  m_color: number = 0
  m_dString: DisplayString | null = null
  m_pos3D: Coord3D = new Coord3D()
  m_frameTimeOut: number = 0
  m_frameCount: number = 0

  constructor() { this.m_dString = G.TheDisplayStringManager!.newDisplayString() }

  destroy(): void {
    if (this.m_dString) G.TheDisplayStringManager!.freeDisplayString(this.m_dString)
    this.m_dString = null
  }
}

export class WorldAnimationData {
  /** For D3D8.Moves */
  m_number = 0
  m_anim: Anim2D | null = null
  m_worldPos: Coord3D = new Coord3D()
  m_expireFrame: number = 0
  m_options: WorldAnimationOptions = WorldAnimationOptions.WORLD_ANIM_NO_OPTIONS
  m_zRisePerSecond: number = 0
  destroy(): void {}
}

export abstract class InGameUI extends SubsystemInterface implements Snapshot {
  m_superweaponHiddenByScript: boolean = false
  m_inputEnabled: boolean = true
  m_windowLayouts: WindowLayout[] = []
  m_selectedDrawables: Drawable[] = []
  m_selectedLocalDrawables: Drawable[] = []
  m_isDragSelecting: boolean = false
  m_dragSelectRegion: IRegion2D = new IRegion2D()
  m_displayedMaxWarning: boolean = false
  m_moveHint: InGameUI_MoveHintStruct[] = Array.from({ length: InGameUI_MAX_MOVE_HINTS }, () => new InGameUI_MoveHintStruct())
  m_nextMoveHint: number = 0
  m_pendingGUICommand: CommandButton | null = null
  m_pendingPlaceType: ThingTemplate | null = null
  m_pendingPlaceSourceObjectID: ObjectID = ObjectID.INVALID_ID
  m_preventLeftClickDeselectionInAlternateMouseModeForOneClick: boolean = false
  m_placeIcon: (Drawable | null)[] = []
  private readonly m_placed: { place: Coord3D; icons: Drawable[] }[] = []
  m_placeAnchorInProgress: boolean = false
  m_placeAnchorStart: ICoord2D = new ICoord2D()
  m_placeAnchorEnd: ICoord2D = new ICoord2D()
  m_selectCount: number = 0
  m_maxSelectCount: number = -1
  m_frameSelectionChanged: number = 0
  m_duringDoubleClickAttackMoveGuardHintTimer: number = 0
  m_duringDoubleClickAttackMoveGuardHintStashedPosition: Coord3D = new Coord3D()
  m_videoBuffer: VideoBuffer | null = null
  m_videoStream: VideoStreamInterface | null = null
  m_uiMessages: InGameUI_UIMessage[] = Array.from({ length: InGameUI_MAX_UI_MESSAGES }, () => new InGameUI_UIMessage())
  /** Not in the C++: where the clocks of superweapons come from when the buildings are not here, since another machine plays the match (src/guest). Null: from the buildings. */
  m_clockOf: ((info: SuperweaponInfo) => ClockElsewhere | null) | null = null
  m_superweapons: Map<string, SuperweaponInfo[]>[] = Array.from({ length: MAX_PLAYER_COUNT }, () => new Map())
  m_superweaponPosition: Coord2D = new Coord2D(fround(0.7), fround(0.7))
  m_superweaponFlashDuration: number = 1
  m_superweaponNormalFont: string = 'Arial'
  m_superweaponNormalPointSize: number = 10
  m_superweaponNormalBold: boolean = false
  m_superweaponReadyFont: string = 'Arial'
  m_superweaponReadyPointSize: number = 10
  m_superweaponReadyBold: boolean = false
  m_superweaponLastFlashFrame: number = 0
  m_superweaponFlashColor: number = GameMakeColor(255, 255, 255, 255)
  m_superweaponUsedFlashColor: boolean = true // so next one is false
  private readonly m_manyTimers = new ManyTimers()
  m_namedTimers: Map<string, NamedTimerInfo> = new Map()
  m_namedTimerPosition: Coord2D = new Coord2D(fround(0.05), fround(0.7))
  m_namedTimerFlashDuration: number = 1
  m_namedTimerLastFlashFrame: number = 0
  m_namedTimerFlashColor: number = GameMakeColor(0, 255, 255, 255)
  m_namedTimerUsedFlashColor: boolean = true // so next one is false
  m_showNamedTimers: boolean = true
  m_namedTimerNormalFont: string = 'Arial'
  m_namedTimerNormalPointSize: number = 10
  m_namedTimerNormalBold: boolean = false
  m_namedTimerNormalColor: number = GameMakeColor(255, 255, 0, 255)
  m_namedTimerReadyFont: string = 'Arial'
  m_namedTimerReadyPointSize: number = 10
  m_namedTimerReadyBold: boolean = false
  m_namedTimerReadyColor: number = GameMakeColor(255, 0, 255, 255)
  m_drawableCaptionFont: string = 'Arial'
  m_drawableCaptionPointSize: number = 10
  m_drawableCaptionBold: boolean = false
  m_drawableCaptionColor: number = GameMakeColor(255, 255, 255, 255)
  m_tooltipsDisabledUntil: number = 0
  m_militarySubtitle: InGameUI_MilitarySubtitleData | null = null
  m_isScrolling: boolean = false
  m_isSelecting: boolean = false
  m_mouseMode: InGameUI_MouseMode = InGameUI_MouseMode.MOUSEMODE_DEFAULT
  m_mouseModeCursor: number = Mouse_MouseCursor.ARROW
  m_mousedOverDrawableID: DrawableID = DrawableID.INVALID_DRAWABLE_ID
  m_scrollAmt: Coord2D = new Coord2D()
  m_controlBarWindow: GameWindow | null = null
  m_isQuitMenuVisible: boolean = false
  m_messagesOn: boolean = true
  m_messageColor1: number = GameMakeColor(255, 255, 255, 255)
  m_messageColor2: number = GameMakeColor(180, 180, 180, 255)
  m_messagePosition: ICoord2D = new ICoord2D(10, 10)
  m_messageFont: string = 'Arial'
  m_messagePointSize: number = 10
  m_messageBold: boolean = false
  m_messageDelayMS: number = 5000
  m_militaryCaptionColor: RGBAColorInt = new RGBAColorInt(200, 200, 30, 255)
  m_militaryCaptionPosition: ICoord2D = new ICoord2D(10, 380)
  m_militaryCaptionTitleFont: string = 'Courier'
  m_militaryCaptionTitlePointSize: number = 12
  m_militaryCaptionTitleBold: boolean = true
  m_militaryCaptionFont: string = 'Courier'
  m_militaryCaptionPointSize: number = 12
  m_militaryCaptionBold: boolean = false
  m_militaryCaptionRandomizeTyping: boolean = false
  m_militaryCaptionDelayMS: number = 750
  m_militaryCaptionSpeed: number = 1
  m_radiusCursors: RadiusDecalTemplate[] = Array.from({ length: RadiusCursorType.RADIUSCURSOR_COUNT }, () => new RadiusDecalTemplate())
  m_curRadiusCursor: RadiusDecal = new RadiusDecal()
  m_curRcType: RadiusCursorType = RadiusCursorType.RADIUSCURSOR_NONE
  m_floatingTextList: FloatingTextData[] = []
  m_floatingTextTimeOut: number = DEFAULT_FLOATING_TEXT_TIMEOUT
  m_floatingTextMoveUpSpeed: number = 1
  m_floatingTextMoveVanishRate: number = fround(0.1)
  m_popupMessageData: PopupMessageData | null = null
  m_popupMessageColor: number = GameMakeColor(255, 255, 255, 255)
  m_waypointMode: boolean = false
  m_forceAttackMode: boolean = false
  m_forceMoveToMode: boolean = false
  m_attackMoveToMode: boolean = false
  m_preferSelection: boolean = false
  m_cameraRotatingLeft: boolean = false
  m_cameraRotatingRight: boolean = false
  m_cameraZoomingIn: boolean = false
  m_cameraTrackingDrawable: boolean = false
  m_cameraZoomingOut: boolean = false
  m_drawRMBScrollAnchor: boolean = false
  m_moveRMBScrollAnchor: boolean = false
  m_clientQuiet: boolean = false
  m_worldAnimationList: WorldAnimationData[] = []
  m_idleWorkers: Object[][] = Array.from({ length: MAX_PLAYER_COUNT }, () => [])
  m_idleWorkerWin: GameWindow | null = null
  m_currentIdleWorkerDisplay: number = -1
  m_soloNexusSelectedDrawableID: DrawableID = DrawableID.INVALID_DRAWABLE_ID
  static s_fieldParseTable: readonly FieldParse<InGameUI>[] = [
    ['MaxSelectionSize', INI.parseInt, null, 'm_maxSelectCount'],
    ['MessageColor1', INI.parseColorInt, null, 'm_messageColor1'],
    ['MessageColor2', INI.parseColorInt, null, 'm_messageColor2'],
    ['MessagePosition', INI.parseICoord2D, null, 'm_messagePosition'],
    ['MessageFont', INI.parseAsciiString, null, 'm_messageFont'],
    ['MessagePointSize', INI.parseInt, null, 'm_messagePointSize'],
    ['MessageBold', INI.parseBool, null, 'm_messageBold'],
    ['MessageDelayMS', INI.parseInt, null, 'm_messageDelayMS'],
    ['MilitaryCaptionDelayMS', INI.parseInt, null, 'm_militaryCaptionDelayMS'], // Zero Hour has it in Language.ini.
    ['MilitaryCaptionColor', INI.parseRGBAColorInt, null, 'm_militaryCaptionColor'],
    ['MilitaryCaptionPosition', INI.parseICoord2D, null, 'm_militaryCaptionPosition'],
    ['MilitaryCaptionTitleFont', INI.parseAsciiString, null, 'm_militaryCaptionTitleFont'],
    ['MilitaryCaptionTitlePointSize', INI.parseInt, null, 'm_militaryCaptionTitlePointSize'],
    ['MilitaryCaptionTitleBold', INI.parseBool, null, 'm_militaryCaptionTitleBold'],
    ['MilitaryCaptionFont', INI.parseAsciiString, null, 'm_militaryCaptionFont'],
    ['MilitaryCaptionPointSize', INI.parseInt, null, 'm_militaryCaptionPointSize'],
    ['MilitaryCaptionBold', INI.parseBool, null, 'm_militaryCaptionBold'],
    ['MilitaryCaptionRandomizeTyping', INI.parseBool, null, 'm_militaryCaptionRandomizeTyping'],
    ['MilitaryCaptionSpeed', INI.parseInt, null, 'm_militaryCaptionSpeed'],
    ['MilitaryCaptionPosition', INI.parseICoord2D, null, 'm_militaryCaptionPosition'],
    ['SuperweaponCountdownPosition', INI.parseCoord2D, null, 'm_superweaponPosition'],
    ['SuperweaponCountdownFlashDuration', INI.parseDurationReal, null, 'm_superweaponFlashDuration'],
    ['SuperweaponCountdownFlashColor', INI.parseColorInt, null, 'm_superweaponFlashColor'],
    ['SuperweaponCountdownNormalFont', INI.parseAsciiString, null, 'm_superweaponNormalFont'],
    ['SuperweaponCountdownNormalPointSize', INI.parseInt, null, 'm_superweaponNormalPointSize'],
    ['SuperweaponCountdownNormalBold', INI.parseBool, null, 'm_superweaponNormalBold'],
    ['SuperweaponCountdownReadyFont', INI.parseAsciiString, null, 'm_superweaponReadyFont'],
    ['SuperweaponCountdownReadyPointSize', INI.parseInt, null, 'm_superweaponReadyPointSize'],
    ['SuperweaponCountdownReadyBold', INI.parseBool, null, 'm_superweaponReadyBold'],
    ['NamedTimerCountdownPosition', INI.parseCoord2D, null, 'm_namedTimerPosition'],
    ['NamedTimerCountdownFlashDuration', INI.parseDurationReal, null, 'm_namedTimerFlashDuration'],
    ['NamedTimerCountdownFlashColor', INI.parseColorInt, null, 'm_namedTimerFlashColor'],
    ['NamedTimerCountdownNormalFont', INI.parseAsciiString, null, 'm_namedTimerNormalFont'],
    ['NamedTimerCountdownNormalPointSize', INI.parseInt, null, 'm_namedTimerNormalPointSize'],
    ['NamedTimerCountdownNormalBold', INI.parseBool, null, 'm_namedTimerNormalBold'],
    ['NamedTimerCountdownNormalColor', INI.parseColorInt, null, 'm_namedTimerNormalColor'],
    ['NamedTimerCountdownReadyFont', INI.parseAsciiString, null, 'm_namedTimerReadyFont'],
    ['NamedTimerCountdownReadyPointSize', INI.parseInt, null, 'm_namedTimerReadyPointSize'],
    ['NamedTimerCountdownReadyBold', INI.parseBool, null, 'm_namedTimerReadyBold'],
    ['NamedTimerCountdownReadyColor', INI.parseColorInt, null, 'm_namedTimerReadyColor'],
    ['FloatingTextTimeOut', INI.parseDurationUnsignedInt, null, 'm_floatingTextTimeOut'],
    ['FloatingTextMoveUpSpeed', INI.parseVelocityReal, null, 'm_floatingTextMoveUpSpeed'],
    ['FloatingTextVanishRate', INI.parseVelocityReal, null, 'm_floatingTextMoveVanishRate'],
    ['PopupMessageColor', INI.parseColorInt, null, 'm_popupMessageColor'],
    ['DrawableCaptionFont', INI.parseAsciiString, null, 'm_drawableCaptionFont'],
    ['DrawableCaptionPointSize', INI.parseInt, null, 'm_drawableCaptionPointSize'],
    ['DrawableCaptionBold', INI.parseBool, null, 'm_drawableCaptionBold'],
    ['DrawableCaptionColor', INI.parseColorInt, null, 'm_drawableCaptionColor'],
    ['DrawRMBScrollAnchor', INI.parseBool, null, 'm_drawRMBScrollAnchor'],
    ['MoveRMBScrollAnchor', INI.parseBool, null, 'm_moveRMBScrollAnchor'],
    ['AttackDamageAreaRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.1'],
    ['AttackScatterAreaRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.2'],
    ['AttackContinueAreaRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.3'],
    ['FriendlySpecialPowerRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.6'],
    ['OffensiveSpecialPowerRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.7'],
    ['SuperweaponScatterAreaRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.8'],
    ['GuardAreaRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.4'],
    ['EmergencyRepairRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.5'],
    ['ParticleCannonRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.9'],
    ['A10StrikeRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.10'],
    ['CarpetBombRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.11'],
    ['DaisyCutterRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.12'],
    ['ParadropRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.13'],
    ['SpySatelliteRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.14'],
    ['SpectreGunshipRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.15'],
    ['HelixNapalmBombRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.16'],
    ['NuclearMissileRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.17'],
    ['EMPPulseRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.18'],
    ['ArtilleryRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.19'],
    ['FrenzyRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.27'],
    ['NapalmStrikeRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.20'],
    ['ClusterMinesRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.21'],
    ['ScudStormRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.22'],
    ['AnthraxBombRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.23'],
    ['AmbushRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.24'],
    ['RadarRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.25'],
    ['SpyDroneRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.26'],
    ['ClearMinesRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.28'],
    ['AmbulanceRadiusCursor', RadiusDecalTemplate.parseRadiusDecalTemplate, null, 'm_radiusCursors.29'],
    [null, null, null, 0],
  ]

  constructor() {
    super()

    // allocate an array for the placement icons
    this.m_placeIcon = new Array<Drawable | null>(G.TheWritableGlobalData!.m_maxLineBuildObjects).fill(null)

    InGameUIFile.m_replayWindow = null
  }

  /** Initialize the in game user interface */
  override init(): void {
    const ini = new INI()
    ini.load('Data\\INI\\InGameUI.ini', INILoadType.INI_LOAD_OVERWRITE, null)

    //override INI values with language localized values:
    const language = G.TheGlobalLanguageData
    if (language) {
      if (language.m_drawableCaptionFont.name !== '') {
        this.m_drawableCaptionFont = language.m_drawableCaptionFont.name
        this.m_drawableCaptionPointSize = language.m_drawableCaptionFont.size
        this.m_drawableCaptionBold = language.m_drawableCaptionFont.bold
      }

      if (language.m_messageFont.name !== '') {
        this.m_messageFont = language.m_messageFont.name
        this.m_messagePointSize = language.m_messageFont.size
        this.m_messageBold = language.m_messageFont.bold
      }

      if (language.m_militaryCaptionTitleFont.name !== '') {
        this.m_militaryCaptionTitleFont = language.m_militaryCaptionTitleFont.name
        this.m_militaryCaptionTitlePointSize = language.m_militaryCaptionTitleFont.size
        this.m_militaryCaptionTitleBold = language.m_militaryCaptionTitleFont.bold
      }

      if (language.m_militaryCaptionFont.name !== '') {
        this.m_militaryCaptionFont = language.m_militaryCaptionFont.name
        this.m_militaryCaptionPointSize = language.m_militaryCaptionFont.size
        this.m_militaryCaptionBold = language.m_militaryCaptionFont.bold
      }

      if (language.m_superweaponCountdownNormalFont.name !== '') {
        this.m_superweaponNormalFont = language.m_superweaponCountdownNormalFont.name
        this.m_superweaponNormalPointSize = language.m_superweaponCountdownNormalFont.size
        this.m_superweaponNormalBold = language.m_superweaponCountdownNormalFont.bold
      }

      if (language.m_superweaponCountdownReadyFont.name !== '') {
        this.m_superweaponReadyFont = language.m_superweaponCountdownReadyFont.name
        this.m_superweaponReadyPointSize = language.m_superweaponCountdownReadyFont.size
        this.m_superweaponReadyBold = language.m_superweaponCountdownReadyFont.bold
      }

      if (language.m_namedTimerCountdownNormalFont.name !== '') {
        this.m_namedTimerNormalFont = language.m_namedTimerCountdownNormalFont.name
        this.m_namedTimerNormalPointSize = language.m_namedTimerCountdownNormalFont.size
        this.m_namedTimerNormalBold = language.m_namedTimerCountdownNormalFont.bold
      }

      if (language.m_namedTimerCountdownReadyFont.name !== '') {
        this.m_namedTimerReadyFont = language.m_namedTimerCountdownReadyFont.name
        this.m_namedTimerReadyPointSize = language.m_namedTimerCountdownReadyFont.size
        this.m_namedTimerReadyBold = language.m_namedTimerCountdownReadyFont.bold
      }
    }

    // create the tactical view
    if (G.TheDisplay) {
      G.TheTacticalView = this.createView(G.TheWritableGlobalData!.m_headless)
      G.TheTacticalView!.init()
      G.TheDisplay.attachView(G.TheTacticalView)

      // make the tactical display the full screen width for now
      G.TheTacticalView!.setWidth(G.TheDisplay.getWidth())
      // make the tactical display 0.76 of full screen so no drawing under GUI.
      G.TheTacticalView!.setHeight(REAL_TO_INT(fround(fround(G.TheDisplay.getHeight()) * fround(0.77))))
    }
    G.TheTacticalView!.setDefaultView(0, 0, 1)

    /** @todo this may be the wrong place to create the sidebar, but for now
    this is where it lives */
    this.createControlBar()

    /** @todo This may be the wrong place to create the replay menu, but for now
    this is where it lives */
    this.createReplayControl()

    // create the command bar
    G.TheControlBar = new ControlBar()
    G.TheControlBar.init()

    this.m_windowLayouts.length = 0

    this.m_soloNexusSelectedDrawableID = DrawableID.INVALID_DRAWABLE_ID
  }

  /** Update the in game user interface */
  override update(): void {
    /// @todo make sure this code gets called even when the UI is not being drawn
    if (this.m_videoStream && this.m_videoBuffer) {
      if (this.m_videoStream.isFrameReady()) {
        this.m_videoStream.frameDecompress()
        this.m_videoStream.frameRender(this.m_videoBuffer)
        this.m_videoStream.frameNext()
        if (this.m_videoStream.frameIndex() === 0) this.stopMovie()
      }
    }

    //
    // remove any message strings that have expired, note that the oldest strings are
    // always at the end of the array (higher index numbers) so we can just remove things
    // from the rear and never have to worry about shifting entries cause we check every
    // frame
    //
    const currLogicFrame = G.TheGameLogic!.getFrame()
    // A fault of the C++: milliseconds times frames per second was meant. This gives 0, so a message begins to fade at once.
    const messageTimeout = Math.trunc(Math.trunc(this.m_messageDelayMS / LOGICFRAMES_PER_SECOND) / 1000)
    for (let i = InGameUI_MAX_UI_MESSAGES - 1; i >= 0; i--) {
      const message = this.m_uiMessages[i]!
      if ((currLogicFrame - message.timestamp) >>> 0 > messageTimeout >>> 0) {
        // get the current color of this text
        GameGetColorComponents(message.color, r, g, b, a)

        // start fading the alpha on this color down
        const amount = REAL_TO_INT(fround(fround((currLogicFrame - message.timestamp) >>> 0) * fround(0.01)))
        if (a.value - amount < 0) a.value = 0
        else a.value = (a.value - amount) & 0xff

        // set the new color
        message.color = GameMakeColor(r.value, g.value, b.value, a.value)

        // when alpha is completely zero we remove this string
        if (a.value === 0) this.removeMessageAtIndex(i)
      }
    }

    //
    // Update the Military Subtitle display
    //
    // if we have a subtitle, work on it
    if (this.m_militarySubtitle) {
      const subtitle = this.m_militarySubtitle
      // if the timeis frozen by a script, then we still want the text to display
      if (G.TheScriptEngine!.isTimeFrozenScript()) {
        subtitle.lifetime = (subtitle.lifetime - 1) >>> 0
        subtitle.blockBeginFrame = (subtitle.blockBeginFrame - 1) >>> 0
        subtitle.incrementOnFrame = (subtitle.incrementOnFrame - 1) >>> 0
      }
      // if it's time to remove the subtitle, Then remove it
      if ((subtitle.lifetime | 0) < (currLogicFrame | 0)) {
        //steal colins fade from above :)
        GameGetColorComponents(subtitle.color, r, g, b, a)
        // start fading the alpha on this color down
        const amount = REAL_TO_INT(fround(fround((currLogicFrame - subtitle.lifetime) >>> 0) * fround(0.1)))
        if (a.value - amount < 0) {
          this.removeMilitarySubtitle()
        } else {
          a.value = (a.value - amount) & 0xff
          subtitle.color = GameMakeColor(r.value, g.value, b.value, a.value)
        }
      } else {
        // trigger whether or not we should draw the block
        if ((subtitle.blockBeginFrame + 9) >>> 0 < currLogicFrame) {
          subtitle.blockBeginFrame = currLogicFrame
          subtitle.blockDrawn = !subtitle.blockDrawn
        }

        // If it's time to add another letter to the display string, lets do that.
        this.typeSubtitle(subtitle, currLogicFrame)
      }
    }

    // update the player money window if the money amount has changed
    // this seems like as good a place as any to do the power hide/show
    const moneyKey = moneyWindowKey.key()
    const powerKey = powerWindowKey.key()

    const moneyWin = G.TheWindowManager!.winGetWindowFromId(null, moneyKey)!
    const powerWin = G.TheWindowManager!.winGetWindowFromId(null, powerKey)!
    let moneyPlayer: Player | null
    if (G.TheControlBar!.isObserverControlBarOn()) moneyPlayer = G.TheControlBar!.getObserverLookAtPlayer()
    else moneyPlayer = G.ThePlayerList!.getLocalPlayer()
    if (moneyPlayer) {
      const currentMoney = moneyPlayer.getMoney().countMoney() | 0
      if (InGameUIFile.lastMoney !== currentMoney) {
        const buffer = format(G.TheGameText!.fetch('GUI:ControlBarMoneyDisplay'), currentMoney)
        GadgetStaticTextSetText(moneyWin, buffer)
        InGameUIFile.lastMoney = currentMoney
      }
      moneyWin.winHide(false)
      powerWin.winHide(false)
    } else {
      moneyWin.winHide(true)
      powerWin.winHide(true)
    }

    // Update the floating Text;
    this.updateFloatingText()

    // update the control bar
    G.TheControlBar!.update()

    this.updateIdleWorker()

    // update any random window layout that so requests. One of them may take itself out of the list.
    for (let i = 0; i < this.m_windowLayouts.length; ) {
      const layout = this.m_windowLayouts[i]!
      layout.runUpdate()
      if (this.m_windowLayouts[i] === layout) i++
    }

    if (!G.TheFramePacer!.movesCamera()) this.moveCameraByKeys()
  }

  /** The last part of update, also for the pictures between two frames of the logic. */
  moveCameraByKeys(): void {
    const view = G.TheTacticalView!
    const fpsRatio = G.TheFramePacer!.getCameraFpsRatio()
    //Handle keyboard camera rotations
    const rotateAngle = fround(G.TheWritableGlobalData!.m_keyboardCameraRotateSpeed * fpsRatio)
    // Repair: in the original the camera goes on when shift is held while the key goes up, or when another window gets to hear of it.
    const TheMetaMap = G.TheMetaMap!
    this.m_cameraRotatingLeft &&= TheMetaMap.isKeyDown(GameMessage_Type.MSG_META_BEGIN_CAMERA_ROTATE_LEFT)
    this.m_cameraRotatingRight &&= TheMetaMap.isKeyDown(GameMessage_Type.MSG_META_BEGIN_CAMERA_ROTATE_RIGHT)
    this.m_cameraZoomingIn &&= TheMetaMap.isKeyDown(GameMessage_Type.MSG_META_BEGIN_CAMERA_ZOOM_IN)
    this.m_cameraZoomingOut &&= TheMetaMap.isKeyDown(GameMessage_Type.MSG_META_BEGIN_CAMERA_ZOOM_OUT)
    //Keyboard rotate left
    if (this.m_cameraRotatingLeft && !this.m_cameraRotatingRight) view.setAngle(fround(view.getAngle() - rotateAngle))
    //Keyboard rotate right
    if (this.m_cameraRotatingRight && !this.m_cameraRotatingLeft) view.setAngle(fround(view.getAngle() + rotateAngle))
    //Keyboard zoom in
    if (this.m_cameraZoomingIn && !this.m_cameraZoomingOut) view.zoomBy(-10 * fpsRatio)
    //Keyboard zoom out
    if (this.m_cameraZoomingOut && !this.m_cameraZoomingIn) view.zoomBy(10 * fpsRatio)
    Comfort.m_translator?.update()
  }

  /** Reset the in game user interface */
  override reset(): void {
    this.m_isQuitMenuVisible = false
    this.m_inputEnabled = true
    // reset the command bar
    G.TheControlBar!.reset()

    G.TheTacticalView!.setDefaultView(0, 0, 1)

    ResetInGameChat()

    // stop any movie currently playing
    this.stopMovie()

    // remove any pending GUI command
    this.setGUICommand(null)

    // remove any build available status
    this.placeBuildAvailable(null, null)
    this.dropPlaced(this.m_placed.length)

    // free any message resources allocated
    this.freeMessageResources()
    if (this.m_truceText) G.TheDisplayStringManager!.freeDisplayString(this.m_truceText)
    this.m_truceText = null

    for (const superweapons of this.m_superweapons) {
      for (const swList of superweapons.values()) for (const info of swList) info.destroy()
      superweapons.clear()
    }
    this.m_manyTimers.clear()

    for (const info of this.m_namedTimers.values()) {
      G.TheDisplayStringManager!.freeDisplayString(info.displayString)
      info.destroy()
    }
    this.m_namedTimers.clear()
    this.m_namedTimerLastFlashFrame = 0
    this.m_namedTimerUsedFlashColor = true // so next one is false
    this.m_showNamedTimers = true

    this.removeMilitarySubtitle()
    this.clearPopupMessageData()
    this.m_superweaponLastFlashFrame = 0
    this.m_superweaponUsedFlashColor = true // so next one is false
    this.m_superweaponHiddenByScript = false

    this.clearFloatingText()
    this.clearWorldAnimations()
    this.resetIdleWorker()
    this.m_selectedLocalDrawables.length = 0 // Not in the C++, where it only holds dead pointers until somebody asks for it again. One of them would keep all drawables of this game.
    // clear hint lists
    for (const hint of this.m_moveHint) {
      hint.pos.zero()
      hint.sourceID = 0
      hint.frame = 0
    }

    this.m_waypointMode = false
    this.m_forceAttackMode = false
    this.m_forceMoveToMode = false
    this.m_attackMoveToMode = false
    this.m_preferSelection = false
    this.m_clientQuiet = false

    this.m_windowLayouts.length = 0

    this.m_tooltipsDisabledUntil = 0

    UpdateDiplomacyBriefingText('', true)
  }

  /** If we want to use the default text color, then we call this function */
  popupMessage(message: string, x: number, y: number, width: number, pause: boolean, pauseMusic: boolean): void {
    this.popupMessage_AsciiString_Int_Int_Int_Color_Bool_Bool(message, x, y, width, this.m_popupMessageColor, pause, pauseMusic)
  }

  /** initialize, and popup a message box to the user */
  popupMessage_AsciiString_Int_Int_Int_Color_Bool_Bool(identifier: string, x: number, y: number, width: number, textColor: number, pause: boolean, pauseMusic: boolean): void {
    if (this.m_popupMessageData) this.clearPopupMessageData()

    UpdateDiplomacyBriefingText(identifier, false)

    const message = G.TheGameText!.fetch(identifier)

    this.m_popupMessageData = new PopupMessageData()
    this.m_popupMessageData.message = message
    // x and why are passed in as a percentage of the screen, convert to screen coords
    if (x > 100) x = 100
    if (x < 0) x = 0

    if (y > 100) y = 100
    if (y < 0) y = 0

    this.m_popupMessageData.x = REAL_TO_INT(fround(fround(G.TheDisplay!.getUILayoutWidth()) * fround(INT_TO_REAL(x) / 100))) + G.TheDisplay!.getUILayoutOriginX()
    this.m_popupMessageData.y = REAL_TO_INT(fround(fround(G.TheDisplay!.getHeight()) * fround(INT_TO_REAL(y) / 100)))
    // cap the lower limit of the width
    if (width < 50) width = 50
    this.m_popupMessageData.width = sizeOfPart(width)
    this.m_popupMessageData.textColor = textColor
    this.m_popupMessageData.pause = pause
    this.m_popupMessageData.pauseMusic = pauseMusic

    if (pause) G.TheGameLogic!.setGamePaused(true, pauseMusic)

    this.m_popupMessageData.layout = G.TheWindowManager!.winCreateLayout('InGamePopupMessage.wnd')
    this.m_popupMessageData.layout!.runInit()
  }

  getPopupMessageData(): PopupMessageData | null { return this.m_popupMessageData }

  /** take care of the logic of clearing the popupMessageData */
  clearPopupMessageData(): void {
    if (!this.m_popupMessageData) return
    if (this.m_popupMessageData.layout) {
      this.m_popupMessageData.layout.destroyWindows()
      this.m_popupMessageData.layout.destroy()
      this.m_popupMessageData.layout = null
    }
    if (this.m_popupMessageData.pause) G.TheGameLogic!.setGamePaused(false, this.m_popupMessageData.pauseMusic)
    this.m_popupMessageData.destroy()
    this.m_popupMessageData = null
  }

  /** Interface for display text messages to the user. `text` is the C++'s `format`: a % in it begins a conversion. */
  message(text: string, ...args: FormatArgument[]): void {
    this.addMessageText(format(text, ...args))
  }

  messageColor(rgbColor: RGBColor | null, text: string, ...args: FormatArgument[]): void {
    this.addMessageText(format(text, ...args), rgbColor)
  }

  /**
   * Same as the unicode message method, but this takes an ascii string which is assumed
   * to me a string manager label
   */
  message_AsciiString(stringManagerLabel: string, ...args: FormatArgument[]): void {
    // fetch the string from the string manger
    const stringManagerString = G.TheGameText!.fetch(stringManagerLabel)

    // construct the final text after formatting, and add it to the ui
    this.addMessageText(format(stringManagerString, ...args))
  }

  /** Free any resources we used for our messages */
  freeMessageResources(): void {
    // release display strings and set text to empty
    for (const message of this.m_uiMessages) {
      // emtpy text
      message.fullText = ''

      // free display string
      if (message.displayString) G.TheDisplayStringManager!.freeDisplayString(message.displayString)
      message.displayString = null

      // set timestamp to zero
      message.timestamp = 0
    }
  }

  /** Not in the C++: where a machine shows fewer pictures than the logic has frames, all letters come whose time has come. One in each picture was too slow: long texts were gone before their end. */
  typeSubtitle(subtitle: InGameUI_MilitarySubtitleData, currLogicFrame: number): void {
    while (subtitle.index < subtitle.subtitle.length && subtitle.incrementOnFrame < currLogicFrame) this.typeLetter(subtitle, subtitle.incrementOnFrame + 1)
  }
  private typeLetter(subtitle: InGameUI_MilitarySubtitleData, frame: number): void {
    // first grab the letter we want to add
    const tempWChar = subtitle.subtitle.charCodeAt(subtitle.index)
    // if that letter is a return, add a new line
    if (tempWChar === 10) {
      // increment the Block position's Y value to draw it on the next line
      subtitle.displayStrings[subtitle.currentDisplayString]!.getSize(null, height)
      subtitle.blockPos.y = subtitle.blockPos.y + height.value

      // Now add a new display string
      subtitle.currentDisplayString++
      if (!(subtitle.currentDisplayString >= MAX_SUBTITLE_LINES)) {
        subtitle.blockPos.x = subtitle.position.x
        const displayString = G.TheDisplayStringManager!.newDisplayString()!
        subtitle.displayStrings[subtitle.currentDisplayString] = displayString
        displayString.reset()
        displayString.setFont(getFont(this.m_militaryCaptionFont, this.m_militaryCaptionPointSize, this.m_militaryCaptionBold))

        subtitle.blockDrawn = true
        subtitle.incrementOnFrame = (frame + captionDelay()) >>> 0
      } else {
        // if we've exceeded the allocated number of display strings, this will force us to essentially truncate the remaining text
        subtitle.index = subtitle.subtitle.length
      }
    } else {
      // okay, we're not a \n, lets append this character to the display string
      subtitle.displayStrings[subtitle.currentDisplayString]!.appendChar(tempWChar)
      // increment the draw position of the block
      subtitle.displayStrings[subtitle.currentDisplayString]!.getSize(width, null)
      subtitle.blockPos.x = subtitle.position.x + width.value

      // lets make a sound
      InGameUIFile.click ??= new AudioEventRTS('MilitarySubtitlesTyping')
      G.TheAudio!.addAudioEvent(InGameUIFile.click)
      if (G.TheGlobalLanguageData) subtitle.incrementOnFrame = (frame + G.TheGlobalLanguageData.m_militaryCaptionSpeed) >>> 0
      else subtitle.incrementOnFrame = (frame + this.m_militaryCaptionSpeed) >>> 0
    }
    // increment the index
    subtitle.index++
    if (subtitle.index >= subtitle.subtitle.length) {
      // We're at the end of the subtitle, set everything to persist till the subtitle has expired
      subtitle.incrementOnFrame = (subtitle.lifetime + 1) >>> 0
    }
  }

  getMessageColor(altColor: boolean): number { return altColor ? this.m_messageColor2 : this.m_messageColor1 }

  /** interface for military style messages. `duration` in milliseconds */
  militarySubtitle(label: string, duration: number): void {
    // make sure we don't already have a subtitle up there
    this.removeMilitarySubtitle()

    // update our history
    UpdateDiplomacyBriefingText(label, false)

    const title = G.TheGameText!.fetch(label)

    // make sure we actually will be displaying something
    if (title === '' || duration <= 0) return

    // we need some frame info to set our timings
    const currLogicFrame = G.TheGameLogic!.getFrame()
    const messageTimeout = (currLogicFrame + REAL_TO_INT(fround(fround(LOGICFRAMES_PER_SECOND * fround(duration)) / 1000))) | 0

    // disable tooltips until this frame, cause we don't want to collide with the military subtitles.
    this.disableTooltipsUntil(messageTimeout >>> 0)

    // calculate where this screen position should be since the position being passed in is based off 8x6
    const multiplierX = RTS.GENERALS ? Math.trunc(G.TheDisplay!.getWidth() / 800) : fround(fround(G.TheDisplay!.getWidth()) / 800)
    const multiplierY = RTS.GENERALS ? Math.trunc(G.TheDisplay!.getHeight() / 600) : fround(fround(G.TheDisplay!.getHeight()) / 600)

    // lets bring out the data structure!
    const subtitle = new InGameUI_MilitarySubtitleData()
    this.m_militarySubtitle = subtitle

    subtitle.subtitle = title
    subtitle.blockDrawn = true
    subtitle.blockBeginFrame = currLogicFrame
    subtitle.lifetime = messageTimeout >>> 0
    subtitle.blockPos.x = subtitle.position.x = REAL_TO_INT(fround(fround(this.m_militaryCaptionPosition.x) * multiplierX))
    subtitle.blockPos.y = subtitle.position.y = REAL_TO_INT(fround(fround(this.m_militaryCaptionPosition.y) * multiplierY))
    subtitle.incrementOnFrame = (currLogicFrame + captionDelay()) >>> 0
    subtitle.index = 0

    subtitle.currentDisplayString = 0
    const displayString = G.TheDisplayStringManager!.newDisplayString()!
    subtitle.displayStrings[0] = displayString
    displayString.reset()
    displayString.setFont(getFont(this.m_militaryCaptionTitleFont, this.m_militaryCaptionTitlePointSize, this.m_militaryCaptionTitleBold))
    subtitle.color = GameMakeColor(
      this.m_militaryCaptionColor.red & 0xff, this.m_militaryCaptionColor.green & 0xff, this.m_militaryCaptionColor.blue & 0xff, this.m_militaryCaptionColor.alpha & 0xff,
    )
  }

  removeMilitarySubtitle(): void {
    // sanity (is there really such a thing in this world?)
    if (!this.m_militarySubtitle) return

    this.clearTooltipsDisabled()

    // loop through and free up the display strings
    for (let i = 0; i <= this.m_militarySubtitle.currentDisplayString; i++) {
      G.TheDisplayStringManager!.freeDisplayString(this.m_militarySubtitle.displayStrings[i]!)
      this.m_militarySubtitle.displayStrings[i] = null
    }

    //delete it man!
    this.m_militarySubtitle = null
  }

  /** display message to use as to why they can't build here */
  displayCantBuildMessage(lbc: LegalBuildCode): void {
    switch (lbc) {
      case LegalBuildCode.LBC_RESTRICTED_TERRAIN:
        this.message_AsciiString('GUI:CantBuildRestrictedTerrain')
        break

      case LegalBuildCode.LBC_NOT_FLAT_ENOUGH:
        this.message_AsciiString('GUI:CantBuildNotFlatEnough')
        break

      case LegalBuildCode.LBC_OBJECTS_IN_THE_WAY:
        this.message_AsciiString('GUI:CantBuildObjectsInTheWay')
        break

      case LegalBuildCode.LBC_TOO_CLOSE_TO_SUPPLIES:
        this.message_AsciiString('GUI:CantBuildTooCloseToSupplies')
        break

      case LegalBuildCode.LBC_NO_CLEAR_PATH:
        this.message_AsciiString('GUI:CantBuildNoClearPath')
        break

      case LegalBuildCode.LBC_SHROUD:
        this.message_AsciiString('GUI:CantBuildShroud')
        break

      case LegalBuildCode.LBC_GENERIC_FAILURE:
      default:
        this.message_AsciiString('GUI:CantBuildThere')
        break
    }
  }

  /** An area selection is occurring, start graphical "hint". */
  beginAreaSelectHint(msg: GameMessage): void {
    this.m_isDragSelecting = true
    this.m_dragSelectRegion.set(msg.getArgument(0).pixelRegion)
  }

  /** An area selection has occurred, finish graphical "hint". */
  endAreaSelectHint(msg: GameMessage | null): void { this.m_isDragSelecting = false }

  /** A move command has occurred, start graphical "hint". */
  createMoveHint(msg: GameMessage): void {
    // first, remove any existing move hint for this source if present
    for (let i = 0; i < InGameUI_MAX_MOVE_HINTS; i++) {
      // A fault of the C++: the argument is a place, and the bits of its x are taken for an ObjectID.
      if (this.m_moveHint[i]!.sourceID === msg.getArgument(0).objectID && this.m_moveHint[i]!.frame !== 0) this.expireHint(InGameUI_HintType.MOVE_HINT, i)
    }

    if (this.getSelectCount() === 1) {
      const draw = this.getFirstSelectedDrawable()
      const obj = draw ? draw.getObject() : null
      //Don't allow move hints to be created if our selected object can't move!
      if (obj && obj.isKindOf(KindOfType.KINDOF_IMMOBILE)) return
    }

    this.m_moveHint[this.m_nextMoveHint]!.frame = G.TheGameClient!.getFrame()
    this.m_moveHint[this.m_nextMoveHint]!.pos.set(msg.getArgument(0).location)

    this.m_nextMoveHint++

    // wrap around
    if (this.m_nextMoveHint === InGameUI_MAX_MOVE_HINTS) this.m_nextMoveHint = 0
  }

  /**
   * Details of what is mouse hovered over right now are in this message.  Terrain might result
   * in just a tooltip.  An object might get a tooltip and show its hit points.
   */
  createMouseoverHint(msg: GameMessage): void {
    if (this.m_isScrolling || this.m_isSelecting) return // no mouseover for you

    let window: GameWindow | null = null
    const io = G.TheMouse!.getMouseStatus()
    let underWindow = false
    if (io && G.TheWindowManager) window = G.TheWindowManager.getWindowUnderCursor(io.pos.x, io.pos.y)

    while (window) {
      if (window.winGetInputFunc() === LeftHUDInput) {
        underWindow = false
        break
      }

      // check to see if it or any of its parents are opaque.  If so, we can't select anything.
      if ((window.winGetStatus() & WIN_STATUS_SEE_THRU) === 0) {
        underWindow = true
        break
      }

      window = window.winGetParent()
    }
    if (underWindow) {
      this.setMouseCursor(Mouse_MouseCursor.ARROW) // regardless of m_mouseMode
      return
    }

    const oldID = this.m_mousedOverDrawableID

    if (msg.getType() === GameMessage_Type.MSG_MOUSEOVER_DRAWABLE_HINT) {
      G.TheMouse!.setCursorTooltip('')
      this.m_mousedOverDrawableID = DrawableID.INVALID_DRAWABLE_ID
      const draw = G.TheGameClient!.findDrawableByID(msg.getArgument(0).drawableID)
      const obj = draw ? draw.getObject() : null
      if (draw && obj) {
        //Ahh, here is a wierd exception: if the moused-over drawable is a mob-member
        //(e.g. AngryMob), Lets fool the UI into creating the hint for the NEXUS instead...
        if (obj.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI)) {
          const MMSUpdate = obj.findUpdateModule(key_MobMemberSlavedUpdate.key()) as MobMemberSlavedUpdate | null
          if (MMSUpdate) {
            const slaver = G.TheGameLogic!.findObjectByID(MMSUpdate.getSlaverID())
            if (slaver) {
              const slaverDraw = slaver.getDrawable()
              if (slaverDraw) this.m_mousedOverDrawableID = slaverDraw.getID()
              // if this fails, not to worry... it has already defaulted to INVALID_DRAWABLE_ID, above
            }
          }
        } else this.m_mousedOverDrawableID = draw.getID()

        let player: Player | null = null
        let thingTemplate = obj.getTemplate()!

        const contain = obj.getContain()
        if (contain) player = contain.getApparentControllingPlayer(G.ThePlayerList!.getLocalPlayer())

        if (player === null) player = obj.getControllingPlayer()

        let disguised = false
        if (obj.isKindOf(KindOfType.KINDOF_DISGUISER)) {
          //Because we have support for disguised units pretending to be units from another
          //team, we need to intercept it here and make sure it's rendered appropriately
          //based on which client is rendering it.
          const update = obj.getStealth()
          if (update) {
            if (update.isDisguised()) {
              const clientPlayer = G.ThePlayerList!.getLocalPlayer()!
              const disguisedPlayer = G.ThePlayerList!.getNthPlayer(update.getDisguisedPlayerIndex())
              if (player!.getRelationship(clientPlayer.getDefaultTeam()) !== Relationship.ALLIES && clientPlayer.isPlayerActive()) {
                //Neutrals and enemies will see this disguised unit as the team it's disguised as.
                player = disguisedPlayer
                const disguisedTemplate = update.getDisguisedTemplate()
                if (disguisedTemplate) {
                  thingTemplate = disguisedTemplate
                  disguised = true
                }
              }
              //Otherwise, the color will show up as the team it really belongs to (already set above).
            }
          }
        }

        let str = thingTemplate.getDisplayName()
        const displayName = thingTemplate.getDisplayName()
        if (str === '') str = G.TheGameText!.fetch(format('ThingTemplate:%s', obj.getTemplate()!.getName()))

        // Add on dollar amount of warehouse contents so people don't freak out until the art is hooked up
        const warehouseModule = obj.findUpdateModule(warehouseModuleKey.key()) as SupplyWarehouseDockUpdate | null
        if (warehouseModule !== null) {
          const boxes = warehouseModule.getBoxesStored()
          const value = Math.imul(boxes, G.TheWritableGlobalData!.m_baseValuePerSupplyBox)
          str += format(G.TheGameText!.fetch('TOOLTIP:SupplyWarehouse'), value)
        }

        if (player) {
          let tooltip: string
          if (G.TheRecorder!.isMultiplayer() && player.isPlayableSide()) tooltip = format('%s\n%s', str, player.getPlayerDisplayName())
          else tooltip = str

          const localPlayerIndex = G.ThePlayerList ? G.ThePlayerList.getLocalPlayer()!.getPlayerIndex() : 0

          G.ThePartitionManager!.worldToCell(obj.getPosition()!.x, obj.getPosition()!.y, cellX, cellY)
          if (G.ThePartitionManager!.getShroudStatusForPlayer(localPlayerIndex, cellX.value, cellY.value) === CellShroudStatus.CELLSHROUD_CLEAR) {
            const rgb = new RGBColor()
            if (disguised) {
              rgb.setFromInt(player.getPlayerColor())
            } else {
              rgb.setFromInt(obj.getIndicatorColor())

              // Unless this is a stealth garrisoned building,
              // Let's not use the contained's housecolor
              if (contain && contain.isGarrisonable()) {
                const play = contain.getApparentControllingPlayer(G.ThePlayerList!.getLocalPlayer())
                if (play) rgb.setFromInt(play.getPlayerColor())
              }
            }

            //Object:Prop is a blank string... but we don't want to show
            //any popup box at all if that is the case!
            if (displayName !== G.TheGameText!.fetch('OBJECT:Prop')) G.TheMouse!.setCursorTooltip(tooltip, -1, rgb)
          }
        }
      }
    } else {
      this.m_mousedOverDrawableID = DrawableID.INVALID_DRAWABLE_ID
    }

    if (oldID !== this.m_mousedOverDrawableID) G.TheMouse!.resetTooltipDelay()

    if (
      this.m_mouseMode === InGameUI_MouseMode.MOUSEMODE_DEFAULT && !this.m_isScrolling && !this.m_isSelecting && !this.getSelectCount() &&
      (G.TheRecorder!.getMode() !== RecorderModeType.RECORDERMODETYPE_PLAYBACK || G.TheLookAtTranslator!.hasMouseMovedRecently())
    ) {
      if (this.m_mousedOverDrawableID !== DrawableID.INVALID_DRAWABLE_ID) {
        const draw = G.TheGameClient!.findDrawableByID(this.m_mousedOverDrawableID)

        //Add basic logic to determine if we can select a unit (or hint)
        const obj = draw ? draw.getObject() : null
        let drawSelectable = CanSelectDrawable(draw, false)
        if (!obj) drawSelectable = false

        if (drawSelectable && obj!.isLocallyControlled()) this.setMouseCursor(Mouse_MouseCursor.SELECTING)
        else this.setMouseCursor(Mouse_MouseCursor.ARROW)
      } else {
        this.setMouseCursor(Mouse_MouseCursor.ARROW)
      }
    } else if (this.m_mouseMode !== InGameUI_MouseMode.MOUSEMODE_DEFAULT && this.m_mouseMode !== InGameUI_MouseMode.MOUSEMODE_BUILD_PLACE) {
      this.setMouseCursor(this.m_mouseModeCursor as Mouse_MouseCursor)
    }
  }

  /**
   * A command would be given if a click were to happen, so give a preview hint of what it would be.
   * Changing the mouse cursor is an example
   */
  createCommandHint(msg: GameMessage): void {
    if (this.m_isScrolling || this.m_isSelecting || G.TheRecorder!.getMode() === RecorderModeType.RECORDERMODETYPE_PLAYBACK) return

    const draw = G.TheGameClient!.findDrawableByID(this.m_mousedOverDrawableID)
    let t = msg.getType()
    if (draw && (t === GameMessage_Type.MSG_DO_ATTACK_OBJECT_HINT || t === GameMessage_Type.MSG_DO_ATTACK_OBJECT_AFTER_MOVING_HINT)) {
      const obj = draw.getObject()
      const localPlayerIndex = G.ThePlayerList ? G.ThePlayerList.getLocalPlayer()!.getPlayerIndex() : 0
      const ss = !obj ? ObjectShroudStatus.OBJECTSHROUD_CLEAR : obj.getShroudedStatus(localPlayerIndex)
      // if the object is hidden, switch to something innocuous
      if (ss === ObjectShroudStatus.OBJECTSHROUD_SHROUDED) t = GameMessage_Type.MSG_DO_MOVETO_HINT
    }

    this.setRadiusCursorNone()
    if (G.TheWritableGlobalData!.m_doubleClickAttackMove) {
      if (--this.m_duringDoubleClickAttackMoveGuardHintTimer > 0) {
        this.setMouseCursor(Mouse_MouseCursor.FORCE_ATTACK_GROUND)
        this.setRadiusCursor(RadiusCursorType.RADIUSCURSOR_GUARD_AREA, null, WeaponSlotType.PRIMARY_WEAPON)
        return
      }
    }

    // set cursor to normal if there is a window under the cursor
    let window: GameWindow | null = null
    const io = G.TheMouse!.getMouseStatus()
    let underWindow = false
    if (io && G.TheWindowManager) window = G.TheWindowManager.getWindowUnderCursor(io.pos.x, io.pos.y)

    while (window) {
      if (window.winGetInputFunc() === LeftHUDInput) {
        underWindow = false
        break
      }

      // check to see if it or any of its parents are opaque.  If so, we can't select anything.
      if ((window.winGetStatus() & WIN_STATUS_SEE_THRU) === 0) {
        underWindow = true
        break
      }

      window = window.winGetParent()
    }

    //Add basic logic to determine if we can select a unit (or hint)
    const obj = draw ? draw.getObject() : null
    let drawSelectable = CanSelectDrawable(draw, false)
    if (!obj) drawSelectable = false

    // Note: These are only non-NULL if there is exactly one thing selected.
    let srcDraw: Drawable | null = null
    let srcObj: Object | null = null
    if (this.getSelectCount() === 1) {
      srcDraw = this.getAllSelectedDrawables()[0]!
      srcObj = srcDraw ? srcDraw.getObject() : null
    }

    switch (this.m_mouseMode) {
      case InGameUI_MouseMode.MOUSEMODE_DEFAULT:
        // This section of code only gets called when there is no specific cursor mode happening.
        if (underWindow || (srcObj && !srcObj.isLocallyControlled())) {
          this.setMouseCursor(Mouse_MouseCursor.ARROW)
          return
        }
        switch (t) {
          case GameMessage_Type.MSG_DO_MOVETO_HINT:
            if (!drawSelectable && srcObj && srcObj.isLocallyControlled() && srcObj.isKindOf(KindOfType.KINDOF_STRUCTURE)) this.setMouseCursor(Mouse_MouseCursor.GENERIC_INVALID)
            else if (drawSelectable && obj!.isLocallyControlled() && !obj!.isKindOf(KindOfType.KINDOF_MINE)) this.setMouseCursor(Mouse_MouseCursor.SELECTING)
            else if (
              G.TheRadar!.isRadarWindow(window) && G.TheRadar!.isRadarForced() === false &&
              (G.TheRadar!.isRadarHidden() || G.ThePlayerList!.getLocalPlayer()!.hasRadar() === false)
            ) this.setMouseCursor(Mouse_MouseCursor.ARROW)
            else this.setMouseCursor(Mouse_MouseCursor.MOVETO)
            break
          case GameMessage_Type.MSG_DO_ATTACKMOVETO_HINT:
            if (drawSelectable && obj!.isLocallyControlled()) this.setMouseCursor(Mouse_MouseCursor.SELECTING)
            else this.setMouseCursor(Mouse_MouseCursor.ATTACKMOVETO)
            break
          case GameMessage_Type.MSG_ADD_WAYPOINT_HINT:
            this.setMouseCursor(Mouse_MouseCursor.WAYPOINT)
            break
          case GameMessage_Type.MSG_DO_ATTACK_OBJECT_HINT:
            this.setMouseCursor(Mouse_MouseCursor.ATTACK_OBJECT)
            break
          case GameMessage_Type.MSG_DO_ATTACK_OBJECT_AFTER_MOVING_HINT:
            this.setMouseCursor(Mouse_MouseCursor.OUTRANGE)
            break
          case GameMessage_Type.MSG_DO_FORCE_ATTACK_OBJECT_HINT:
            this.setMouseCursor(Mouse_MouseCursor.FORCE_ATTACK_OBJECT)
            break
          case GameMessage_Type.MSG_DO_FORCE_ATTACK_GROUND_HINT:
            this.setMouseCursor(Mouse_MouseCursor.FORCE_ATTACK_GROUND)
            break
          case GameMessage_Type.MSG_GET_REPAIRED_HINT:
            this.setMouseCursor(Mouse_MouseCursor.GET_REPAIRED)
            break
          case GameMessage_Type.MSG_DOCK_HINT:
            this.setMouseCursor(Mouse_MouseCursor.DOCK)
            break
          case GameMessage_Type.MSG_GET_HEALED_HINT:
            this.setMouseCursor(Mouse_MouseCursor.GET_HEALED)
            break
          case GameMessage_Type.MSG_DO_REPAIR_HINT:
            this.setMouseCursor(Mouse_MouseCursor.DO_REPAIR)
            break
          case GameMessage_Type.MSG_RESUME_CONSTRUCTION_HINT:
            this.setMouseCursor(Mouse_MouseCursor.RESUME_CONSTRUCTION)
            break
          case GameMessage_Type.MSG_ENTER_HINT:
            this.setMouseCursor(Mouse_MouseCursor.ENTER_FRIENDLY)
            break
          case GameMessage_Type.MSG_CONVERT_TO_CARBOMB_HINT:
          case GameMessage_Type.MSG_HIJACK_HINT:
          case GameMessage_Type.MSG_SABOTAGE_HINT:
            this.setMouseCursor(Mouse_MouseCursor.ENTER_AGGRESSIVELY)
            break
          case GameMessage_Type.MSG_DEFECTOR_HINT:
            this.setMouseCursor(Mouse_MouseCursor.DEFECTOR)
            break
          case GameMessage_Type.MSG_CAPTUREBUILDING_HINT:
            this.setMouseCursor(Mouse_MouseCursor.CAPTUREBUILDING)
            break
          case GameMessage_Type.MSG_HACK_HINT:
            this.setMouseCursor(Mouse_MouseCursor.HACK)
            break
          case GameMessage_Type.MSG_IMPOSSIBLE_ATTACK_HINT:
            this.setMouseCursor(Mouse_MouseCursor.GENERIC_INVALID)
            break
          case GameMessage_Type.MSG_SET_RALLY_POINT_HINT:
            if (!drawSelectable) this.setMouseCursor(Mouse_MouseCursor.SET_RALLY_POINT)
            else this.setMouseCursor(Mouse_MouseCursor.SELECTING)
            break
          case GameMessage_Type.MSG_DO_SPECIAL_POWER_OVERRIDE_DESTINATION_HINT:
            this.setMouseCursor(Mouse_MouseCursor.PARTICLE_UPLINK_CANNON)
            break
          case GameMessage_Type.MSG_DO_SALVAGE_HINT:
            this.setMouseCursor(Mouse_MouseCursor.MOVETO)
            break
          case GameMessage_Type.MSG_DO_INVALID_HINT:
            this.setMouseCursor(Mouse_MouseCursor.GENERIC_INVALID)
            break
        }
        break
      case InGameUI_MouseMode.MOUSEMODE_BUILD_PLACE:
        if (underWindow) {
          this.setMouseCursor(Mouse_MouseCursor.ARROW)
          return
        }
        switch (t) {
          case GameMessage_Type.MSG_DO_MOVETO_HINT:
          case GameMessage_Type.MSG_DO_ATTACKMOVETO_HINT:
          case GameMessage_Type.MSG_ADD_WAYPOINT:
            this.setMouseCursor(Mouse_MouseCursor.BUILD_PLACEMENT)
            break
          case GameMessage_Type.MSG_DO_ATTACK_OBJECT_HINT:
          case GameMessage_Type.MSG_DO_ATTACK_OBJECT_AFTER_MOVING_HINT:
            this.setMouseCursor(Mouse_MouseCursor.INVALID_BUILD_PLACEMENT)
            break
        }
        break
      case InGameUI_MouseMode.MOUSEMODE_GUI_COMMAND:
        if (underWindow) {
          this.setMouseCursor(Mouse_MouseCursor.ARROW)
          return
        }
        // set the mouse cursor for commands that need a targeting or to normal with no command
        if (this.m_pendingGUICommand) {
          const command = this.m_pendingGUICommand
          if (
            command.isContextCommand() || command.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER ||
            command.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT
          ) {
            //Here is the hook for when we are in a context sensitive command mode. We can
            //either do the specified command mode command or nothing! Whether or not the
            //command is valid or not was determined in evaluateContextCommand which is
            //called first, and posts the appropriate message.
            const cursorName = t === GameMessage_Type.MSG_VALID_GUICOMMAND_HINT ? command.getCursorName() : command.getInvalidCursorName()

            const index = G.TheMouse!.getCursorIndex(cursorName)
            if (index !== Mouse_MouseCursor.INVALID_MOUSE_CURSOR) this.setMouseCursor(index as Mouse_MouseCursor)
            else this.setMouseCursor(Mouse_MouseCursor.CROSS)
            this.setRadiusCursor(command.getRadiusCursorType(), command.getSpecialPowerTemplate(), command.getWeaponSlot())
          } else if ((command.getOptions() & COMMAND_OPTION_NEED_TARGET) !== 0) {
            const index = G.TheMouse!.getCursorIndex(command.getCursorName())
            if (index !== Mouse_MouseCursor.INVALID_MOUSE_CURSOR) this.setMouseCursor(index as Mouse_MouseCursor)
            else this.setMouseCursor(Mouse_MouseCursor.CROSS)
            this.setRadiusCursor(command.getRadiusCursorType(), command.getSpecialPowerTemplate(), command.getWeaponSlot())
          } else {
            this.setRadiusCursorNone()
          }
        }
        break
    }
  }

  /** An garrison command has occurred, start graphical "hint". */
  createGarrisonHint(msg: GameMessage): void {
    const draw = G.TheGameClient!.findDrawableByID(msg.getArgument(0).drawableID)
    if (draw) draw.onSelected()
  }

  /** `m_superweapons[playerIndex][powerName].push_back(info)` */
  private pushSuperweapon(playerIndex: number, powerName: string, info: SuperweaponInfo): void {
    const swList = this.m_superweapons[playerIndex]!.get(powerName)
    if (swList !== undefined) swList.push(info)
    else insert(this.m_superweapons[playerIndex]!, powerName, [info])
  }

  addSuperweapon(playerIndex: number, powerName: string, id: ObjectID, powerTemplate: SpecialPowerTemplate | null): void {
    if (powerTemplate === null) return

    // srj sez: don't allow adding the same superweapon more than once. it can happen. not sure how. (srj)
    const swInfo = this.findSWInfo(playerIndex, powerName, id, powerTemplate)
    if (swInfo !== null) return

    const player = G.ThePlayerList!.getNthPlayer(playerIndex)!
    const hiddenByScience = powerTemplate.getRequiredScience() !== ScienceType.SCIENCE_INVALID && player.hasScience(powerTemplate.getRequiredScience()) === false

    const info = new SuperweaponInfo(
      id,
      0xffffffff, // timestamp
      false, // hiddenByScript
      hiddenByScience, //Aaayeeee! This is meaningless and just clogs up the works, sez srj, nuke or repair or SHIP WITH(tm), ASAP
      // THe trouble is: There is no mechanism to clear this bit when the science is granted, thus,
      // the timer never, ever, ever get drawn.... unless the owning object is post-science constructed.
      false, // ready
      false, // evaReadyPlayed
      this.m_superweaponNormalFont,
      this.m_superweaponNormalPointSize,
      this.m_superweaponNormalBold,
      MAX_SLOTS > ROWS ? readable(player.getPlayerColor()) : player.getPlayerColor(), // Of the colors for many some are too dark for a text.
      powerTemplate,
    )

    this.pushSuperweapon(playerIndex, powerName, info)
  }

  removeSuperweapon(playerIndex: number, powerName: string, id: ObjectID, powerTemplate: SpecialPowerTemplate | null): boolean {
    const swList = this.m_superweapons[playerIndex]!.get(powerName)
    if (swList !== undefined) {
      for (let i = 0; i < swList.length; i++) {
        const info = swList[i]!
        if (info.m_id === id) {
          swList.splice(i, 1)
          info.destroy()
          if (swList.length === 0) this.m_superweapons[playerIndex]!.delete(powerName)
          return true
        }
      }
    }

    return false
  }

  /** notification for superweapons, etc */
  objectChangedTeam(obj: Object | null, oldPlayerIndex: number, newPlayerIndex: number): void {
    // if we already had it listed, remove and re-add it
    if (obj && oldPlayerIndex >= 0 && newPlayerIndex >= 0) {
      const id = obj.getID()
      for (const m of obj.getBehaviorModules()) {
        const sp = m.getSpecialPower()
        if (!sp) continue

        const powerTemplate = sp.getSpecialPowerTemplate()!
        const powerName = powerTemplate.getName()

        if (this.findSWInfo(oldPlayerIndex, powerName, id, powerTemplate) !== null) {
          this.removeSuperweapon(oldPlayerIndex, powerName, id, powerTemplate)
          this.addSuperweapon(newPlayerIndex, powerName, id, powerTemplate)
        } else {
          if (
            G.TheGameLogic!.getFrame() === 0 && !obj.getStatusBits().test(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) &&
            obj.isKindOf(KindOfType.KINDOF_COMMANDCENTER) === false
          ) this.addSuperweapon(newPlayerIndex, powerName, id, powerTemplate)
        }
      }
    }
  }

  private drawManyTimers(x: number, y: number, height: number, places: number, frame: number): void {
    if (this.m_superweaponFlashDuration !== 0 && frame >= (this.m_superweaponLastFlashFrame + REAL_TO_INT(this.m_superweaponFlashDuration)) >>> 0) {
      this.m_superweaponUsedFlashColor = !this.m_superweaponUsedFlashColor
      this.m_superweaponLastFlashFrame = frame | 0
    }
    const normal = { name: this.m_superweaponNormalFont, size: this.m_superweaponNormalPointSize, isBold: this.m_superweaponNormalBold }, ready = { name: this.m_superweaponReadyFont, size: this.m_superweaponReadyPointSize, isBold: this.m_superweaponReadyBold }
    this.m_manyTimers.draw(x, y, height, places, frame, normal, ready, this.m_superweaponFlashDuration === 0 || this.m_superweaponUsedFlashColor ? 0 : this.m_superweaponFlashColor)
  }

  /** Set the superweapon display enabled or disabled */
  setSuperweaponDisplayEnabledByScript(enable: boolean): void { this.m_superweaponHiddenByScript = !enable }

  hideObjectSuperweaponDisplayByScript(obj: Object | null): void {
    const objID = obj!.getID()
    for (const superweapons of this.m_superweapons) for (const swList of superweapons.values()) for (const info of swList) if (info.m_id === objID) info.m_hiddenByScript = true
  }

  showObjectSuperweaponDisplayByScript(obj: Object | null): void {
    const objID = obj!.getID()
    for (const superweapons of this.m_superweapons) for (const swList of superweapons.values()) for (const info of swList) if (info.m_id === objID) info.m_hiddenByScript = false
  }

  addNamedTimer(timerName: string, text: string, isCountdown: boolean): void {
    const info = new NamedTimerInfo()
    info.m_timerName = timerName
    info.color = this.m_namedTimerNormalColor
    info.timerText = text
    info.displayString = G.TheDisplayStringManager!.newDisplayString()
    info.displayString!.reset()
    info.displayString!.setFont(getFont(this.m_namedTimerNormalFont, this.m_namedTimerNormalPointSize, this.m_namedTimerNormalBold))
    info.displayString!.setText('')
    info.timestamp = 0xffffffff
    info.isCountdown = isCountdown

    this.removeNamedTimer(timerName)
    insert(this.m_namedTimers, timerName, info)
  }

  /** Not in the C++: how long the truce of prorules.ts still holds, as the first of the timers. Returns the height. */
  m_truceText: DisplayString | null = null
  private drawTruce(seconds: number, x: number, y: number, isRight: boolean): number {
    const text = (this.m_truceText ??= G.TheDisplayStringManager!.newDisplayString()!)
    const line = format('Truce %d:%2.2d', Math.trunc(seconds / 60), seconds % 60)
    if (text.getText() !== line) {
      text.setFont(getFont(this.m_namedTimerNormalFont, this.m_namedTimerNormalPointSize, this.m_namedTimerNormalBold))
      text.setText(line)
    }
    text.draw(isRight ? x - text.getWidth() : x, y, this.m_namedTimerNormalColor, GameMakeColor(0, 0, 0, 255))
    return text.getFont()!.height
  }

  removeNamedTimer(timerName: string): void {
    const info = this.m_namedTimers.get(timerName)
    if (info !== undefined) {
      G.TheDisplayStringManager!.freeDisplayString(info.displayString)
      info.destroy()
      this.m_namedTimers.delete(timerName)
    }
  }

  showNamedTimerDisplay(show: boolean): void { this.m_showNamedTimers = show }

  /** set right-click scroll mode */
  setScrolling(isScrolling: boolean): void {
    if (this.m_isScrolling === isScrolling) return

    if (isScrolling) {
      G.TheMouse!.capture()
      this.setMouseCursor(Mouse_MouseCursor.SCROLL)

      // break any camera locks
      G.TheTacticalView!.setCameraLock(ObjectID.INVALID_ID)
      G.TheTacticalView!.setCameraLockDrawable(null)
    } else {
      this.setMouseCursor(Mouse_MouseCursor.ARROW)
      G.TheMouse!.releaseCapture()
    }

    this.m_isScrolling = isScrolling
  }

  isScrolling(): boolean { return this.m_isScrolling }

  /** set drag select mode */
  setSelecting(isSelecting: boolean): void {
    if (this.m_isSelecting === isSelecting) return

    this.m_isSelecting = isSelecting
  }

  isSelecting(): boolean { return this.m_isSelecting }
  setScrollAmount(amt: Coord2D): void { this.m_scrollAmt.set(amt) }

  /** Not a copy as in the C++: whoever keeps or changes it copies it. */
  getScrollAmount(): Coord2D { return this.m_scrollAmt }

  /**
   * Like the building "placement" mode, clicking on some buttons in the UI require us to
   * provide additional data by clicking on a target object/location in the world.  This
   * is where we enable that "mode" so that we can get the additional data needed for a
   * command from the user
   */
  setGUICommand(command: CommandButton | null): void {
    if (G.TheRecorder!.getMode() === RecorderModeType.RECORDERMODETYPE_PLAYBACK) return

    // sanity
    if (command) {
      if ((command.getOptions() & COMMAND_OPTION_NEED_TARGET) === 0) {
        this.m_pendingGUICommand = null
        this.m_mouseMode = InGameUI_MouseMode.MOUSEMODE_DEFAULT
        return
      }

      this.m_mouseMode = InGameUI_MouseMode.MOUSEMODE_GUI_COMMAND
    } else {
      this.m_mouseMode = InGameUI_MouseMode.MOUSEMODE_DEFAULT
    }

    // set the command
    this.m_pendingGUICommand = command

    // set the mouse cursor for commands that need a targeting or to normal with no command
    if (command && (command.getOptions() & COMMAND_OPTION_NEED_TARGET) !== 0 && !command.isContextCommand()) {
      this.setMouseCursor(Mouse_MouseCursor.ARROW) // This occurs on the mouse-up of a panel button, so make an arrow
      // the mouseoverhint code will take care of the cursor context, once the mouse leaves the panel
      // but we will set the radius cursor here, so you can see it bleeding out from beneath the panel

      this.setRadiusCursor(command.getRadiusCursorType(), command.getSpecialPowerTemplate(), command.getWeaponSlot())
    } else {
      if (G.TheMouse) this.setMouseCursor(Mouse_MouseCursor.ARROW)
      this.setRadiusCursorNone()
    }

    this.m_mouseModeCursor = G.TheMouse!.getMouseCursor()
  }

  /** Get the pending gui command */
  getGUICommand(): CommandButton | null { return this.m_pendingGUICommand }

  /**
   * User has clicked on a built item that requires placement in the world.  We will
   * record what that thing is so that the we can catch the next click in the world
   * and try to place the object there
   */
  placeBuildAvailable(build: ThingTemplate | null, buildDrawable: Drawable | null): void {
    // if building something, no radius cursor, thankew
    if (build !== null) this.setRadiusCursorNone()

    //
    // if we're setting another place available, but we're somehow already in the placement
    // mode, get out of it before we start a new one
    //
    if (this.m_pendingPlaceType !== null && build !== null) this.placeBuildAvailable(null, null)

    //
    // keep a record of what we are trying to place, if we are already trying to
    // place something, it is overwritten
    //
    this.m_pendingPlaceType = build

    //Keep the prev pending place for left click deselection prevention in alternate mouse mode.
    //We want to keep our dozer selected after initiating construction.
    this.setPreventLeftClickDeselectionInAlternateMouseModeForOneClick(this.m_pendingPlaceSourceObjectID !== ObjectID.INVALID_ID)
    this.m_pendingPlaceSourceObjectID = ObjectID.INVALID_ID

    let sourceObject: Object | null = null
    if (buildDrawable) sourceObject = buildDrawable.getObject()
    if (sourceObject) this.m_pendingPlaceSourceObjectID = sourceObject.getID()

    //
    // hack, change our cursor to at least something different ... also note that it's
    // possible to not have the mouse yet, as some UI systems as part of initialization
    // make sure that there isn't anything valid for to "place build"
    //
    if (G.TheMouse) {
      if (build) {
        this.m_mouseMode = InGameUI_MouseMode.MOUSEMODE_BUILD_PLACE
        this.m_mouseModeCursor = Mouse_MouseCursor.CROSS

        // capture the mouse for our window, windows is lame and changes it if we don't
        G.TheMouse.capture()

        // hack for changing cursor
        this.setMouseCursor(Mouse_MouseCursor.CROSS)

        // create a drawble of what we are building to be "attached" at the cursor
        const draw = G.TheThingFactory!.newDrawable(build, DrawableStatus.DRAWABLE_STATUS_NO_STATE_PARTICLES)
        if (sourceObject) {
          if (G.TheWritableGlobalData!.m_timeOfDay === TimeOfDay.TIME_OF_DAY_NIGHT) draw.setIndicatorColor(sourceObject.getControllingPlayer()!.getPlayerNightColor())
          else draw.setIndicatorColor(sourceObject.getControllingPlayer()!.getPlayerColor())
        }

        //
        // set the initial angle of the free floating building to the property from INI
        // we have this so we can have the "cool" face the user until they click and
        // pick an actual direction for placement
        //
        const angle = build.getPlacementViewAngle()

        // don't forget to take into account the current view angle
        // angle += TheTacticalView->getAngle();	Don't do this - makes odd angled building placements.  jba.

        // set the angle in the icon we just created
        draw.setOrientation(angle)

        // set the build icon attached to the cursor to be "see-thru"
        draw.setDrawableOpacity(placementOpacity)

        // set the "icon" in the icon array at the first index
        this.m_placeIcon[0] = draw
      } else {
        if (this.m_mouseMode === InGameUI_MouseMode.MOUSEMODE_BUILD_PLACE) {
          this.m_mouseMode = InGameUI_MouseMode.MOUSEMODE_DEFAULT
          this.m_mouseModeCursor = Mouse_MouseCursor.ARROW
        }

        G.TheMouse.releaseCapture()
        this.setMouseCursor(Mouse_MouseCursor.ARROW)
        this.setPlacementStart(null)

        // if we have a place icons destroy them
        this.destroyPlacementIcons()

        if (sourceObject) {
          const puInterface = sourceObject.getProductionUpdateInterface()
          //Clear the special power mode for construction if we set it. Actually call it everytime
          //rather than checking if it's set before clearing (cheaper).
          if (puInterface) puInterface.setSpecialPowerConstructionCommandButton(null)
        }
      }
    }
  }

  /** Return the thing we're attempting to place */
  getPendingPlaceType(): ThingTemplate | null { return this.m_pendingPlaceType }
  getPendingPlaceSourceObjectID(): ObjectID { return this.m_pendingPlaceSourceObjectID }
  getPreventLeftClickDeselectionInAlternateMouseModeForOneClick(): boolean { return this.m_preventLeftClickDeselectionInAlternateMouseModeForOneClick }
  setPreventLeftClickDeselectionInAlternateMouseModeForOneClick(set: boolean): void { this.m_preventLeftClickDeselectionInAlternateMouseModeForOneClick = set }

  /** Start the angle selection interface for selecting building angles when placing them */
  setPlacementStart(start: ICoord2D | null): void {
    // if we have a start point we turn "on" the interface, otherwise we turn it "off"
    if (start) {
      this.m_placeAnchorStart.set(start)
      this.m_placeAnchorEnd.set(start)
      this.m_placeAnchorInProgress = true
    } else this.m_placeAnchorInProgress = false
  }

  /** Set the end anchor for the angle build interface */
  setPlacementEnd(end: ICoord2D | null): void {
    if (end) this.m_placeAnchorEnd.set(end)
  }

  /** Is the angle selection interface for placing building at angles up? */
  isPlacementAnchored(): boolean { return this.m_placeAnchorInProgress }

  /** Get the start and end anchor points for the building angle selection interface */
  getPlacementPoints(start: ICoord2D | null, end: ICoord2D | null): void {
    if (start) start.set(this.m_placeAnchorStart)
    if (end) end.set(this.m_placeAnchorEnd)
  }

  /** Return the angle of the drawable at the cursor if any */
  getPlacementAngle(): number {
    if (this.m_placeIcon[0]) return this.m_placeIcon[0].getOrientation()

    return 0
  }

  /** Mark given Drawable as "selected". */
  selectDrawable(draw: Drawable | null): void {
    if (draw!.isSelected() === false) {
      this.m_frameSelectionChanged = G.TheGameLogic!.getFrame()
      // set the selection in the drawable
      draw!.friend_setSelected()

      // add to our selected list
      this.m_selectedDrawables.unshift(draw!)

      // we now have one more selected drawable
      this.incrementSelectCount()

      // evaluate whether our selection consists of exactly one angry mob
      this.evaluateSoloNexus(draw)

      // the control needs to update its context sensitive display now
      G.TheControlBar!.onDrawableSelected(draw)
    }
  }

  /** Clear "selected" status of Drawable. */
  deselectDrawable(draw: Drawable | null): void {
    if (draw!.isSelected()) {
      this.m_frameSelectionChanged = G.TheGameLogic!.getFrame()
      // clear the selected bit out of the drawable
      draw!.friend_clearSelected()

      // find the drawable entry in our list
      const findIt = this.m_selectedDrawables.indexOf(draw!)

      // remove it from the selected drawable list
      if (findIt >= 0) this.m_selectedDrawables.splice(findIt, 1)

      // keep out own internal count happy
      this.decrementSelectCount()

      // evaluate whether our selection consists of exactly one angry mob
      this.evaluateSoloNexus()

      // the control needs to update its context sensitive display now
      G.TheControlBar!.onDrawableDeselected(draw)
    }
  }

  /** Clear all drawables' "select" status */
  deselectAllDrawables(postMsg = true): void {
    // loop through all the selected drawables. The list loses each as we deselect it, so we go through a copy.
    for (const draw of [...this.m_selectedDrawables]) this.deselectDrawable(draw)

    // keep our list all tidy
    this.m_selectedDrawables.length = 0

    // our selection can no longer consist of exactly one angry mob
    this.m_soloNexusSelectedDrawableID = DrawableID.INVALID_DRAWABLE_ID

    ///@todo don't we want to not emit this message if there wasn't a group at all? (CBD)
    /** @todo also, we probably are sending this message too much, we should come up with
    some kind of "selections are dirty" status that we can check once per frame and send
    the correct group info over the network ... could be tricky tho (or impossible) given
    the order of operations of things happening in the code (CBD) */
    if (postMsg) {
      const groupMsg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_DESTROY_SELECTED_GROUP)

      //True deletes entire group.
      groupMsg.appendBooleanArgument(true)
    }
  }

  getSelectCount(): number { return this.m_selectCount }
  getMaxSelectCount(): number { return this.m_maxSelectCount }
  getFrameSelectionChanged(): number { return this.m_frameSelectionChanged }

  /** Return the list of all the currently selected Drawable pointers: the list itself. Whoever selects or deselects while he walks it takes a copy. */
  getAllSelectedDrawables(): Drawable[] { return this.m_selectedDrawables }

  /** Return the list of all the currently selected Drawable pointers owned by the current player. */
  getAllSelectedLocalDrawables(): Drawable[] {
    this.m_selectedLocalDrawables.length = 0
    for (const draw of this.m_selectedDrawables) if (draw && draw.getObject() && draw.getObject()!.isLocallyControlled()) this.m_selectedLocalDrawables.push(draw)
    return this.m_selectedLocalDrawables
  }

  /** Return poiner to the first selected drawable, if any */
  getFirstSelectedDrawable(): Drawable | null {
    // sanity
    if (this.m_selectedDrawables.length === 0) return null // this is valid, nothing is selected

    return this.m_selectedDrawables[0]!
  }

  /** Return the one drawable of the nexus if only 1 angry mob is selected */
  getSoloNexusSelectedDrawableID(): DrawableID { return this.m_soloNexusSelectedDrawableID }

  setRadiusCursor(cursorType: RadiusCursorType, specPowTempl: SpecialPowerTemplate | null, weaponSlot: WeaponSlotType): void {
    if (cursorType === this.m_curRcType) return

    this.m_curRadiusCursor.clear()
    this.m_curRcType = RadiusCursorType.RADIUSCURSOR_NONE

    if (cursorType === RadiusCursorType.RADIUSCURSOR_NONE) return

    let obj: Object | null = null
    if (this.m_pendingGUICommand && this.m_pendingGUICommand.getCommandType() === GUICommandType.GUI_COMMAND_SPECIAL_POWER_FROM_SHORTCUT) {
      if (G.ThePlayerList && G.ThePlayerList.getLocalPlayer() && specPowTempl !== null) {
        obj = G.ThePlayerList.getLocalPlayer()!.findMostReadyShortcutSpecialPowerOfType(specPowTempl.getSpecialPowerType())
      }
    } else {
      if (this.getSelectCount() === 0) return

      const draw = this.getFirstSelectedDrawable()
      if (draw === null) return

      obj = draw.getObject()
    }

    if (obj === null) return

    const controller = obj.getControllingPlayer()
    if (controller === null) return

    let radius = 0
    let w: Weapon | null = null
    switch (cursorType) {
      case RadiusCursorType.RADIUSCURSOR_ATTACK_DAMAGE_AREA:
        w = obj.getWeaponInWeaponSlot(weaponSlot)
        radius = w ? w.getPrimaryDamageRadius(obj) : 0
        break
      case RadiusCursorType.RADIUSCURSOR_ATTACK_SCATTER_AREA:
        w = obj.getWeaponInWeaponSlot(weaponSlot)
        radius = w ? fround(w.getScatterRadius() + w.getScatterTargetScalar()) : 0
        break
      case RadiusCursorType.RADIUSCURSOR_ATTACK_CONTINUE_AREA:
      case RadiusCursorType.RADIUSCURSOR_CLEARMINES:
        w = obj.getWeaponInWeaponSlot(weaponSlot)
        radius = w ? w.getContinueAttackRange() : 0
        break
      case RadiusCursorType.RADIUSCURSOR_GUARD_AREA:
        radius = AIGuardMachine.getStdGuardRange(obj)
        break
      default:
        // all the others are of special powers
        radius = specPowTempl ? specPowTempl.getRadiusCursorRadius() : 0
        break
    }

    if (radius <= 0) return

    const pos = new Coord3D() // will be updated right away
    this.m_radiusCursors[cursorType]!.createRadiusDecal(pos, radius, controller, this.m_curRadiusCursor)
    this.m_curRcType = cursorType

    this.handleRadiusCursor()
  }

  setRadiusCursorNone(): void { this.setRadiusCursor(RadiusCursorType.RADIUSCURSOR_NONE, null, WeaponSlotType.PRIMARY_WEAPON) }

  /** Set the input enabled/disabled */
  setInputEnabled(enable: boolean): void {
    if (!enable) this.setSelecting(false)

    const wasEnabled = this.m_inputEnabled

    this.m_inputEnabled = enable

    if (wasEnabled && !enable) {
      /*
        when input is disabled, clear out all the special "modes" we can be in, since we can miss
        the "exit mode" message during the cinematic. e.g., hold down the ctrl key when a cinematic
        begins, then release it during the cinematic... since input is disabled, we never see the keyup
        and thus think we're still in forceattack when its done, until you jiggle that key again.
        (admittedly, this code will actually do the wrong thing if you were to hold down the ctrl
        key thru the whole cinematic, but that's even more unlikely...)
      */
      this.setForceAttackMode(false) // CTRL
      this.setForceMoveMode(false) // apparently unmapped in current CommandMap.ini
      this.setWaypointMode(false) // ALT
      this.setPreferSelectionMode(false) // SHIFT
      this.setCameraRotateLeft(false) // KP4
      this.setCameraRotateRight(false) // KP6
      this.setCameraZoomIn(false) // KP8
      this.setCameraZoomOut(false) // KP2
    }
  }

  getInputEnabled(): boolean { return this.m_inputEnabled }

  /** Drawable is being destroyed, clean up any UI elements associated with it. */
  disregardDrawable(draw: Drawable | null): void {
    // make sure drawable is no longer selected
    this.deselectDrawable(draw)
  }

  /** Pre-draw phase of the in game ui */
  preDraw(): void {
    // handle any "icons" for the act of building things and placing them in the world
    this.handleBuildPlacements()

    // handle radius-cursors, if any
    this.handleRadiusCursor()

    // draw the floating text first;
    this.drawFloatingText()

    // draw world animations
    this.updateAndDrawWorldAnimations()
  }

  abstract override draw(): void

  /** This is called after the UI has been drawn. */
  postDraw(): void {
    // render our display strings for the messages if on
    if (this.m_messagesOn) {
      const x = this.m_messagePosition.x
      let y = this.m_messagePosition.y
      for (let i = InGameUI_MAX_UI_MESSAGES - 1; i >= 0; i--) {
        const message = this.m_uiMessages[i]!
        if (message.displayString) {
          // make drop color black, but use the alpha setting of the fill color specified (for fading)
          GameGetColorComponents(message.color, r, g, b, a)
          const dropColor = GameMakeColor(0, 0, 0, a.value)

          // draw the text
          message.displayString.draw(x, y, message.color, dropColor)

          // increment text spot to next location
          y += message.displayString.getFont()!.height
        }
      }
    }

    if (this.m_militarySubtitle) {
      const subtitle = this.m_militarySubtitle
      const x = subtitle.position.x
      let y = subtitle.position.y
      GameGetColorComponents(subtitle.color, r, g, b, a)
      const dropColor = GameMakeColor(0, 0, 0, a.value)
      for (let i = 0; i <= subtitle.currentDisplayString; i++) {
        subtitle.displayStrings[i]!.draw(x, y, subtitle.color, dropColor)
        subtitle.displayStrings[i]!.getSize(null, height)
        y += height.value
      }
      if (subtitle.blockDrawn) {
        const sizeY = subtitle.displayStrings[subtitle.currentDisplayString]!.getFont()!.height
        const sizeX = REAL_TO_INT(fround(fround(sizeY) * fround(0.8)))
        G.TheDisplay!.drawFillRect(subtitle.blockPos.x, subtitle.blockPos.y, sizeX, sizeY, subtitle.color)
      }
    }

    // draw superweapon timers
    // Also responsible for Eva saying "Superweapon is ready for launch"
    //  IMPORTANT: Don't bail out of this block early just because you don't
    //  want to display the timers -- Eva still needs to be checked
    const frame = G.TheGameLogic!.getFrame()
    if (frame > 0) {
      const startX = REAL_TO_INT(fround(this.m_superweaponPosition.x * fround(G.TheDisplay!.getWidth())))
      let startY = REAL_TO_INT(fround(this.m_superweaponPosition.y * fround(G.TheDisplay!.getHeight())))

      const bottomMargin = REAL_TO_INT(fround(fround(G.TheTacticalView!.getFramedHeight()) * fround(0.82)))

      const height = Math.max(1, getFont(this.m_superweaponNormalFont, this.m_superweaponNormalPointSize, this.m_superweaponNormalBold)!.height), places = Math.ceil((bottomMargin - startY) / height)
      const areMany = Large.on && !this.m_superweaponHiddenByScript && this.m_manyTimers.look(this.m_superweapons, places, this.m_clockOf)
      if (areMany) this.drawManyTimers(startX, startY, height, places, frame)
      let marginExceeded = areMany

      for (let i = 0; i < MAX_PLAYER_COUNT; ++i) {
        const bgColor = GameMakeColor(0, 0, 0, 255)
        for (const [templateName, swList] of this.m_superweapons[i]!) {
          for (const info of swList) {
            if (info && !info.m_hiddenByScript && !info.m_hiddenByScience) {
              //enforce bottom margin of tactical view
              if (startY >= bottomMargin && !areMany) {
                info.setText('...', '...')
                info.setFont(this.m_superweaponReadyFont, this.m_superweaponNormalPointSize, this.m_superweaponNormalBold)
                info.drawTime(startX, startY, this.m_superweaponFlashColor, bgColor)

                marginExceeded = true
              }

              const clock = this.m_clockOf?.(info) ?? null, owningObject = this.m_clockOf ? null : G.TheGameLogic!.findObjectByID(info.m_id)
              if (owningObject || clock) {
                // We don't draw our timers until we are finished with construction.
                // It is important that let the SpecialPowerUpdate is add its timer in its contructor,,
                // since the science for it could be added before construction is finished,
                // And thus the timer set to READY before the timer is first drawn, here
                if (owningObject && (owningObject.testStatus(ObjectStatusTypes.OBJECT_STATUS_UNDER_CONSTRUCTION) || isPowerForbidden(owningObject, info.getSpecialPowerTemplate()))) continue

                const module = clock ?? owningObject!.getSpecialPowerModule(info.getSpecialPowerTemplate())
                if (module) {
                  // found one - draw it
                  const isReady = module.isReady()

                  // IsReady includes disabledness, so if you have a 0 timer disabled super, you don't want
                  // the UnsignedInt to wrap around to hundreds of millions of seconds.
                  let readySecs: number
                  if (module.getReadyFrame() < frame) readySecs = 0
                  else readySecs = Math.trunc((module.getReadyFrame() - frame) / LOGICFRAMES_PER_SECOND)
                  // Yes, integer math.  We can't have float imprecision display 4:01 on a disabled superweapon.

                  // Only if we actually changed the ready status do we want to play an Eva event.
                  if (!RTS.GENERALS && isReady && !info.m_evaReadyPlayed) {
                    const localPlayer = G.ThePlayerList!.getLocalPlayer()!
                    if (frame > 0) sayThatSuperweaponIsReady(module.getSpecialPowerTemplate()!.getSpecialPowerType(), clock ? clock.owner : owningObject!.getControllingPlayer(), clock ? clock.isEnemy : !isNoEnemy(localPlayer, owningObject!))
                    info.m_evaReadyPlayed = true
                  } else {
                    if (!isReady) info.m_evaReadyPlayed = false // Reset Eva for next time
                  }

                  // draw the text
                  if (!this.m_superweaponHiddenByScript && !marginExceeded) {
                    // Similarly, only checking timers is not truly indicitive of readyness.
                    const changeBolding = readySecs >>> 0 !== info.m_timestamp || isReady !== info.m_ready || info.m_forceUpdateText
                    if (changeBolding) {
                      if (isReady) {
                        // go bold - we're good to go
                        info.setFont(this.m_superweaponReadyFont, this.m_superweaponReadyPointSize, this.m_superweaponReadyBold)
                      } else {
                        // if we were at 0, we've just fired - kill the bold
                        if (info.m_timestamp === 0) info.setFont(this.m_superweaponNormalFont, this.m_superweaponNormalPointSize, this.m_superweaponNormalBold)
                      }

                      info.m_forceUpdateText = false
                      info.m_ready = isReady
                      info.m_timestamp = readySecs >>> 0
                      const min = Math.trunc(readySecs / 60)
                      const sec = readySecs - min * 60
                      const name = format('%ls: ', G.TheGameText!.fetch(format('GUI:%s', templateName)))
                      const time = format('%d:%2.2d', min, sec)
                      info.setText(name, time)
                    }

                    if (isReady) {
                      if (this.m_superweaponFlashDuration !== 0) {
                        if (frame >= (this.m_superweaponLastFlashFrame + REAL_TO_INT(this.m_superweaponFlashDuration)) >>> 0) {
                          this.m_superweaponUsedFlashColor = !this.m_superweaponUsedFlashColor
                          this.m_superweaponLastFlashFrame = frame | 0
                        }
                        info.drawName(startX, startY, this.m_superweaponUsedFlashColor ? 0 : this.m_superweaponFlashColor, bgColor)
                        info.drawTime(startX, startY, this.m_superweaponUsedFlashColor ? 0 : this.m_superweaponFlashColor, bgColor)
                      } else {
                        info.drawName(startX, startY, 0, bgColor)
                        info.drawTime(startX, startY, 0, bgColor)
                      }
                    } else {
                      info.drawName(startX, startY, 0, bgColor)
                      info.drawTime(startX, startY, 0, bgColor)
                    }

                    // increment text spot to next location
                    startY = REAL_TO_INT(fround(fround(startY) + info.getHeight()))
                  }
                  if (info.getSpecialPowerTemplate()!.isSharedNSync()) break // Wow, it is almost too easy!
                  // This prevents redundant timers for shared powers/superweapons
                  // No matter how many specialpowermodules register their timers with me,
                  // I will only draw the timer of the first valid one in my list,
                  // since they all have the same template, ans they all
                  // use the Player::getReadyFrame() functions to stay in sync.
                }
              }
            }
          }
        }
      }
    }

    // draw named timers
    if (frame > 0 && this.m_showNamedTimers) {
      const reverseXDir = this.m_namedTimerPosition.x >= 0.5
      const startX = REAL_TO_INT(fround(this.m_namedTimerPosition.x * fround(G.TheDisplay!.getWidth())))
      let startY = REAL_TO_INT(fround(this.m_namedTimerPosition.y * fround(G.TheDisplay!.getHeight())))
      const bgColor = GameMakeColor(0, 0, 0, 255)
      const truce = truceLeft()
      if (truce > 0) startY -= this.drawTruce(truce, startX, startY, reverseXDir)
      for (const [timerName, info] of this.m_namedTimers) {
        if (info) {
          // found one - draw it
          const displayString = info.displayString!
          const framesLeft = G.TheScriptEngine!.getCounter(timerName)!.value
          let readyFrame = frame
          if (framesLeft > 0) readyFrame = (readyFrame + framesLeft) >>> 0
          const readySecs = REAL_TO_INT(fround(SECONDS_PER_LOGICFRAME_REAL * fround((readyFrame - frame) >>> 0)))
          if ((info.isCountdown && readySecs >>> 0 !== info.timestamp) || (!info.isCountdown && framesLeft >>> 0 !== info.timestamp)) {
            if (!readySecs && info.isCountdown) {
              // go bold - we're good to go
              displayString.setFont(getFont(this.m_namedTimerReadyFont, this.m_namedTimerReadyPointSize, this.m_namedTimerReadyBold))
            } else {
              // if we were at 0, we've just fired - kill the bold
              if (info.timestamp === 0 || info.isCountdown) {
                displayString.setFont(getFont(this.m_namedTimerNormalFont, this.m_namedTimerNormalPointSize, this.m_namedTimerNormalBold))
              }
            }

            info.timestamp = readySecs >>> 0
            const min = Math.trunc(readySecs / 60)
            const sec = readySecs - min * 60

            let line: string
            if (!info.isCountdown) line = format('%s %d', info.timerText, framesLeft)
            else {
              if (sec >= 10) line = format('%s %d:%d', info.timerText, min, sec)
              else line = format('%s %d:0%d', info.timerText, min, sec)
            }
            displayString.setText(line)
          }

          // draw the text
          let drawX = startX
          if (reverseXDir) drawX -= displayString.getWidth()
          if (!readySecs && info.isCountdown) {
            if (this.m_namedTimerFlashDuration !== 0) {
              if (frame >= (this.m_namedTimerLastFlashFrame + REAL_TO_INT(this.m_namedTimerFlashDuration)) >>> 0) {
                this.m_namedTimerUsedFlashColor = !this.m_namedTimerUsedFlashColor
                this.m_namedTimerLastFlashFrame = frame | 0
              }
              displayString.draw(drawX, startY, this.m_namedTimerUsedFlashColor ? info.color : this.m_namedTimerFlashColor, bgColor)
            } else {
              displayString.draw(drawX, startY, info.color, bgColor)
            }
          } else {
            displayString.draw(drawX, startY, info.color, bgColor)
          }

          // increment text spot to next location
          startY -= displayString.getFont()!.height
        }
      }
    }

    // draw RMB scroll anchor
    if (G.TheLookAtTranslator && this.m_drawRMBScrollAnchor) {
      const anchor = G.TheLookAtTranslator.getRMBScrollAnchor()
      if (anchor) {
        const w = 2
        const h = 2
        const ratio = 4
        const mainColor = GameMakeColor(0, 255, 0, 255)
        const dropColor = GameMakeColor(0, 0, 0, 255)
        const display = G.TheDisplay!
        display.drawFillRect(anchor.x - w * ratio - 1, anchor.y - h - 1, w * 2 * ratio + 3, h * 2 + 3, dropColor)
        display.drawFillRect(anchor.x - w - 1, anchor.y - h * ratio - 1, w * 2 + 3, h * 2 * ratio + 3, dropColor)
        display.drawFillRect(anchor.x - w * ratio, anchor.y - h, w * 2 * ratio + 1, h * 2 + 1, mainColor)
        display.drawFillRect(anchor.x - w, anchor.y - h * ratio, w * 2 + 1, h * 2 * ratio + 1, mainColor)
      }
    }

    //draw superweapon ready multipliers
    G.TheControlBar!.drawSpecialPowerShortcutMultiplierText()
  }

  playMovie(movieName: string): void {
    // As in the reference: nobody sees it.
    if (G.TheWritableGlobalData!.m_headless) return

    this.stopMovie()

    this.m_videoStream = G.TheVideoPlayer!.open(movieName)

    if (this.m_videoStream === null) return

    this.m_videoBuffer = G.TheDisplay!.createVideoBuffer()

    if (this.m_videoBuffer === null || !this.m_videoBuffer.allocate(this.m_videoStream.width(), this.m_videoStream.height())) this.stopMovie()
  }

  stopMovie(): void {
    if (this.m_videoBuffer) this.m_videoBuffer.destroy()
    this.m_videoBuffer = null

    if (this.m_videoStream) {
      this.m_videoStream.close()
      this.m_videoStream = null
    }
  }

  videoBuffer(): VideoBuffer | null { return this.m_videoBuffer }

  /** Get drawable ID under cursor */
  getMousedOverDrawableID(): DrawableID { return this.m_mousedOverDrawableID }

  /** Set the ingame flag as to if we have the Quit menu up or not */
  setQuitMenuVisible(t: boolean): void { this.m_isQuitMenuVisible = t }
  isQuitMenuVisible(): boolean { return this.m_isQuitMenuVisible }
  getFieldParse(): readonly FieldParse<InGameUI>[] { return InGameUI.s_fieldParseTable }

  /** Provides a global way to determine whether or not we can issue orders to what we have selected. */
  areSelectedObjectsControllable(): boolean {
    // All selected objects will have the same local controller, so
    // simply return the first one.
    for (const draw of this.m_selectedDrawables) return draw.getObject()!.isLocallyControlled()

    // Nothing selected...
    return false
  }

  getCanSelectedObjectsAttack(action: InGameUI_ActionType, objectToInteractWith: Object | null, rule: InGameUI_SelectionRules, additionalChecking = false): CanAttackResult {
    if (
      (!objectToInteractWith && action !== InGameUI_ActionType.ACTIONTYPE_SET_RALLY_POINT) || //No object to interact with (and not rally point mode)
      (objectToInteractWith && action === InGameUI_ActionType.ACTIONTYPE_SET_RALLY_POINT) //Object to interact with (and rally point mode)
    ) {
      //Sanity check OR can't set a rally point over an object.
      return CanAttackResult.ATTACKRESULT_NOT_POSSIBLE
    }

    // set up counters for rule checking
    let count = 0
    let bestResult: CanAttackResult = CanAttackResult.ATTACKRESULT_NOT_POSSIBLE
    let worstResult: CanAttackResult = CanAttackResult.ATTACKRESULT_POSSIBLE

    // loop through all the selected drawables
    for (const other of this.m_selectedDrawables) {
      count++

      switch (action) {
        case InGameUI_ActionType.ACTIONTYPE_ATTACK_OBJECT: {
          //additionalChecking is TRUE only if force attack mode is on.
          const result = G.TheActionManager!.getCanAttackObject(
            other.getObject(), objectToInteractWith, CommandSourceType.CMD_FROM_PLAYER,
            additionalChecking ? AbleToAttackType.ATTACK_NEW_TARGET_FORCED : AbleToAttackType.ATTACK_NEW_TARGET,
          )

          //Best result is used for the rule: SELECTION_ANY
          if (result > bestResult) bestResult = result
          //Worst result is used for the rule: SELECTION_ALL
          if (result < worstResult) worstResult = result
          break
        }

        default:
          return CanAttackResult.ATTACKRESULT_INVALID_SHOT
      }
    }

    if (count > 0) {
      if (rule === InGameUI_SelectionRules.SELECTION_ANY) return bestResult
      return worstResult
    }

    // no can do!
    return CanAttackResult.ATTACKRESULT_NOT_POSSIBLE
  }

  /** Wrapper function that checks a specific action. */
  canSelectedObjectsDoAction(action: InGameUI_ActionType, objectToInteractWith: Object | null, rule: InGameUI_SelectionRules, additionalChecking = false): boolean {
    if (
      (!objectToInteractWith && action !== InGameUI_ActionType.ACTIONTYPE_SET_RALLY_POINT) || //No object to interact with (and not rally point mode)
      (objectToInteractWith && action === InGameUI_ActionType.ACTIONTYPE_SET_RALLY_POINT) //Object to interact with (and rally point mode)
    ) {
      //Sanity check OR can't set a rally point over an object.
      return false
    }

    // set up counters for rule checking
    let count = 0
    let qualify = 0

    const actions = G.TheActionManager!
    const source = CommandSourceType.CMD_FROM_PLAYER

    // loop through all the selected drawables
    for (const other of this.m_selectedDrawables) {
      count++
      let success = false

      switch (action) {
        case InGameUI_ActionType.ACTIONTYPE_NONE:
          //However strange this might be, it is always possible to do "nothing"
          //although I can't think of why this would be needed...
          return true
        case InGameUI_ActionType.ACTIONTYPE_GET_REPAIRED_AT:
          success = actions.canGetRepairedAt(other.getObject(), objectToInteractWith, source)
          break
        case InGameUI_ActionType.ACTIONTYPE_DOCK_AT:
          success = actions.canDockAt(other.getObject(), objectToInteractWith, source)
          break
        case InGameUI_ActionType.ACTIONTYPE_GET_HEALED_AT:
          success = actions.canGetHealedAt(other.getObject(), objectToInteractWith, source)
          if (success) {
            const contain = objectToInteractWith!.getContain()
            //This container is only used for the purposes of healing and we cannot
            //enter it normally -- this is NOT a transport!
            if (contain && contain.isHealContain()) success = false
          }
          break
        case InGameUI_ActionType.ACTIONTYPE_REPAIR_OBJECT: {
          const currentRepairer = objectToInteractWith!.getSoleHealingBenefactor()
          success =
            actions.canRepairObject(other.getObject(), objectToInteractWith, source) &&
            (currentRepairer === ObjectID.INVALID_ID || currentRepairer === other.getObject()!.getID())
          // unless someone else is already healing it...
          // please note that this add'l test is left out of canRepairObject() since canRepairObject
          // gets called from within the Dozer/WorkerAIUpdates' stateMachines as they continue the repair process.
          // This remains true.
          break
        }
        case InGameUI_ActionType.ACTIONTYPE_RESUME_CONSTRUCTION:
          success = actions.canResumeConstructionOf(other.getObject(), objectToInteractWith, source)
          break
        case InGameUI_ActionType.ACTIONTYPE_COMBATDROP_INTO:
          success = actions.canEnterObject(other.getObject(), objectToInteractWith, source, CanEnterType.COMBATDROP_INTO)
          break
        case InGameUI_ActionType.ACTIONTYPE_ENTER_OBJECT:
          //additionalChecking is TRUE only if we want to check if transport is full first.
          success = actions.canEnterObject(other.getObject(), objectToInteractWith, source, additionalChecking ? CanEnterType.CHECK_CAPACITY : CanEnterType.DONT_CHECK_CAPACITY)
          break
        case InGameUI_ActionType.ACTIONTYPE_ATTACK_OBJECT:
          return false
        case InGameUI_ActionType.ACTIONTYPE_HIJACK_VEHICLE:
          success = actions.canHijackVehicle(other.getObject(), objectToInteractWith, source)
          break
        case InGameUI_ActionType.ACTIONTYPE_SABOTAGE_BUILDING:
          success = actions.canSabotageBuilding(other.getObject(), objectToInteractWith, source)
          break
        case InGameUI_ActionType.ACTIONTYPE_CONVERT_OBJECT_TO_CARBOMB:
          success = actions.canConvertObjectToCarBomb(other.getObject(), objectToInteractWith, source)
          break
        case InGameUI_ActionType.ACTIONTYPE_CAPTURE_BUILDING:
          success = actions.canCaptureBuilding(other.getObject(), objectToInteractWith, source)
          break
        case InGameUI_ActionType.ACTIONTYPE_DISABLE_VEHICLE_VIA_HACKING:
          success = actions.canDisableVehicleViaHacking(other.getObject(), objectToInteractWith, source)
          break
        case InGameUI_ActionType.ACTIONTYPE_STEAL_CASH_VIA_HACKING:
          success = actions.canStealCashViaHacking(other.getObject(), objectToInteractWith, source)
          break
        case InGameUI_ActionType.ACTIONTYPE_DISABLE_BUILDING_VIA_HACKING:
          success = actions.canDisableBuildingViaHacking(other.getObject(), objectToInteractWith, source)
          break
        case InGameUI_ActionType.ACTIONTYPE_MAKE_DEFECTOR:
          success = actions.canMakeObjectDefector(other.getObject(), objectToInteractWith, source)
          break
        case InGameUI_ActionType.ACTIONTYPE_SET_RALLY_POINT: {
          const obj = other.getObject()
          if (!obj) {
            success = false
            break
          }
          success = obj.isKindOf(KindOfType.KINDOF_AUTO_RALLYPOINT) && obj.isLocallyControlled()
          break
        }
      }

      if (success) {
        if (rule === InGameUI_SelectionRules.SELECTION_ANY) return true

        ++qualify
      }
    }

    //If the rule is all must qualify, do the check now and return success
    //only if all the selected units qualified.
    if (rule === InGameUI_SelectionRules.SELECTION_ALL && count > 0 && qualify === count) return true

    // no can do!
    return false
  }

  canSelectedObjectsDoSpecialPower(
    command: CommandButton | null, objectToInteractWith: Object | null, position: Coord3D | null, rule: InGameUI_SelectionRules, commandOptions: number, ignoreSelObj: Object | null,
  ): boolean {
    //Get the special power template.
    const spTemplate = command!.getSpecialPowerTemplate()

    //Order of precendence:
    //1) NO TARGET OR POS
    //2) COMMAND_OPTION_NEED_OBJECT_TARGET
    //3) NEED_TARGET_POS
    const doAtPosition = (command!.getOptions() & CommandOption.NEED_TARGET_POS) !== 0
    const doAtObject = (command!.getOptions() & COMMAND_OPTION_NEED_OBJECT_TARGET) !== 0

    //Sanity checks
    if (doAtObject && !objectToInteractWith) return false
    if (doAtPosition && !position) return false

    // get selected list of drawables
    const ignoreSelDraw = ignoreSelObj ? ignoreSelObj.getDrawable() : null
    const selected = ignoreSelDraw ? [ignoreSelDraw] : this.m_selectedDrawables

    // set up counters for rule checking
    let count = 0
    let qualify = 0

    // loop through all the selected drawables
    for (const other of selected) {
      count++

      let success: boolean
      //This is the no target version
      if (!doAtObject && !doAtPosition) {
        success = G.TheActionManager!.canDoSpecialPower(other.getObject(), spTemplate, CommandSourceType.CMD_FROM_PLAYER, commandOptions)
      } else if (doAtObject) {
        //This requires a object target
        success = G.TheActionManager!.canDoSpecialPowerAtObject(other.getObject(), objectToInteractWith, CommandSourceType.CMD_FROM_PLAYER, spTemplate, commandOptions)
      } else {
        //This requires a valid location.
        success = G.TheActionManager!.canDoSpecialPowerAtLocation(
          other.getObject(), position, CommandSourceType.CMD_FROM_PLAYER, spTemplate, objectToInteractWith, commandOptions,
        )
      }
      if (success) {
        if (rule === InGameUI_SelectionRules.SELECTION_ANY) return true
        qualify++
      }
    }
    if (rule === InGameUI_SelectionRules.SELECTION_ALL && count > 0 && qualify === count) return true
    return false
  }

  canSelectedObjectsEffectivelyUseWeapon(command: CommandButton | null, objectToInteractWith: Object | null, position: Coord3D | null, rule: InGameUI_SelectionRules): boolean {
    //Get the special power template.
    const slot = command!.getWeaponSlot()

    //Order of precendence:
    //1) NO TARGET OR POS
    //2) COMMAND_OPTION_NEED_OBJECT_TARGET
    //3) NEED_TARGET_POS
    const doAtPosition = (command!.getOptions() & CommandOption.NEED_TARGET_POS) !== 0
    const doAtObject = (command!.getOptions() & COMMAND_OPTION_NEED_OBJECT_TARGET) !== 0

    //Sanity checks
    if (doAtObject && !objectToInteractWith) return false
    if (doAtPosition && !position) return false

    // set up counters for rule checking
    let count = 0
    let qualify = 0

    // loop through all the selected drawables
    for (const other of this.m_selectedDrawables) {
      count++

      let success: boolean
      //This is the no target version
      if (!doAtObject && !doAtPosition) success = G.TheActionManager!.canFireWeapon(other.getObject(), slot, CommandSourceType.CMD_FROM_PLAYER)
      //This requires a object target
      else if (doAtObject) success = G.TheActionManager!.canFireWeaponAtObject(other.getObject(), objectToInteractWith, CommandSourceType.CMD_FROM_PLAYER, slot)
      //This requires a valid location.
      else success = G.TheActionManager!.canFireWeaponAtLocation(other.getObject(), position, CommandSourceType.CMD_FROM_PLAYER, slot, objectToInteractWith)
      if (success) {
        if (rule === InGameUI_SelectionRules.SELECTION_ANY) return true
        qualify++
      }
    }
    if (rule === InGameUI_SelectionRules.SELECTION_ALL && count > 0 && qualify === count) return true
    return false
  }

  canSelectedObjectsOverrideSpecialPowerDestination(loc: Coord3D | null, rule: InGameUI_SelectionRules, spType: SpecialPowerType = SpecialPowerType.SPECIAL_INVALID): boolean {
    // set up counters for rule checking
    let count = 0
    let qualify = 0

    // loop through all the selected drawables
    for (const other of this.m_selectedDrawables) {
      count++

      if (G.TheActionManager!.canOverrideSpecialPowerDestination(other.getObject(), loc, spType, CommandSourceType.CMD_FROM_PLAYER)) {
        if (rule === InGameUI_SelectionRules.SELECTION_ANY) return true
        qualify++
      }
    }
    if (rule === InGameUI_SelectionRules.SELECTION_ALL && count > 0 && qualify === count) return true
    return false
  }

  /**
   * Selects matching units, either on screen or across map.  When called by pressing 'T',
   * their is not a way to tell if the game is supposed to select across the screen, or
   * across the map.  For mouse clicks, i.e. Alt + click or double click, we can directly call
   * selectMatchingAcrossScreen or selectMatchingAcrossMap
   */
  selectUnitsMatchingCurrentSelection(): number {
    /// When implementing this, obey TheInGameUI->getMaxSelectCount() if it is > 0
    const numSelected = this.selectMatchingAcrossScreen()
    if (numSelected === -1) return numSelected
    if (numSelected === 0) return this.selectMatchingAcrossMap()
    return numSelected
  }

  /** What the two functions for the screen begin with. */
  private regionOfScreen(): IRegion2D {
    const region = new IRegion2D()
    const origin = new ICoord2D()
    const size = new ICoord2D()

    G.TheTacticalView!.getOrigin(refTo(origin, 'x'), refTo(origin, 'y'))
    size.x = G.TheTacticalView!.getWidth()
    size.y = G.TheTacticalView!.getHeight()

    this.buildRegion(origin, size, region)
    return region
  }

  /** What they end with. */
  private messageAcrossScreen(numSelected: number): void {
    if (numSelected === -1) this.message(G.TheGameText!.fetch('GUI:NothingSelected'))
    else if (numSelected !== 0) this.message(G.TheGameText!.fetch('GUI:SelectedAcrossScreen'))
  }

  /** The same for the two that take the whole map. */
  private messageAcrossMap(numSelected: number): void {
    if (numSelected === -1) this.message(G.TheGameText!.fetch('GUI:NothingSelected'))
    else if (numSelected === 0) {
      const draw = this.getFirstSelectedDrawable()
      if (!draw || !draw.getObject() || !draw.getObject()!.isKindOf(KindOfType.KINDOF_STRUCTURE)) this.message(G.TheGameText!.fetch('GUI:SelectedAcrossMap'))
    } else this.message(G.TheGameText!.fetch('GUI:SelectedAcrossMap'))
  }

  /** Selects maching units on the screen */
  selectMatchingAcrossScreen(): number {
    const numSelected = this.selectMatchingAcrossRegion(this.regionOfScreen())
    this.messageAcrossScreen(numSelected)
    return numSelected
  }

  /** Selects matching units across map */
  selectMatchingAcrossMap(): number {
    const numSelected = this.selectMatchingAcrossRegion(null)
    this.messageAcrossMap(numSelected)
    return numSelected
  }

  /** Selects maching units on the screen. -1 = no locally-owned selection, 0+ = # of units selected */
  selectMatchingAcrossRegion(region: IRegion2D | null): number {
    /* loop through all the selected drawables and create a set of all the objects,
       so that you only iterate once through each type of object
    */

    // By name, not by address as in the C++: it decides the order of the new group.
    const drawableList = new Map<string, ThingTemplate>()
    let carBomb = false

    for (const draw of this.m_selectedDrawables) {
      if (draw && draw.getObject() && draw.getObject()!.isLocallyControlled()) {
        // Use the Object's thing template, doing so will prevent wierdness for disguised vehicles.
        insert(drawableList, draw.getObject()!.getTemplate()!.getName(), draw.getObject()!.getTemplate()!)
        if (draw.getObject()!.testStatus(ObjectStatusTypes.OBJECT_STATUS_IS_CARBOMB)) carBomb = true
      }
    }

    if (drawableList.size === 0) return -1 // nothing useful selected to begin with - don't bother iterating

    // now use the list to select across screen
    const data: MatchingUnitSelectionData = { templateToSelect: null, newlySelectedDrawables: [], isCarBomb: false }
    let newSelectionCount = 0

    for (const templateName of drawableList.values()) {
      data.templateToSelect = templateName
      data.isCarBomb = carBomb
      if (region) newSelectionCount += G.TheTacticalView!.iterateDrawablesInRegion(region, (draw: Drawable | null) => similarUnitSelection(draw, data), null)
      else {
        // loop over the map
        let temp = G.TheGameClient!.firstDrawable()
        while (temp) {
          newSelectionCount += similarUnitSelection(temp, data) ? 1 : 0
          temp = temp.getNextDrawable()
        }
      }
      this.setDisplayedMaxWarning(false)
    }

    if (newSelectionCount > 0) {
      // create selected message
      const teamMsg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP_NO_SOUND)
      // not creating a new team so pass in false
      teamMsg.appendBooleanArgument(false)

      //Loop through each drawable add append it's objectID to the event.
      for (const draw of data.newlySelectedDrawables) if (draw && draw.getObject()) teamMsg.appendObjectIDArgument(draw.getObject()!.getID())
    }

    return newSelectionCount
  }

  selectAllUnitsByType(mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType): number {
    /// When implementing this, obey TheInGameUI->getMaxSelectCount() if it is > 0
    const numSelected = this.selectAllUnitsByTypeAcrossScreen(mustBeSet, mustBeClear)
    if (numSelected === -1) return numSelected

    if (numSelected === 0) return this.selectAllUnitsByTypeAcrossMap(mustBeSet, mustBeClear)
    return numSelected
  }

  selectAllUnitsByTypeAcrossScreen(mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType): number {
    const numSelected = this.selectAllUnitsByTypeAcrossRegion(this.regionOfScreen(), mustBeSet, mustBeClear)
    this.messageAcrossScreen(numSelected)
    return numSelected
  }

  selectAllUnitsByTypeAcrossMap(mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType): number {
    const numSelected = this.selectAllUnitsByTypeAcrossRegion(null, mustBeSet, mustBeClear)
    this.messageAcrossMap(numSelected)
    return numSelected
  }

  selectAllUnitsByTypeAcrossRegion(region: IRegion2D | null, mustBeSet: KindOfMaskType, mustBeClear: KindOfMaskType): number {
    const data: KindOfSelectionData = { m_mustbeSet: mustBeSet, m_mustbeClear: mustBeClear, newlySelectedDrawables: [] }
    let newSelectionCount = 0
    const oldSelectionCount = this.getAllSelectedDrawables().length

    if (region) {
      G.TheTacticalView!.iterateDrawablesInRegion(region, (draw: Drawable | null) => kindOfUnitSelection(draw, data), null)
      newSelectionCount += data.newlySelectedDrawables.length
    } else {
      // loop over the map
      let temp = G.TheGameClient!.firstDrawable()
      while (temp) {
        if (kindOfUnitSelection(temp, data)) newSelectionCount++

        temp = temp.getNextDrawable()
      }
    }
    this.setDisplayedMaxWarning(false)

    if (newSelectionCount > 0) {
      // create selected message
      const teamMsg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)

      teamMsg.appendBooleanArgument(oldSelectionCount === 0)

      //Loop through each drawable add append it's objectID to the event.
      for (const draw of data.newlySelectedDrawables) if (draw && draw.getObject()) teamMsg.appendObjectIDArgument(draw.getObject()!.getID())
    }

    return newSelectionCount
  }

  /**
   * Given an "anchor" point and the current mouse position (dest),
   * construct a valid 2D bounding region.
   */
  buildRegion(anchor: ICoord2D, dest: ICoord2D, region: IRegion2D): void {
    // build rectangular region defined by the drag selection
    if (anchor.x < dest.x) {
      region.lo.x = anchor.x
      region.hi.x = dest.x
    } else {
      region.lo.x = dest.x
      region.hi.x = anchor.x
    }

    if (anchor.y < dest.y) {
      region.lo.y = anchor.y
      region.hi.y = dest.y
    } else {
      region.lo.y = dest.y
      region.hi.y = anchor.y
    }
  }

  getDisplayedMaxWarning(): boolean { return this.m_displayedMaxWarning }
  setDisplayedMaxWarning(selected: boolean): void { this.m_displayedMaxWarning = selected }

  /** Add a new floating text to our list */
  addFloatingText(text: string, pos: Coord3D | null, color: number): void {
    if (G.TheGameLogic!.getDrawIconUI()) {
      const newFTD = new FloatingTextData()
      newFTD.m_frameCount = 0
      newFTD.m_color = color
      newFTD.m_pos3D.set(pos!)
      newFTD.m_dString!.setText(text)

      if (this.m_floatingTextTimeOut <= 0) newFTD.m_frameTimeOut = (G.TheGameLogic!.getFrame() + DEFAULT_FLOATING_TEXT_TIMEOUT) | 0
      else newFTD.m_frameTimeOut = (G.TheGameLogic!.getFrame() + this.m_floatingTextTimeOut) | 0

      this.m_floatingTextList.unshift(newFTD) // add to the list
    }
  }

  // Drawable caption stuff
  getDrawableCaptionFontName(): string { return this.m_drawableCaptionFont }
  getDrawableCaptionPointSize(): number { return this.m_drawableCaptionPointSize }
  isDrawableCaptionBold(): boolean { return this.m_drawableCaptionBold }
  getDrawableCaptionColor(): number { return this.m_drawableCaptionColor }
  shouldMoveRMBScrollAnchor(): boolean { return this.m_moveRMBScrollAnchor }
  isClientQuiet(): boolean { return this.m_clientQuiet }
  isInWaypointMode(): boolean { return this.m_waypointMode }
  isInForceAttackMode(): boolean { return this.m_forceAttackMode }
  isInForceMoveToMode(): boolean { return this.m_forceMoveToMode }
  isInPreferSelectionMode(): boolean { return this.m_preferSelection }
  setClientQuiet(enabled: boolean): void { this.m_clientQuiet = enabled }
  setWaypointMode(enabled: boolean): void { this.m_waypointMode = enabled }
  setForceMoveMode(enabled: boolean): void { this.m_forceMoveToMode = enabled }
  setForceAttackMode(enabled: boolean): void { this.m_forceAttackMode = enabled }
  setPreferSelectionMode(enabled: boolean): void { this.m_preferSelection = enabled }
  toggleAttackMoveToMode(): void { this.m_attackMoveToMode = !this.m_attackMoveToMode }
  isInAttackMoveToMode(): boolean { return this.m_attackMoveToMode }
  clearAttackMoveToMode(): void { this.m_attackMoveToMode = false }
  setCameraRotateLeft(set: boolean): void { this.m_cameraRotatingLeft = set }
  setCameraRotateRight(set: boolean): void { this.m_cameraRotatingRight = set }
  setCameraZoomIn(set: boolean): void { this.m_cameraZoomingIn = set }
  setCameraZoomOut(set: boolean): void { this.m_cameraZoomingOut = set }
  setCameraTrackingDrawable(set: boolean): void { this.m_cameraTrackingDrawable = set }
  isCameraTrackingDrawable(): boolean { return this.m_cameraTrackingDrawable }

  /** Resets the camera to default zoom and orientation. */
  resetCamera(): void {
    const currentView = new ViewLocation()
    G.TheTacticalView!.getLocation(currentView)
    G.TheTacticalView!.resetCamera(currentView.getPosition(), 1, 0, 0)
  }

  addIdleWorker(obj: Object | null): void {
    if (!obj) return

    if (this.findIdleWorker(obj)) return

    const index = obj.getControllingPlayer()!.getPlayerIndex()
    this.m_idleWorkers[index]!.push(obj)
  }

  removeIdleWorker(obj: Object | null, playerNumber: number): void {
    if (!obj) return
    // we're leaving the game, so this is all screwed
    if (playerNumber < 0 || playerNumber >= MAX_PLAYER_COUNT) return

    const idleWorkers = this.m_idleWorkers[playerNumber]!
    const it = idleWorkers.indexOf(obj)
    if (it >= 0) idleWorkers.splice(it, 1)
  }

  selectNextIdleWorker(): void {
    const index = G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()
    const idleWorkers = this.m_idleWorkers[index]!
    if (idleWorkers.length === 0) return
    let selectThisObject: Object | null = null

    if (this.getSelectCount() === 0 || this.getSelectCount() > 1) {
      selectThisObject = idleWorkers[0]!
    } else {
      const selectedDrawable = this.getFirstSelectedDrawable()!

      const it = idleWorkers.indexOf(selectedDrawable.getObject()!)
      if (it >= 0) selectThisObject = it + 1 < idleWorkers.length ? idleWorkers[it + 1]! : idleWorkers[0]!
      // if we had something selected that wasn't a worker, we'll get here
      if (!selectThisObject) selectThisObject = idleWorkers[0]!
    }
    if (selectThisObject) {
      //If our idle worker is contained by anything, we need to select the container instead.
      const containedBy = selectThisObject.getContainedBy()
      if (containedBy) selectThisObject = containedBy

      this.deselectAllDrawables()
      const teamMsg = G.TheMessageStream!.appendMessage_GameMessage_Type(GameMessage_Type.MSG_CREATE_SELECTED_GROUP)

      //New group or add to group? Passed in value is true if we are creating a new group.
      teamMsg.appendBooleanArgument(true)

      teamMsg.appendObjectIDArgument(selectThisObject.getID())

      this.selectDrawable(selectThisObject.getDrawable())

      // center on the unit
      G.TheTacticalView!.lookAt(selectThisObject.getPosition())
    }
  }

  /** The C++ looks for the old windows by the name of their file, finds none and leaves them. The reference keeps them for this. */
  recreateControlBar(): void {
    if (this.m_controlBarWindow) G.TheWindowManager!.winDestroy(this.m_controlBarWindow)

    this.m_idleWorkerWin = null

    this.createControlBar()

    if (G.TheControlBar) {
      G.TheControlBar.destroy()
      G.TheControlBar = new ControlBar()
      G.TheControlBar.init()
    }
  }

  disableTooltipsUntil(frameNum: number): void {
    if (frameNum > this.m_tooltipsDisabledUntil) this.m_tooltipsDisabledUntil = frameNum
  }

  clearTooltipsDisabled(): void { this.m_tooltipsDisabledUntil = 0 }
  areTooltipsDisabled(): boolean { return G.TheGameLogic!.getFrame() < this.m_tooltipsDisabledUntil }
  getDrawRMBScrollAnchor(): boolean { return this.m_drawRMBScrollAnchor }
  getMoveRMBScrollAnchor(): boolean { return this.m_moveRMBScrollAnchor }
  setDrawRMBScrollAnchor(b: boolean): void { this.m_drawRMBScrollAnchor = b }
  setMoveRMBScrollAnchor(b: boolean): void { this.m_moveRMBScrollAnchor = b }

  getIdleWorkerCount(): number {
    const index = G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()
    return this.m_idleWorkers[index]!.length
  }

  findIdleWorker(obj: Object | null): Object | null {
    if (!obj) return null

    const index = obj.getControllingPlayer()!.getPlayerIndex()
    return this.m_idleWorkers[index]!.includes(obj) ? obj : null
  }

  showIdleWorkerLayout(): void {
    if (!this.m_idleWorkerWin) {
      this.m_idleWorkerWin = G.TheWindowManager!.winGetWindowFromId(null, NAMEKEY('ControlBar.wnd:ButtonIdleWorker'))
      return
    }

    this.m_idleWorkerWin.winEnable(true)

    this.m_currentIdleWorkerDisplay = this.getIdleWorkerCount()
  }

  hideIdleWorkerLayout(): void {
    if (!this.m_idleWorkerWin) return
    GadgetButtonSetText(this.m_idleWorkerWin, '')
    this.m_idleWorkerWin.winEnable(false)
    this.m_currentIdleWorkerDisplay = -1
  }

  updateIdleWorker(): void {
    const idleCount = this.getIdleWorkerCount()

    if (idleCount > 0 && this.m_currentIdleWorkerDisplay !== idleCount && this.getInputEnabled()) this.showIdleWorkerLayout()

    if ((idleCount <= 0 && this.m_idleWorkerWin) || !this.getInputEnabled()) this.hideIdleWorkerLayout()
  }

  resetIdleWorker(): void {
    if (this.m_idleWorkerWin) GadgetButtonSetText(this.m_idleWorkerWin, '')
    this.m_currentIdleWorkerDisplay = -1
    for (const idleWorkers of this.m_idleWorkers) idleWorkers.length = 0
  }

  /** register a layout for updates */
  registerWindowLayout(layout: WindowLayout): void {
    this.unregisterWindowLayout(layout) // sanity
    this.m_windowLayouts.push(layout)
  }

  /** stop updates for this layout */
  unregisterWindowLayout(layout: WindowLayout): void {
    const it = this.m_windowLayouts.indexOf(layout)
    if (it >= 0) this.m_windowLayouts.splice(it, 1)
  }

  triggerDoubleClickAttackMoveGuardHint(): void {
    this.m_duringDoubleClickAttackMoveGuardHintTimer = 11
    const mouseIO = G.TheMouse!.getMouseStatus()!
    G.TheTacticalView!.screenToTerrain(mouseIO.pos, this.m_duringDoubleClickAttackMoveGuardHintStashedPosition)
  }

  /** Add a 2D animation at a spot in the world */
  addWorldAnimation(animTemplate: Anim2DTemplate | null, pos: Coord3D | null, options: WorldAnimationOptions, durationInSeconds: number, zRisePerSecond: number): void {
    // sanity
    if (animTemplate === null || pos === null || durationInSeconds <= 0) return

    // allocate a new world animation data struct
    // (huh huh, he said "wad")
    const wad = new WorldAnimationData()

    // allocate a new animation instance
    const anim = new Anim2D(animTemplate, G.TheAnim2DCollection)

    // assign all data
    wad.m_anim = anim
    wad.m_expireFrame = REAL_TO_UNSIGNEDINT(fround(fround(G.TheGameLogic!.getFrame()) + fround(durationInSeconds * LOGICFRAMES_PER_SECOND)))
    wad.m_options = options
    wad.m_worldPos.set(pos)
    wad.m_zRisePerSecond = zRisePerSecond

    // add to list
    this.m_worldAnimationList.unshift(wad)
  }

  crc(xfer: Xfer): void {}

  /**
   * Xfer method
   * Version Info:
   * 1: Initial version
   * 2: Save NamedTimers, but not specifically their Info structs.  We'll recreate them.
   * 3: Added m_evaReadyPlayed boolean to transfer
   */
  xfer(xfer: Xfer): void {
    // version
    const currentVersion = RTS.GENERALS ? 2 : 3
    const version = ref<number>(currentVersion)
    xfer.xferVersion(version, currentVersion)

    if (version.value >= 2) {
      // Saving the named timer infos and their friends so we get script timers back after we load
      xfer.xferInt(refTo(this as InGameUI, 'm_namedTimerLastFlashFrame'))
      xfer.xferBool(refTo(this as InGameUI, 'm_namedTimerUsedFlashColor'))
      xfer.xferBool(refTo(this as InGameUI, 'm_showNamedTimers'))

      // For the timers themselves, all I need to save is the things that are used in the call to addNamedTimer.
      // It is okay to do this, because SuperweaponInfos pushes things on to a map; addNamedTimer is just a more
      // organized way to push things on the namedTimer Map.
      // addNamedTimer needs (const AsciiString& timerName, const UnicodeString& text, Bool isCountdown)
      if (xfer.getXferMode() === XferMode.XFER_SAVE) {
        const timerCount = ref(this.m_namedTimers.size)
        xfer.xferInt(timerCount)
        for (const info of this.m_namedTimers.values()) {
          xfer.xferAsciiString(refTo(info, 'm_timerName'))
          xfer.xferUnicodeString(refTo(info, 'timerText'))
          xfer.xferBool(refTo(info, 'isCountdown'))
        }
      } else {
        // iz a Load
        const timerCount = ref(0)
        xfer.xferInt(timerCount)
        for (let timerIndex = 0; timerIndex < timerCount.value; ++timerIndex) {
          const timerName = ref('')
          const timerText = ref('')
          const isCountdown = ref(false)
          xfer.xferAsciiString(timerName)
          xfer.xferUnicodeString(timerText)
          xfer.xferBool(isCountdown)

          this.addNamedTimer(timerName.value, timerText.value, isCountdown.value)
        }
      }
    }

    xfer.xferBool(refTo(this as InGameUI, 'm_superweaponHiddenByScript'))
    //xfer->xferBool(&m_inputEnabled);	// no, don't save this yet. somewhat problematic.

    if (xfer.getXferMode() === XferMode.XFER_SAVE) {
      for (let playerIndex = 0; playerIndex < MAX_PLAYER_COUNT; ++playerIndex) {
        for (const [powerName, swList] of this.m_superweapons[playerIndex]!) {
          for (const swInfo of swList) {
            // since this list tends to be somewhat sparse, we write stuff out pretty explicitly.
            xfer.xferInt(ref(playerIndex))

            xfer.xferAsciiString(ref(swInfo.getSpecialPowerTemplate()!.getName()))
            xfer.xferAsciiString(ref(powerName))
            xfer.xferObjectID(refTo(swInfo, 'm_id'))
            xfer.xferUnsignedInt(refTo(swInfo, 'm_timestamp'))
            xfer.xferBool(refTo(swInfo, 'm_hiddenByScript'))
            xfer.xferBool(refTo(swInfo, 'm_hiddenByScience'))
            xfer.xferBool(refTo(swInfo, 'm_ready'))
            if (currentVersion >= 3) xfer.xferBool(refTo(swInfo, 'm_evaReadyPlayed'))
          }
        }
      }
      const noMorePlayers = ref(-1) // our "done" sentinel
      xfer.xferInt(noMorePlayers)
    } else if (xfer.getXferMode() === XferMode.XFER_LOAD) {
      for (;;) {
        const playerIndex = ref(0)
        xfer.xferInt(playerIndex)

        if (playerIndex.value === -1) {
          break // our "done" sentinel
        } else if (playerIndex.value < 0 || playerIndex.value >= MAX_PLAYER_COUNT) {
          throw new Error('INI_INVALID_DATA')
        }

        const templateName = ref('')
        xfer.xferAsciiString(templateName)
        const powerTemplate = G.TheSpecialPowerStore!.findSpecialPowerTemplate(templateName.value)
        if (powerTemplate === null) throw new Error('INI_INVALID_DATA')

        const powerName = ref('')
        const id = ref<ObjectID>(ObjectID.INVALID_ID)
        const timestamp = ref(0)
        const hiddenByScript = ref(false)
        const hiddenByScience = ref(false)
        const ready = ref(false)
        const evaReadyPlayed = ref(false)

        xfer.xferAsciiString(powerName)
        xfer.xferObjectID(id)
        xfer.xferUnsignedInt(timestamp)
        xfer.xferBool(hiddenByScript)
        xfer.xferBool(hiddenByScience)
        xfer.xferBool(ready)
        // The C++ asks for its own version and not for that of the file, so it reads this from an older file too.
        if (currentVersion >= 3) xfer.xferBool(evaReadyPlayed)
        else evaReadyPlayed.value = ready.value

        // srj sez: due to order-of-operation stuff, sometimes these will already exist,
        // sometimes not. not sure why. so handle both cases.
        let swInfo = this.findSWInfo(playerIndex.value, powerName.value, id.value, powerTemplate)
        if (swInfo === null) {
          const player = G.ThePlayerList!.getNthPlayer(playerIndex.value)!
          swInfo = new SuperweaponInfo(
            id.value,
            timestamp.value,
            hiddenByScript.value,
            hiddenByScience.value,
            ready.value,
            evaReadyPlayed.value,
            this.m_superweaponNormalFont,
            this.m_superweaponNormalPointSize,
            this.m_superweaponNormalBold,
            player.getPlayerColor(),
            powerTemplate,
          )
          this.pushSuperweapon(playerIndex.value, powerName.value, swInfo)
        } else {
          // swInfo->m_id = id;	// redundant, already matches
          swInfo.m_timestamp = timestamp.value
          swInfo.m_hiddenByScript = hiddenByScript.value
          swInfo.m_hiddenByScience = hiddenByScience.value
          swInfo.m_ready = ready.value
          swInfo.m_evaReadyPlayed = evaReadyPlayed.value
        }
        swInfo.m_forceUpdateText = true
      }
    }
  }

  loadPostProcess(): void {}

  /** Where the player has just placed something it is seen as it was under his hand, until the order for it is back from the relay. */
  keepPlaced(place: Coord3D, angle: number): void {
    const icons = this.m_placeIcon.filter(icon => icon !== null)
    this.m_placed.push({ place: place.clone(), icons })
    this.m_placeIcon.fill(null)
    if (icons.length !== 1) return // A line of walls stands already.
    icons[0]!.setPosition(place)
    icons[0]!.setOrientation(angle)
  }
  /** An order of the player for this place is back. They come in their order, so what was placed before it is no longer waited for either. */
  placedIsBack({ x, y }: Coord3D): void {
    this.dropPlaced(this.m_placed.findIndex(({ place }) => fround(place.x) === x && fround(place.y) === y) + 1)
  }
  private dropPlaced(count: number): void {
    for (const { icons } of this.m_placed.splice(0, count)) for (const icon of icons) G.TheGameClient!.destroyDrawable(icon)
  }

  /** Destroy any drawables we have in our placement icon array and set to NULL */
  destroyPlacementIcons(): void {
    for (let i = 0; i < G.TheWritableGlobalData!.m_maxLineBuildObjects; ++i) {
      const icon = this.m_placeIcon[i]
      if (icon) {
        G.TheTerrainVisual!.removeFactionBibDrawable(icon)
        G.TheGameClient!.destroyDrawable(icon)
      }
      this.m_placeIcon[i] = null
    }
    G.TheTerrainVisual!.removeAllBibs()
  }

  /**
   * Handle the placement "icons" that appear at the cursor when we're putting down a
   * structure to build.  Note that this has additional logic to also show a line
   * of objects because when we build "walls" we want to draw a line of repeating
   * wall pieces on the map where we want to put all of them
   */
  handleBuildPlacements(): void {
    //
    // if we're in the process of placing something we need up update one or more drawables
    // based on the position of the mouse
    //
    if (this.m_pendingPlaceType) {
      const loc = new ICoord2D()
      const world = new Coord3D()
      const firstIcon = this.m_placeIcon[0]!
      let angle = firstIcon.getOrientation()

      // update the angle of the icon to match any placement angle and pick the
      // location the icon will be at (anchored is the start, otherwise it's the mouse)
      if (this.isPlacementAnchored()) {
        const start = new ICoord2D()
        const end = new ICoord2D()

        // get the placement arrow points
        this.getPlacementPoints(start, end)

        // set icon to anchor point
        loc.set(start)

        // only adjust angle if we've actually moved the mouse
        if (start.x !== end.x || start.y !== end.y) {
          const worldStart = new Coord3D()
          const worldEnd = new Coord3D()

          // project the start and the end points of the line anchor into the 3D world
          G.TheTacticalView!.screenToTerrain(start, worldStart)
          G.TheTacticalView!.screenToTerrain(end, worldEnd)

          const v = new Coord2D()
          v.x = fround(worldEnd.x - worldStart.x)
          v.y = fround(worldEnd.y - worldStart.y)
          angle = v.toAngle()
        }
      } else {
        const mouseIO = G.TheMouse!.getMouseStatus()!

        // location is the mouse position
        loc.set(mouseIO.pos)
      }

      // set the location and angle of the place icon
      /**@todo this whole orientation vector thing is LAME! Must replace, all I want to
      to do is set a simple angle and have it automatically change, ug! */
      G.TheTacticalView!.screenToTerrain(loc, world)
      firstIcon.setPosition(world)
      firstIcon.setOrientation(angle)

      //
      // check to see if this is a legal location to build something at and tint or "un-tint"
      // the cursor icons as appropriate.  This involves a pathfind which could be
      // expensive so we don't want to do it on every frame (althought that would be ideal)
      // If we discover there are cases that this is just too slow we should increase the
      // delay time between checks or we need to come up with a way of recording what is
      // valid and what isn't or "fudge" the results to feel "ok"
      //
      if (G.TheGameClient!.getFrame() & 0x1) {
        G.TheTerrainVisual!.removeAllBibs()

        const builderObject = G.TheGameLogic!.findObjectByID(this.getPendingPlaceSourceObjectID())

        const lbc = G.TheBuildAssistant!.isLocationLegalToBuild(
          world,
          this.m_pendingPlaceType,
          angle,
          BuildAssistant_LocalLegalToBuildOptions.USE_QUICK_PATHFIND | BuildAssistant_LocalLegalToBuildOptions.TERRAIN_RESTRICTIONS |
            BuildAssistant_LocalLegalToBuildOptions.CLEAR_PATH | BuildAssistant_LocalLegalToBuildOptions.NO_OBJECT_OVERLAP |
            BuildAssistant_LocalLegalToBuildOptions.SHROUD_REVEALED | BuildAssistant_LocalLegalToBuildOptions.IGNORE_STEALTHED,
          builderObject,
          null,
        )
        if (lbc !== LegalBuildCode.LBC_OK) firstIcon.colorTint(illegalBuildColor)
        else firstIcon.colorTint(null)

        // Add the bibs around the structure.
        if (lbc !== LegalBuildCode.LBC_OK) G.TheTerrainVisual!.addFactionBibDrawable(firstIcon, true)
        else G.TheTerrainVisual!.removeFactionBibDrawable(firstIcon)
      }

      //
      // we have additional place icons when we're placing down a line of walls or other
      // similarly placed object ... for those we will have them be oriented the same way
      // as the first one, but we'll set their positions so that they "tile" end to end
      //
      if (this.isPlacementAnchored() && G.TheBuildAssistant!.isLineBuildTemplate(this.m_pendingPlaceType)) {
        // get our line placement points
        const screenStart = new ICoord2D()
        const screenEnd = new ICoord2D()
        this.getPlacementPoints(screenStart, screenEnd)

        // project the start and the end points of the line anchor into the 3D world
        const worldStart = new Coord3D()
        const worldEnd = new Coord3D()
        G.TheTacticalView!.screenToTerrain(screenStart, worldStart)
        G.TheTacticalView!.screenToTerrain(screenEnd, worldEnd)

        // how big are each of our objects
        const objectSize = fround(this.m_pendingPlaceType.getTemplateGeometryInfo().getMajorRadius() * 2)

        // what is our max tiling length we can make
        const maxObjects = G.TheWritableGlobalData!.m_maxLineBuildObjects

        // get the builder object that will be constructing things
        const builderObject = G.TheGameLogic!.findObjectByID(this.getPendingPlaceSourceObjectID())

        //
        // given the start/end points in the world and the the angle of the wall, fill
        // out an array of positions that "tile" this wall across the landscape
        //
        const tileBuildInfo = G.TheBuildAssistant!.buildTiledLocations(this.m_pendingPlaceType, angle, worldStart, worldEnd, objectSize, maxObjects, builderObject)!

        // create any necessary drawables we need to "fill out" the line
        for (let i = 0; i < tileBuildInfo.tilesUsed; i++) {
          if (this.m_placeIcon[i] === null) {
            this.m_placeIcon[i] = G.TheThingFactory!.newDrawable(this.m_pendingPlaceType, DrawableStatus.DRAWABLE_STATUS_NO_STATE_PARTICLES)
          }
        }

        //
        // destroy any drawables that we're not using anymore because a previous
        // line length was longer
        //
        for (let i = tileBuildInfo.tilesUsed; i < maxObjects; i++) {
          if (this.m_placeIcon[i] !== null) G.TheGameClient!.destroyDrawable(this.m_placeIcon[i]!)
          this.m_placeIcon[i] = null
        }

        //
        // march down each drawable and set the position based on its position in the
        // line and set their angles all the same
        //
        for (let i = 0; i < tileBuildInfo.tilesUsed; i++) {
          const icon = this.m_placeIcon[i]!
          // set the drawble position
          icon.setPosition(tileBuildInfo.positions![i]!)

          // set opacity for the drawble
          icon.setDrawableOpacity(placementOpacity)

          // set the drawable angle
          icon.setOrientation(angle)
        }
      }
    }
  }

  /** handle updating of "radius cursors" that follow the mouse pos */
  handleRadiusCursor(): void {
    if (!this.m_curRadiusCursor.isEmpty()) {
      const mouseIO = G.TheMouse!.getMouseStatus()!
      const pos = new Coord3D()

      //
      // if the mouse is in the radar window, the position in the world is that which is
      // represented by the radar, otherwise we use the mouse position itself transformed
      // from screen to world
      // But only if the radar is on.
      //
      const radarOn =
        G.TheRadar!.isRadarForced() || (!G.TheRadar!.isRadarHidden() && G.ThePlayerList!.getLocalPlayer() !== null && G.ThePlayerList!.getLocalPlayer()!.hasRadar())

      // if radar off, or point not on radar
      if (!radarOn || G.TheRadar!.screenPixelToWorld(mouseIO.pos, pos) === false) G.TheTacticalView!.screenToTerrain(mouseIO.pos, pos)

      if (G.TheWritableGlobalData!.m_doubleClickAttackMove && this.m_duringDoubleClickAttackMoveGuardHintTimer > 0) {
        this.m_curRadiusCursor.setOpacity(fround(fround(this.m_duringDoubleClickAttackMoveGuardHintTimer) * fround(0.1)))
        this.m_curRadiusCursor.setPosition(this.m_duringDoubleClickAttackMoveGuardHintStashedPosition) //world space position of center of decal
      } else {
        this.m_curRadiusCursor.setPosition(pos) //world space position of center of decal
        this.m_curRadiusCursor.update()
      }
    }
  }

  incrementSelectCount(): void { ++this.m_selectCount }
  decrementSelectCount(): void { --this.m_selectCount }

  /** Factory for Views. `dummy` is of the reference: true in a run without a screen, which gets a view that shows nothing. */
  abstract createView(dummy?: boolean): View | null

  evaluateSoloNexus(newlyAddedDrawable: Drawable | null = null): void {
    this.m_soloNexusSelectedDrawableID = DrawableID.INVALID_DRAWABLE_ID //failsafe...

    // short test: If the thing just added is a nonmobster, bail with NULL
    if (newlyAddedDrawable) {
      const newObj = newlyAddedDrawable.getObject()
      if (newObj && !(newObj.isKindOf(KindOfType.KINDOF_MOB_NEXUS) || newObj.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI))) return
    }

    //LoopAllSelectedDrawables
    let nexaeFound = 0
    for (const draw of this.m_selectedDrawables) {
      const obj = draw.getObject()

      if (!obj) continue

      if (obj.isKindOf(KindOfType.KINDOF_MOB_NEXUS)) {
        ++nexaeFound
        if (nexaeFound === 1) {
          this.m_soloNexusSelectedDrawableID = draw.getID()
        } else {
          // darn! more than one!
          this.m_soloNexusSelectedDrawableID = DrawableID.INVALID_DRAWABLE_ID
          return
        }
      } else if (!obj.isKindOf(KindOfType.KINDOF_IGNORED_IN_GUI)) {
        // darn! a non-angrymobster!
        this.m_soloNexusSelectedDrawableID = DrawableID.INVALID_DRAWABLE_ID
        return
      }
    }
  }

  /** Expire a hint of the specified type with the corresponding hint index */
  expireHint(type: InGameUI_HintType, hintIndex: number): void {
    if (type === InGameUI_HintType.MOVE_HINT) {
      // sanity
      if (hintIndex < 0 || hintIndex >= InGameUI_MAX_MOVE_HINTS) return

      this.m_moveHint[hintIndex]!.sourceID = 0
      this.m_moveHint[hintIndex]!.frame = 0
    }
  }

  /** Create the control user interface GUI */
  createControlBar(): void {
    this.m_controlBarWindow = G.TheWindowManager!.winCreateFromScript('ControlBar.wnd')
    HideControlBar()
  }

  /** Create the replay control GUI */
  createReplayControl(): void { InGameUIFile.m_replayWindow = G.TheWindowManager!.winCreateFromScript('ReplayControl.wnd') }

  setMouseCursor(c: Mouse_MouseCursor): void {
    if (!G.TheMouse) return

    G.TheMouse.setCursor(c)

    if (this.m_mouseMode === InGameUI_MouseMode.MOUSEMODE_GUI_COMMAND && c !== Mouse_MouseCursor.ARROW && c !== Mouse_MouseCursor.SCROLL) this.m_mouseModeCursor = c
  }

  /** internal workhorse for adding plain text for messages */
  addMessageText(formattedMessage: string, rgbColor: RGBColor | null = null): void {
    let color1 = this.m_messageColor1
    let color2 = this.m_messageColor2

    if (rgbColor) {
      color1 = rgbColor.getAsInt() | GameMakeColor(0, 0, 0, 255)
      color2 = rgbColor.getAsInt() | GameMakeColor(0, 0, 0, 255)
    }

    // delete the message stuff at the last index
    const last = this.m_uiMessages[InGameUI_MAX_UI_MESSAGES - 1]!
    last.fullText = ''
    if (last.displayString) G.TheDisplayStringManager!.freeDisplayString(last.displayString)
    last.displayString = null
    last.timestamp = 0

    // shift all the messages down one index and remove the last one
    for (let i = InGameUI_MAX_UI_MESSAGES - 1; i >= 1; i--) this.m_uiMessages[i]!.set(this.m_uiMessages[i - 1]!)

    //
    // set the new message in index 0, note that we need to allocate a display string, but
    // we do not need to free the one that is already there because it has been moved
    // "up" an index
    //
    const first = this.m_uiMessages[0]!
    first.fullText = formattedMessage
    first.timestamp = G.TheGameLogic!.getFrame()
    first.displayString = G.TheDisplayStringManager!.newDisplayString()
    first.displayString!.setFont(getFont(this.m_messageFont, this.m_messagePointSize, this.m_messageBold))
    first.displayString!.setText(first.fullText)

    //
    // assign a color for this string instance that will stay with it no matter what
    // line it is rendered on
    //
    if (this.m_uiMessages[1]!.displayString === null || this.m_uiMessages[1]!.color === color2) first.color = color1
    else first.color = color2
  }

  /** Remove the message on screen at index i */
  removeMessageAtIndex(i: number): void {
    const message = this.m_uiMessages[i]!
    message.fullText = ''
    if (message.displayString) G.TheDisplayStringManager!.freeDisplayString(message.displayString)
    message.displayString = null
    message.timestamp = 0
  }

  /** modify the position of our floating text */
  updateFloatingText(): void {
    const currLogicFrame = G.TheGameLogic!.getFrame() // the current logic frame
    InGameUIFile.lastLogicFrameUpdate ??= currLogicFrame // We need to make sure our current frame is different then our last frame we updated.

    // only update the position if we're incrementing frames
    if (InGameUIFile.lastLogicFrameUpdate === currLogicFrame) return

    InGameUIFile.lastLogicFrameUpdate = currLogicFrame

    // Loop through our floating text list
    for (let it = 0; it < this.m_floatingTextList.length; ) {
      const ftd = this.m_floatingTextList[it]!

      // move it up
      ++ftd.m_frameCount

      // fade the text
      if (currLogicFrame > ftd.m_frameTimeOut >>> 0) {
        // modify the color
        GameGetColorComponents(ftd.m_color, r, g, b, a)
        const amount = REAL_TO_INT(fround(fround((currLogicFrame - ftd.m_frameTimeOut) >>> 0) * this.m_floatingTextMoveVanishRate))
        if (a.value - amount < 0) a.value = 0
        else a.value = (a.value - amount) & 0xff
        ftd.m_color = GameMakeColor(r.value, g.value, b.value, a.value)
        // if we have 0 alpha delete it
        if (a.value <= 0) {
          this.m_floatingTextList.splice(it, 1)
          ftd.destroy()
          continue // don't do the ++it below
        }
      }
      // increase our itterator
      ++it
    }
  }

  /** Itterates through and draws each floating text */
  drawFloatingText(): void {
    for (const ftd of this.m_floatingTextList) {
      // get the local player's index
      const playerNdx = G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()

      // which PartitionManager cells are we looking at?
      G.ThePartitionManager!.worldToCell(ftd.m_pos3D.x, ftd.m_pos3D.y, cellX, cellY)

      // translate it's 3d pos into a 2d screen pos
      if (
        G.TheTacticalView!.worldToScreen(ftd.m_pos3D, screenPos) && ftd.m_dString &&
        G.ThePartitionManager!.getShroudStatusForPlayer(playerNdx, cellX.value, cellY.value) === CellShroudStatus.CELLSHROUD_CLEAR
      ) {
        const y = REAL_TO_INT(fround(screenPos.y - fround(ftd.m_frameCount * this.m_floatingTextMoveUpSpeed)))

        // make drop color black, but use the alpha setting of the fill color specified (for fading)
        GameGetColorComponents(ftd.m_color, r, g, b, a)
        const dropColor = GameMakeColor(0, 0, 0, a.value)
        ftd.m_dString.getSize(width, null)
        // draw it!
        if (D3D8.Moves) tellPlace(ftd, ftd.m_pos3D)
        ftd.m_dString.draw(screenPos.x - Math.trunc(width.value / 2), y, ftd.m_color, dropColor)
      }
    }
    D3D8.Moves?.(0, null)
  }

  /** ittereate through and clear out the list of floating text */
  clearFloatingText(): void {
    for (const ftd of this.m_floatingTextList) ftd.destroy()
    this.m_floatingTextList.length = 0
  }

  /** Delete all world animations */
  clearWorldAnimations(): void {
    // iterate through all entries and delete the animation data
    for (const wad of this.m_worldAnimationList) {
      // delete the animation instance
      wad.m_anim!.destroy()

      // delete the world animation data
      wad.destroy()
    }
    this.m_worldAnimationList.length = 0
  }

  /** Update all world animations and draw the visible ones */
  updateAndDrawWorldAnimations(): void {
    const frame = G.TheGameLogic!.getFrame()

    // go through all animations
    for (let it = 0; it < this.m_worldAnimationList.length; ) {
      // get data
      const wad = this.m_worldAnimationList[it]!
      const anim = wad.m_anim!

      // update portion ... only when the game is in motion
      if (G.TheGameLogic!.isGamePaused() === false) {
        //
        // see if it's time to expire this animation based on animation type and options or
        // the expire frame
        //
        if (
          frame >= wad.m_expireFrame ||
          ((wad.m_options & WorldAnimationOptions.WORLD_ANIM_PLAY_ONCE_AND_DESTROY) !== 0 && (anim.getStatus() & Anim2DStatus.ANIM_2D_STATUS_COMPLETE) !== 0)
        ) {
          // delete this element and continue
          anim.destroy()
          wad.destroy()
          this.m_worldAnimationList.splice(it, 1)
          continue
        }

        // update the Z value
        if (wad.m_zRisePerSecond) wad.m_worldPos.z = fround(wad.m_worldPos.z + fround(wad.m_zRisePerSecond / LOGICFRAMES_PER_SECOND))
      }

      //
      // don't bother going forward with the draw process if this location is shrouded for
      // the local player
      //
      const playerIndex = G.ThePlayerList!.getLocalPlayer()!.getPlayerIndex()
      if (G.ThePartitionManager!.getShroudStatusForPlayer_Int_Coord3D(playerIndex, wad.m_worldPos) !== CellShroudStatus.CELLSHROUD_CLEAR) {
        ++it
        continue
      }

      // update translucency value
      if ((wad.m_options & WorldAnimationOptions.WORLD_ANIM_FADE_ON_EXPIRE) !== 0) {
        // see if we should be setting the translucency value
        const framesTillExpire = (wad.m_expireFrame - frame) >>> 0
        if (framesTillExpire < FRAMES_BEFORE_EXPIRE_TO_FADE) {
          // compute alpha level so that we're totally gone by the expire frame
          const alpha = fround(INT_TO_REAL(framesTillExpire) / INT_TO_REAL(FRAMES_BEFORE_EXPIRE_TO_FADE))
          anim.setAlpha(alpha)
        }
      }

      // project the point to screen space
      const screen = new ICoord2D()
      if (G.TheTacticalView!.worldToScreen(wad.m_worldPos, screen) === true) {
        let width = anim.getCurrentFrameWidth()
        let height = anim.getCurrentFrameHeight()

        // scale the width and height given the camera zoom level
        const zoomScale = fround(fround(G.TheTacticalView!.getMaxZoom() / G.TheTacticalView!.getZoom()) * partScale())
        width = REAL_TO_UNSIGNEDINT(fround(fround(width) * zoomScale))
        height = REAL_TO_UNSIGNEDINT(fround(fround(height) * zoomScale))

        // adjust the screen position to draw so the image is centered at the location
        screen.x = (screen.x - (width >>> 1)) | 0
        screen.y = (screen.y - (height >>> 1)) | 0

        // draw the animation
        if (D3D8.Moves) tellPlace(wad, wad.m_worldPos)
        anim.draw_Int_Int_Int_Int(screen.x, screen.y, width, height)
        D3D8.Moves?.(0, null)
      }

      // go to the next element in the list
      ++it
    }
  }

  findSWInfo(playerIndex: number, powerName: string, id: ObjectID, powerTemplate: SpecialPowerTemplate | null): SuperweaponInfo | null {
    const swList = this.m_superweapons[playerIndex]!.get(powerName)
    if (swList !== undefined) for (const info of swList) if (info.m_id === id) return info
    return null
  }
}

export class InGameUI_MoveHintStruct {
  pos: Coord3D = new Coord3D()
  sourceID: number = 0
  frame: number = 0
}

export class InGameUI_UIMessage {
  fullText: string = ''
  displayString: DisplayString | null = null
  timestamp: number = 0
  color: number = 0

  set(that: InGameUI_UIMessage): void {
    this.fullText = that.fullText
    this.displayString = that.displayString
    this.timestamp = that.timestamp
    this.color = that.color
  }
}

export class InGameUI_MilitarySubtitleData {
  subtitle: string = ''
  index: number = 0
  position: ICoord2D = new ICoord2D()
  displayStrings: (DisplayString | null)[] = Array.from({ length: MAX_SUBTITLE_LINES }, () => null)
  currentDisplayString: number = 0
  lifetime: number = 0
  blockDrawn: boolean = false
  blockBeginFrame: number = 0
  blockPos: ICoord2D = new ICoord2D()
  incrementOnFrame: number = 0
  color: number = 0
}

/** INI::parseInGameUIDefinition */
export function parseInGameUIDefinition(ini: INI): void {
  // parse the ini weapon definition
  if (G.TheInGameUI) ini.initFromINI(G.TheInGameUI, G.TheInGameUI.getFieldParse())
}
theTypeTable.InGameUI = parseInGameUIDefinition

/** What mData1 and mData2 hold goes with msg: a flag and a reference to one for the focus, a window for a button. */
export function IdleWorkerSystem(window: GameWindow | null, msg: number, mData1: unknown, mData2: unknown): WindowMsgHandledType {
  switch (msg) {
    case GameWindowMessage.GWM_INPUT_FOCUS:
      // if we're givin the opportunity to take the keyboard focus we must say we don't want it
      // A fault of the C++: it goes on into the next case and takes the flag for a window.
      if (mData1 === true) (mData2 as Ref<boolean>).value = false
      break

    case GadgetGameMessage.GBM_SELECTED: {
      const control = mData1 as GameWindow | null
      if (control && control.winGetWindowId() === buttonSelectID.key()) G.TheInGameUI!.selectNextIdleWorker()
      break
    }

    default:
      return WindowMsgHandledType.MSG_IGNORED
  }

  return WindowMsgHandledType.MSG_HANDLED
}
